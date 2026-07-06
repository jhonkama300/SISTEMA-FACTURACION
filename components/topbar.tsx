"use client"

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Bell, CheckCheck, Trash2, Info, AlertTriangle, CheckCircle2, XCircle,
  ExternalLink, Filter, Inbox,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { getInsforge } from "@/lib/insforge"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { useAuth } from "@/contexts/auth-context"
import { useRealtime } from "@/contexts/realtime-provider"
import { cn } from "@/lib/utils"

interface Notificacion {
  id: string
  titulo: string
  mensaje: string
  tipo: "info" | "warning" | "success" | "error"
  leida: boolean
  usuario_id: string | null
  link: string | null
  created_at: string
}

type Filtro = "todas" | "no_leidas" | "info" | "warning" | "success" | "error"

const TIPO_ICON: Record<Notificacion["tipo"], React.ReactNode> = {
  info:    <Info className="h-4 w-4 text-blue-500 shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0" />,
  success: <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />,
  error:   <XCircle className="h-4 w-4 text-red-500 shrink-0" />,
}


interface LiveAlert extends Notificacion {
  alertId: string
  exiting: boolean
}

function LiveAlertItem({
  alert,
  onDismiss,
  onNavigate,
}: {
  alert: LiveAlert
  onDismiss: (alertId: string) => void
  onNavigate: (n: Notificacion) => void
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl shadow-lg px-4 py-3 cursor-pointer",
        "bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700",
        alert.exiting
          ? "animate-[slideOutRight_0.15s_ease-in_forwards]"
          : "animate-[slideInRight_0.12s_ease-out_forwards]"
      )}
      style={{ minWidth: 260, maxWidth: 340 }}
      onClick={() => onNavigate(alert)}
    >
      <div className="shrink-0">{TIPO_ICON[alert.tipo]}</div>
      <p className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100 leading-snug">
        {alert.titulo}
      </p>
    </div>
  )
}

const TIPO_LABEL: Record<Filtro, string> = {
  todas: "Todas",
  no_leidas: "No leídas",
  info: "Info",
  warning: "Avisos",
  success: "Éxito",
  error: "Error",
}

const FILTROS: Filtro[] = ["todas", "no_leidas", "info", "warning", "success", "error"]

