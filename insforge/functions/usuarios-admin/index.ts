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

async function createAuthUser(baseUrl: string, email: string, password: string, name?: string): Promise<{ ok: true; userId: string } | { ok: false; status: number; details: unknown }> {
  const registerRes = await fetch(`${baseUrl}/api/auth/users?client_type=mobile`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      password,
      name: name || "",
    }),
  })

  const registerJson = await registerRes.json().catch(() => null as any)
  if (!registerRes.ok) {
    return { ok: false, status: registerRes.status, details: registerJson }
  }

  const createdAuthUser = (registerJson?.user || registerJson?.data?.user) as any
  const authUserId = (createdAuthUser?.id as string) || ""
  if (!authUserId) {
    return { ok: false, status: 500, details: { error: "AUTH_CREATE_NO_ID" } }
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
    const created = await createAuthUser(baseUrl, normalizedEmail, String(password), String(nombre))
    if (!created.ok) {
      return json(created.status, {
        error: "AUTH_CREATE_FAILED",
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
      return json(500, { error: "DB_INSERT_FAILED", details: String(insertError) })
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

    const created = await createAuthUser(baseUrl, email, String(newPassword), nombre)
    if (!created.ok) {
      return json(created.status, { error: "AUTH_CREATE_FAILED", details: created.details })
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
