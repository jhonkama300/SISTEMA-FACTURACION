"use client"

// Adaptador de compatibilidad: mantiene la interfaz usada por toda la app,
// pero apunta al backend Laravel (Facturación API).

import {
  ApiError,
  apiFetch,
  clearSession,
  DbTable,
  loadSession,
  persistSession,
  storageDelete,
  storageDownload,
  storagePublicUrl,
  storageUpload,
} from "@/lib/api-client"

const SESSION_KEY = "Backend_session"

export interface StoredBackendSession {
  accessToken: string
}

export function persistBackendSession(session: StoredBackendSession): void {
  persistSession({ token: session.accessToken })
}

export function loadBackendSession(): StoredBackendSession | null {
  const stored = loadSession()
  return stored ? { accessToken: stored.token } : null
}

export function clearBackendSession(): void {
  clearSession()
}

type Filter = { op: "eq" | "gte" | "lte" | "neq" | "like"; column: string; value: unknown }

type RealtimeHandler = (payload?: unknown) => void

// Clave pública de Reverb (no es secreta; puede sobreescribirse por env).
const REVERB_APP_KEY =
  process.env.NEXT_PUBLIC_REVERB_APP_KEY || "revkey3842c8945c4144a8cf7b24b81bce9005bf88694d86676d18"

function realtimeUrl(): string | null {
  if (typeof window === "undefined") return null
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1"
  let base: URL
  try {
    base = new URL(apiUrl)
  } catch {
    return null
  }
  const protocolo = base.protocol === "https:" ? "wss" : "ws"
  return `${protocolo}://${base.host}/app/${REVERB_APP_KEY}?protocol=7&client=facturacion&version=8.4.7&flash=false`
}

/**
 * Cliente realtime mínimo compatible con el protocolo Pusher que habla Reverb.
 * Los eventos llegan desde el backend (canales públicos por nombre de tabla,
 * p.ej. "ventas" con eventos INSERT_ventas / UPDATE_ventas / DELETE_ventas).
 */
class RealtimeClient {
  private ws: WebSocket | null = null
  private listeners = new Map<string, Set<RealtimeHandler>>()
  private connectionListeners = new Map<string, Set<RealtimeHandler>>()
  private channels = new Set<string>()
  private connecting: Promise<void> | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private attempts = 0
  private closedByUser = false

  async connect(): Promise<void> {
    if (typeof window === "undefined") return
    if (this.ws?.readyState === WebSocket.OPEN) return
    if (this.connecting) return this.connecting

    const url = realtimeUrl()
    if (!url) return

    this.closedByUser = false

    this.connecting = new Promise<void>((resolve) => {
      let settled = false
      const finalizar = () => {
        if (settled) return
        settled = true
        clearTimeout(limite)
        this.connecting = null
        resolve()
      }
      const limite = setTimeout(finalizar, 4000)

      try {
        const ws = new WebSocket(url)
        this.ws = ws

        ws.onmessage = (event) => {
          const mensaje = this.parseMessage(event.data)
          if (!mensaje) return

          const nombre = String(mensaje.event ?? "")

          if (nombre === "pusher:connection_established") {
            this.attempts = 0
            for (const canal of this.channels) {
              this.sendRaw({ event: "pusher:subscribe", data: { channel: canal } })
            }
            this.emitirConexion("connect")
            finalizar()
            return
          }

          if (nombre === "pusher:ping") {
            this.sendRaw({ event: "pusher:pong", data: {} })
            return
          }

          if (nombre.startsWith("pusher:")) return

          this.dispatch(nombre, mensaje.data, String(mensaje.channel ?? ""))
        }

        ws.onerror = () => finalizar()

        ws.onclose = () => {
          this.ws = null
          finalizar()
          this.emitirConexion("disconnect")
          if (!this.closedByUser) this.programarReconexion()
        }
      } catch {
        finalizar()
      }
    })

    return this.connecting
  }

  async disconnect(): Promise<void> {
    this.closedByUser = true
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    try {
      this.ws?.close()
    } catch {
      // ignorar
    }
    this.ws = null
  }

