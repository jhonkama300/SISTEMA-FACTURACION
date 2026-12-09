import JSZip from "jszip"
import { getBackend, loadBackendSession, selectAll } from "@/lib/backend"

export interface BackupProgress {
  message: string
  percent?: number
}

export interface BackupSummary {
  tables: { name: string; rows: number; error?: string }[]
  authUsers: number
  storage: { bucket: string; files: number; error?: string }[]
  bytes: number
}

const APP_TABLES = [
  "categorias",
  "clientes",
  "compras",
  "configuracion",
  "devoluciones",
  "entregas",
  "facturas",
  "gastos",
  "licencia_servidor",
  "liquidaciones_gastos",
  "notificaciones",
  "productos",
  "proveedores",
  "roles",
  "usuarios",
  "ventas",
]

const STORAGE_BUCKETS = [
  "empresa-assets",
  "inventario-fotos",
  "usuarios-fotos",
  "comprobantes-pago",
]

function getAccessToken(): string | null {
  return loadBackendSession()?.accessToken || null
}

function timestamp(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

async function fetchAuthUsers(): Promise<Record<string, unknown>[]> {
  // El backend Laravel no separa usuarios de auth: el listado completo
  // ya está incluido en la tabla usuarios.
  return []
}

export async function createFullBackup(
  onProgress?: (p: BackupProgress) => void
): Promise<{ blob: Blob; filename: string; summary: BackupSummary }> {
  const report = (message: string, percent?: number) => onProgress?.({ message, percent })

  const zip = new JSZip()
  const backend = getBackend()

  const summary: BackupSummary = { tables: [], authUsers: 0, storage: [], bytes: 0 }
  const errors: string[] = []

  // 1) Public tables -> data/<table>.json
  const dataFolder = zip.folder("data")!
  const totalSteps = APP_TABLES.length + 1 + STORAGE_BUCKETS.length
  let step = 0

  for (const table of APP_TABLES) {
    step++
    report(`Exportando tabla "${table}"...`, Math.round((step / totalSteps) * 100))
    try {
      let rows: Record<string, unknown>[] = []
      try {
        rows = await selectAll<Record<string, unknown>>(table, { order: { column: "id", ascending: true } })
      } catch {
        rows = await selectAll<Record<string, unknown>>(table)
      }
      dataFolder.file(`${table}.json`, JSON.stringify(rows, null, 2))
      summary.tables.push({ name: table, rows: rows.length })
    } catch (err: any) {
      const message = err?.message || String(err)
      errors.push(`Tabla ${table}: ${message}`)
      summary.tables.push({ name: table, rows: 0, error: message })
      dataFolder.file(`${table}.ERROR.txt`, `Error exportando la tabla ${table}:\n${message}\n`)
    }
  }

  // 2) Auth users -> auth/users.json
  step++
  report("Exportando cuentas de autenticación...", Math.round((step / totalSteps) * 100))
  try {
    const users = await fetchAuthUsers()
    summary.authUsers = users.length
    zip.folder("auth")!.file("users.json", JSON.stringify(users, null, 2))
  } catch (err: any) {
    const message = err?.message || String(err)
    errors.push(`auth.users: ${message}`)
    zip.folder("auth")!.file("users.ERROR.txt", `Error exportando auth.users:\n${message}\n`)
  }

  // 3) Storage files -> storage/<bucket>/<key>
  for (const bucket of STORAGE_BUCKETS) {
    step++
    report(`Exportando archivos del bucket "${bucket}"...`, Math.round((step / totalSteps) * 100))
    let files = 0
    try {
      const bucketClient = backend.storage.from(bucket)
      const before = Object.keys(zip.files).length
      let offset = 0
      const limit = 100

      while (true) {
        const { data, error } = await bucketClient.list({ limit, offset })
        if (error) throw new Error(String(error))
        const objects = data?.objects || []
        if (objects.length === 0) break

        for (const obj of objects) {
          const key = (obj as any).key || (obj as any).name
          if (!key) continue
          try {
            const { data: blob, error: downloadError } = await bucketClient.download(key)
            if (downloadError || !blob) throw new Error(String(downloadError || "sin datos"))
            zip.file(`storage/${bucket}/${key}`, blob)
            files++
          } catch (dlErr: any) {
            zip.file(
              `storage/${bucket}/${key}.ERROR.txt`,
              `Error descargando ${key}:\n${dlErr?.message || String(dlErr)}\n`
            )
          }
        }

        offset += limit
        if (objects.length < limit) break
      }
      void before
      summary.storage.push({ bucket, files })
    } catch (err: any) {
      const message = err?.message || String(err)
      errors.push(`Storage ${bucket}: ${message}`)
      summary.storage.push({ bucket, files, error: message })
      zip.file(`storage/${bucket}/_ERROR.txt`, `Error exportando el bucket ${bucket}:\n${message}\n`)
    }
  }

  // 4) Manifest
  const generatedAt = new Date().toISOString()
  const manifest = {
    app: "Aseo Colombia - Sistema de Facturación",
    backupVersion: 1,
    generatedAt,
    project: {
      url: process.env.NEXT_PUBLIC_Backend_URL || null,
    },
    contents: {
      tables: summary.tables,
      authUsers: summary.authUsers,
      storage: summary.storage,
    },
    errors,
    notes:
      "Respaldo completo: /data contiene un JSON por tabla, /auth/users.json las cuentas de autenticación (incluye hashes), y /storage los archivos por bucket. Maneje este archivo como información sensible.",
  }
  zip.file("manifest.json", JSON.stringify(manifest, null, 2))

  report("Comprimiendo archivo...", 95)
  const blob = await zip.generateAsync(
    { type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } },
    (meta) => report("Comprimiendo archivo...", Math.min(99, Math.round(meta.percent)))
  )

  summary.bytes = blob.size
  report("Copia de seguridad lista.", 100)

  return {
    blob,
    filename: `backup_aseo_colombia_${timestamp()}.zip`,
    summary,
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
