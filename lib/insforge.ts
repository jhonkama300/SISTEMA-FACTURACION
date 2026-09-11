import { createClient } from "@insforge/sdk"

const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL!
const insforgeKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY!

let _client: ReturnType<typeof createClient> | undefined

const SESSION_KEY = "insforge_session"

export interface StoredInsforgeSession {
  accessToken: string
  refreshToken: string
}

export function persistInsforgeSession(session: StoredInsforgeSession): void {
  try {
    if (typeof window === "undefined") return
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // storage unavailable — session in-memory only
  }
}

export function loadInsforgeSession(): StoredInsforgeSession | null {
  try {
    if (typeof window === "undefined") return null
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredInsforgeSession>
    if (!parsed.accessToken || !parsed.refreshToken) return null
    return { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken }
  } catch {
    return null
  }
}

export function clearInsforgeSession(): void {
  try {
    if (typeof window === "undefined") return
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}

export function getInsforge() {
  if (!_client) {
    _client = createClient({
      baseUrl: insforgeUrl,
      anonKey: insforgeKey,
    })
    const session = loadInsforgeSession()
    if (session) {
      _client.setAccessToken(session.accessToken)
      _client.getHttpClient().setRefreshToken(session.refreshToken)
    }
  }
  return _client
}

/**
 * Renueva el access token usando el refresh token persistido (body flow).
 * Funciona incluso cuando el navegador bloquea la cookie de terceros.
 */
export async function refreshStoredInsforgeSession(): Promise<boolean> {
  const stored = loadInsforgeSession()
  if (!stored) return false
  const insforge = getInsforge()
  insforge.setAccessToken(stored.accessToken)
  insforge.getHttpClient().setRefreshToken(stored.refreshToken)
  try {
    const res = await insforge.getHttpClient().refreshAccessToken()
    if (!res?.accessToken) return false
    insforge.setAccessToken(res.accessToken)
    const rt = res.refreshToken || stored.refreshToken
    insforge.getHttpClient().setRefreshToken(rt)
    persistInsforgeSession({ accessToken: res.accessToken, refreshToken: rt })
    return true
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

// Helper to generate a timestamp in ISO format (Bogota UTC-5)
function nowISO(): string {
  return new Date().toISOString()
}

export const db = {
  from: (table: string) => getInsforge().database.from(table),
}

/**
 * Upload a file to InsForge storage bucket.
 * Returns the public URL of the uploaded file.
 */
export async function uploadToStorage(
  file: File,
  bucket: string,
  folder?: string
): Promise<string> {
  const insforge = getInsforge()

  // InsForge storage rejects keys containing ".." or starting with "/".
  // Some filenames (eg. "p.m..png") can trigger this, so we sanitize.
  const sanitizeKeyPart = (value: string) => {
    const trimmed = String(value || "").trim()

    // Remove path separators, collapse repeated dots, and keep a safe charset.
    const safe = trimmed
      .replace(/[\\/]+/g, "_")
      .replace(/\s+/g, "_")
      .replace(/\.+/g, ".")
      .replace(/\.{2,}/g, ".")
      .replace(/^\.+/, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "")

    return safe || generateId()
  }

  const safeFolder = folder ? sanitizeKeyPart(folder) : ""
  const safeName = sanitizeKeyPart(file.name)
  const fileName = `${safeFolder ? safeFolder + "/" : ""}${Date.now()}_${safeName}`.replace(/^\/+/, "")

  console.log("[InsForge] Uploading file:", fileName, "to bucket:", bucket)

  const storageBucket = insforge.storage.from(bucket)
  const { data, error } = await storageBucket.upload(fileName, file)

  if (error) {
    console.error("[InsForge] Upload error:", error)
    throw new Error(`Storage upload failed: ${error}`)
  }

  // Use getPublicUrl to get the correct public URL for display
  const key = (data as any)?.key || fileName
  const publicUrl = storageBucket.getPublicUrl(key)
  console.log("[InsForge] Public URL:", publicUrl)
  return publicUrl
}

/**
 * Extract object key from an InsForge public storage URL.
 * Returns null for non-storage URLs, data URLs, or app-local paths.
 */
export function getStorageObjectKey(value: string | undefined, bucket: string): string | null {
  if (!value) return null
  if (value.startsWith("data:")) return null

  const cleaned = value.split("?")[0].split("#")[0]

  // If it's already a key (legacy stored values), accept it.
  if (!cleaned.startsWith("http")) {
    if (cleaned.startsWith("/")) return null
    try {
      return decodeURIComponent(cleaned)
    } catch {
      return cleaned
    }
  }

  const marker = `/api/storage/buckets/${bucket}/objects/`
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
 * Delete a file from InsForge storage bucket.
 */
export async function deleteFromStorage(bucket: string, fileName: string): Promise<void> {
  const insforge = getInsforge()

  const { error } = await insforge.storage.from(bucket).remove(fileName)

  if (error) {
    throw new Error(`Storage delete failed: ${error}`)
  }
}

/**
 * List all files in a storage bucket.
 * Returns array of file keys (paths).
 */
export async function listStorageFiles(bucket: string): Promise<string[]> {
  const insforge = getInsforge()
  const allFiles: string[] = []
  let offset = 0
  const limit = 100

  while (true) {
    const { data, error } = await insforge.storage.from(bucket).list({
      offset,
      limit,
    })

    if (error || !data?.objects || data.objects.length === 0) break

    allFiles.push(...data.objects.map((obj: any) => obj.key || obj.name))
    offset += limit

    if (data.objects.length < limit) break
  }

  return allFiles
}

/**
 * Delete all files from a storage bucket.
 * Returns the number of files deleted.
 */
export async function deleteAllBucketFiles(bucket: string): Promise<number> {
  const files = await listStorageFiles(bucket)
  if (files.length === 0) return 0

  const insforge = getInsforge()

  // Delete files one by one (API only accepts single file deletion)
  let deletedCount = 0

  for (const file of files) {
    try {
      await insforge.storage.from(bucket).remove(file)
      deletedCount++
    } catch (err) {
      console.error(`[Storage] Failed to delete ${file}:`, err)
    }
  }

  return deletedCount
}

/**
 * Generate a unique sequential number (consecutivo) for a given field.
 * Usage: const next = await getNextConsecutivo("entregas", "consecutivo", "ENT-", 3)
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
 * Returns a display-safe URL for InsForge storage images.
 * Wraps remote URLs in the /api/storage proxy so the browser
 * can load them without needing Authorization headers.
 */
export function getImageDisplayUrl(url: string | undefined | null): string {
  if (!url) return ""
  // Local paths, data URIs, and placeholders pass through unchanged
  if (url.startsWith("/") || url.startsWith("data:") || url.startsWith("blob:")) return url
  // Wrap remote InsForge URLs in the server-side proxy
  return `/api/storage?url=${encodeURIComponent(url)}`
}

/**
 * Select ALL rows from a table, automatically paginating past the PostgREST
 * default limit (1000 rows). Returns the full dataset.
 *
 * Usage:
 *   const productos = await selectAll<Record<string, unknown>>("productos")
 *   const filtered = await selectAll("productos", { order: { column: "codigo", ascending: true } })
 *   const ventas = await selectAll("facturas", {
 *     eq: { anulada: false },
 *     gte: { fecha: start },
 *     lte: { fecha: end },
 *   })
 */
export interface SelectAllOptions<T = any> {
  order?: { column: string; ascending?: boolean }
  columns?: string
  eq?: Record<string, T>
  gte?: Record<string, T>
  lte?: Record<string, T>
}

export async function selectAll<T extends Record<string, unknown> = Record<string, unknown>>(
  table: string,
  options?: SelectAllOptions
): Promise<T[]> {
  const PAGE_SIZE = 1000
  const insforge = getInsforge()
  const allRows: T[] = []
  let from = 0

  while (true) {
    let query = insforge.database.from(table).select(options?.columns || "*")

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

    const { data, error } = await query.range(from, from + PAGE_SIZE - 1)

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
export default getInsforge