  on(event: string, handler: RealtimeHandler): void {
    if (event === "connect" || event === "disconnect") {
      if (!this.connectionListeners.has(event)) this.connectionListeners.set(event, new Set())
      this.connectionListeners.get(event)!.add(handler)
      return
    }
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event)!.add(handler)
  }

  off(event: string, handler: RealtimeHandler): void {
    const registro = event === "connect" || event === "disconnect" ? this.connectionListeners : this.listeners
    registro.get(event)?.delete(handler)
  }

  async subscribe(channel: string): Promise<void> {
    this.channels.add(channel)
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendRaw({ event: "pusher:subscribe", data: { channel } })
    } else {
      await this.connect()
    }
  }

  async unsubscribe(channel: string): Promise<void> {
    this.channels.delete(channel)
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendRaw({ event: "pusher:unsubscribe", data: { channel } })
    }
  }

  /**
   * En este backend la difusión la hace el servidor al escribir en la BD,
   * así que publicar desde el navegador no es necesario (idempotente).
   */
  async publish(channel: string, event: string, payload: unknown): Promise<void> {
    void channel
    void event
    void payload
  }

  private dispatch(nombreOriginal: string, data: unknown, channel: string): void {
    const evento = nombreOriginal.startsWith("client-") ? nombreOriginal.slice(7) : nombreOriginal
    const payload = typeof data === "string" ? this.parseMessage(data) : (data ?? null)

    const disparar = (clave: string) => {
      const handlers = this.listeners.get(clave)
      if (!handlers) return
      for (const handler of [...handlers]) {
        try {
          handler(payload)
        } catch {
          // un handler roto no debe afectar a los demás
        }
      }
    }

    disparar(evento)
    if (channel) {
      disparar(`${channel}:${evento}`)
      disparar(`${channel}:*`)
    }
  }

  private emitirConexion(evento: "connect" | "disconnect"): void {
    const handlers = this.connectionListeners.get(evento)
    if (!handlers) return
    for (const handler of [...handlers]) {
      try {
        handler()
      } catch {
        // ignorar
      }
    }
  }

  private parseMessage(raw: unknown): Record<string, unknown> | null {
    if (typeof raw !== "string") return null
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null
    } catch {
      return null
    }
  }

  private sendRaw(mensaje: Record<string, unknown>): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return
    try {
      this.ws.send(JSON.stringify(mensaje))
    } catch {
      // ignorar
    }
  }

  private programarReconexion(): void {
    if (this.reconnectTimer) return
    this.attempts += 1
    const espera = Math.min(30000, 1000 * 2 ** Math.min(this.attempts, 5))
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      void this.connect()
    }, espera)
  }
}

function builderParams(filters: Filter[]): string {
  const params = new URLSearchParams()

  for (const f of filters) {
    let value = f.value
    if (typeof value === "boolean") value = value ? "1" : "0"
    if (value === null) value = "null"
    params.set(`${f.op}_${f.column}`, String(value))
  }

  return params.toString()
}

class DbQueryBuilder {
  private filters: Filter[] = []
  private orClause?: string
  private orderSpec?: { column: string; ascending: boolean }
  private limitSpec?: number
  private rangeSpec?: [number, number]
  private cols = "*"

  constructor(private table: string) {}

  select(columns = "*"): this {
    this.cols = columns
    return this
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ op: "eq", column, value })
    return this
  }

  neq(column: string, value: unknown): this {
    this.filters.push({ op: "neq", column, value })
    return this
  }

  like(column: string, value: unknown): this {
    this.filters.push({ op: "like", column, value })
    return this
  }

  ilike(column: string, value: unknown): this {
    return this.like(column, value)
  }

  is(column: string, value: unknown): this {
    this.filters.push({ op: "eq", column, value })
    return this
  }

  /**
   * Cláusula PostgREST-like: "col.eq.A,col.eq.B"
   */
  or(clause: string): this {
    this.orClause = clause
    return this
  }

  gte(column: string, value: unknown): this {
    this.filters.push({ op: "gte", column, value })
    return this
  }

  lte(column: string, value: unknown): this {
    this.filters.push({ op: "lte", column, value })
    return this
  }

  order(column: string, options?: { ascending?: boolean }): this {
    this.orderSpec = { column, ascending: options?.ascending ?? true }
    return this
  }

  limit(n: number): this {
    this.limitSpec = n
    return this
  }

  range(from: number, to: number): Promise<{ data: any[]; error: unknown }> {
    this.rangeSpec = [from, to]
    return this.execute()
  }

  private params(): string {
    const search = new URLSearchParams()

    if (this.cols !== "*") search.set("select", this.cols)

    for (const f of this.filters) {
      let value = f.value
      if (typeof value === "boolean") value = value ? "1" : "0"
      if (value === null) value = "null"
      search.set(`${f.op}_${f.column}`, String(value))
    }

    if (this.orderSpec) {
      search.set(
        "order",
        `${this.orderSpec.column}.${this.orderSpec.ascending ? "asc" : "desc"}`
      )
    }

    if (this.orClause) {
      search.set("or", this.orClause)
    }

    if (this.limitSpec !== undefined) {
      search.set("limit", String(this.limitSpec))
    }

    if (this.rangeSpec) {
      search.set("offset", String(this.rangeSpec[0]))
      search.set("limit", String(this.rangeSpec[1] - this.rangeSpec[0] + 1))
    }

    return search.toString()
  }

  private async execute(): Promise<{ data: any[]; error: unknown }> {
    try {
      const res = await apiFetch<{ data: any[] }>(`/db/${this.table}?${this.params()}`)
      return { data: res.data ?? [], error: null }
    } catch (err) {
      return { data: [], error: err }
    }
  }

  then(
    onFulfilled?: (value: { data: any[]; error: unknown }) => unknown
  ): Promise<unknown> {
    return this.execute().then(onFulfilled as never)
  }
}

