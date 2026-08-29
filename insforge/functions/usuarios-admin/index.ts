// @ts-nocheck
// Deno edge function (InsForge)
import { createClient } from "npm:@insforge/sdk"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  })
}

function getBearerToken(req: Request): string | null {
  const authHeader = req.headers.get("Authorization") || ""
  if (!authHeader.startsWith("Bearer ")) return null
  const token = authHeader.slice("Bearer ".length).trim()
  return token || null
}

async function parseJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = (await req.json()) as unknown
    if (!data || typeof data !== "object") return null
    return data as Record<string, unknown>
  } catch {
    return null
  }
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0
}

function normalizeEmail(v: unknown): string {
  return typeof v === "string" ? v.trim().toLowerCase() : ""
}

function isValidEmail(email: string): boolean {
  // Good-enough guard for admin UI input.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

async function findAuthUserByEmail(baseUrl: string, apiKey: string, email: string): Promise<string> {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    apikey: apiKey,
  }

  for (const url of [
    `${baseUrl}/api/auth/users?email=${encodeURIComponent(email)}`,
    `${baseUrl}/api/auth/users?offset=0&limit=100`,
    `${baseUrl}/api/auth/users`,
  ]) {
    const res = await fetch(url, { headers })
    if (!res.ok) continue

    const json = await res.json().catch(() => null as any)
    console.log("[findAuthUserByEmail] response:", JSON.stringify(json))
    const users = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.users)
        ? json.users
        : Array.isArray(json)
          ? json
          : []

    const found = users.find((u: any) => normalizeEmail(u?.email) === email)
    const foundId = (found?.id || found?.userId || found?.user_id) as string || ""
    if (foundId) return foundId
  }

  return ""
}

async function createAuthUser(baseUrl: string, email: string, password: string, name?: string, apiKey?: string): Promise<{ ok: true; userId: string } | { ok: false; status: number; details: unknown; isDuplicateEmail?: boolean }> {
  // Use admin endpoint with API key to create user without email verification
  const adminHeaders: Record<string, string> = { "Content-Type": "application/json" }
  if (apiKey) adminHeaders["Authorization"] = `Bearer ${apiKey}`

  // Try admin endpoint first (creates user without email verification, returns ID)
  const adminRes = await fetch(`${baseUrl}/api/auth/admin/users`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ email, password, name: name || "", skipEmailVerification: true }),
  })

  if (adminRes.ok) {
    const adminJson = await adminRes.json().catch(() => null as any)
    console.log("[createAuthUser] admin response:", JSON.stringify(adminJson))
    const user = adminJson?.user || adminJson?.data?.user || adminJson?.data || adminJson
    const userId = (user?.id || user?.userId || user?.user_id || adminJson?.id) as string || ""
    if (userId) return { ok: true, userId }
  }

  // Fallback: public registration endpoint
  const registerRes = await fetch(`${baseUrl}/api/auth/users?client_type=mobile`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ email, password, name: name || "" }),
  })

  const registerJson = await registerRes.json().catch(() => null as any)
  console.log("[createAuthUser] register response:", JSON.stringify(registerJson))

  if (!registerRes.ok) {
    const bodyStr = JSON.stringify(registerJson || "").toLowerCase()
    const isDuplicateEmail =
      registerRes.status === 409 ||
      (registerRes.status === 400 &&
        bodyStr.includes("email") &&
        (bodyStr.includes("exist") || bodyStr.includes("taken") || bodyStr.includes("registr") || bodyStr.includes("already")))
    if (isDuplicateEmail && apiKey) {
      const foundId = await findAuthUserByEmail(baseUrl, apiKey, email)
      if (foundId) return { ok: true, userId: foundId }
    }
    return { ok: false, status: isDuplicateEmail ? 409 : registerRes.status, details: registerJson, isDuplicateEmail }
  }

  const createdUser = (registerJson?.user || registerJson?.data?.user || registerJson?.data || registerJson) as any
  const authUserId = (createdUser?.id || createdUser?.userId || createdUser?.user_id || registerJson?.id) as string || ""

  if (!authUserId) {
    // Auth can require email verification and return no id. Recover it from Auth users.
    if (apiKey) {
      const foundId = await findAuthUserByEmail(baseUrl, apiKey, email)
      if (foundId) return { ok: true, userId: foundId }
    }
    return { ok: false, status: 500, details: { error: "AUTH_CREATE_NO_ID", response: registerJson } }
  }

  return { ok: true, userId: authUserId }
}

