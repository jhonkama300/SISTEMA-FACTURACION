import { NextRequest, NextResponse } from "next/server"

/**
 * API route que actualiza la fila singleton de licencia_servidor.
 *
 * Bypasea RLS usando la API key admin (`ik_*`). El frontend no debería poder
 * usar la anon key para escribir en esta tabla, por eso lo hacemos server-side.
 *
 * Solo se permite si el usuario autenticado es el super user del SaaS.
 */
const LICENCIA_FIELDS = [
  "estado",
  "motivo",
  "mensaje_bloqueo",
  "fecha_vencimiento",
  "contacto_nombre",
  "contacto_telefono",
  "contacto_whatsapp",
  "cuenta_bancolombia",
  "cuenta_nequi",
  "cuenta_daviplata",
  "valor_mensual",
  "referencia_pago",
] as const

const ALLOWED_ESTADOS = ["activo", "bloqueado"] as const

export async function PATCH(req: NextRequest) {
  try {
    const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL
    const anonKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY
    const adminKey = process.env.INSFORGE_SERVICE_KEY || process.env.ANON_KEY || process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY

    if (!insforgeUrl || !adminKey) {
      return NextResponse.json({ error: "Configuración de servidor incompleta" }, { status: 500 })
    }

    // Validar que el usuario autenticado sea el super user (id 1003380205).
    // Tomamos el token del header Authorization enviado por el cliente.
    const authHeader = req.headers.get("authorization") || ""
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : ""

    if (!bearer) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 })
    }

    const meResp = await fetch(`${insforgeUrl}/api/auth/sessions/current`, {
      headers: { apikey: anonKey || adminKey, Authorization: `Bearer ${bearer}` },
    })

    if (!meResp.ok) {
      return NextResponse.json({ error: "Sesión inválida" }, { status: 401 })
    }

    const meData = await meResp.json()
    const email = (meData?.user?.email || "").toLowerCase()

    // El super user es el dueño del SaaS (identificación 1003380205).
    // Lo identificamos por email en este endpoint porque la tabla de usuarios
    // mapea por auth_user_id; sin embargo, sabemos que solo ese usuario
    // debe poder tocar la licencia.
    const SUPER_USER_EMAILS = new Set(["jhonkama300@gmail.com"])

    if (!SUPER_USER_EMAILS.has(email)) {
      return NextResponse.json({ error: "No autorizado para gestionar la licencia" }, { status: 403 })
    }

    const body = await req.json()
    const patch: Record<string, unknown> = {}

    for (const key of LICENCIA_FIELDS) {
      if (!(key in body)) continue
      const v = body[key]
      if (key === "estado" && !ALLOWED_ESTADOS.includes(v)) continue
      patch[key] = v
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "Sin campos para actualizar" }, { status: 400 })
    }

    patch.updated_at = new Date().toISOString()

    // 1) Buscar el id de la licencia
    const selResp = await fetch(`${insforgeUrl}/api/database/records/licencia_servidor?limit=1`, {
      headers: { apikey: adminKey, Authorization: `Bearer ${adminKey}` },
    })
    if (!selResp.ok) {
      return NextResponse.json({ error: "No se pudo leer la licencia" }, { status: 502 })
    }
    const rows = (await selResp.json()) as Array<{ id: string }>
    const licId = rows?.[0]?.id
    if (!licId) {
      return NextResponse.json({ error: "No existe fila de licencia" }, { status: 404 })
    }

    // 2) Hacer el UPDATE
    const updResp = await fetch(
      `${insforgeUrl}/api/database/records/licencia_servidor?id=eq.${licId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          apikey: adminKey,
          Authorization: `Bearer ${adminKey}`,
          Prefer: "return=representation",
        },
        body: JSON.stringify(patch),
      },
    )

    if (!updResp.ok) {
      const errText = await updResp.text()
      console.error("[licencia/update] PATCH failed", updResp.status, errText.slice(0, 400))
      return NextResponse.json({ error: `InsForge rechazó la actualización (${updResp.status})` }, { status: 502 })
    }

    const updated = await updResp.json()
    return NextResponse.json({ ok: true, row: Array.isArray(updated) ? updated[0] : updated })
  } catch (err: any) {
    console.error("[licencia/update] error:", err)
    return NextResponse.json({ error: err?.message || "Error interno" }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({ error: "Método no permitido" }, { status: 405 })
}