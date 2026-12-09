"use client"

import { notif } from "@/lib/notifications"
import React, { useState, useEffect, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Truck,
  Search,
  CheckCircle2,
  MapPin,
  Phone,
  Package,
  X,
  Calendar,
  Clock,
  Eye,
  User,
  DollarSign,
  AlertCircle,
  Zap,
  TrendingUp,
  ArrowRight,
  ChevronRight,
  MessageSquareText,
  Navigation,
  Ban,
  Loader2,
  RotateCcw,
} from "lucide-react"
import { getBackend, nowISO, getNextConsecutivo, selectAll } from "@/lib/backend"
import { isSuperUser } from "@/lib/super-user"
import { useAuth } from "@/contexts/auth-context"
import { ProtectedRoute } from "@/components/protected-route"
import { useToast } from "@/hooks/use-toast"
import { useRealtimeData } from "@/hooks/use-realtime-data"

interface Entrega {
  id: string
  consecutivo: string
  ventaId: string
  clienteId: string
  clienteNombre: string
  clientePoblacion: string
  clienteDireccion: string
  clienteTelefono: string
  clienteNegocio: string
  productos: {
    nombre: string
    codigo: string
    cantidad: number
    precioUnitario: number
    cantidadDevuelta?: number
  }[]
  total: number
  totalDevuelto?: number
  estado: "Pendiente" | "Entregada" | "Anulada" | "Devuelta"
  fechaCreacion: any
  fechaEntrega?: any
  horaEntrega?: string
  fechaCancelacion?: any
  distribuidorId: string
  distribuidorNombre: string
  descripcion?: string
  motivoCancelacion?: string
  devoluciones?: { consecutivo: string; estado: string; total: number }[]
  noFactura?: string
  vendedor?: string
}

const formatHora12h = (hora?: string) => {
  if (!hora) return ""

  const normalizedHora = hora.trim()
  const match = normalizedHora.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)

  if (match) {
    const [, hours, minutes, seconds] = match
    const date = new Date()
    date.setHours(Number(hours), Number(minutes), Number(seconds || 0), 0)
    return date.toLocaleTimeString("es-CO", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  }

  const parsed = new Date(`1970-01-01T${normalizedHora}`)
  if (Number.isNaN(parsed.getTime())) return normalizedHora

  return parsed.toLocaleTimeString("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
}

function EstadoBadge({ estado }: { estado: string }) {
  if (estado === "Entregada") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
        <CheckCircle2 className="h-3 w-3" />
        Entregada
      </span>
    )
  }
  if (estado === "Anulada") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-800">
        <X className="h-3 w-3" />
        Anulada
      </span>
    )
  }
  if (estado === "Devuelta") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
        <RotateCcw className="h-3 w-3" />
        Devuelta
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
      <Zap className="h-3 w-3" />
      Pendiente
    </span>
  )
}

