import { NextResponse } from "next/server"

const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL
const serviceKey = process.env.INSFORGE_SERVICE_KEY
const anonKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY

export async function POST() {
  try {
    const key = serviceKey || anonKey
    if (!insforgeUrl || !key) {
      return NextResponse.json({ error: "Missing env vars" }, { status: 500 })
    }

    const sql = `
      CREATE TABLE IF NOT EXISTS notificaciones (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        titulo TEXT NOT NULL,
        mensaje TEXT,
        tipo TEXT NOT NULL DEFAULT 'info' CHECK (tipo IN ('info','warning','success','error')),
        leida BOOLEAN NOT NULL DEFAULT false,
        usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_notificaciones_leida ON notificaciones(leida);
      CREATE INDEX IF NOT EXISTS idx_notificaciones_created_at ON notificaciones(created_at DESC);
    `

    // Attempt via InsForge RPC
    const res = await fetch(`${insforgeUrl}/api/database/rpc/exec_sql`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": key,
        "Authorization": `Bearer ${key}`,
      },
      body: JSON.stringify({ query: sql }),
    })

    const data = await res.json().catch(() => ({}))
    console.log("[migrate/notificaciones]", res.status, data)

    if (res.ok) return NextResponse.json({ ok: true, method: "rpc" })

    // Fallback: return SQL for manual execution
    return NextResponse.json({
      ok: false,
      sql,
      message: "Auto-create failed. Run the SQL manually in InsForge dashboard.",
    }, { status: 200 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
