// Script para reproducir el bug: login como 1003380205 y intentar UPDATE licencia_servidor
const { createClient } = require("@insforge/sdk")

;(async () => {
  const client = createClient({
    baseUrl: "https://4tgcwxut.us-east.insforge.app",
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NTEyNTR9.qH--ZxfpFdpHcDj7bis0WtZoSyUwo1_9A1kZupHihLE",
  })

  console.log("=== STEP 1: Login ===")
  const { data: signin, error: signinErr } = await client.auth.signInWithPassword({
    email: "jhonkama300@gmail.com",
    password: "1l4hxfhc",
  })
  if (signinErr) {
    console.error("LOGIN ERROR:", JSON.stringify(signinErr, null, 2))
    return
  }
  console.log("LOGIN OK:", { userId: signin?.user?.id, email: signin?.user?.email })

  console.log("\n=== STEP 2: SELECT licencia_servidor ===")
  const { data: licRows, error: licErr } = await client.database
    .from("licencia_servidor")
    .select("*")
    .limit(1)
  if (licErr) {
    console.error("SELECT ERROR:", JSON.stringify(licErr, null, 2))
    return
  }
  console.log("SELECT OK. Rows:", licRows?.length)
  console.log("Current:", JSON.stringify(licRows?.[0], null, 2))
  const licId = licRows?.[0]?.id
  if (!licId) {
    console.error("No licencia id found")
    return
  }

  console.log("\n=== STEP 3: UPDATE licencia_servidor (test motivo) ===")
  const payload = {
    motivo: "Test desde script " + new Date().toISOString(),
    mensaje_bloqueo: "Mensaje de prueba",
    fecha_vencimiento: "2026-12-31",
    contacto_nombre: "Test Contacto",
    contacto_telefono: "+57 300 000 0000",
    contacto_whatsapp: "+57 300 000 0000",
    cuenta_bancolombia: "1234567890",
    cuenta_nequi: "0987654321",
    cuenta_daviplata: "1112223334",
    valor_mensual: 65000,
    referencia_pago: "TEST-001",
    updated_at: new Date().toISOString(),
  }
  const { data: updRows, error: updErr } = await client.database
    .from("licencia_servidor")
    .update(payload)
    .eq("id", licId)
    .select()
  console.log("UPDATE error:", updErr ? JSON.stringify(updErr, null, 2) : "(none)")
  console.log("UPDATE rows returned:", updRows?.length)
  if (updRows && updRows.length > 0) {
    console.log("Updated row:", JSON.stringify(updRows[0], null, 2))
  }

  console.log("\n=== STEP 4: SELECT again to confirm persistence ===")
  const { data: lic2 } = await client.database
    .from("licencia_servidor")
    .select("*")
    .limit(1)
  console.log("After update:", JSON.stringify(lic2?.[0], null, 2))

  console.log("\n=== STEP 5: UPDATE estado=bloqueado ===")
  const { data: upd2, error: upd2Err } = await client.database
    .from("licencia_servidor")
    .update({ estado: "bloqueado", updated_at: new Date().toISOString() })
    .eq("id", licId)
    .select()
  console.log("UPDATE estado error:", upd2Err ? JSON.stringify(upd2Err, null, 2) : "(none)")
  console.log("UPDATE estado rows:", upd2?.length)
  console.log("Estado final:", upd2?.[0]?.estado)

  console.log("\n=== STEP 6: Restore to activo ===")
  const { data: upd3, error: upd3Err } = await client.database
    .from("licencia_servidor")
    .update({ estado: "activo", updated_at: new Date().toISOString() })
    .eq("id", licId)
    .select()
  console.log("Restore error:", upd3Err ? JSON.stringify(upd3Err, null, 2) : "(none)")
  console.log("Restore rows:", upd3?.length)
})().catch((e) => {
  console.error("FATAL:", e)
})