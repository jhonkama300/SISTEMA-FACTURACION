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
        link TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS link TEXT;
      CREATE INDEX IF NOT EXISTS idx_notificaciones_leida ON notificaciones(leida);
      CREATE INDEX IF NOT EXISTS idx_notificaciones_created_at ON notificaciones(created_at DESC);
    `

    // InsForge does not guarantee a built-in SQL exec RPC. First, just check if the table exists.
    const existsRes = await fetch(`${insforgeUrl}/api/database/records/notificaciones?select=id&limit=1`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    })

    if (existsRes.ok) {
      return NextResponse.json({ ok: true, method: "exists" })
    }

    // Table missing (or access blocked). Return SQL for manual execution.
    const details = await existsRes.json().catch(() => ({}))
    return NextResponse.json(
      {
        ok: false,
        sql,
        details,
        message:
          "No se pudo verificar/crear la tabla automáticamente. Ejecuta este SQL manualmente (o vía InsForge CLI) en tu proyecto.",
      },
      { status: 200 }
    )
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
