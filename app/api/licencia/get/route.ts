import { NextRequest, NextResponse } from "next/server"

/**
 * Devuelve el row singleton de licencia_servidor.
 *
 * Usa la API key admin del lado del servidor para bypasear RLS (la anon key
 * no puede leer la tabla). El cliente recibe un JSON con la licencia.
 */
export async function GET(_req: NextRequest) {
  try {
    const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL
    const adminKey = process.env.INSFORGE_SERVICE_KEY || process.env.ANON_KEY || process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY

    if (!insforgeUrl || !adminKey) {
      return NextResponse.json({ error: "Configuración de servidor incompleta" }, { status: 500 })
    }

    const resp = await fetch(`${insforgeUrl}/api/database/records/licencia_servidor?limit=1`, {
      headers: { apikey: adminKey, Authorization: `Bearer ${adminKey}` },
    })

    if (!resp.ok) {
      return NextResponse.json({ error: `InsForge GET falló (${resp.status})` }, { status: 502 })
    }

    const rows = (await resp.json()) as Array<Record<string, unknown>>
    const row = rows?.[0] || null
    return NextResponse.json({ row })
  } catch (err: any) {
    console.error("[licencia/get] error:", err)
    return NextResponse.json({ error: err?.message || "Error interno" }, { status: 500 })
  }
}