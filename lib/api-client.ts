"use client"

// Cliente del backend Laravel (Facturación API).
// Reemplaza al SDK de backend manteniendo la misma interfaz de consultas.

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1"

const TOKEN_KEY = "laravel_token"

export interface StoredSession {
  token: string
}

export function persistSession(session: StoredSession): void {
  try {
    if (typeof window === "undefined") return
    localStorage.setItem(TOKEN_KEY, JSON.stringify(session))
  } catch {
    // storage unavailable
  }
}

export function loadSession(): StoredSession | null {
  try {
    if (typeof window === "undefined") return null
    const raw = localStorage.getItem(TOKEN_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredSession>
    if (!parsed.token) return null
    return { token: parsed.token }
  } catch {
    return null
  }
}

export function clearSession(): void {
  try {
    if (typeof window === "undefined") return
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore
  }
}

export function getToken(): string | null {
  return loadSession()?.token ?? null
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown
  ) {
    super(message)
    this.name = "ApiError"
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken()
  const headers = new Headers(options.headers as HeadersInit | undefined)

  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`)
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers })

  if (res.status === 401 && typeof window !== "undefined") {
    clearSession()
  }

  const text = await res.text()
  const data = text ? safeJsonParse(text) : null

  if (!res.ok) {
    const message =
      (data && typeof data === "object" && (data as any).message) ||
      `Error ${res.status}`
    throw new ApiError(res.status, message, data)
  }

  return data as T
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// ---------------------------------------------------------------------------
// Query builder compatible con el SDK anterior
// ---------------------------------------------------------------------------

type FilterOp = "eq" | "gte" | "lte" | "neq" | "like"

export class DbQuery<T = Record<string, unknown>> {
  private filters: Array<{ op: FilterOp; column: string; value: unknown }> = []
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

  range(from: number, to: number): this {
    this.rangeSpec = [from, to]
    return this
  }

  private buildUrl(): string {
    const params = new URLSearchParams()

    if (this.cols !== "*") params.set("select", this.cols)

    for (const f of this.filters) {
      let value = f.value
      if (typeof value === "boolean") value = value ? "1" : "0"
      params.set(`${f.op}_${f.column}`, String(value ?? "null"))
    }

    if (this.orderSpec) {
      params.set(
        "order",
        `${this.orderSpec.column}.${this.orderSpec.ascending ? "asc" : "desc"}`
      )
    }

    if (this.limitSpec !== undefined) {
      params.set("limit", String(this.limitSpec))
    }

    if (this.rangeSpec) {
      params.set("offset", String(this.rangeSpec[0]))
      params.set("limit", String(this.rangeSpec[1] - this.rangeSpec[0] + 1))
    }

    return `/db/${this.table}?${params.toString()}`
  }

  async execute(): Promise<{ data: T[]; error: null }> {
    const res = await apiFetch<{ data: T[] }>(this.buildUrl())
    return { data: res.data ?? [], error: null }
  }
}

export interface InsertResult<T> {
  data: T | T[] | null
  error: unknown
}

export class DbTable<T = Record<string, unknown>> {
  constructor(private table: string) {}

  from(): this {
    return this
  }

  select(columns = "*"): DbQuery<T> {
    return new DbQuery<T>(this.table).select(columns)
  }

  insert(
    rows: Partial<T> | Array<Partial<T>>
  ): Promise<{ data: T | T[] | null; error: unknown }> {
    const array = Array.isArray(rows) ? rows : [rows]

    return apiFetch<{ data: T[] }>(`/db/${this.table}`, {
      method: "POST",
      body: JSON.stringify({ rows: array }),
    })
      .then((res) => ({ data: (res.data ?? []) as unknown as T[], error: null }))
      .catch((err) => ({ data: [] as unknown as T[], error: err }))
  }

  update(values: Partial<T>): any {
    const filters: Array<{ op: FilterOp; column: string; value: unknown }> = []

    const apply = async (): Promise<{ error: unknown; data?: unknown }> => {
      if (filters.length === 0) {
        return { error: new Error("update sin filtros: se requiere al menos un eq()") }
      }

      try {
        const res = await apiFetch(`/db/${this.table}?${builderParams(filters)}`, {
          method: "PATCH",
          body: JSON.stringify({ values }),
        })
        return { error: null, data: (res as any)?.data }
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
  }

  delete(): any {
    const filters: Array<{ op: FilterOp; column: string; value: unknown }> = []

    const remove = async (): Promise<{ error: unknown; data?: unknown }> => {
      if (filters.length === 0) {
        return { error: new Error("delete sin filtros: se requiere al menos un eq()") }
      }

      try {
        const res = await apiFetch(`/db/${this.table}?${builderParams(filters)}`, {
          method: "DELETE",
        })
        return { error: null, data: (res as any)?.data }
      } catch (err) {
        return { error: err }
      }
    }

    return {
      eq: (column: string, value: unknown) => {
        filters.push({ op: "eq", column, value })
        return remove()
      },
      then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
        remove().then(resolve, reject)
        return undefined
      },
    }
  }}

// ---------------------------------------------------------------------------
function builderParams(filters: Array<{ op: string; column: string; value: unknown }>): string {
  const params = new URLSearchParams()
  for (const f of filters) {
    let value = f.value
    if (typeof value === "boolean") value = value ? "1" : "0"
    if (value === null) value = "null"
    params.set(`${f.op}_${f.column}`, String(value))
  }
  return params.toString()
}
export function dbFrom<T = Record<string, unknown>>(table: string): DbTable<T> {
  return new DbTable<T>(table)
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

export async function storageUpload(
  file: File,
  bucket: string
): Promise<{ url: string; key: string; bucket: string }> {
  const body = new FormData()
  body.append("file", file)

  return apiFetch(`/storage/${bucket}`, {
    method: "POST",
    body,
  })
}

export async function storageDelete(bucket: string, path: string): Promise<void> {
  await apiFetch(`/storage/${bucket}/${path}`, { method: "DELETE" })
}

export async function storageDownload(bucket: string, path: string): Promise<Blob | null> {
  const token = getToken()
  const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {}

  const res = await fetch(`${API_URL}/storage/${bucket}/${path}`, { headers })

  if (!res.ok) return null

  return await res.blob()
}

export function storagePublicUrl(bucket: string, path: string): string {
  return `${API_URL}/storage/${bucket}/${path}`
}

// ---------------------------------------------------------------------------
// Resolución centralizada de URLs de imágenes
// ---------------------------------------------------------------------------

let _baseUrlCache: string | null = null

function getBaseUrl(): string {
  if (_baseUrlCache === null) {
    _baseUrlCache = API_URL.replace(/\/api\/v1\/?$/, "").replace(/\/+$/, "")
  }
  return _baseUrlCache
}

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"])

function isLocalHostname(hostname: string): boolean {
  if (LOCAL_HOSTS.has(hostname)) return true
  if (hostname.endsWith(".facturacion.local")) return true
  return false
}

export function resolveImageUrl(value: string | undefined | null): string {
  if (!value) return ""

  // Base64 → intacto
  if (value.startsWith("data:")) return value

  // URL absoluta http(s)
  if (value.startsWith("http://") || value.startsWith("https://")) {
    try {
      const parsed = new URL(value)

      // Dominio externo válido → intacto
      if (!isLocalHostname(parsed.hostname)) return value

      // Hostname local → reemplazar con BASE_URL + pathname
      const pathname = parsed.pathname
      if (pathname.startsWith("/api/v1/")) {
        return `${getBaseUrl()}${pathname}`
      }
      return `${API_URL}${pathname}`
    } catch {
      return value
    }
  }

  // Ruta relativa
  if (value.startsWith("/")) {
    // Assets estáticos del frontend (public/) no deben pasar por la API
    if (value.startsWith("/images/") || value === "/placeholder.svg") return value
    if (value.startsWith("/api/v1/")) {
      return `${getBaseUrl()}${value}`
    }
    return `${API_URL}${value}`
  }

  return value
}
