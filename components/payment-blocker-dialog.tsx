"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { usePaymentEnforcement } from "@/contexts/payment-enforcement-context"
import { useAuth } from "@/contexts/auth-context"
import { isSuperUser } from "@/lib/super-user"
import {
  AlertTriangle,
  Copy,
  CheckCircle2,
  Phone,
  MessageCircle,
  Building2,
  Smartphone,
  CalendarClock,
} from "lucide-react"
import { toast } from "sonner"

function formatCOP(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0)
}

function formatDate(value: string | null): string {
  if (!value) return ""
  try {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return value
    return d.toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })
  } catch {
    return value
  }
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = React.useState(false)
  if (!value) return null
  return (
    <button
      type="button"
      onClick={() => {
        try {
          void navigator.clipboard.writeText(value)
          setCopied(true)
          toast.success(`${label} copiado`)
          window.setTimeout(() => setCopied(false), 1500)
        } catch {
          toast.error("No se pudo copiar")
        }
      }}
      className="ml-2 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label={`Copiar ${label}`}
    >
      {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

function PaymentLine({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  if (!value) return null
  return (
    <div className="flex items-start gap-3 rounded-lg border bg-card px-4 py-3 text-left">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="flex items-center font-mono text-sm font-medium break-all">
          <span>{value}</span>
          <CopyButton value={value} label={label} />
        </div>
      </div>
    </div>
  )
}

export function PaymentBlockerDialog() {
  const { isBlocked, licencia, loading } = usePaymentEnforcement()
  const { user } = useAuth()

  // El modal bloquea a TODOS los usuarios autenticados EXCEPTO al super user
  // (1003380205), quien necesita poder acceder al panel admin para gestionar
  // el pago y reactivar la licencia.
  const notSuperUser = !!user && !isSuperUser(user.identificacion)

  const whatsappDigits = (licencia.contacto_whatsapp || licencia.contacto_telefono || "").replace(/\D/g, "")
  const whatsappLink = whatsappDigits
    ? `https://wa.me/${whatsappDigits}${licencia.referencia_pago ? `?text=${encodeURIComponent(`Hola, acabo de realizar el pago del servidor. Referencia: ${licencia.referencia_pago}`)}` : ""}`
    : ""
  const telLink = licencia.contacto_telefono ? `tel:${licencia.contacto_telefono.replace(/\s/g, "")}` : ""

  const showPhoneAction = Boolean(telLink)
  const showWhatsappAction = Boolean(whatsappLink)

  // Abierto solo si: cargó, la licencia está bloqueada, y el usuario actual
  // NO es el super user.
  const isOpen = !loading && isBlocked && notSuperUser

  return (
    <Dialog
      open={isOpen}
      // Bloquea cualquier intento de cerrar (Esc, click afuera, etc.)
      onOpenChange={(next) => {
        if (!next) return
      }}
    >
      <DialogContent
        showCloseButton={false}
        // Impide cerrar con Escape.
        onEscapeKeyDown={(event) => {
          event.preventDefault()
          event.stopPropagation()
        }}
        // Impide cerrar haciendo click fuera del cuadro.
        onPointerDownOutside={(event) => {
          event.preventDefault()
          event.stopPropagation()
        }}
        onInteractOutside={(event) => {
          event.preventDefault()
          event.stopPropagation()
        }}
        // Evita cerrar al perder foco / automations.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
        }}
        className="z-[100] max-h-[95vh] w-[calc(100%-2rem)] gap-0 overflow-hidden border-amber-500/40 bg-gradient-to-b from-background to-amber-50/40 p-0 sm:max-w-lg dark:to-amber-950/20"
      >
        <div className="flex flex-col">
          {/* Header con ícono */}
          <div className="flex flex-col items-center gap-3 border-b bg-amber-100/60 px-6 py-6 text-center dark:bg-amber-950/40">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 ring-4 ring-amber-500/10 dark:text-amber-400">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <DialogHeader className="items-center text-center">
              <DialogTitle className="text-xl text-amber-700 dark:text-amber-300">
                Servicio Suspendido por Falta de Pago
              </DialogTitle>
              <DialogDescription className="text-center text-sm text-amber-900/70 dark:text-amber-200/70">
                {licencia.motivo ||
                  "El servidor y la base de datos no se pueden seguir manteniendo hasta que se regularice el pago."}
              </DialogDescription>
            </DialogHeader>
          </div>

          {/* Mensaje personalizado */}
          {licencia.mensaje_bloqueo ? (
            <div className="border-b px-6 py-4 text-sm text-muted-foreground">
              {licencia.mensaje_bloqueo}
            </div>
          ) : null}

          {/* Detalle de pago */}
          <div className="space-y-4 px-6 py-5">
            {(licencia.valor_mensual > 0 || licencia.fecha_vencimiento) && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {licencia.valor_mensual > 0 ? (
                  <div className="rounded-lg border bg-muted/40 px-3 py-2">
                    <div className="text-xs uppercase tracking-wide text-muted-foreground">Valor mensual</div>
                    <div className="text-base font-semibold">{formatCOP(licencia.valor_mensual)}</div>
                  </div>
                ) : null}
                {licencia.fecha_vencimiento ? (
                  <div className="rounded-lg border bg-muted/40 px-3 py-2">
                    <div className="flex items-center gap-1 text-xs uppercase tracking-wide text-muted-foreground">
                      <CalendarClock className="h-3 w-3" />
                      Vencía el
                    </div>
                    <div className="text-base font-semibold">{formatDate(licencia.fecha_vencimiento)}</div>
                  </div>
                ) : null}
              </div>
            )}

            {/* Cuentas de pago */}
            {(licencia.cuenta_bancolombia ||
              licencia.cuenta_nequi ||
              licencia.cuenta_daviplata ||
              licencia.referencia_pago) && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cuentas para pagar
                </div>
                <PaymentLine
                  icon={<Building2 className="h-4 w-4" />}
                  label="Bancolombia"
                  value={licencia.cuenta_bancolombia}
                />
                <PaymentLine
                  icon={<Smartphone className="h-4 w-4" />}
                  label="Nequi"
                  value={licencia.cuenta_nequi}
                />
                <PaymentLine
                  icon={<Smartphone className="h-4 w-4" />}
                  label="Daviplata"
                  value={licencia.cuenta_daviplata}
                />
                {licencia.referencia_pago ? (
                  <div className="rounded-lg border border-dashed bg-muted/30 px-4 py-3 text-sm">
                    <span className="font-semibold">Referencia de pago: </span>
                    <span className="font-mono">{licencia.referencia_pago}</span>
                    <CopyButton value={licencia.referencia_pago} label="Referencia" />
                  </div>
                ) : null}
              </div>
            )}

            {/* Contacto */}
            {(licencia.contacto_nombre ||
              licencia.contacto_telefono ||
              licencia.contacto_whatsapp) && (
              <div className="rounded-lg border bg-card px-4 py-3 text-sm">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">
                  Contacto para soporte / pago
                </div>
                <div className="font-medium">{licencia.contacto_nombre}</div>
                <div className="mt-1 flex flex-col gap-1 text-muted-foreground">
                  {licencia.contacto_telefono ? (
                    <a
                      href={telLink}
                      className="inline-flex items-center gap-2 hover:text-foreground"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {licencia.contacto_telefono}
                    </a>
                  ) : null}
                </div>
              </div>
            )}

            <p className="text-center text-xs text-muted-foreground">
              Una vez confirmado el pago, el acceso se restablece automáticamente.
            </p>
          </div>

          {/* Acciones - solo contacto, ningún botón de cerrar */}
          {(showPhoneAction || showWhatsappAction) && (
            <div className="flex flex-col gap-2 border-t bg-muted/30 px-6 py-4 sm:flex-row">
              {showWhatsappAction ? (
                <Button asChild className="flex-1 bg-emerald-600 hover:bg-emerald-700">
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="mr-2 h-4 w-4" />
                    Avisar pago por WhatsApp
                  </a>
                </Button>
              ) : null}
              {showPhoneAction ? (
                <Button asChild variant="outline" className="flex-1">
                  <a href={telLink}>
                    <Phone className="mr-2 h-4 w-4" />
                    Llamar
                  </a>
                </Button>
              ) : null}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}