class WriteThenable {
  private promise: Promise<{ data: any; error: unknown }>

  constructor(promise: Promise<{ data: any; error: unknown }>) {
    this.promise = promise
  }

  then(
    onFulfilled?: (value: { data: any; error: unknown }) => unknown
  ): Promise<unknown> {
    return this.promise.then(onFulfilled as never)
  }

  catch(onRejected?: (err: unknown) => unknown): Promise<unknown> {
    return this.promise.catch(onRejected as never)
  }

  select(_columns?: string): Promise<{ data: any; error: unknown }> {
    return this.promise
  }
}

class DbAdapter {
  async rpc(name: string, args?: Record<string, unknown>): Promise<{ data: unknown; error: unknown }> {
    try {
      const res = await apiFetch<{ data: unknown }>(`/rpc/${name}`, {
        method: "POST",
        body: JSON.stringify(args ?? {}),
      })
      return { data: res?.data ?? null, error: null }
    } catch (err) {
      return { data: null, error: err }
    }
  }

  from(table: string) {
    const dbTable = new DbTable(table)

    return {
      select(columns = "*") {
        return new DbQueryBuilder(table).select(columns)
      },

      insert(rows: unknown): WriteThenable {
        const run = dbTable.insert(rows as never)
        return new WriteThenable(run)
      },

      update(values: unknown) {
        const filters: Filter[] = []

        const apply = async (): Promise<{ error: unknown; data?: unknown }> => {
          if (filters.length === 0) {
            return { error: new Error("update sin filtros: se requiere al menos un eq()") }
          }

          try {
            const res = await apiFetch<{ data: { affected: number } }>(
              `/db/${table}?${builderParams(filters)}`,
              {
                method: "PATCH",
                body: JSON.stringify({ values }),
              }
            )
            return { error: null, data: res?.data }
          } catch (err) {
            return { error: err }
          }
        }

        return {
          eq: (column: string, value: unknown) => {
            filters.push({ op: "eq", column, value })
            return apply()
          },
          then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
            apply().then(resolve, reject)
            return undefined
          },
        }
      },

      delete() {
        const filters: Filter[] = []

        const apply = async (): Promise<{ error: unknown; data?: unknown }> => {
          if (filters.length === 0) {
            return { error: new Error("delete sin filtros: se requiere al menos un eq()") }
          }

          try {
            const res = await apiFetch<{ data: { affected: number } }>(
              `/db/${table}?${builderParams(filters)}`,
              { method: "DELETE" }
            )
            return { error: null, data: res?.data }
          } catch (err) {
            return { error: err }
          }
        }

        return {
          eq: (column: string, value: unknown) => {
            filters.push({ op: "eq", column, value })
            return apply()
          },
          then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
            apply().then(resolve, reject)
            return undefined
          },
        }
      },

      async rpc(name: string, args?: Record<string, unknown>): Promise<{ data: unknown; error: unknown }> {
        try {
          const res = await apiFetch<{ data: unknown }>(`/rpc/${name}`, {
            method: "POST",
            body: JSON.stringify(args ?? {}),
          })
          return { data: res?.data ?? null, error: null }
        } catch (err) {
          return { data: null, error: err }
        }
      },
    }
  }
}

class StorageAdapter {
  from(bucket: string) {
    return {
      async upload(fileName: string, file: File): Promise<{ data: unknown; error: unknown }> {
        try {
          const res = await storageUpload(file, bucket)
          return { data: { key: res.key, url: res.url }, error: null }
        } catch (err) {
          return { data: null, error: err }
        }
      },

      getPublicUrl(key: string): string {
        return storagePublicUrl(bucket, key)
      },

      async download(key: string): Promise<{ data: Blob | null; error: unknown }> {
        try {
          const data = await storageDownload(bucket, key)
          return { data, error: data ? null : new Error("No encontrado") }
        } catch (err) {
          return { data: null, error: err }
        }
      },

      async remove(key: string): Promise<{ error: unknown }> {
        try {
          await storageDelete(bucket, key)
          return { error: null }
        } catch (err) {
          return { error: err }
        }
      },

      async list(_options?: unknown): Promise<{ data: { objects: never[] }; error: unknown }> {
        return { data: { objects: [] }, error: null }
      },
    }
  }
}

