"use client"

import React from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { useAuth } from "@/contexts/auth-context"
import { usePaymentEnforcement } from "@/contexts/payment-enforcement-context"
import { isSuperUser } from "@/lib/super-user"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Shield, ShieldCheck, ShieldOff, AlertTriangle, Save, Loader2, Building2, Smartphone, Phone, CalendarClock, Banknote } from "lucide-react"
import { toast } from "sonner"

function formatCOP(value: number): string {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(
    Number.isFinite(value) ? value : 0
  )
}

const EMPTY_FORM = {
  estado: "activo" as "activo" | "bloqueado",
  motivo: "",
  mensaje_bloqueo: "",
  fecha_vencimiento: "",
  contacto_nombre: "",
  contacto_telefono: "",
  contacto_whatsapp: "",
  cuenta_bancolombia: "",
  cuenta_nequi: "",
  cuenta_daviplata: "",
  valor_mensual: "",
  referencia_pago: "",
}

function licenciaToForm(lic: ReturnType<typeof usePaymentEnforcement>["licencia"]) {
  return {
    estado: lic.estado,
    motivo: lic.motivo,
    mensaje_bloqueo: lic.mensaje_bloqueo,
    fecha_vencimiento: lic.fecha_vencimiento ? lic.fecha_vencimiento.slice(0, 10) : "",
    contacto_nombre: lic.contacto_nombre,
    contacto_telefono: lic.contacto_telefono,
    contacto_whatsapp: lic.contacto_whatsapp,
    cuenta_bancolombia: lic.cuenta_bancolombia,
    cuenta_nequi: lic.cuenta_nequi,
    cuenta_daviplata: lic.cuenta_daviplata,
    valor_mensual: String(lic.valor_mensual || ""),
    referencia_pago: lic.referencia_pago,
  }
}