function DevolucionBadge({ estado }: { estado: string }) {
  if (estado === "Aprobada") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
        <RotateCcw className="h-3 w-3" />
        Dev. Aprobada
      </span>
    )
  }
  if (estado === "Rechazada") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-800">
        <RotateCcw className="h-3 w-3" />
        Dev. Rechazada
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
      <RotateCcw className="h-3 w-3" />
      Dev. Pendiente
    </span>
  )
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string
  value: number
  icon: React.ElementType
  color: "blue" | "amber" | "emerald" | "slate"
}) {
  const colors = {
    blue: "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400",
    amber: "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400",
    emerald: "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400",
    slate: "bg-muted border-border text-muted-foreground",
  }
  const valueColors = {
    blue: "text-blue-700 dark:text-blue-300",
    amber: "text-amber-700 dark:text-amber-300",
    emerald: "text-emerald-700 dark:text-emerald-300",
    slate: "text-foreground",
  }

  return (
    <div className={`flex items-center gap-4 rounded-xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${colors[color]}`}>
      <div className={`rounded-lg p-2.5 bg-white/60 dark:bg-white/10`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xs font-medium opacity-75 uppercase tracking-wide">{label}</p>
        <p className={`text-2xl font-bold mt-0.5 ${valueColors[color]}`}>{value}</p>
      </div>
    </div>
  )
}

function EntregaRow({
  entrega,
  onVerDetalle,
}: {
  entrega: Entrega
  onVerDetalle: (e: Entrega) => void
}) {
  const fechaSource = entrega.estado === "Entregada" ? entrega.fechaEntrega : entrega.fechaCreacion
  const fecha =
    (fechaSource instanceof Date
      ? fechaSource.toLocaleDateString("es-CO")
      : typeof fechaSource === "string"
        ? (() => {
            const parsed = new Date(fechaSource)
            return Number.isNaN(parsed.getTime()) ? "-" : parsed.toLocaleDateString("es-CO")
          })()
        : fechaSource?.toDate?.()?.toLocaleDateString?.("es-CO")) ||
    (fechaSource?.seconds
      ? new Date(fechaSource.seconds * 1000).toLocaleDateString("es-CO")
      : "-")

  return (
    <div
      className="group flex items-center gap-0 border-b border-border last:border-0 hover:bg-muted/40 dark:hover:bg-muted/20 transition-colors duration-150 cursor-pointer"
      onClick={() => onVerDetalle(entrega)}
    >
      {/* ID / Consecutivo */}
      <div className="w-36 flex-shrink-0 px-4 py-3.5">
        <p className="text-xs font-semibold font-mono text-foreground">{entrega.consecutivo || entrega.id.slice(0, 10)}</p>
        <p className="text-[10px] text-muted-foreground truncate mt-0.5">{entrega.noFactura || entrega.id.slice(0, 8)}</p>
      </div>

      {/* Cliente */}
      <div className="flex-1 min-w-0 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground truncate">{entrega.clienteNombre}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
              <Phone className="h-3 w-3 flex-shrink-0" />
              <span className="truncate">{entrega.clienteTelefono}</span>
            </p>
          </div>
          {entrega.descripcion && (
            <div className="flex-shrink-0 relative group/note" title="Esta entrega tiene novedades">
              <MessageSquareText className="h-4 w-4 text-blue-500 dark:text-blue-400" />
              <div className="absolute right-0 top-full mt-1 hidden group-hover/note:block bg-foreground text-background text-xs p-2 rounded shadow-lg z-50 max-w-xs whitespace-normal">
                {entrega.descripcion}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Direccion */}
      <div className="w-52 flex-shrink-0 px-4 py-3.5 hidden lg:block">
        <p className="text-xs text-foreground truncate" title={entrega.clienteDireccion}>{entrega.clienteDireccion}</p>
        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
          <MapPin className="h-3 w-3 flex-shrink-0" />
          <span className="truncate">{entrega.clientePoblacion}</span>
        </p>
      </div>

      {/* Distribuidor */}
      <div className="w-44 flex-shrink-0 px-4 py-3.5 hidden md:block">
        {entrega.distribuidorNombre && entrega.distribuidorNombre !== "No asignado" ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800">
            <User className="h-3 w-3 flex-shrink-0" />
            <span className="truncate max-w-[100px]">{entrega.distribuidorNombre}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
            <AlertCircle className="h-3 w-3 flex-shrink-0" />
            Sin asignar
          </span>
        )}
      </div>

      {/* Vendedor */}
      <div className="w-36 flex-shrink-0 px-4 py-3.5 hidden lg:block">
        {entrega.vendedor ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800">
            <span className="truncate max-w-[100px]">{entrega.vendedor}</span>
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </div>

      {/* Fecha */}
      <div className="w-32 flex-shrink-0 px-4 py-3.5 hidden sm:block">
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Calendar className="h-3 w-3 flex-shrink-0" />
          <span>{fecha}</span>
        </p>
        {entrega.horaEntrega && (
          <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-1">
            <Clock className="h-3 w-3 flex-shrink-0" />
            <span>{formatHora12h(entrega.horaEntrega)}</span>
          </p>
        )}
      </div>

      {/* Total */}
      <div className="w-32 flex-shrink-0 px-4 py-3.5 text-right hidden sm:block">
        {entrega.totalDevuelto ? (
          <div>
            <p className="text-xs text-muted-foreground line-through">${entrega.total.toLocaleString()}</p>
            <p className="text-sm font-bold text-foreground">${(entrega.total - entrega.totalDevuelto).toLocaleString()}</p>
          </div>
        ) : (
          <p className="text-sm font-bold text-foreground">
            ${entrega.total.toLocaleString()}
          </p>
        )}
      </div>

      {/* Estado */}
      <div className="w-32 flex-shrink-0 px-4 py-3.5 space-y-1">
        <EstadoBadge estado={entrega.estado} />
        {entrega.devoluciones?.map((dev, i) => (
          <DevolucionBadge key={i} estado={dev.estado} />
        ))}
      </div>

      {/* Acción */}
      <div className="w-16 flex-shrink-0 px-4 py-3.5 flex items-center justify-end">
        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all duration-150" />
      </div>
    </div>
  )
}

/* ================================================================
   Vista de tarjetas para el Distribuidor
   ================================================================ */

function DistribuidorEntregaCard({
  entrega,
  onMarcarEntregada,
  onCancelar,
  onVerDetalle,
  onCrearDevolucion,
  onDevolverEntrega,
}: {
  entrega: Entrega
  onMarcarEntregada: (e: Entrega) => void
  onCancelar: (e: Entrega) => void
  onVerDetalle: (e: Entrega) => void
  onCrearDevolucion: (e: Entrega) => void
  onDevolverEntrega: (e: Entrega) => void
}) {
  const fechaSource = entrega.estado === "Entregada" ? entrega.fechaEntrega : entrega.fechaCreacion
  const fecha =
    (fechaSource instanceof Date
      ? fechaSource.toLocaleDateString("es-CO")
      : typeof fechaSource === "string"
        ? (() => {
            const parsed = new Date(fechaSource)
            return Number.isNaN(parsed.getTime()) ? "-" : parsed.toLocaleDateString("es-CO")
          })()
        : fechaSource?.toDate?.()?.toLocaleDateString?.("es-CO")) ||
    (fechaSource?.seconds
      ? new Date(fechaSource.seconds * 1000).toLocaleDateString("es-CO")
      : "-")

  const isPendiente = entrega.estado === "Pendiente"
  const [showProductosModal, setShowProductosModal] = useState(false)

  return (
    <div className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
      isPendiente
        ? "border-amber-200 dark:border-amber-800 bg-card shadow-sm hover:shadow-md"
        : entrega.estado === "Entregada"
        ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 opacity-80"
        : entrega.estado === "Devuelta"
        ? "border-purple-200 dark:border-purple-800 bg-purple-50/50 dark:bg-purple-950/20 opacity-80"
        : "border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20 opacity-70"
    }`}>
      {/* Barra de estado superior */}
      <div className={`h-1.5 w-full ${
        isPendiente ? "bg-amber-400" : entrega.estado === "Entregada" ? "bg-emerald-500" : entrega.estado === "Devuelta" ? "bg-purple-500" : "bg-red-500"
      }`} />

      <div className="p-4 space-y-3">
        {/* Cabecera: Estado + Total + Consecutivo */}
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <EstadoBadge estado={entrega.estado} />
            {entrega.devoluciones?.map((dev, i) => (
              <DevolucionBadge key={i} estado={dev.estado} />
            ))}
            <p className="text-[11px] font-mono font-semibold text-muted-foreground">{entrega.consecutivo}</p>
          </div>
          <div className="text-right">
            {entrega.totalDevuelto ? (
              <div>
                <p className="text-xs text-muted-foreground line-through">${entrega.total.toLocaleString()}</p>
                <p className="text-lg font-bold text-foreground">${(entrega.total - entrega.totalDevuelto).toLocaleString()}</p>
              </div>
            ) : (
              <p className="text-lg font-bold text-foreground">${entrega.total.toLocaleString()}</p>
            )}
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{fecha}</p>
          </div>
        </div>

        {/* Info Cliente */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-950/50">
              <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-foreground truncate">{entrega.clienteNombre}</p>
              {entrega.clienteNegocio && (
                <p className="text-xs text-muted-foreground truncate">{entrega.clienteNegocio}</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 flex-shrink-0">
              <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-foreground leading-snug">{entrega.clienteDireccion}</p>
              <p className="text-xs text-muted-foreground">{entrega.clientePoblacion}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 flex-shrink-0">
              <Phone className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
            </div>
            <a href={`tel:${entrega.clienteTelefono}`} className="text-xs font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2">
              {entrega.clienteTelefono}
            </a>
          </div>
          {entrega.vendedor && (
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-sky-100 dark:bg-sky-950/50 flex-shrink-0">
                <User className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              </div>
              <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
                Vendedor: {entrega.vendedor}
              </span>
            </div>
          )}
        </div>

        {/* Productos resumen */}
        <div className="bg-muted/50 dark:bg-muted/20 rounded-lg px-3 py-2 border border-border">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
              {entrega.productos.length} {entrega.productos.length === 1 ? "producto" : "productos"}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setShowProductosModal(true)
              }}
              className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <Eye className="h-3 w-3" />
              Ver todos
            </button>
          </div>
          <div className="space-y-0.5">
            {entrega.productos.slice(0, 3).map((p, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <span className="text-xs text-foreground truncate">
                  <span className="font-semibold">{p.cantidad - (p.cantidadDevuelta || 0)}x</span>{" "}
                  <span>{p.nombre}</span>
                  {p.codigo && <span className="text-muted-foreground text-[10px] ml-1">({p.codigo})</span>}
                </span>
                {p.cantidadDevuelta ? (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-700 shrink-0">
                    <RotateCcw className="h-2.5 w-2.5" />
                    Dev. {p.cantidadDevuelta}
                  </span>
                ) : null}
              </div>
            ))}
            {entrega.productos.length > 3 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setShowProductosModal(true)
                }}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline italic"
              >
                +{entrega.productos.length - 3} mas... (ver todos)
              </button>
            )}
          </div>
        </div>

        {/* Novedades si existen */}
        {entrega.descripcion && (
          <div className="bg-blue-50 dark:bg-blue-950/20 rounded-lg px-3 py-2 border border-blue-200 dark:border-blue-800">
            <p className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide flex items-center gap-1 mb-0.5">
              <MessageSquareText className="h-3 w-3" /> Novedades
            </p>
            <p className="text-xs text-blue-800 dark:text-blue-300">{entrega.descripcion}</p>
          </div>
        )}

        {/* Motivo cancelacion */}
        {entrega.estado === "Anulada" && entrega.motivoCancelacion && (
          <div className="bg-red-50 dark:bg-red-950/20 rounded-lg px-3 py-2 border border-red-200 dark:border-red-800">
            <p className="text-[10px] font-semibold text-red-600 dark:text-red-400 uppercase tracking-wide mb-0.5">Motivo</p>
            <p className="text-xs text-red-800 dark:text-red-300">{entrega.motivoCancelacion}</p>
          </div>
        )}

        {/* Devolucion total */}
        {entrega.estado === "Devuelta" && (
          <div className="bg-purple-50 dark:bg-purple-950/20 rounded-lg px-3 py-2 border border-purple-200 dark:border-purple-800">
            <p className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wide flex items-center gap-1 mb-0.5">
              <RotateCcw className="h-3 w-3" /> Devuelta por nota de credito
            </p>
            <p className="text-xs text-purple-800 dark:text-purple-300">
              Todos los productos fueron devueltos (${(entrega.totalDevuelto || 0).toLocaleString()}).
            </p>
          </div>
        )}

        {/* Info entrega completada */}
        {entrega.estado === "Entregada" && (
          <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-lg px-3 py-2 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Entregada</p>
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                {entrega.fechaEntrega 
                  ? (() => {
                      const fecha = entrega.fechaEntrega
                      let fechaStr = ""
                      if (fecha instanceof Date) {
                        fechaStr = fecha.toLocaleDateString("es-CO")
                      } else if (fecha?.toDate) {
                        fechaStr = fecha.toDate().toLocaleDateString("es-CO")
                      } else if (fecha?.seconds) {
                        fechaStr = new Date(fecha.seconds * 1000).toLocaleDateString("es-CO")
                      }
                      return fechaStr + (entrega.horaEntrega ? ` a las ${formatHora12h(entrega.horaEntrega)}` : "")
                    })()
                  : ""}
              </p>
            </div>
          </div>
        )}

        {/* Botones de accion */}
        <div className="grid gap-2 pt-1">
          {isPendiente && (
            <>
              <Button
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-11 shadow-sm"
                onClick={(e) => {
                  e.stopPropagation()
                  onMarcarEntregada(entrega)
                }}
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Marcar como Entregada
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  className="border-border text-foreground hover:bg-muted h-10"
                  onClick={(e) => {
                    e.stopPropagation()
                    onVerDetalle(entrega)
                  }}
                >
                  <MessageSquareText className="h-4 w-4 mr-2" />
                  Novedades
                </Button>
                <Button
                  variant="outline"
                  className="border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 h-10"
                  onClick={(e) => {
                    e.stopPropagation()
                    onCancelar(entrega)
                  }}
                >
                  <Ban className="h-4 w-4 mr-2" />
                  Anular entrega
                </Button>
              </div>
            </>
          )}
          {!isPendiente && (
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="w-full border-border text-foreground hover:bg-muted h-10"
                onClick={(e) => {
                  e.stopPropagation()
                  onVerDetalle(entrega)
                }}
              >
                <Eye className="h-4 w-4 mr-2" />
                Ver Detalles
              </Button>
              {entrega.estado === "Entregada" && (
                <>
                  <Button
                    variant="outline"
                    className="w-full border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20 h-10"
                    onClick={(e) => {
                      e.stopPropagation()
                      onCrearDevolucion(entrega)
                    }}
                  >
                    <ArrowRight className="h-4 w-4 mr-2 rotate-180" />
                    Crear devolución
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/20 h-10"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDevolverEntrega(entrega)
                    }}
                  >
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Devolver entrega
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal: lista completa de productos */}
      <Dialog open={showProductosModal} onOpenChange={setShowProductosModal}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Productos a entregar
            </DialogTitle>
            <DialogDescription>
              {entrega.consecutivo} - {entrega.clienteNombre}
              {entrega.clientePoblacion ? ` (${entrega.clientePoblacion})` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 -mx-1 px-1">
            <div className="rounded-lg border border-border divide-y divide-border">
              {entrega.productos.map((p, i) => {
                const pendiente = p.cantidad - (p.cantidadDevuelta || 0)
                return (
                  <div key={i} className="flex items-center gap-3 px-3 py-2">
                    <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-950/50 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-bold text-blue-700 dark:text-blue-300">{pendiente}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{p.nombre}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.codigo ? `Código ${p.codigo} · ` : ""}
                        {p.cantidad} original{p.cantidad === 1 ? "" : "es"}
                        {p.cantidadDevuelta ? ` · ${p.cantidadDevuelta} devuelta${p.cantidadDevuelta === 1 ? "" : "s"}` : ""}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs font-semibold text-foreground">
                        ${(pendiente * (p.precioUnitario || 0)).toLocaleString()}
                      </p>
                      {p.cantidadDevuelta ? (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-700">
                          <RotateCcw className="h-2.5 w-2.5" />
                          Dev. {p.cantidadDevuelta}
                        </span>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                {entrega.productos.length} productos · {entrega.productos.reduce((s, p) => s + (p.cantidad - (p.cantidadDevuelta || 0)), 0)} unidades
              </p>
              <p className="text-[10px] text-muted-foreground">
                Vendedor: {entrega.vendedor || entrega.distribuidorNombre || "-"}
              </p>
            </div>
            <div className="text-right">
              {entrega.totalDevuelto ? (
                <>
                  <p className="text-xs text-muted-foreground line-through">${entrega.total.toLocaleString()}</p>
                  <p className="text-lg font-bold text-foreground">${(entrega.total - entrega.totalDevuelto).toLocaleString()}</p>
                </>
              ) : (
                <p className="text-lg font-bold text-foreground">${entrega.total.toLocaleString()}</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function EntregasPage() {
  const { user, can } = useAuth()
  const { toast } = useToast()
  const [entregas, setEntregas] = useState<Entrega[]>([])
  const [distribuidores, setDistribuidores] = useState<any[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [filtroEstado, setFiltroEstado] = useState("todos")
  const [filtroDistribuidor, setFiltroDistribuidor] = useState("todos")
  const [filtroVendedor, setFiltroVendedor] = useState("todos")
  const [vendedores, setVendedores] = useState<string[]>([])
  const [fechaInicio, setFechaInicio] = useState("")
  const [fechaFin, setFechaFin] = useState("")
  const [paginaActual, setPaginaActual] = useState(1)
  const ITEMS_POR_PAGINA = 20
  const [loading, setLoading] = useState(true)
  const [selectedEntrega, setSelectedEntrega] = useState<Entrega | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [editingDescription, setEditingDescription] = useState("")
  const [savingDescription, setSavingDescription] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [cancelingEntrega, setCancelingEntrega] = useState(false)
  const [cancelationReason, setCancelationReason] = useState("")
  
  // Confirmation dialogs
  const [showDeliveredConfirm, setShowDeliveredConfirm] = useState(false)
  const [showSaveDescConfirm, setShowSaveDescConfirm] = useState(false)
  const [entregaToDeliver, setEntregaToDeliver] = useState<Entrega | null>(null)
  const [entregaToSaveDesc, setEntregaToSaveDesc] = useState<Entrega | null>(null)
  const [descToSave, setDescToSave] = useState("")
  
  const [showAssignDialog, setShowAssignDialog] = useState(false)
  const [selectedDistribuidor, setSelectedDistribuidor] = useState("")
  const [assigningDistribuidor, setAssigningDistribuidor] = useState(false)

  // Devolucion state
  const [showDevolucionDialog, setShowDevolucionDialog] = useState(false)
  const [entregaParaDevolucion, setEntregaParaDevolucion] = useState<Entrega | null>(null)
  const [devolucionItems, setDevolucionItems] = useState<{ nombre: string; codigo: string; cantidadOriginal: number; cantidadDevuelta: number; precioUnitario: number; motivo: string; maxDevolver: number }[]>([])
  const [devolucionMotivoGeneral, setDevolucionMotivoGeneral] = useState("")
  const [devolucionCompleta, setDevolucionCompleta] = useState(false)
  const [creandoDevolucion, setCreandoDevolucion] = useState(false)
  const [showFullReturnConfirm, setShowFullReturnConfirm] = useState(false)

  const getFechaValue = (entrega: Entrega): Date | null => {
    const source = entrega.estado === "Entregada" ? entrega.fechaEntrega : entrega.fechaCreacion
    if (!source) return null
    if (source instanceof Date) return source
    if (typeof source === "string") {
      const d = new Date(source)
      return isNaN(d.getTime()) ? null : d
    }
    if (source?.toDate) return source.toDate()
    if (source?.seconds) return new Date(source.seconds * 1000)
    return null
  }

  const filteredEntregas = entregas.filter((entrega) => {
    const matchesBusqueda =
      entrega.clienteNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      entrega.clienteDireccion.toLowerCase().includes(busqueda.toLowerCase()) ||
      entrega.clientePoblacion.toLowerCase().includes(busqueda.toLowerCase()) ||
      entrega.consecutivo.toLowerCase().includes(busqueda.toLowerCase()) ||
      entrega.id.toLowerCase().includes(busqueda.toLowerCase())
    const matchesEstado = filtroEstado === "todos" || entrega.estado === filtroEstado
    const matchesDistribuidor = filtroDistribuidor === "todos" || entrega.distribuidorId === filtroDistribuidor
    const matchesVendedor = filtroVendedor === "todos" || (entrega.vendedor || "").toLowerCase() === filtroVendedor.toLowerCase()
    let matchesFecha = true
    if (fechaInicio || fechaFin) {
      const f = getFechaValue(entrega)
      if (f) {
        // Colombia UTC-5: ajustar fechas al huso horario local
        if (fechaInicio) {
          const startCol = new Date(`${fechaInicio}T05:00:00.000Z`)
          if (f < startCol) matchesFecha = false
        }
        if (fechaFin && matchesFecha) {
          const endCol = new Date(`${fechaFin}T05:00:00.000Z`)
          endCol.setDate(endCol.getDate() + 1)
          endCol.setMilliseconds(-1)
          if (f > endCol) matchesFecha = false
        }
      }
    }
    return matchesBusqueda && matchesEstado && matchesDistribuidor && matchesVendedor && matchesFecha
  })

  // Reset page when filters change
  useEffect(() => {
    setPaginaActual(1)
  }, [busqueda, filtroEstado, filtroDistribuidor, filtroVendedor, fechaInicio, fechaFin, entregas])

  const paginatedEntregas = useMemo(() => {
    const start = (paginaActual - 1) * ITEMS_POR_PAGINA
    return filteredEntregas.slice(start, start + ITEMS_POR_PAGINA)
  }, [filteredEntregas, paginaActual])

  const totalPaginas = Math.max(1, Math.ceil(filteredEntregas.length / ITEMS_POR_PAGINA))

  // Load entregas with realtime sync
  const loadEntregasData = useCallback(async (): Promise<Entrega[]> => {
    if (!user?.id) return []
    const backend = getBackend()
    const entregasData = await selectAll<Record<string, unknown>>("entregas")
    let entregasList: Entrega[] = (entregasData || []).map((d: Record<string, unknown>) => {
      const rawProductos = (d.productos as any[]) || []
      const productos = rawProductos.map((p: any) => ({
        nombre: p.nombre || "",
        codigo: p.codigo || "",
        cantidad: Number(p.cantidad || 0),
        precioUnitario: Number(p.precioUnitario || 0),
        cantidadDevuelta: Number(p.cantidad_devuelta || p.cantidadDevuelta || 0),
      }))
      return {
        id: d.id as string,
        consecutivo: (d.consecutivo as string) || "",
        ventaId: (d.venta_id as string) || "",
        clienteId: (d.cliente_id as string) || "",
        clienteNombre: (d.cliente_nombre as string) || "",
        clientePoblacion: (d.cliente_poblacion as string) || "",
        clienteDireccion: (d.cliente_direccion as string) || "",
        clienteTelefono: (d.cliente_telefono as string) || "",
        clienteNegocio: (d.cliente_negocio as string) || "",
        productos,
        total: Number(d.total || 0),
        totalDevuelto: Number(d.total_devuelto || 0),
        estado: (d.estado as Entrega["estado"]) || "Pendiente",
        fechaCreacion: d.fecha_creacion || null,
        fechaEntrega: d.fecha_entrega || null,
        horaEntrega: (d.hora_entrega as string) || undefined,
        fechaCancelacion: d.fecha_cancelacion || null,
        distribuidorId: (d.distribuidor_id as string) || "",
        distribuidorNombre: (d.distribuidor_nombre as string) || "",
        descripcion: (d.descripcion as string) || undefined,
        motivoCancelacion: (d.motivo_cancelacion as string) || undefined,
        noFactura: (d.no_factura as string) || "",
      }
    })

    // Build factura lookup by venta_id for cross-referencing
    const facturasAll = await selectAll("facturas", { columns: "id,no_factura,venta_id,vendedor" })
    const facturaByVenta = new Map<string, { id: string; noFactura: string; vendedor?: string }>()
    const facturaById = new Map<string, { id: string; noFactura: string; ventaId: string; vendedor?: string }>()
    for (const f of (facturasAll || []) as any[]) {
      if (f.venta_id) {
        facturaByVenta.set(f.venta_id as string, { id: f.id, noFactura: f.no_factura, vendedor: f.vendedor as string })
      }
      facturaById.set(f.id as string, { id: f.id, noFactura: f.no_factura, ventaId: f.venta_id, vendedor: f.vendedor as string })
    }

    const { data: devolucionesData } = await backend.database
      .from("devoluciones")
      .select("consecutivo,estado,total,entrega_id,no_factura,productos,factura_id")
    const devoluciones = (devolucionesData || []) as any[]
    const devByEntrega = new Map<string, { consecutivo: string; estado: string; total: number }[]>()
    const totalDevueltoByEntrega = new Map<string, number>()
    const devQtyByEntregaProducto = new Map<string, Map<string, number>>()
    const addDevToBucket = (key: string, d: any) => {
      if (!devByEntrega.has(key)) devByEntrega.set(key, [])
      devByEntrega.get(key)!.push({ consecutivo: d.consecutivo, estado: d.estado, total: Number(d.total || 0) })
      totalDevueltoByEntrega.set(key, (totalDevueltoByEntrega.get(key) || 0) + Number(d.total || 0))
      const productos = (d.productos || []) as any[]
      for (const prod of productos) {
        const qty = Number(prod.cantidadDevuelta || 0)
        if (qty <= 0) continue
        const prodKey = `${prod.codigo || ""}|${prod.nombre || ""}`
        if (!devQtyByEntregaProducto.has(key)) devQtyByEntregaProducto.set(key, new Map())
        const prodMap = devQtyByEntregaProducto.get(key)!
        prodMap.set(prodKey, (prodMap.get(prodKey) || 0) + qty)
      }
    }
    for (const d of devoluciones) {
      const eid = d.entrega_id as string
      if (eid) addDevToBucket(eid, d)
      const nf = d.no_factura as string
      if (nf) {
        addDevToBucket(`FACTURA:${nf}`, d)
        addDevToBucket(nf, d)
      }
      const fid = d.factura_id as string
      if (fid) addDevToBucket(`FID:${fid}`, d)
    }
    entregasList = entregasList.map((e) => {
      const fac = facturaByVenta.get(e.ventaId)
      // Try multiple keys to find linked devoluciones
      const keysToTry = [
        e.id,
        `FACTURA:${e.consecutivo}`,
        e.consecutivo,
      ]
      // Try by linked factura
      if (fac) {
        keysToTry.push(`FID:${fac.id}`)
        keysToTry.push(`FACTURA:${fac.noFactura}`)
        keysToTry.push(fac.noFactura)
      }
      let devs: { consecutivo: string; estado: string; total: number }[] | undefined
      let totalDevuelto = e.totalDevuelto || 0
      let prodQtyMap: Map<string, number> | undefined
      for (const k of keysToTry) {
        if (!devs && devByEntrega.has(k)) {
          devs = devByEntrega.get(k)
          totalDevuelto = totalDevueltoByEntrega.get(k) || 0
          prodQtyMap = devQtyByEntregaProducto.get(k)
        }
      }
      const productos = e.productos.map((p) => {
        if (prodQtyMap) {
          const key = `${p.codigo || ""}|${p.nombre || ""}`
          const qty = prodQtyMap.get(key)
          if (qty) return { ...p, cantidadDevuelta: qty }
        }
        return p
      })
      const vendedor = fac?.vendedor
      // Auto-corregir: si estaba "Anulada"/"Cancelada" pero tiene devolución total, mostrarla como "Devuelta"
      let estadoFinal: any = e.estado
      if ((estadoFinal === "Anulada" || estadoFinal === "Cancelada") && totalDevuelto >= e.total) {
        estadoFinal = "Devuelta"
      }
      return {
        ...e,
        estado: estadoFinal,
        productos,
        totalDevuelto,
        devoluciones: devs || e.devoluciones,
        vendedor,
      }
    })

    if (user?.rol === "Distribuidor") {
      entregasList = entregasList.filter((e) => e.distribuidorId === user.id)
    } else if (!can("/dashboard/entregas", "read")) {
      entregasList = []
    }
    return entregasList
  }, [user?.id, user?.rol, can])

  const { data: entregasRealtime, loading: entregasLoading } = useRealtimeData(
    loadEntregasData,
    ["entregas", "devoluciones"],
    !!user?.id
  )

  // Load distributors
  useEffect(() => {
    if (!user?.id) return
    const loadDistribuidores = async () => {
      try {
        const backend = getBackend()
        const { data: distData } = await backend.database
          .from("usuarios")
          .select("id,identificacion,nombre,rol")
          .eq("rol", "Distribuidor")

        setDistribuidores(
          ((distData as any[]) || [])
            .filter((d) => !isSuperUser(d.identificacion))
            .map((d) => ({ id: d.id, ...d }))
        )
      } catch (error) {
        console.error("Error loading distribuidores:", error)
      }
    }
    loadDistribuidores()
  }, [user?.id])

  // Sync realtime data to local state
  useEffect(() => {
    if (entregasRealtime) {
      setEntregas(entregasRealtime)
      const vendedoresUnicos = Array.from(
        new Set(entregasRealtime.map((e) => e.vendedor).filter(Boolean) as string[])
      ).sort()
      setVendedores(vendedoresUnicos)
    }
  }, [entregasRealtime])

  useEffect(() => {
    setLoading(entregasLoading)
  }, [entregasLoading])

  useEffect(() => {
    if (selectedEntrega) setEditingDescription(selectedEntrega.descripcion || "")
  }, [selectedEntrega])

  const handleMarcarEntregada = (entrega: Entrega) => {
    setEntregaToDeliver(entrega)
    setShowDeliveredConfirm(true)
  }

  const confirmMarcarEntregada = async () => {
    if (!entregaToDeliver) return
    try {
      const backend = getBackend()
      const now = new Date()
      const horaFormato = now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false })
      const { error } = await backend.database.from("entregas").update({
        estado: "Entregada",
        fecha_entrega: nowISO(),
        hora_entrega: horaFormato,
        updated_at: nowISO(),
      }).eq("id", entregaToDeliver.id)
      if (error) throw error
      const update = { estado: "Entregada" as const, fechaEntrega: new Date(), horaEntrega: horaFormato }
      setEntregas((prev) => prev.map((e) => (e.id === entregaToDeliver.id ? { ...e, ...update } : e)))
      setSelectedEntrega((prev) => (prev?.id === entregaToDeliver.id ? { ...prev, ...update } : prev))
      void notif.entregaCompletada(entregaToDeliver.consecutivo, entregaToDeliver.clienteNombre || "")
      toast({ title: "Entrega completada", description: `Marcada como entregada a las ${formatHora12h(horaFormato)}` })
      setShowDeliveredConfirm(false)
      setEntregaToDeliver(null)
      setShowDetailModal(false)
    } catch (error: any) {
      console.error("Error updating entrega:", error)
      toast({ title: "Error", description: error?.message || "No se pudo actualizar la entrega", variant: "destructive" })
    }
  }

  const handleAbrirDevolucion = (entrega: Entrega) => {
    setEntregaParaDevolucion(entrega)
    setDevolucionItems(
      (entrega.productos || []).map((p) => ({
        nombre: p.nombre,
        codigo: p.codigo,
        cantidadOriginal: p.cantidad,
        cantidadDevuelta: 0,
        precioUnitario: p.precioUnitario,
        motivo: "",
        maxDevolver: p.cantidad - (p.cantidadDevuelta || 0),
      }))
    )
    setDevolucionMotivoGeneral("")
    setDevolucionCompleta(false)
    setShowDevolucionDialog(true)
  }

  const handleDevolverEntregaClick = (entrega: Entrega) => {
    setEntregaParaDevolucion(entrega)
    setDevolucionItems(
      (entrega.productos || []).map((p) => ({
        nombre: p.nombre,
        codigo: p.codigo,
        cantidadOriginal: p.cantidad,
        cantidadDevuelta: p.cantidad - (p.cantidadDevuelta || 0),
        precioUnitario: p.precioUnitario,
        motivo: "",
        maxDevolver: p.cantidad - (p.cantidadDevuelta || 0),
      }))
    )
    setDevolucionMotivoGeneral("Devolución total de la entrega")
    setShowFullReturnConfirm(true)
  }

  const handleConfirmFullReturn = async () => {
    setShowFullReturnConfirm(false)
    await handleConfirmarDevolucion()
  }

  const handleConfirmarDevolucion = async () => {
    if (!entregaParaDevolucion) return
    const itemsADevolver = devolucionItems.filter((i) => i.cantidadDevuelta > 0)
    if (itemsADevolver.length === 0) {
      toast({ title: "Sin productos", description: "Selecciona al menos un producto y cantidad a devolver.", variant: "destructive" })
      return
    }
    if (!devolucionMotivoGeneral.trim()) {
      toast({ title: "Motivo requerido", description: "Ingresa el motivo general de la devolución.", variant: "destructive" })
      return
    }
    setCreandoDevolucion(true)
    try {
      const backend = getBackend()

      // Buscar la factura asociada al venta_id
      const { data: facturasData } = await backend.database
        .from("facturas")
        .select("id,no_factura,cliente_id,nombre_cliente,vendedor")
        .eq("venta_id", entregaParaDevolucion.ventaId)
        .limit(1)
      const factura = facturasData && facturasData.length > 0 ? facturasData[0] as any : null

      const productosDevolucion = itemsADevolver.map((p) => ({
        productoId: "",
        nombre: p.nombre,
        codigo: p.codigo,
        cantidadOriginal: p.cantidadOriginal,
        cantidadDevuelta: p.cantidadDevuelta,
        precioUnitario: p.precioUnitario,
        subtotal: p.cantidadDevuelta * p.precioUnitario,
        motivo: p.motivo || devolucionMotivoGeneral,
      }))
      const totalDevolucion = productosDevolucion.reduce((s, p) => s + p.subtotal, 0)
      const consecutivo = await getNextConsecutivo("devoluciones", "consecutivo", "DEV-", 3)

      // Try insert with entrega_id first; if column doesn't exist in schema, retry without it
      let devInsertError: any = null
      const devPayload: Record<string, unknown> = {
        consecutivo,
        factura_id: factura?.id || "",
        no_factura: factura?.no_factura || entregaParaDevolucion.consecutivo,
        entrega_id: entregaParaDevolucion.id,
        cliente_id: entregaParaDevolucion.clienteId || "",
        cliente_nombre: entregaParaDevolucion.clienteNombre,
        vendedor: factura?.vendedor || "",
        productos: productosDevolucion,
        total: totalDevolucion,
        motivo: devolucionMotivoGeneral,
        estado: "Aprobada",
        creada_por: user ? `${user.nombre || user.email} (${user.rol})` : "Distribuidor",
        fecha_creacion: nowISO(),
        stock_restaurado: false,
        fecha_aprobacion: nowISO(),
        aprobada_por: user?.email || "Sistema",
      }
      const { error: err1 } = await backend.database.from("devoluciones").insert(devPayload)
      if (err1) {
        const { entrega_id: _drop, ...payloadWithout } = devPayload
        const { error: err2 } = await backend.database.from("devoluciones").insert(payloadWithout)
        devInsertError = err2
      }
      if (devInsertError) throw new Error(String((devInsertError as any)?.message || devInsertError))

      // Restore stock automatically
      for (const prod of productosDevolucion) {
        if (prod.cantidadDevuelta <= 0) continue
        const { data: productoData } = await backend.database
          .from("productos")
          .select("id,stock")
          .or(`codigo.eq.${prod.codigo},nombre.eq.${prod.nombre}`)
          .limit(1)
        if (productoData && productoData.length > 0) {
          const p = productoData[0] as any
          const newStock = (Number(p.stock) || 0) + prod.cantidadDevuelta
          await backend.database.from("productos").update({ stock: newStock, updated_at: nowISO() }).eq("id", p.id)
        }
      }
      await backend.database.from("devoluciones").update({ stock_restaurado: true }).eq("consecutivo", consecutivo)

      // Actualizar la entrega: total_devuelto y cantidad_devuelta por producto
      const updatedProductos = entregaParaDevolucion.productos.map((p) => {
        const devuelto = productosDevolucion.find((d) => d.codigo === p.codigo && d.nombre === p.nombre)
        if (!devuelto) return p
        const nuevaCantidadDevuelta = (p.cantidadDevuelta || 0) + devuelto.cantidadDevuelta
        return { ...p, cantidadDevuelta: nuevaCantidadDevuelta, cantidad_devuelta: nuevaCantidadDevuelta }
      })
      const nuevoTotalDevuelto = (entregaParaDevolucion.totalDevuelto || 0) + totalDevolucion
      const esDevolucionTotal = nuevoTotalDevuelto >= entregaParaDevolucion.total
      const entregaUpdatePayload: Record<string, unknown> = {
        total_devuelto: nuevoTotalDevuelto,
        productos: updatedProductos,
        updated_at: nowISO(),
      }
      if (esDevolucionTotal) {
        entregaUpdatePayload.estado = "Devuelta"
      }
      const { error: errEntUpdate } = await backend.database.from("entregas").update(entregaUpdatePayload).eq("id", entregaParaDevolucion.id)
      if (errEntUpdate) {
        // If total_devuelto column doesn't exist, retry without it
        const { total_devuelto: _drop, ...payloadWithout } = entregaUpdatePayload
        const { error: errEnt2 } = await backend.database.from("entregas").update(payloadWithout).eq("id", entregaParaDevolucion.id)
        if (errEnt2) console.error("Error updating entrega (fallback):", errEnt2)
      }

      // Actualizar estado local
      const entregaActualizada: Partial<Entrega> = {
        totalDevuelto: nuevoTotalDevuelto,
        productos: updatedProductos,
        ...(esDevolucionTotal ? { estado: "Devuelta" as const } : {}),
        devoluciones: [...(entregaParaDevolucion.devoluciones || []), { consecutivo, estado: "Aprobada" as const, total: totalDevolucion }],
      }
      setEntregas((prev) => prev.map((e) =>
        e.id === entregaParaDevolucion.id ? { ...e, ...entregaActualizada } : e
      ))
      setSelectedEntrega((prev) =>
        prev?.id === entregaParaDevolucion.id ? { ...prev, ...entregaActualizada } : prev
      )

      // Actualizar la factura original asociada a la entrega
      if (factura) {
        const { data: facturaDevs } = await backend.database
          .from("devoluciones")
          .select("total")
          .eq("factura_id", factura.id)
        const totalDevueltoFactura = (facturaDevs || []).reduce(
          (s: number, d: any) => s + Number(d.total || 0), 0
        )
        await backend.database.from("facturas").update({
          devolucion_estado: "Aprobada",
          vr_devolucion: totalDevueltoFactura,
          total_devuelto: totalDevueltoFactura,
          updated_at: nowISO(),
        }).eq("id", factura.id)
      }

      await notif.devolucionCreada(consecutivo, entregaParaDevolucion.clienteNombre)
      try {
        await backend.realtime.publish("devoluciones", "INSERT_devoluciones", { table: "devoluciones" })
      } catch {
        // best-effort
      }

      toast({ title: "Devolución creada", description: `${consecutivo} creada, stock restaurado y entrega actualizada.` })
      setShowDevolucionDialog(false)
      setEntregaParaDevolucion(null)
      setDevolucionItems([])
      setDevolucionMotivoGeneral("")
    } catch (err: any) {
      console.error("Error creando devolucion:", err)
      toast({ title: "Error", description: err?.message || "No se pudo crear la devolución", variant: "destructive" })
    } finally {
      setCreandoDevolucion(false)
    }
  }

  const handleAssignDistribuidor = async () => {
    if (!selectedEntrega || !selectedDistribuidor) return
    try {
      setAssigningDistribuidor(true)
      const backend = getBackend()
      const selectedDist = distribuidores.find((d) => d.id === selectedDistribuidor)
      const { error } = await backend.database.from("entregas").update({
        distribuidor_id: selectedDistribuidor,
        distribuidor_nombre: selectedDist?.nombre || "No asignado",
        updated_at: nowISO(),
      }).eq("id", selectedEntrega.id)
      if (error) throw error
      const update = { distribuidorId: selectedDistribuidor, distribuidorNombre: selectedDist?.nombre || "No asignado" }
      setEntregas((prev) => prev.map((e) => (e.id === selectedEntrega.id ? { ...e, ...update } : e)))
      setSelectedEntrega((prev) => (prev ? { ...prev, ...update } : prev))
      toast({ title: "Distribuidor asignado", description: selectedDist?.nombre })
      setShowAssignDialog(false)
      setSelectedDistribuidor("")
    } catch (error: any) {
      console.error("Error assigning distribuidor:", error)
      toast({ title: "Error", description: error?.message || "No se pudo asignar el distribuidor", variant: "destructive" })
    } finally {
      setAssigningDistribuidor(false)
    }
  }

  const handleSaveDescription = (entrega: Entrega, description: string) => {
    setEntregaToSaveDesc(entrega)
    setDescToSave(description)
    setShowSaveDescConfirm(true)
  }

  const confirmSaveDescription = async () => {
    if (!entregaToSaveDesc) return
    try {
      setSavingDescription(true)
      const backend = getBackend()
      const { error } = await backend.database.from("entregas").update({ descripcion: descToSave, updated_at: nowISO() }).eq("id", entregaToSaveDesc.id)
      if (error) throw error
      setEntregas((prev) => prev.map((e) => (e.id === entregaToSaveDesc.id ? { ...e, descripcion: descToSave } : e)))
      if (selectedEntrega?.id === entregaToSaveDesc.id) setSelectedEntrega({ ...selectedEntrega, descripcion: descToSave })
      toast({ title: "Guardado", description: "Descripción actualizada correctamente" })
      setShowSaveDescConfirm(false)
      setEntregaToSaveDesc(null)
      setDescToSave("")
    } catch (error) {
      toast({ title: "Error", description: "No se pudo guardar la descripción", variant: "destructive" })
    } finally {
      setSavingDescription(false)
    }
  }

  const handleCancelEntrega = async (entrega: Entrega) => {
    if (!cancelationReason.trim()) {
      toast({ title: "Error", description: "Debes proporcionar una justificación", variant: "destructive" })
      return
    }
    try {
      setCancelingEntrega(true)
      const backend = getBackend()
      const { error } = await backend.database.from("entregas").update({
        estado: "Anulada",
        fecha_cancelacion: nowISO(),
        motivo_cancelacion: cancelationReason,
        updated_at: nowISO(),
      }).eq("id", entrega.id)
      if (error) throw error
      const update = { estado: "Anulada" as const, fechaCancelacion: new Date(), motivoCancelacion: cancelationReason }
      setEntregas((prev) => prev.map((e) => (e.id === entrega.id ? { ...e, ...update } : e)))
      if (selectedEntrega?.id === entrega.id) setSelectedEntrega({ ...selectedEntrega, ...update })
      void notif.entregaCancelada(entrega.consecutivo)
      toast({ title: "Entrega anulada", description: "La entrega fue anulada correctamente" })
      setShowCancelConfirm(false)
      setCancelationReason("")
    } catch (error: any) {
      console.error("Error canceling entrega:", error)
      toast({ title: "Error", description: error?.message || "No se pudo anular la entrega", variant: "destructive" })
    } finally {
      setCancelingEntrega(false)
    }
  }

  return (
    <ProtectedRoute>
      <div className="flex-1 flex flex-col min-h-0 bg-background">

        {/* Header */}
        <div className="border-b border-border bg-background/95 backdrop-blur-sm sticky top-0 z-10">
          <div className="px-6 py-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-600 dark:bg-blue-500 shadow-sm">
                <Truck className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground leading-none">
                  {user?.rol === "Distribuidor" ? "Mis Entregas" : "Entregas"}
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {user?.rol === "Distribuidor"
                    ? "Gestiona y completa tus entregas asignadas"
                    : "Monitorea y gestiona entregas en tiempo real"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full border border-border">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {entregas.filter((e) => e.estado === "Pendiente").length} pendientes
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <div className="px-6 py-6 max-w-full mx-auto space-y-5">

            {/* Stats */}
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 shadow-sm">
                <Truck className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-lg font-bold text-foreground leading-none">{entregas.length}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">total</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 shadow-sm">
                <Zap className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="text-lg font-bold text-amber-700 dark:text-amber-300 leading-none">{entregas.filter((e) => e.estado === "Pendiente").length}</p>
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">pendientes</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 shadow-sm">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 leading-none">{entregas.filter((e) => e.estado === "Entregada").length}</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">entregadas</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/30 px-4 py-2.5 shadow-sm">
                <RotateCcw className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                <div>
                  <p className="text-lg font-bold text-purple-700 dark:text-purple-300 leading-none">{entregas.filter((e) => e.estado === "Devuelta").length}</p>
                  <p className="text-xs text-purple-600 dark:text-purple-400 mt-0.5">devueltas</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 shadow-sm">
                <Ban className="h-5 w-5 text-red-600 dark:text-red-400" />
                <div>
                  <p className="text-lg font-bold text-red-700 dark:text-red-300 leading-none">{entregas.filter((e) => e.estado === "Anulada").length}</p>
                  <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">anuladas</p>
                </div>
              </div>
            </div>

            {/* Busqueda y Filtros */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Buscar por cliente, direccion, ID o consecutivo (ENT-...)..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="pl-9 bg-background border-border text-foreground placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
                />
              </div>
              <div className="flex gap-1.5 flex-wrap items-center">
                <Select value={filtroEstado} onValueChange={setFiltroEstado}>
                  <SelectTrigger className="w-auto min-w-[140px] h-9 text-sm font-medium border-border bg-background text-foreground hover:border-foreground/40 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer">
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent className="bg-background border-border">
                    <SelectItem value="todos" className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">Todas ({entregas.length})</SelectItem>
                    <SelectItem value="Pendiente" className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">Pendiente ({entregas.filter((e) => e.estado === "Pendiente").length})</SelectItem>
                    <SelectItem value="Entregada" className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">Entregada ({entregas.filter((e) => e.estado === "Entregada").length})</SelectItem>
                    <SelectItem value="Devuelta" className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">Devuelta ({entregas.filter((e) => e.estado === "Devuelta").length})</SelectItem>
                    <SelectItem value="Anulada" className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">Anulada ({entregas.filter((e) => e.estado === "Anulada").length})</SelectItem>
                  </SelectContent>
                </Select>
                <input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="cursor-pointer px-3 py-1.5 rounded-lg text-sm font-medium border border-border bg-background text-foreground hover:border-foreground/40 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-150 w-40"
                  title="Fecha inicio"
                />
                <input
                  type="date"
                  value={fechaFin}
                  onChange={(e) => setFechaFin(e.target.value)}
                  className="cursor-pointer px-3 py-1.5 rounded-lg text-sm font-medium border border-border bg-background text-foreground hover:border-foreground/40 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-150 w-40"
                  title="Fecha fin"
                />
                {(fechaInicio || fechaFin) && (
                  <button
                    onClick={() => { setFechaInicio(""); setFechaFin("") }}
                    className="cursor-pointer px-3 py-1.5 rounded-lg text-sm font-medium border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  >
                    Limpiar
                  </button>
                )}
                {/* Filtro Vendedor */}
                {vendedores.length > 0 && (
                  <Select value={filtroVendedor} onValueChange={setFiltroVendedor}>
                    <SelectTrigger className="w-auto min-w-[160px] h-9 text-sm font-medium border-border bg-background text-foreground hover:border-foreground/40 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer">
                      <SelectValue placeholder="Todos los vendedores" />
                    </SelectTrigger>
                    <SelectContent className="bg-background border-border">
                      <SelectItem value="todos" className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">Todos los vendedores</SelectItem>
                      {vendedores.map((v) => (
                        <SelectItem key={v} value={v} className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {/* Filtro Distribuidor */}
                {can("/dashboard/entregas", "read") && (
                  <Select value={filtroDistribuidor} onValueChange={setFiltroDistribuidor}>
                    <SelectTrigger className="w-auto min-w-[180px] h-9 text-sm font-medium border-border bg-background text-foreground hover:border-foreground/40 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer">
                      <SelectValue placeholder="Todos los distribuidores" />
                    </SelectTrigger>
                    <SelectContent className="bg-background border-border">
                      <SelectItem value="todos" className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">Todos los distribuidores</SelectItem>
                      {distribuidores.map((dist) => (
                        <SelectItem key={dist.id} value={dist.id} className="text-foreground focus:bg-muted focus:text-foreground cursor-pointer">{dist.nombre || "Sin nombre"}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            {/* ========== VISTA DISTRIBUIDOR: Tarjetas ========== */}
            {user?.rol === "Distribuidor" ? (
              <>
                {loading ? (
                  <div className="py-20 flex flex-col items-center gap-3 text-muted-foreground">
                    <div className="relative">
                      <Truck className="h-10 w-10 opacity-20" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="h-5 w-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      </div>
                    </div>
                    <p className="text-sm font-medium">Cargando tus entregas...</p>
                  </div>
                ) : filteredEntregas.length === 0 ? (
                  <div className="py-20 flex flex-col items-center gap-3 text-muted-foreground">
                    <Package className="h-10 w-10 opacity-20" />
                    <div className="text-center">
                      <p className="text-sm font-semibold text-foreground">Sin entregas asignadas</p>
                      <p className="text-xs mt-1">
                        {busqueda || filtroEstado !== "todos"
                          ? "Ninguna entrega coincide con los filtros"
                          : "No tienes entregas asignadas en este momento"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {paginatedEntregas.map((entrega) => (
                        <DistribuidorEntregaCard
                          key={entrega.id}
                          entrega={entrega}
                          onMarcarEntregada={handleMarcarEntregada}
                          onCancelar={(e) => {
                            setSelectedEntrega(e)
                            setShowCancelConfirm(true)
                          }}
                          onVerDetalle={(e) => {
                            setSelectedEntrega(e)
                            setShowDetailModal(true)
                          }}
                          onCrearDevolucion={handleAbrirDevolucion}
                          onDevolverEntrega={handleDevolverEntregaClick}
                        />
                      ))}
                    </div>
                    <PaginationControls
                      currentPage={paginaActual}
                      totalPages={totalPaginas}
                      totalItems={filteredEntregas.length}
                      pageSize={ITEMS_POR_PAGINA}
                      onPageChange={setPaginaActual}
                    />
                  </>
                )}
                {!loading && filteredEntregas.length > 0 && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
                    <p>
                      {filteredEntregas.length} {filteredEntregas.length === 1 ? "entrega" : "entregas"}{" "}
                      {filtroEstado !== "todos" ? `- ${filtroEstado}` : ""}
                    </p>
                    {busqueda && (
                      <button onClick={() => setBusqueda("")} className="hover:text-foreground flex items-center gap-1 transition-colors">
                        <X className="h-3 w-3" /> Limpiar
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
            /* ========== VISTA ADMIN: Tabla ========== */
            <>
            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">

              {/* Cabecera de la tabla */}
              {!loading && filteredEntregas.length > 0 && (
                <div className="flex items-center gap-0 border-b border-border bg-muted/50 dark:bg-muted/20">
                  <div className="w-36 flex-shrink-0 px-4 py-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">ID</span>
                  </div>
                  <div className="flex-1 min-w-0 px-4 py-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cliente</span>
                  </div>
                  <div className="w-52 flex-shrink-0 px-4 py-2.5 hidden lg:block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Direccion</span>
                  </div>
                  <div className="w-44 flex-shrink-0 px-4 py-2.5 hidden md:block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Distribuidor</span>
                  </div>
                  <div className="w-36 flex-shrink-0 px-4 py-2.5 hidden lg:block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Vendedor</span>
                  </div>
                  <div className="w-32 flex-shrink-0 px-4 py-2.5 hidden sm:block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Fecha</span>
                  </div>
                  <div className="w-32 flex-shrink-0 px-4 py-2.5 text-right hidden sm:block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total</span>
                  </div>
                  <div className="w-32 flex-shrink-0 px-4 py-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Estado</span>
                  </div>
                  <div className="w-16 flex-shrink-0" />
                </div>
              )}

              {/* Contenido */}
              {loading ? (
                <div className="py-20 flex flex-col items-center gap-3 text-muted-foreground">
                  <div className="relative">
                    <Truck className="h-10 w-10 opacity-20" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="h-5 w-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                    </div>
                  </div>
                  <p className="text-sm font-medium">Cargando entregas...</p>
                </div>
              ) : filteredEntregas.length === 0 ? (
                <div className="py-20 flex flex-col items-center gap-3 text-muted-foreground">
                  <Package className="h-10 w-10 opacity-20" />
                  <div className="text-center">
                    <p className="text-sm font-semibold text-foreground">Sin entregas</p>
                    <p className="text-xs mt-1">
                      {busqueda || filtroEstado !== "todos"
                        ? "Ninguna entrega coincide con los filtros aplicados"
                        : "Aun no hay entregas registradas en el sistema"}
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  {paginatedEntregas.map((entrega) => (
                    <EntregaRow
                      key={entrega.id}
                      entrega={entrega}
                      onVerDetalle={(e) => {
                        setSelectedEntrega(e)
                        setShowDetailModal(true)
                      }}
                    />
                  ))}
                  <PaginationControls
                    currentPage={paginaActual}
                    totalPages={totalPaginas}
                    totalItems={filteredEntregas.length}
                    pageSize={ITEMS_POR_PAGINA}
                    onPageChange={setPaginaActual}
                  />
                </div>
              )}

              {/* Pie de tabla */}
              {!loading && filteredEntregas.length > 0 && (
                <div className="px-4 py-2.5 border-t border-border bg-muted/30 dark:bg-muted/10 flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    {filteredEntregas.length} {filteredEntregas.length === 1 ? "entrega" : "entregas"}{" "}
                    {filtroEstado !== "todos" ? `- filtro: ${filtroEstado}` : ""}
                  </p>
                  {busqueda && (
                    <button
                      onClick={() => setBusqueda("")}
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                    >
                      <X className="h-3 w-3" />
                      Limpiar busqueda
                    </button>
                  )}
                </div>
              )}
            </div>
            </>
            )}
          </div>
        </div>

        {/* Modal Detalles */}
        <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-background border-border mx-2 sm:mx-auto">
            <DialogHeader className="pb-4 border-b border-border">
              <div className="flex items-center justify-between gap-2">
                <DialogTitle className="text-base sm:text-lg font-bold text-foreground">Detalle de Entrega</DialogTitle>
                <code className="text-[10px] sm:text-xs font-mono px-1.5 sm:px-2 py-1 rounded bg-muted text-muted-foreground border border-border shrink-0">
                  {selectedEntrega?.noFactura || selectedEntrega?.consecutivo}
                </code>
              </div>
              <DialogDescription className="sr-only">
                Revisa los datos del cliente, productos, novedades y acciones disponibles para la entrega seleccionada.
              </DialogDescription>
            </DialogHeader>

            {selectedEntrega && (
              <div className="space-y-4 sm:space-y-5 pt-2">
                {/* Estado / Total / Vendedor / Distribuidor */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-xs text-muted-foreground font-medium mb-2">Estado</p>
                    <EstadoBadge estado={selectedEntrega.estado} />
                  </div>
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-3">
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mb-1">Total</p>
                    {selectedEntrega.totalDevuelto ? (
                      <div>
                        <p className="text-xs text-muted-foreground line-through">${selectedEntrega.total.toLocaleString()}</p>
                        <p className="text-lg sm:text-xl font-bold text-emerald-700 dark:text-emerald-300">
                          ${(selectedEntrega.total - selectedEntrega.totalDevuelto).toLocaleString()}
                        </p>
                        <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                          Devuelto: ${selectedEntrega.totalDevuelto.toLocaleString()}
                        </p>
                      </div>
                    ) : (
                      <p className="text-lg sm:text-xl font-bold text-emerald-700 dark:text-emerald-300">
                        ${selectedEntrega.total.toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 p-3">
                    <p className="text-xs text-sky-600 dark:text-sky-400 font-medium mb-1">Vendedor</p>
                    <p className={`text-sm font-semibold truncate ${
                      selectedEntrega.vendedor ? "text-foreground" : "text-muted-foreground"
                    }`}>
                      {selectedEntrega.vendedor || "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-xs text-muted-foreground font-medium mb-1">Distribuidor</p>
                    <p className={`text-sm font-semibold truncate ${
                      selectedEntrega.distribuidorNombre && selectedEntrega.distribuidorNombre !== "No asignado"
                        ? "text-foreground"
                        : "text-amber-600 dark:text-amber-400"
                    }`}>
                      {selectedEntrega.distribuidorNombre && selectedEntrega.distribuidorNombre !== "No asignado"
                        ? selectedEntrega.distribuidorNombre
                        : "Sin asignar"}
                    </p>
                  </div>
                </div>

                {/* Datos del cliente */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      Cliente
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                      {[
                        { label: "Nombre", value: selectedEntrega.clienteNombre },
                        { label: "Negocio", value: selectedEntrega.clienteNegocio },
                        { label: "Teléfono", value: selectedEntrega.clienteTelefono },
                        { label: "Población", value: selectedEntrega.clientePoblacion },
                      ].map((item) => (
                        <div key={item.label} className="rounded-lg border border-border bg-muted/20 px-3 py-2.5">
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">{item.label}</p>
                          <p className="text-sm font-medium text-foreground mt-0.5 truncate">{item.value || "-"}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      Dirección
                    </h3>
                    <div className="rounded-lg border border-border bg-muted/20 px-3 py-2.5">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Dirección completa</p>
                      <p className="text-sm font-medium text-foreground mt-0.5 leading-relaxed break-words">{selectedEntrega.clienteDireccion}</p>
                      {selectedEntrega.descripcion && (
                        <div className="mt-3 pt-3 border-t border-border">
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Observaciones</p>
                          <p className="text-sm text-muted-foreground mt-0.5 break-words">{selectedEntrega.descripcion}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Productos */}
                <div>
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-2">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    Productos
                    <span className="text-xs font-normal text-muted-foreground">({selectedEntrega.productos.length})</span>
                  </h3>
                  <div className="space-y-2 max-h-48 sm:max-h-52 overflow-y-auto pr-1">
                    {selectedEntrega.productos.map((producto, idx) => {
                      const cantidadRestante = producto.cantidad - (producto.cantidadDevuelta || 0)
                      return (
                        <div key={idx} className="flex items-start sm:items-center justify-between rounded-lg border border-border bg-muted/20 px-3 py-2.5 gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-sm font-semibold text-foreground truncate">{producto.nombre}</p>
                              {producto.cantidadDevuelta ? (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-700 shrink-0">
                                  <RotateCcw className="h-2.5 w-2.5" />
                                  Dev. {producto.cantidadDevuelta}
                                </span>
                              ) : null}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {producto.codigo ? `${producto.codigo} · ` : ""}
                              {cantidadRestante} de {producto.cantidad} un.
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="text-sm font-bold text-foreground">${(producto.precioUnitario * cantidadRestante).toLocaleString()}</p>
                            <p className="text-[11px] text-muted-foreground">${producto.precioUnitario.toLocaleString()} c/u</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Info entrega / cancelación */}
                {selectedEntrega.estado === "Entregada" && (
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20 p-3 sm:p-4">
                    <h3 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-2 mb-3">
                      <CheckCircle2 className="h-4 w-4" />
                      Entrega Completada
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-emerald-600 dark:text-emerald-500 font-medium">Fecha</p>
                        <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
                          {selectedEntrega.fechaEntrega 
                            ? (() => {
                                const fecha = selectedEntrega.fechaEntrega
                                if (fecha instanceof Date) {
                                  return fecha.toLocaleDateString("es-CO")
                                } else if (typeof fecha === "string") {
                                  const parsed = new Date(fecha)
                                  return Number.isNaN(parsed.getTime()) ? "-" : parsed.toLocaleDateString("es-CO")
                                } else if (fecha?.toDate) {
                                  return fecha.toDate().toLocaleDateString("es-CO")
                                } else if (fecha?.seconds) {
                                  return new Date(fecha.seconds * 1000).toLocaleDateString("es-CO")
                                }
                                return "-"
                              })()
                            : "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-emerald-600 dark:text-emerald-500 font-medium">Hora</p>
                        <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
                          {selectedEntrega.horaEntrega ? formatHora12h(selectedEntrega.horaEntrega) : "No registrada"}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {selectedEntrega.estado === "Anulada" && selectedEntrega.motivoCancelacion && (
                  <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/20 p-3 sm:p-4">
                    <h3 className="text-sm font-semibold text-red-700 dark:text-red-400 flex items-center gap-2 mb-2">
                      <X className="h-4 w-4" />
                      Motivo de Anulación
                    </h3>
                    <p className="text-sm text-red-800 dark:text-red-300 break-words">{selectedEntrega.motivoCancelacion}</p>
                  </div>
                )}

                {selectedEntrega.estado === "Devuelta" && (
                  <div className="rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/20 p-3 sm:p-4">
                    <h3 className="text-sm font-semibold text-purple-700 dark:text-purple-400 flex items-center gap-2 mb-2">
                      <RotateCcw className="h-4 w-4" />
                      Devuelta por nota de crédito
                    </h3>
                    <p className="text-sm text-purple-800 dark:text-purple-300 break-words">
                      Todos los productos de esta entrega fueron devueltos mediante nota de crédito
                      {(selectedEntrega.totalDevuelto ?? 0) > 0 && (
                        <> por un total de ${selectedEntrega.totalDevuelto!.toLocaleString()}.</>
                      )}
                    </p>
                  </div>
                )}

                {/* Novedades - disponible para distribuidores en cualquier estado, usuarios con update solo en Pendiente */}
                {(user?.rol === "Distribuidor" || (can("/dashboard/entregas", "update") && selectedEntrega.estado === "Pendiente")) && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-foreground">Agregar Novedades</h3>
                    <Textarea
                      placeholder="Agrega novedades o cambios en la entrega..."
                      value={editingDescription}
                      onChange={(e) => setEditingDescription(e.target.value)}
                      className="min-h-[80px] bg-background border-border text-foreground resize-none"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSaveDescription(selectedEntrega, editingDescription)}
                      disabled={savingDescription}
                      className="w-full border-border text-foreground hover:bg-muted"
                    >
                      {savingDescription ? "Guardando..." : "Guardar Novedades"}
                    </Button>
                  </div>
                )}

                {/* Acciones */}
                <div className="pt-4 border-t border-border space-y-2">
                  {selectedEntrega.estado === "Pendiente" && (
                    <>
                      {can("/dashboard/entregas", "update") && (
                        <Button
                          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                          onClick={() => {
                            setSelectedDistribuidor(selectedEntrega.distribuidorId || "")
                            setShowAssignDialog(true)
                          }}
                        >
                          <User className="h-4 w-4 mr-2" />
                          {selectedEntrega.distribuidorNombre && selectedEntrega.distribuidorNombre !== "No asignado"
                            ? "Cambiar Distribuidor"
                            : "Asignar Distribuidor"}
                        </Button>
                      )}
                      <Button
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-600 dark:hover:bg-emerald-700"
                        onClick={() => handleMarcarEntregada(selectedEntrega)}
                      >
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                        Marcar como Entregada
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => setShowCancelConfirm(true)}
                        className="w-full"
                      >
                        <X className="h-4 w-4 mr-2" />
                        Anular entrega
                      </Button>
                    </>
                  )}
                  {selectedEntrega.estado === "Entregada" && can("/dashboard/entregas", "read") && (
                    <>
                      <Button
                        variant="outline"
                        className="w-full border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20 h-10"
                        onClick={() => {
                          setShowDetailModal(false)
                          handleAbrirDevolucion(selectedEntrega)
                        }}
                      >
                        <ArrowRight className="h-4 w-4 mr-2 rotate-180" />
                        Crear devolución
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/20 h-10"
                        onClick={() => {
                          setShowDetailModal(false)
                          handleDevolverEntregaClick(selectedEntrega)
                        }}
                      >
                        <RotateCcw className="h-4 w-4 mr-2" />
                        Devolver entrega
                      </Button>
                    </>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => setShowDetailModal(false)}
                    className="w-full border-border text-foreground hover:bg-muted"
                  >
                    Cerrar
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Dialog Asignar Distribuidor */}
        <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
          <DialogContent className="sm:max-w-[420px] bg-background border-border">
            <DialogHeader className="pb-3 border-b border-border">
              <DialogTitle className="flex items-center gap-2 text-foreground">
                <User className="h-5 w-5 text-primary" />
                Asignar Distribuidor
              </DialogTitle>
              <DialogDescription className="sr-only">
                Selecciona el distribuidor que se encargará de esta entrega.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
                  <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">Entrega:</span> {selectedEntrega?.noFactura || selectedEntrega?.consecutivo}</p>
                <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">Cliente:</span> {selectedEntrega?.clienteNombre}</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-foreground mb-2 block">Selecciona un distribuidor *</label>
                <Select value={selectedDistribuidor} onValueChange={setSelectedDistribuidor}>
                  <SelectTrigger className="w-full bg-background border-border text-foreground">
                    <SelectValue placeholder="Elige un distribuidor..." />
                  </SelectTrigger>
                  <SelectContent className="bg-background border-border">
                    {distribuidores.map((d) => (
                      <SelectItem key={d.id} value={d.id} className="text-foreground">{d.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2 justify-end pt-3 border-t border-border">
              <Button variant="outline" onClick={() => { setShowAssignDialog(false); setSelectedDistribuidor("") }} disabled={assigningDistribuidor} className="border-border text-foreground hover:bg-muted">
                Cancelar
              </Button>
              <Button onClick={handleAssignDistribuidor} disabled={assigningDistribuidor || !selectedDistribuidor} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                {assigningDistribuidor ? "Asignando..." : "Asignar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Alert Anulación */}
        <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
          <AlertDialogContent className="bg-background border-border">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-foreground">Anular Entrega</AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground">
                Esta acción no se puede deshacer. Proporciona una justificación obligatoria.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Justificación *</label>
              <Textarea
                placeholder="Explica el motivo de la anulación..."
                value={cancelationReason}
                onChange={(e) => setCancelationReason(e.target.value)}
                disabled={cancelingEntrega}
                className="min-h-[100px] bg-background border-border text-foreground resize-none"
              />
              {!cancelationReason.trim() && (
                <p className="text-xs text-destructive">La justificación es obligatoria</p>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <AlertDialogCancel disabled={cancelingEntrega} className="border-border text-foreground hover:bg-muted">
                No, mantener
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => selectedEntrega && handleCancelEntrega(selectedEntrega)}
                disabled={cancelingEntrega || !cancelationReason.trim()}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              >
                {cancelingEntrega ? "Anulando..." : "Sí, anular"}
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>

        {/* AlertDialog - Devolver entrega completa */}
        <AlertDialog open={showFullReturnConfirm} onOpenChange={setShowFullReturnConfirm}>
          <AlertDialogContent className="bg-background border-border">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-foreground">Devolver entrega completa</AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground">
                Se devolverán todos los productos de la entrega y se restaurará el stock. No se requiere selección manual.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex gap-2 pt-2">
              <AlertDialogCancel disabled={creandoDevolucion} className="border-border text-foreground hover:bg-muted">
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => handleConfirmFullReturn()}
                disabled={creandoDevolucion}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                {creandoDevolucion ? "Devolviendo..." : "Sí, devolver todo"}
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>

        {/* AlertDialog - Marcar como Entregada */}
        <AlertDialog open={showDeliveredConfirm} onOpenChange={setShowDeliveredConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ¿Marcar como Entregada?
              </AlertDialogTitle>
              <div className="text-muted-foreground text-sm">
                {entregaToDeliver && (
                  <div className="space-y-3 mt-3">
                    <p>Confirmas que la entrega <span className="font-semibold text-slate-900">{entregaToDeliver.consecutivo}</span> ha sido entregada exitosamente.</p>
                    <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Cliente:</span>
                        <span className="font-semibold">{entregaToDeliver.clienteNombre}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Dirección:</span>
                        <span className="font-semibold">{entregaToDeliver.clienteDireccion}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Total:</span>
                        <span className="font-bold text-emerald-600">${entregaToDeliver.total.toLocaleString()}</span>
                      </div>
                    </div>
                    <p className="text-sm text-emerald-700 dark:text-emerald-400">
                      Se registrará la fecha y hora de entrega automáticamente.
                    </p>
                  </div>
                )}
              </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent">Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmMarcarEntregada}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Confirmar Entrega
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* AlertDialog - Guardar Novedades */}
        <AlertDialog open={showSaveDescConfirm} onOpenChange={setShowSaveDescConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <MessageSquareText className="h-5 w-5 text-blue-600" />
                ¿Guardar Novedades?
              </AlertDialogTitle>
              <div className="text-muted-foreground text-sm">
                {entregaToSaveDesc && (
                  <div className="space-y-3 mt-3">
                    <p>Estás por guardar las novedades para la entrega <span className="font-semibold text-slate-900">{entregaToSaveDesc.consecutivo}</span></p>
                    {descToSave && (
                      <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg">
                        <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{descToSave}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent">Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmSaveDescription}
                disabled={savingDescription}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {savingDescription ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Guardar Novedades
                  </>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* ── Dialog: Crear devolución desde entrega ── */}
      <Dialog open={showDevolucionDialog} onOpenChange={setShowDevolucionDialog}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <ArrowRight className="h-5 w-5 rotate-180" />
              Crear devolución
            </DialogTitle>
            <DialogDescription>
              Entrega: <span className="font-semibold">{entregaParaDevolucion?.consecutivo}</span> —{" "}
              <span className="font-semibold">{entregaParaDevolucion?.clienteNombre}</span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Motivo general */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Motivo general de la devolución <span className="text-red-500">*</span></Label>
              <Textarea
                placeholder="Explica el motivo de la devolución..."
                value={devolucionMotivoGeneral}
                onChange={(e) => setDevolucionMotivoGeneral(e.target.value)}
                rows={2}
              />
            </div>

            {/* Checkbox devolución completa */}
            {/* Productos a devolver (solo cuando NO es devolución completa) */}
            {!devolucionCompleta && (
              <div>
                <Label className="text-sm font-medium mb-2 block">Productos a devolver</Label>
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-500 uppercase">
                    <div className="col-span-5">Producto</div>
                    <div className="col-span-2 text-center">Disponible</div>
                    <div className="col-span-2 text-center">A devolver</div>
                    <div className="col-span-3">Motivo específico</div>
                  </div>
                  {devolucionItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 px-3 py-2.5 border-t border-slate-100 dark:border-slate-700 items-center">
                      <div className="col-span-5">
                        <p className="text-sm font-medium leading-tight">{item.nombre}</p>
                        {item.codigo && <p className="text-xs text-slate-400">{item.codigo}</p>}
                      </div>
                      <div className="col-span-2 text-center">
                        <span className="text-sm font-semibold">{item.maxDevolver}</span>
                      </div>
                      <div className="col-span-2 text-center">
                        <Input
                          type="text"
                          inputMode="numeric"
                          value={item.cantidadDevuelta || ""}
                          onChange={(e) => {
                            const raw = e.target.value
                            if (raw === "") {
                              setDevolucionItems((prev) => prev.map((p, i) => i === idx ? { ...p, cantidadDevuelta: 0 } : p))
                              return
                            }
                            const num = parseInt(raw, 10)
                            if (isNaN(num)) return
                            const val = Math.min(item.maxDevolver, Math.max(0, num))
                            setDevolucionItems((prev) => prev.map((p, i) => i === idx ? { ...p, cantidadDevuelta: val } : p))
                          }}
                          className="h-8 text-center text-sm w-full"
                        />
                      </div>
                      <div className="col-span-3">
                        <Input
                          placeholder="Opcional"
                          value={item.motivo}
                          onChange={(e) => setDevolucionItems((prev) => prev.map((p, i) => i === idx ? { ...p, motivo: e.target.value } : p))}
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Checkbox devolución completa */}
            <div className="flex items-center gap-2 p-3 rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/20">
              <Checkbox
                id="devolucionCompleta"
                checked={devolucionCompleta}
                onCheckedChange={(checked) => {
                  const isChecked = !!checked
                  setDevolucionCompleta(isChecked)
                  setDevolucionItems((prev) =>
                    prev.map((p) => ({ ...p, cantidadDevuelta: isChecked ? p.maxDevolver : 0 }))
                  )
                }}
              />
              <Label htmlFor="devolucionCompleta" className="text-sm font-medium text-purple-700 dark:text-purple-300 cursor-pointer">
                Devolución completa
              </Label>
            </div>



            {/* Resumen */}
            {devolucionItems.some((i) => i.cantidadDevuelta > 0) && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 px-4 py-3">
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-300 mb-1">Resumen de devolución</p>
                {devolucionItems.filter((i) => i.cantidadDevuelta > 0).map((i, idx) => (
                  <div key={idx} className="flex justify-between text-xs text-amber-600 dark:text-amber-400">
                    <span>{i.cantidadDevuelta}x {i.nombre}</span>
                    <span>${(i.cantidadDevuelta * i.precioUnitario).toLocaleString("es-CO")}</span>
                  </div>
                ))}
                <div className="flex justify-between text-sm font-bold text-amber-700 dark:text-amber-300 border-t border-amber-200 dark:border-amber-700 mt-2 pt-2">
                  <span>Total a devolver</span>
                  <span>${devolucionItems.filter((i) => i.cantidadDevuelta > 0).reduce((s, i) => s + i.cantidadDevuelta * i.precioUnitario, 0).toLocaleString("es-CO")}</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowDevolucionDialog(false)} disabled={creandoDevolucion}>
              Cancelar
            </Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
              disabled={creandoDevolucion || !devolucionMotivoGeneral.trim() || !devolucionItems.some((i) => i.cantidadDevuelta > 0)}
              onClick={handleConfirmarDevolucion}
            >
              {creandoDevolucion ? <><Loader2 className="h-4 w-4 animate-spin" />Enviando...</> : <><ArrowRight className="h-4 w-4 rotate-180" />Enviar devolución</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

    </ProtectedRoute>
  )
}
