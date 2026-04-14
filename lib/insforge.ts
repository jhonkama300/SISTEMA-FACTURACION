import { createClient } from "@insforge/sdk"

const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL!
const insforgeKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY!

let _client: ReturnType<typeof createClient> | undefined

export function getInsforge() {
  if (!_client) {
    _client = createClient({
      baseUrl: insforgeUrl,
      anonKey: insforgeKey,
    })
  }
  return _client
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
  const fileName = `${folder ? folder + "/" : ""}${Date.now()}_${file.name.replace(/\s/g, "_")}`

  console.log("[InsForge] Uploading file:", fileName, "to bucket:", bucket)

  const { data, error } = await insforge.storage.from(bucket).upload(fileName, file)

  if (error) {
    console.error("[InsForge] Upload error:", error)
    throw new Error(`Storage upload failed: ${error}`)
  }

  console.log("[InsForge] Upload response data:", data)

  // The upload response already includes the public URL
  const publicUrl = (data as any)?.url
  if (publicUrl) {
    console.log("[InsForge] Using URL from response:", publicUrl)
    return publicUrl
  }

  // Fallback: construct URL manually
  const key = (data as any)?.key || fileName
  const fullUrl = `${insforgeUrl}/api/storage/buckets/${bucket}/objects/${key}`
  console.log("[InsForge] Using manual URL:", fullUrl)
  return fullUrl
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
  const insforge = getInsforge()
  const { data } = await insforge.database.from(table).select(field)
  const nums = ((data as unknown as Record<string, unknown>[]) || [])
    .map((row) => {
      const val = row[field] as string
      const match = val?.match(new RegExp(`${prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}(\\d+)`))
      return match ? parseInt(match[1]) : 0
    })
    .sort((a: number, b: number) => b - a)
  const next = (nums[0] || 0) + 1
  return `${prefix}${String(next).padStart(padLength, "0")}`
}

export { generateId, nowISO }
export default getInsforge