export default function AdminLicenciaPage() {
  const { user, loading: authLoading } = useAuth()
  const { licencia, loading, isBlocked, updateLicencia, refetch } = usePaymentEnforcement()

  const currentIsSuperUser = isSuperUser(user?.identificacion)

  const [form, setForm] = React.useState(EMPTY_FORM)
  const [hydrated, setHydrated] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [pendingEstado, setPendingEstado] = React.useState<"activo" | "bloqueado" | null>(null)

  // Hidrata el form UNA sola vez, cuando llega el primer load real desde la BD.
  // NO se vuelve a sincronizar en cada update de realtime, para no pisar lo que
  // el usuario está escribiendo.
  React.useEffect(() => {
    if (hydrated) return
    if (loading) return
    setForm(licenciaToForm(licencia))
    setHydrated(true)
  }, [hydrated, loading, licencia])

  if (authLoading) return null
  if (!currentIsSuperUser) {
    return (
      <ProtectedRoute>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>Acceso restringido</CardTitle>
              <CardDescription>
                Esta sección es exclusiva del super usuario del sistema y no está disponible para tu cuenta.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </ProtectedRoute>
    )
  }

  const handleField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleReload = async () => {
    setHydrated(false)
    try {
      await refetch()
    } finally {
      // Vuelve a setear hydrated desde el effect usando los datos recién traídos.
      // Pero como el effect ya tiene `hydrated === true`, forzamos manualmente.
    }
    // Pequeño truco: aplicamos el form manualmente desde la licencia actual.
    setForm(licenciaToForm(licencia))
    setHydrated(true)
    toast.success("Datos recargados desde el servidor")
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        motivo: form.motivo.trim(),
        mensaje_bloqueo: form.mensaje_bloqueo.trim(),
        fecha_vencimiento: form.fecha_vencimiento || null,
        contacto_nombre: form.contacto_nombre.trim(),
        contacto_telefono: form.contacto_telefono.trim(),
        contacto_whatsapp: form.contacto_whatsapp.trim(),
        cuenta_bancolombia: form.cuenta_bancolombia.trim(),
        cuenta_nequi: form.cuenta_nequi.trim(),
        cuenta_daviplata: form.cuenta_daviplata.trim(),
        valor_mensual: Number(form.valor_mensual.replace(/[^\d.-]/g, "")) || 0,
        referencia_pago: form.referencia_pago.trim(),
      }

      const { ok, error } = await updateLicencia(payload)
      if (!ok) {
        toast.error(error || "No se pudo guardar la licencia")
        return
      }
      toast.success("Información de pago guardada")
    } catch {
      toast.error("Error inesperado al guardar")
    } finally {
      setSaving(false)
    }
  }

  const requestToggleEstado = (next: "activo" | "bloqueado") => {
    if (next === form.estado) return
    setPendingEstado(next)
    setConfirmOpen(true)
  }

  const confirmToggleEstado = async () => {
    if (!pendingEstado) return
    setSaving(true)
    try {
      const { ok, error } = await updateLicencia({ estado: pendingEstado })
      if (!ok) {
        toast.error(error || "No se pudo cambiar el estado")
        return
      }
      // Actualizamos el form local inmediatamente para que el switch refleje
      // el nuevo estado sin depender del realtime.
      setForm((prev) => ({ ...prev, estado: pendingEstado }))
      toast.success(pendingEstado === "bloqueado" ? "Acceso bloqueado" : "Acceso reactivado")
    } catch {
      toast.error("Error inesperado al cambiar el estado")
    } finally {
      setSaving(false)
      setConfirmOpen(false)
      setPendingEstado(null)
    }
  }

  const dirty =
    form.motivo !== licencia.motivo ||
    form.mensaje_bloqueo !== licencia.mensaje_bloqueo ||
    form.fecha_vencimiento !== (licencia.fecha_vencimiento ? licencia.fecha_vencimiento.slice(0, 10) : "") ||
    form.contacto_nombre !== licencia.contacto_nombre ||
    form.contacto_telefono !== licencia.contacto_telefono ||
    form.contacto_whatsapp !== licencia.contacto_whatsapp ||
    form.cuenta_bancolombia !== licencia.cuenta_bancolombia ||
    form.cuenta_nequi !== licencia.cuenta_nequi ||
    form.cuenta_daviplata !== licencia.cuenta_daviplata ||
    form.referencia_pago !== licencia.referencia_pago ||
    Number(form.valor_mensual.replace(/[^\d.-]/g, "") || 0) !== Number(licencia.valor_mensual || 0)

  return (
    <ProtectedRoute>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Licencia del Servidor</h1>
          <p className="text-sm text-muted-foreground">
            Controla el estado de pago del servidor. Cuando está bloqueado, todos los usuarios ven un modal obligatorio al iniciar sesión en el sistema.
          </p>
        </div>

        <Alert className={isBlocked ? "border-amber-500/50 bg-amber-50/60 dark:bg-amber-950/20" : "border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20"}>
          {isBlocked ? <ShieldOff className="h-4 w-4 text-amber-600" /> : <ShieldCheck className="h-4 w-4 text-emerald-600" />}
          <AlertTitle>{isBlocked ? "Acceso actualmente BLOQUEADO" : "Acceso actualmente ACTIVO"}</AlertTitle>
          <AlertDescription>
            {isBlocked
              ? "Todos los usuarios autenticados ven el modal de pago en este momento. Los cambios se aplican en vivo gracias a realtime."
              : "Los usuarios pueden usar el sistema con normalidad. Si activas el bloqueo, el modal aparecerá al instante."}
          </AlertDescription>
        </Alert>

        {/* Estado */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Estado del servicio
            </CardTitle>
            <CardDescription>Activa o desactiva el bloqueo del sistema.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-lg border p-4">
              <div>
                <div className="text-sm font-medium">
                  {form.estado === "bloqueado" ? "Bloqueado" : "Activo"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {form.estado === "bloqueado"
                    ? "El modal inbloqueable está visible para todos."
                    : "El sistema funciona con normalidad."}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {form.estado === "bloqueado" ? "Activar servicio" : "Bloquear servicio"}
                </span>
                <Switch
                  checked={form.estado === "bloqueado"}
                  onCheckedChange={(checked) => requestToggleEstado(checked ? "bloqueado" : "activo")}
                  disabled={saving}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Información de pago */}
        <Card>
          <CardHeader>
            <CardTitle>Información que verá el cliente</CardTitle>
            <CardDescription>
              Estos campos aparecen dentro del modal obligatorio. El cliente no puede cerrarlo hasta que se reactive el servicio.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="motivo" className="flex items-center gap-2">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Motivo (encabezado)
                </Label>
                <Input
                  id="motivo"
                  placeholder="Ej: Pago del servidor pendiente desde mayo"
                  value={form.motivo}
                  onChange={(e) => handleField("motivo", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="valor" className="flex items-center gap-2">
                  <Banknote className="h-3.5 w-3.5" />
                  Valor mensual (COP)
                </Label>
                <Input
                  id="valor"
                  type="number"
                  min="0"
                  step="1000"
                  placeholder="Ej: 150000"
                  value={form.valor_mensual}
                  onChange={(e) => handleField("valor_mensual", e.target.value)}
                />
                {Number(form.valor_mensual.replace(/[^\d.-]/g, "") || 0) > 0 ? (
                  <p className="text-xs text-muted-foreground">{formatCOP(Number(form.valor_mensual.replace(/[^\d.-]/g, "")))}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mensaje">Mensaje personalizado (opcional)</Label>
              <Textarea
                id="mensaje"
                rows={3}
                placeholder="Mensaje adicional que verá el cliente en el modal…"
                value={form.mensaje_bloqueo}
                onChange={(e) => handleField("mensaje_bloqueo", e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="vencimiento" className="flex items-center gap-2">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Fecha de vencimiento
                </Label>
                <Input
                  id="vencimiento"
                  type="date"
                  value={form.fecha_vencimiento}
                  onChange={(e) => handleField("fecha_vencimiento", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="referencia">Referencia de pago</Label>
                <Input
                  id="referencia"
                  placeholder="Ej: REF-001-2026"
                  value={form.referencia_pago}
                  onChange={(e) => handleField("referencia_pago", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5" />
                Cuentas para recibir el pago
              </Label>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="bancolombia" className="text-xs">Bancolombia</Label>
                  <Input
                    id="bancolombia"
                    placeholder="Cuenta / número"
                    value={form.cuenta_bancolombia}
                    onChange={(e) => handleField("cuenta_bancolombia", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nequi" className="text-xs">Nequi</Label>
                  <Input
                    id="nequi"
                    placeholder="Número"
                    value={form.cuenta_nequi}
                    onChange={(e) => handleField("cuenta_nequi", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="daviplata" className="text-xs">Daviplata</Label>
                  <Input
                    id="daviplata"
                    placeholder="Número"
                    value={form.cuenta_daviplata}
                    onChange={(e) => handleField("cuenta_daviplata", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5" />
                Datos de contacto
              </Label>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="cnombre" className="text-xs">Nombre</Label>
                  <Input
                    id="cnombre"
                    placeholder="Tu nombre / empresa"
                    value={form.contacto_nombre}
                    onChange={(e) => handleField("contacto_nombre", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ctelefono" className="text-xs">Teléfono</Label>
                  <Input
                    id="ctelefono"
                    placeholder="+57 300 000 0000"
                    value={form.contacto_telefono}
                    onChange={(e) => handleField("contacto_telefono", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cwhatsapp" className="text-xs">WhatsApp</Label>
                  <Input
                    id="cwhatsapp"
                    placeholder="+57 300 000 0000"
                    value={form.contacto_whatsapp}
                    onChange={(e) => handleField("contacto_whatsapp", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="ghost"
                disabled={saving}
                onClick={handleReload}
              >
                Recargar desde servidor
              </Button>
              <Button
                variant="outline"
                disabled={saving || !dirty}
                onClick={() => setForm(licenciaToForm(licencia))}
              >
                Descartar cambios
              </Button>
              <Button onClick={handleSave} disabled={saving || !dirty}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Guardar información
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Confirmación de cambio de estado */}
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pendingEstado === "bloqueado" ? "¿Bloquear el acceso a todos los usuarios?" : "¿Reactivar el acceso al sistema?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {pendingEstado === "bloqueado" ? (
                  <>
                    A partir de este momento, <strong>todos los usuarios</strong> verán un modal obligatorio con la información de pago.
                    No podrán cerrar el modal ni usar el sistema hasta que reactives el servicio.
                  </>
                ) : (
                  <>
                    Los usuarios podrán volver a usar el sistema con normalidad y el modal desaparecerá automáticamente.
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={confirmToggleEstado} disabled={saving}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Confirmar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}