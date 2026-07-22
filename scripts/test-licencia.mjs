// Test directo via REST API
const BASE = "https://4tgcwxut.us-east.insforge.app"
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NTEyNTR9.qH--ZxfpFdpHcDj7bis0WtZoSyUwo1_9A1kZupHihLE"

async function rpc(method, path, body, token) {
  const headers = {
    "Content-Type": "application/json",
    apikey: ANON,
    Authorization: `Bearer ${token || ANON}`,
    Prefer: "return=representation",
  }
  const url = `${BASE}${path}`
  console.log(`\n>>> ${method} ${url}`)
  if (body) console.log("body:", JSON.stringify(body))
  const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  console.log(`<<< ${r.status} ${r.statusText}`)
  let parsed
  try { parsed = JSON.parse(text) } catch { parsed = text }
  console.log("response:", JSON.stringify(parsed).slice(0, 800))
  return { status: r.status, data: parsed }
}

;(async () => {
  // 1. Sign in
  console.log("=== STEP 1: SIGN IN ===")
  const signin = await rpc("POST", "/api/auth/sessions", {
    email: "jhonkama300@gmail.com",
    password: "1l4hxfhc",
  })
  if (signin.status >= 400) {
    console.error("Login failed, status:", signin.status)
    return
  }
  // Try common shapes for token
  const token = signin.data?.access_token || signin.data?.token || signin.data?.session?.access_token || ANON
  console.log("\nToken (first 20 chars):", String(token).slice(0, 20))

  // 2. SELECT licencia_servidor
  console.log("\n=== STEP 2: SELECT licencia_servidor ===")
  const sel = await rpc("GET", "/api/database/records/licencia_servidor?limit=1", null, token)
  const licId = sel.data?.[0]?.id
  console.log("licId:", licId)
  console.log("Current row:", JSON.stringify(sel.data?.[0]).slice(0, 500))

  if (!licId) {
    console.error("No licencia id found")
    return
  }

  // 3. UPDATE - all the fields the user wants
  console.log("\n=== STEP 3: UPDATE licencia_servidor (full payload) ===")
  const payload = {
    motivo: "Pago del servicio del servidor",
    mensaje_bloqueo: "Mensaje de prueba",
    fecha_vencimiento: "2026-12-31",
    contacto_nombre: "Ingeniero Jhon Gonzalez",
    contacto_telefono: "3146041044",
    contacto_whatsapp: "3146041044",
    cuenta_bancolombia: "52381210588",
    cuenta_nequi: "3146041044",
    cuenta_daviplata: "3146041044",
    valor_mensual: 65000,
    referencia_pago: "REF-001-2026",
    updated_at: new Date().toISOString(),
  }
  const upd = await rpc("PATCH", `/api/database/records/licencia_servidor?id=eq.${licId}`, payload, token)

  console.log("\n=== STEP 4: SELECT again to verify persistence ===")
  await rpc("GET", "/api/database/records/licencia_servidor?limit=1", null, token)

  console.log("\n=== STEP 5: UPDATE estado=bloqueado ===")
  const upd2 = await rpc("PATCH", `/api/database/records/licencia_servidor?id=eq.${licId}`, { estado: "bloqueado", updated_at: new Date().toISOString() }, token)

  console.log("\n=== STEP 6: SELECT again ===")
  await rpc("GET", "/api/database/records/licencia_servidor?limit=1", null, token)

  console.log("\n=== STEP 7: RESTORE estado=activo + clear all fields ===")
  await rpc("PATCH", `/api/database/records/licencia_servidor?id=eq.${licId}`, {
    estado: "activo",
    motivo: "",
    mensaje_bloqueo: "",
    fecha_vencimiento: null,
    contacto_nombre: "",
    contacto_telefono: "",
    contacto_whatsapp: "",
    cuenta_bancolombia: "",
    cuenta_nequi: "",
    cuenta_daviplata: "",
    valor_mensual: 0,
    referencia_pago: "",
    updated_at: new Date().toISOString(),
  }, token)

  console.log("\n=== FINAL: SELECT again ===")
  await rpc("GET", "/api/database/records/licencia_servidor?limit=1", null, token)
})().catch(e => console.error("FATAL:", e))