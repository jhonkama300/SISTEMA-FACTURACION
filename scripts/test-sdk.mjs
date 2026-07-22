import { createClient } from "@insforge/sdk"

const client = createClient({
  baseUrl: "https://4tgcwxut.us-east.insforge.app",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NTEyNTR9.qH--ZxfpFdpHcDj7bis0WtZoSyUwo1_9A1kZupHihLE",
})

console.log("=== STEP 1: Login ===")
const { data: signin, error: signinErr } = await client.auth.signInWithPassword({
  email: "jhonkama300@gmail.com",
  password: "1l4hxfhc",
})
console.log("login error:", signinErr)
console.log("login user:", signin?.user?.id)
console.log("has session:", !!signin?.session)
const sessionToken = signin?.session?.accessToken ?? signin?.accessToken
console.log("session token len:", sessionToken?.length)

console.log("\n=== STEP 2: SELECT licencia_servidor ===")
const { data: lic, error: selErr } = await client.database.from("licencia_servidor").select().limit(1)
console.log("select error:", selErr)
console.log("rows:", lic?.length, "first id:", lic?.[0]?.id)
console.log("first motivo:", lic?.[0]?.motivo)
const licId = lic?.[0]?.id

if (!licId) {
  console.log("NO ROW FOUND - cannot continue")
  process.exit(1)
}

console.log("\n=== STEP 3: UPDATE licencia_servidor ===")
const { data: upd, error: updErr } = await client.database
  .from("licencia_servidor")
  .update({ motivo: "TEST FROM SDK " + new Date().toISOString() })
  .eq("id", licId)
  .select()
console.log("update error:", updErr ? JSON.stringify(updErr) : "(none)")
console.log("update rows:", upd?.length)
if (upd && upd.length > 0) {
  console.log("updated motivo:", upd[0]?.motivo)
}

console.log("\n=== STEP 4: SELECT again to verify ===")
const { data: lic2 } = await client.database.from("licencia_servidor").select().limit(1)
console.log("motivo after update:", lic2?.[0]?.motivo)

console.log("\n=== STEP 5: Toggle to bloqueado ===")
const { data: blk, error: blkErr } = await client.database
  .from("licencia_servidor")
  .update({ estado: "bloqueado" })
  .eq("id", licId)
  .select()
console.log("toggle error:", blkErr ? JSON.stringify(blkErr) : "(none)")
console.log("toggle rows:", blk?.length)
console.log("estado:", blk?.[0]?.estado)

console.log("\n=== STEP 6: Restore activo + clear ===")
await client.database
  .from("licencia_servidor")
  .update({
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
  })
  .eq("id", licId)
console.log("restored")