function formatRelative(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return "Ahora"
  if (m < 60) return `Hace ${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `Hace ${h}h`
  return `Hace ${Math.floor(h / 24)}d`
}

function formatBogotaClock(date: Date) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date)
}

function formatBogotaDate(date: Date) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)
}

function applyFiltro(list: Notificacion[], filtro: Filtro): Notificacion[] {
  if (filtro === "todas") return list
  if (filtro === "no_leidas") return list.filter((n) => !n.leida)
  return list.filter((n) => n.tipo === filtro)
}

function filterNotificationsByRole(list: Notificacion[], role?: string, userId?: string): Notificacion[] {
  const normalizedRole = String(role || "").trim()

  // Administrador sees everything
  if (!normalizedRole || normalizedRole === "Administrador") return list

  if (normalizedRole === "Distribuidor") {
    return list.filter((n) =>
      (userId && n.usuario_id === userId) ||
      n.link?.startsWith("/dashboard/entregas") ||
      n.link?.startsWith("/dashboard/devoluciones")
    )
  }

  if (normalizedRole === "Vendedor") {
    return list.filter((n) =>
      (userId && n.usuario_id === userId) ||
      n.link?.startsWith("/dashboard/facturacion") ||
      n.link?.startsWith("/dashboard/ventas") ||
      n.link?.startsWith("/dashboard/devoluciones") ||
      (n.link?.startsWith("/dashboard/configuracion") &&
        (n.titulo.toLowerCase().includes("stock") || n.titulo.toLowerCase().includes("cliente")))
    )
  }

  // Other roles: only user-specific notifications
  return list.filter((n) => userId && n.usuario_id === userId)
}

interface NotifItemProps {
  n: Notificacion
  onNavigate: (n: Notificacion) => void
  onDelete: (id: string, e: React.MouseEvent) => void
}

function NotifItem({ n, onNavigate, onDelete }: NotifItemProps) {
  return (
    <div
      onClick={() => onNavigate(n)}
      className={cn(
        "flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-muted/50 transition-colors group",
        !n.leida && "bg-blue-50/60 dark:bg-blue-950/25"
      )}
    >
      <div className="mt-0.5">{TIPO_ICON[n.tipo] ?? TIPO_ICON.info}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <p className={cn("text-sm leading-tight flex-1 truncate", !n.leida ? "font-semibold" : "font-normal")}>
            {n.titulo}
          </p>
          {n.link && <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0 opacity-0 group-hover:opacity-100" />}
        </div>
        {n.mensaje && (
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.mensaje}</p>
        )}
        <p className="text-[10px] text-muted-foreground mt-1">{formatRelative(n.created_at)}</p>
      </div>
      <div className="flex flex-col items-center gap-1 shrink-0">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
          onClick={(e) => onDelete(n.id, e)}
        >
          <Trash2 className="h-3 w-3" />
        </Button>
        {!n.leida && <span className="h-2 w-2 rounded-full bg-blue-500" />}
      </div>
    </div>
  )
}

export function Topbar() {
  const { user } = useAuth()
  const { isConnected } = useRealtime()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [filtroPopover, setFiltroPopover] = useState<Filtro>("todas")
  const [filtroModal, setFiltroModal] = useState<Filtro>("todas")
  const [bogotaNow, setBogotaNow] = useState(() => new Date())
  const [liveAlerts, setLiveAlerts] = useState<LiveAlert[]>([])
  const seenIdsRef = useRef<Set<string>>(new Set())
  const alertCounterRef = useRef(0)
  const migrateAttemptedRef = useRef(false)
  const errorLoggedRef = useRef(false)

  const formatInsforgeError = (err: unknown) => {
    if (!err) return "Unknown error"
    if (typeof err === "string") return err
    if (err instanceof Error) return err.message || String(err)
    const anyErr = err as any
    const msg = anyErr?.message || anyErr?.error || anyErr?.details || anyErr?.hint
    if (msg) return String(msg)
    try {
      const json = JSON.stringify(err)
      if (json && json !== "{}") return json
    } catch {}
    return String(err)
  }

  const ensureNotificacionesTable = useCallback(async () => {
    if (migrateAttemptedRef.current) return false
    migrateAttemptedRef.current = true
    try {
      const res = await fetch("/api/migrate/notificaciones", { method: "POST" })
      const payload = await res.json().catch(() => ({}))
      if (res.ok && (payload as any)?.ok) return true
      if (!errorLoggedRef.current) {
        errorLoggedRef.current = true
        console.warn("[Notificaciones] Migración no pudo ejecutarse automáticamente:", payload)
      }
      return false
    } catch (e) {
      if (!errorLoggedRef.current) {
        errorLoggedRef.current = true
        console.warn("[Notificaciones] Migración falló:", formatInsforgeError(e))
      }
      return false
    }
  }, [])

  const loadNotificaciones = useCallback(async (): Promise<Notificacion[]> => {
    if (!user) return []
    const insforge = getInsforge()
    let data: unknown = null
    let error: unknown = null

    try {
      const res = await insforge.database
        .from("notificaciones")
        .select()
        .order("created_at", { ascending: false })
        .limit(10000000)
      data = (res as any)?.data
      error = (res as any)?.error
    } catch (e) {
      error = e
    }

    if (error) {
      // Try to auto-migrate once (common when DB table wasn't created yet).
      const migrated = await ensureNotificacionesTable()
      if (migrated) {
        try {
          const retry = await insforge.database
            .from("notificaciones")
            .select()
            .order("created_at", { ascending: false })
            .limit(10000000)
          data = (retry as any)?.data
          error = (retry as any)?.error
        } catch (e) {
          error = e
        }
      }
    }

    if (error) {
      // Avoid Next.js dev overlay noise; log once as warning with a readable message.
      if (!errorLoggedRef.current) {
        errorLoggedRef.current = true
        console.warn("[Notificaciones] No se pudieron cargar:", formatInsforgeError(error))
      }
      return []
    }

    const userId = user.id
    return ((data || []) as any[])
      .filter((r) => r.usuario_id === null || r.usuario_id === userId)
      .slice(0, 100)
      .map((r) => ({
      id: r.id,
      titulo: r.titulo || "",
      mensaje: r.mensaje || "",
      tipo: r.tipo || "info",
      leida: Boolean(r.leida),
      usuario_id: r.usuario_id ?? null,
      link: r.link ?? null,
      created_at: r.created_at || new Date().toISOString(),
    }))
  }, [ensureNotificacionesTable, user])

  const { data: notificaciones, refetch } = useRealtimeData(loadNotificaciones, ["notificaciones"], Boolean(user))
  const list = useMemo(
    () => filterNotificationsByRole(notificaciones || [], user?.rol, user?.id),
    [notificaciones, user?.rol, user?.id]
  )
  const unread = useMemo(() => list.filter((n) => !n.leida).length, [list])

  const listadoPopover = useMemo(() => applyFiltro(list, filtroPopover).slice(0, 20), [list, filtroPopover])
  const listadoModal = useMemo(() => applyFiltro(list, filtroModal), [list, filtroModal])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBogotaNow(new Date())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!open && !modalOpen) return
    void refetch()
  }, [open, modalOpen, refetch])

  // Polling fallback — catches any realtime misses
  useEffect(() => {
    if (!user) return
    const interval = setInterval(() => void refetch(), 60_000)
    return () => clearInterval(interval)
  }, [user, refetch])

  // Detect new notifications and show live alerts
  useEffect(() => {
    if (!list.length) return
    const isFirstLoad = seenIdsRef.current.size === 0
    const newOnes = list.filter((n) => !seenIdsRef.current.has(n.id))
    list.forEach((n) => seenIdsRef.current.add(n.id))
    if (isFirstLoad || !newOnes.length) return

    newOnes.slice(0, 3).forEach((n) => {
      const alertId = `alert-${++alertCounterRef.current}`
      const alert: LiveAlert = { ...n, alertId, exiting: false }

      setLiveAlerts((prev) => [alert, ...prev].slice(0, 4))
      playBloop()

      // Start exit animation after 5s, remove after 5.3s
      setTimeout(() => {
        setLiveAlerts((prev) =>
          prev.map((a) => (a.alertId === alertId ? { ...a, exiting: true } : a))
        )
        setTimeout(() => {
          setLiveAlerts((prev) => prev.filter((a) => a.alertId !== alertId))
        }, 320)
      }, 5000)
    })
  }, [list])

  const playBloop = useCallback(() => {
    try {
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = "sine"
      osc.frequency.setValueAtTime(880, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.12)
      gain.gain.setValueAtTime(1.0, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.25)
    } catch {
      // AudioContext blocked by browser policy — ignore
    }
  }, [])

  const dismissAlert = useCallback((alertId: string) => {
    setLiveAlerts((prev) =>
      prev.map((a) => (a.alertId === alertId ? { ...a, exiting: true } : a))
    )
    setTimeout(() => {
      setLiveAlerts((prev) => prev.filter((a) => a.alertId !== alertId))
    }, 320)
  }, [])

  const markRead = useCallback(async (id: string) => {
    const insforge = getInsforge()
    await insforge.database.from("notificaciones").update({ leida: true }).eq("id", id)
    refetch()
  }, [refetch])

  const markAllRead = useCallback(async () => {
    const insforge = getInsforge()
    const ids = list.filter((n) => !n.leida).map((n) => n.id)
    if (!ids.length) return
    await Promise.all(ids.map((id) =>
      insforge.database.from("notificaciones").update({ leida: true }).eq("id", id)
    ))
    refetch()
  }, [list, refetch])

  const deleteNotif = useCallback(async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const insforge = getInsforge()
    await insforge.database.from("notificaciones").delete().eq("id", id)
    refetch()
  }, [refetch])

  const clearAll = useCallback(async () => {
    const insforge = getInsforge()
    if (!list.length) return
    await Promise.all(list.map((n) =>
      insforge.database.from("notificaciones").delete().eq("id", n.id)
    ))
    refetch()
  }, [list, refetch])

  const handleNavigate = useCallback((n: Notificacion) => {
    if (!n.leida) void markRead(n.id)
    setOpen(false)
    setModalOpen(false)
    if (n.link) router.push(n.link)
  }, [markRead, router])

  const FiltroBar = ({ current, onChange }: { current: Filtro; onChange: (f: Filtro) => void }) => (
    <div className="flex gap-1 flex-wrap px-3 py-2 border-b bg-muted/30">
      {FILTROS.map((f) => {
        const count = f === "todas" ? list.length : f === "no_leidas" ? unread : list.filter((n) => n.tipo === f).length
        return (
          <button
            key={f}
            onClick={() => onChange(f)}
            className={cn(
              "px-2 py-0.5 rounded text-xs font-medium transition-colors",
              current === f
                ? "bg-primary text-primary-foreground"
                : "bg-background border hover:bg-muted text-muted-foreground"
            )}
          >
            {TIPO_LABEL[f]} {count > 0 && <span className="opacity-70">({count})</span>}
          </button>
        )
      })}
    </div>
  )

  const EmptyState = () => (
    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
      <Inbox className="h-9 w-9 opacity-25" />
      <p className="text-sm">Sin notificaciones</p>
    </div>
  )

  return (
    <>
      {/* Live alert toasts — top right, YouTube style */}
      {liveAlerts.length > 0 && (
        <div className="fixed top-16 right-0 z-50 flex flex-col gap-2 pointer-events-none pr-3">
          {liveAlerts.map((alert) => (
            <div key={alert.alertId} className="pointer-events-auto">
              <LiveAlertItem
                alert={alert}
                onDismiss={dismissAlert}
                onNavigate={handleNavigate}
              />
            </div>
          ))}
        </div>
      )}

      <header className="sticky top-0 z-30 flex h-14 items-center justify-end gap-2 border-b bg-background/95 backdrop-blur px-4 sm:px-6">
        <div className="hidden md:flex flex-col items-end mr-2 leading-tight">
          <span className="text-xs font-medium text-foreground">
            {formatBogotaClock(bogotaNow)}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {formatBogotaDate(bogotaNow)} · Colombia
          </span>
        </div>

        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative h-9 w-9">
              <Bell className="h-5 w-5" />
              {unread > 0 && (
                <Badge className="absolute -top-1 -right-1 h-5 min-w-5 px-1 text-[10px] font-bold bg-red-500 hover:bg-red-500 text-white border-0">
                  {unread > 99 ? "99+" : unread}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>

          <PopoverContent align="end" className="w-96 p-0" sideOffset={8}>
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <span className="font-semibold text-sm flex items-center gap-2">
                <span className={cn("h-2 w-2 rounded-full", isConnected ? "bg-emerald-500" : "bg-amber-500")} />
                Notificaciones{" "}
                {unread > 0 && (
                  <span className="text-muted-foreground font-normal text-xs">
                    ({unread} nueva{unread !== 1 ? "s" : ""})
                  </span>
                )}
              </span>
              <div className="flex gap-1">
                {unread > 0 && (
                  <Button variant="ghost" size="icon" className="h-7 w-7" title="Marcar todas como leídas" onClick={markAllRead}>
                    <CheckCheck className="h-4 w-4" />
                  </Button>
                )}
                {list.length > 0 && (
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" title="Eliminar todas" onClick={clearAll}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* Filtro */}
            <FiltroBar current={filtroPopover} onChange={setFiltroPopover} />

            {/* List — scrollable */}
            <div className="overflow-y-auto max-h-85">
              {listadoPopover.length === 0 ? <EmptyState /> : (
                <div className="divide-y">
                  {listadoPopover.map((n) => (
                    <NotifItem key={n.id} n={n} onNavigate={handleNavigate} onDelete={deleteNotif} />
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            {list.length > 0 && (
              <div className="border-t px-4 py-2 flex justify-center shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground hover:text-foreground gap-1 h-7"
                  onClick={() => { setOpen(false); setModalOpen(true) }}
                >
                  <Filter className="h-3 w-3" />
                  Ver todas las notificaciones
                </Button>
              </div>
            )}
          </PopoverContent>
        </Popover>
      </header>

      {/* ── Modal: Todas las notificaciones ── */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl p-0 gap-0 max-h-[80vh] flex flex-col">
          <DialogHeader className="px-6 py-4 border-b shrink-0">
            <div className="flex items-center justify-between">
              <DialogTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Todas las notificaciones
                {list.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{list.length}</Badge>
                )}
              </DialogTitle>
              <div className="flex gap-2 mr-8">
                {unread > 0 && (
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={markAllRead}>
                    <CheckCheck className="h-3 w-3" />
                    Marcar todas leídas
                  </Button>
                )}
                {list.length > 0 && (
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1 text-destructive hover:text-destructive" onClick={clearAll}>
                    <Trash2 className="h-3 w-3" />
                    Limpiar todo
                  </Button>
                )}
              </div>
            </div>
          </DialogHeader>

          {/* Filtro modal */}
          <FiltroBar current={filtroModal} onChange={setFiltroModal} />

          {/* Lista modal */}
          <ScrollArea className="flex-1 overflow-auto">
            {listadoModal.length === 0 ? <EmptyState /> : (
              <div className="divide-y">
                {listadoModal.map((n) => (
                  <NotifItem key={n.id} n={n} onNavigate={handleNavigate} onDelete={deleteNotif} />
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  )
}
