import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  try {
    const { authUserId, newPassword } = await req.json()

    if (!authUserId || !newPassword || newPassword.length < 6) {
      return NextResponse.json({ error: "Parámetros inválidos" }, { status: 400 })
    }

    const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL
    const anonKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY
    const serviceKey = process.env.INSFORGE_SERVICE_KEY

    if (!insforgeUrl || !anonKey) {
      return NextResponse.json({ error: "Configuración de servidor incompleta" }, { status: 500 })
    }

    const endpoint = `${insforgeUrl}/api/auth/users/${authUserId}`
    const body = JSON.stringify({ password: newPassword })

    const attempts = [
      // 1. ik_ key as apikey header only
      { "Content-Type": "application/json", "apikey": serviceKey || anonKey },
      // 2. ik_ key raw in Authorization (no Bearer)
      { "Content-Type": "application/json", "Authorization": serviceKey || anonKey, "apikey": serviceKey || anonKey },
      // 3. ik_ key as x-insforge-key
      { "Content-Type": "application/json", "x-insforge-key": serviceKey || anonKey, "apikey": serviceKey || anonKey },
      // 4. Bearer with anon key (last resort)
      { "Content-Type": "application/json", "Authorization": `Bearer ${anonKey}`, "apikey": anonKey },
    ]

    for (let i = 0; i < attempts.length; i++) {
      const headers = attempts[i] as Record<string, string>
      const res = await fetch(endpoint, { method: "PATCH", headers, body })
      const data = await res.json().catch(() => ({}))
      console.log(`[set-password] attempt ${i + 1} → ${res.status}`, JSON.stringify(data))
      if (res.ok) return NextResponse.json({ ok: true })
      // If 404, wrong endpoint entirely — stop trying
      if (res.status === 404) {
        return NextResponse.json({ error: "Endpoint no encontrado en InsForge" }, { status: 404 })
      }
    }

    return NextResponse.json({ error: "No se pudo autenticar con InsForge admin API. Usa 'Enviar correo de restablecimiento'." }, { status: 403 })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Error interno" }, { status: 500 })
  }
}