async function deleteAuthUsers(baseUrl: string, apiKey: string, userIds: string[]): Promise<{ ok: true } | { ok: false; status: number; details: unknown }> {
  const authDelRes = await fetch(`${baseUrl}/api/auth/users`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ userIds }),
  })

  if (!authDelRes.ok) {
    const authDelJson = await authDelRes.json().catch(() => null as any)
    return { ok: false, status: authDelRes.status, details: authDelJson }
  }

  return { ok: true }
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  if (req.method !== "POST") {
    return json(405, { error: "METHOD_NOT_ALLOWED" })
  }

  const baseUrl = Deno.env.get("INSFORGE_BASE_URL")
  const anonKey = Deno.env.get("ANON_KEY")
  const apiKey = Deno.env.get("API_KEY")

  if (!baseUrl || !anonKey) {
    return json(500, { error: "MISSING_ENV" })
  }

  const userToken = getBearerToken(req)
  const client = createClient({
    baseUrl,
    anonKey,
    edgeFunctionToken: userToken || undefined,
  })

  // Prefer API_KEY for DB writes so self-password resets don't depend on a soon-to-be-invalidated user token.
  const dbClient = apiKey
    ? createClient({
        baseUrl,
        anonKey: apiKey,
      })
    : client

  const { data: current, error: currentError } = await client.auth.getCurrentUser()
  if (currentError || !current?.user?.id) {
    return json(401, { error: "UNAUTHORIZED" })
  }

  const { data: meRows, error: meError } = await dbClient.database
    .from("usuarios")
    .select("id,rol,estado")
    .eq("auth_user_id", current.user.id)
    .limit(1)

  if (meError) {
    return json(500, { error: "FAILED_TO_LOAD_CALLER" })
  }

  const me = (meRows && meRows[0] ? (meRows[0] as any) : null) as null | {
    id: string
    rol: string
    estado: string
  }

  if (!me || me.estado !== "Activo" || me.rol !== "Administrador") {
    return json(403, { error: "FORBIDDEN" })
  }

  const body = await parseJson(req)
  if (!body) {
    return json(400, { error: "INVALID_JSON" })
  }

  const action = body.action
  if (!isNonEmptyString(action)) {
    return json(400, { error: "MISSING_ACTION" })
  }

  if (action === "create") {
    const identificacion = body.identificacion
    const nombre = body.nombre
    const email = body.email
    const telefono = body.telefono
    const rol = body.rol
    const estado = body.estado
    const password = body.password
    const foto = body.foto

    const normalizedEmail = normalizeEmail(email)
    if (!isNonEmptyString(identificacion) || !isNonEmptyString(nombre) || !isNonEmptyString(normalizedEmail) || !isNonEmptyString(password)) {
      return json(400, { error: "MISSING_FIELDS" })
    }

    if (!isValidEmail(normalizedEmail)) {
      return json(400, { error: "INVALID_EMAIL" })
    }

    // Basic uniqueness guard (identificacion/email)
    const { data: existing } = await dbClient.database
      .from("usuarios")
      .select("id")
      .or(`identificacion.eq.${identificacion},email.eq.${normalizedEmail}`)
      .limit(1)

    if (existing && (existing as any[]).length > 0) {
      return json(409, { error: "USER_ALREADY_EXISTS" })
    }

    // Create auth user (server mode so it doesn't set browser cookies)
    const created = await createAuthUser(baseUrl, normalizedEmail, String(password), String(nombre), apiKey || undefined)
    if (!created.ok) {
      if ((created as any).isDuplicateEmail) {
        return json(409, {
          error: "AUTH_EMAIL_ALREADY_REGISTERED",
          message: "El correo ya tiene una cuenta de autenticación. Usa otro correo o elimina el usuario existente primero.",
        })
      }
      const innerDetails = created.details as any
      const innerMessage = innerDetails?.message || innerDetails?.error || "Error al crear cuenta de autenticación"
      return json(created.status, {
        error: "AUTH_CREATE_FAILED",
        message: `${String(innerMessage)} | response: ${JSON.stringify(innerDetails)}`,
        details: created.details,
      })
    }

    const authUserId = created.userId

    const now = new Date().toISOString()

    const { error: insertError, data: insertData } = await dbClient.database.from("usuarios").insert({
      identificacion,
      nombre,
      email: normalizedEmail,
      telefono: isNonEmptyString(telefono) ? telefono : "",
      rol: isNonEmptyString(rol) ? rol : "Vendedor",
      estado: isNonEmptyString(estado) ? estado : "Activo",
      ultimo_acceso: "-",
      foto: isNonEmptyString(foto) ? foto : "",
      auth_user_id: authUserId,
      created_at: now,
      updated_at: now,
    }).select()

    if (insertError) {
      console.error("DB INSERT ERROR:", JSON.stringify(insertError))
      console.error("Insert payload:", JSON.stringify({
        identificacion,
        nombre,
        email: normalizedEmail,
        telefono,
        rol,
        estado,
        foto,
        auth_user_id: authUserId,
      }))
      // Best-effort cleanup of auth user to avoid orphans.
      if (apiKey) {
        try {
          await deleteAuthUsers(baseUrl, apiKey, [authUserId])
        } catch {
          // ignore
        }
      }
      const insertErrStr = String(insertError)
      const isRlsError = insertErrStr.toLowerCase().includes("rls") || insertErrStr.toLowerCase().includes("policy") || insertErrStr.toLowerCase().includes("violat") || insertErrStr.includes("42501")
      return json(500, {
        error: "DB_INSERT_FAILED",
        message: isRlsError
          ? "El insert fue bloqueado por política RLS. Configura API_KEY en las variables de entorno de la función."
          : `Error al guardar usuario en base de datos: ${insertErrStr}`,
        details: insertErrStr,
      })
    }

    return json(200, { ok: true, auth_user_id: authUserId })
  }

  if (action === "delete") {
    const usuarioId = body.usuarioId
    if (!isNonEmptyString(usuarioId)) {
      return json(400, { error: "MISSING_USER_ID" })
    }

    if (usuarioId === me.id) {
      return json(400, { error: "CANNOT_DELETE_SELF" })
    }

    const { data: rows, error: selectError } = await dbClient.database
      .from("usuarios")
      .select("id,auth_user_id")
      .eq("id", usuarioId)
      .limit(1)

    if (selectError) {
      return json(500, { error: "FAILED_TO_LOAD_USER" })
    }

    const row = rows && rows[0] ? (rows[0] as any) : null
    if (!row) {
      return json(404, { error: "NOT_FOUND" })
    }

    const authUserId = (row.auth_user_id as string) || ""

    // Delete DB row first: orphan auth users cannot access the app.
    const { error: delError } = await dbClient.database.from("usuarios").delete().eq("id", usuarioId)
    if (delError) {
      return json(500, { error: "DB_DELETE_FAILED" })
    }

    if (authUserId) {
      if (!apiKey) {
        return json(500, { error: "MISSING_API_KEY_SECRET" })
      }

      const deleted = await deleteAuthUsers(baseUrl, apiKey, [authUserId])
      if (!deleted.ok) {
        return json(deleted.status, {
          error: "AUTH_DELETE_FAILED",
          details: deleted.details,
        })
      }
    }

    return json(200, { ok: true })
  }

  if (action === "set_password") {
    const usuarioId = body.usuarioId
    const newPassword = body.newPassword

    if (!isNonEmptyString(usuarioId) || !isNonEmptyString(newPassword)) {
      return json(400, { error: "MISSING_FIELDS" })
    }

    if (String(newPassword).trim().length < 6) {
      return json(400, { error: "PASSWORD_TOO_SHORT" })
    }

    const { data: rows, error: selectError } = await dbClient.database
      .from("usuarios")
      .select("id,email,nombre,auth_user_id")
      .eq("id", usuarioId)
      .limit(1)

    if (selectError) {
      return json(500, { error: "FAILED_TO_LOAD_USER" })
    }

    const row = rows && rows[0] ? (rows[0] as any) : null
    if (!row) {
      return json(404, { error: "NOT_FOUND" })
    }

    const email = normalizeEmail(row.email)
    if (!email) {
      return json(400, { error: "USER_MISSING_EMAIL" })
    }

    if (!isValidEmail(email)) {
      return json(400, { error: "INVALID_EMAIL" })
    }

    const currentAuthUserId = (row.auth_user_id as string) || ""
    const nombre = (row.nombre as string) || ""

    // Password resets must be via email. This action is only for legacy migration.
    if (currentAuthUserId) {
      return json(403, { error: "PASSWORD_RESET_VIA_EMAIL" })
    }

    const created = await createAuthUser(baseUrl, email, String(newPassword), nombre, apiKey || undefined)
    if (!created.ok) {
      if ((created as any).isDuplicateEmail) {
        return json(409, {
          error: "AUTH_EMAIL_ALREADY_REGISTERED",
          message: "El correo ya tiene una cuenta de autenticación existente.",
        })
      }
      const innerMessage = (created.details as any)?.message || (created.details as any)?.error || "Error al crear cuenta de autenticación"
      return json(created.status, { error: "AUTH_CREATE_FAILED", message: String(innerMessage), details: created.details })
    }

    const now = new Date().toISOString()
    const { error: updateError } = await dbClient.database
      .from("usuarios")
      .update({ auth_user_id: created.userId, updated_at: now })
      .eq("id", usuarioId)

    if (updateError) {
      return json(500, { error: "DB_UPDATE_FAILED", details: String(updateError) })
    }

    const selfChanged = usuarioId === me.id
    return json(200, { ok: true, auth_user_id: created.userId, selfChanged })
  }

  if (action === "set_email") {
    return json(403, { error: "EMAIL_CHANGE_DISABLED" })
  }

  return json(400, { error: "UNKNOWN_ACTION" })
}