class AuthAdapter {
  async signInWithPassword(payload: { identificacion?: string; email?: string; password: string }) {
    try {
      const identificacion = payload.identificacion ?? payload.email ?? ""
      const res = await apiFetch<{
        token: string
        user: { id: string; identificacion: string }
      }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identificacion, password: payload.password }),
      })

      persistSession({ token: res.token })

      return {
        data: { user: { id: res.user.id, identificacion: res.user.identificacion } },
        error: null,
      }
    } catch (err) {
      return { data: null, error: err }
    }
  }

  async signOut(): Promise<void> {
    try {
      await apiFetch("/auth/logout", { method: "POST" })
    } catch {
      // token ya inválido
    }

    clearSession()
  }

  async getCurrentUser(): Promise<{ user: unknown; error: unknown }> {
    try {
      const res = await apiFetch<{ user: unknown }>("/auth/me")
      return { user: res.user, error: null }
    } catch (err) {
      return { user: null, error: err }
    }
  }

  async refreshSession(): Promise<{ data: { accessToken: string } | null; error: unknown }> {
    try {
      const res = await apiFetch<{ user: unknown }>("/auth/me")
      const session = loadSession()
      return { data: { accessToken: session?.token ?? "" }, error: res.user ? null : new Error("sin sesión") }
    } catch (err) {
      return { data: null, error: err }
    }
  }
}

class FunctionsAdapter {
  async invoke(name: string, options?: { body?: Record<string, unknown> }): Promise<any> {
    if (name === "usuarios-admin") {
      return invokeUsuariosAdmin(options?.body ?? {})
    }

    throw new Error(`Función no soportada en el backend Laravel: ${name}`)
  }
}

async function invokeUsuariosAdmin(body: Record<string, unknown>): Promise<unknown> {
  const action = String(body.action ?? "")

  try {
    if (action === "create") {
      await apiFetch("/usuarios", {
        method: "POST",
        body: JSON.stringify({
          identificacion: body.identificacion,
          nombre: body.nombre,
          email: body.email,
          telefono: body.telefono,
          password: body.password,
          rol: body.rol,
          estado: body.estado,
          foto: body.foto,
        }),
      })

      return { ok: true }
    }

    if (action === "delete") {
      await apiFetch(`/usuarios/${body.usuarioId}`, { method: "DELETE" })
      return { ok: true }
    }

    if (action === "set_password") {
      await apiFetch(`/usuarios/${body.usuarioId}`, {
        method: "PATCH",
        body: JSON.stringify({ password: body.newPassword }),
      })
      return { ok: true }
    }

    if (action === "set_email") {
      await apiFetch(`/usuarios/${body.usuarioId}`, {
        method: "PATCH",
        body: JSON.stringify({ email: body.newEmail }),
      })
      return { ok: true }
    }

    return { ok: false, error: "ACCION_DESCONOCIDA" }
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 500
    return { ok: false, error: err instanceof Error ? err.message : String(err), status }
  }
}

class HttpClientStub {
  setRefreshToken(_token: string): void {}

  async refreshAccessToken(): Promise<{ accessToken?: string; refreshToken?: string } | null> {
    const session = loadSession()
    return session ? { accessToken: session.token } : null
  }
}

let _client: BackendShim | undefined

export interface BackendDbFacade {
  rpc(name: string, args?: Record<string, unknown>): Promise<{ data: any; error: unknown }>
  from(table: string): {
    select(columns?: string): DbQueryBuilder
    insert(rows: any): Promise<any> & { select(columns?: string): Promise<any> }
    update(values: any): any
    delete(): any
    rpc(name: string, args?: Record<string, unknown>): Promise<{ data: any; error: unknown }>
  }
}

export class BackendShim {
  database: BackendDbFacade = new DbAdapter() as unknown as BackendDbFacade
  storage = new StorageAdapter()
  auth = new AuthAdapter()
  functions = new FunctionsAdapter()
  realtime = new RealtimeClient()
  private httpClient = new HttpClientStub()

  getHttpClient() {
    return this.httpClient
  }

  setAccessToken(_token: string): void {}
}

export function getBackend(): BackendShim {
  if (!_client) {
    _client = new BackendShim()
  }
  return _client
}

export async function refreshStoredBackendSession(): Promise<boolean> {
  try {
    const res = await apiFetch("/auth/me")
    return Boolean(res)
  } catch {
    return false
  }
}

// Helper to generate a UUID v4
function generateId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === "x" ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

// Helper to generate a timestamp in ISO format
function nowISO(): string {
  return new Date().toISOString()
}

export const db = {
  from: (table: string) => getBackend().database.from(table),
}

/**
 * Upload a file to the backend storage bucket.
 * Returns the public URL of the uploaded file.
 */
export async function uploadToStorage(
  file: File,
  bucket: string,
  folder?: string
): Promise<string> {
  const res = await storageUpload(file, bucket)
  return res.url
}

/**
 * Extract object key from a backend storage URL.
 * Returns null for non-storage URLs, data URLs, or app-local paths.
 */
export function getStorageObjectKey(value: string | undefined, bucket: string): string | null {
  if (!value) return null
  if (value.startsWith("data:")) return null

  const cleaned = value.split("?")[0].split("#")[0]

  if (!cleaned.startsWith("http")) {
    if (cleaned.startsWith("/")) return null
    try {
      return decodeURIComponent(cleaned)
    } catch {
      return cleaned
    }
  }

  const marker = `/storage/${bucket}/`
  const idx = cleaned.indexOf(marker)
  if (idx === -1) return null

  const key = cleaned.slice(idx + marker.length)
  if (!key) return null
  try {
    return decodeURIComponent(key)
  } catch {
    return key
  }
}

/**
 * Delete a file from a storage bucket.
 */
export async function deleteFromStorage(bucket: string, fileName: string): Promise<void> {
  await storageDelete(bucket, fileName)
}

/**
 * List all files in a storage bucket.
 * No soportado por el backend: devuelve vacío.
 */
export async function listStorageFiles(_bucket: string): Promise<string[]> {
  return []
}

/**
 * Delete all files from a storage bucket.
 */
export async function deleteAllBucketFiles(_bucket: string): Promise<number> {
  return 0
}

/**
 * Generate a unique sequential number (consecutivo) for a given field.
 */
export async function getNextConsecutivo(
  table: string,
  field: string,
  prefix: string,
  padLength: number
): Promise<string> {
  const escapedPrefix = prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")
  const numRegex = new RegExp(`${escapedPrefix}(\\d+)`)
  const data = await selectAll<Record<string, unknown>>(table, { columns: field })

  let maxNum = 0
  for (const row of data) {
    const v = row[field] as string | undefined
    if (!v) continue
    const match = v.match(numRegex)
    if (match) {
      maxNum = Math.max(maxNum, parseInt(match[1], 10))
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(padLength, "0")}`
}

/**
 * Returns a display-safe URL for storage images.
 * Los buckets públicos se sirven sin Authorization.
 */
export function getImageDisplayUrl(url: string | undefined | null): string {
  if (!url) return ""
  if (url.startsWith("/") || url.startsWith("data:") || url.startsWith("blob:")) return url
  return url
}

/**
 * Select ALL rows from a table, automatically paginating.
 */
export interface SelectAllOptions<T = any> {
  order?: { column: string; ascending?: boolean }
  columns?: string
  eq?: Record<string, T>
  gte?: Record<string, T>
  lte?: Record<string, T>
}

export async function selectAll<T = any>(
  table: string,
  options?: SelectAllOptions
): Promise<any[]> {
  const PAGE_SIZE = 1000
  const allRows: T[] = []
  let from = 0

  while (true) {
    let query = getBackend()
      .database.from(table)
      .select(options?.columns || "*") as unknown as DbQueryBuilder

    if (options?.eq) {
      for (const [column, value] of Object.entries(options.eq)) {
        query = query.eq(column, value)
      }
    }
    if (options?.gte) {
      for (const [column, value] of Object.entries(options.gte)) {
        query = query.gte(column, value)
      }
    }
    if (options?.lte) {
      for (const [column, value] of Object.entries(options.lte)) {
        query = query.lte(column, value)
      }
    }
    if (options?.order) {
      query = query.order(options.order.column, { ascending: options.order.ascending ?? true })
    }

    const { data, error } = await (query as unknown as DbQueryBuilder).range(from, from + PAGE_SIZE - 1)

    if (error) {
      throw error
    }

    const rows = (data || []) as unknown as T[]
    allRows.push(...rows)

    from += PAGE_SIZE

    if (rows.length < PAGE_SIZE) break
  }

  return allRows
}

export { generateId, nowISO }
export default getBackend
