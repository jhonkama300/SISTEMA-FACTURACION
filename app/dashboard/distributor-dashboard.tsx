"use client"

import React, { useCallback, useMemo } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/contexts/auth-context"
import { getInsforge } from "@/lib/insforge"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { APP_VIEWS } from "@/lib/app-views"
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Package,
  Truck,
  XCircle,
} from "lucide-react"

type EntregaRow = {
  id: string
  consecutivo?: string
  cliente_nombre?: string
  cliente_direccion?: string
  estado?: string
  fecha_creacion?: any
  fecha_entrega?: any
  total?: number
  distribuidor_id?: string
}

type DistributorDashboardData = {
  entregas: EntregaRow[]
}

const toDate = (v: any): Date | null => {
  if (!v) return null
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}

const isWithinRange = (v: any, start: Date, end: Date) => {
  const d = toDate(v)
  if (!d) return false
  return d >= start && d <= end
}

export function DistribuidorDashboard() {
  const { user, allowedViews, canAccessView } = useAuth()

  const canEntregas = canAccessView("/dashboard/entregas")

  const tables = useMemo(() => {
    const t: string[] = []
    if (canEntregas) t.push("entregas")
    return t
  }, [canEntregas])

  const loadData = useCallback(async (): Promise<DistributorDashboardData> => {
    const insforge = getInsforge()
    if (!canEntregas || !user?.id) return { entregas: [] }

    const { data } = await insforge.database
      .from("entregas")
      .select("id,consecutivo,cliente_nombre,cliente_direccion,estado,fecha_creacion,fecha_entrega,total,distribuidor_id")
      .eq("distribuidor_id", user.id)

    return { entregas: ((data as any[]) || []) as EntregaRow[] }
  }, [canEntregas, user?.id])

  const { data, loading } = useRealtimeData(loadData, tables)

  const permittedViews = useMemo(() => {
    const set = new Set(allowedViews)
    return APP_VIEWS.filter((v) => set.has(v.key) && v.key !== "/dashboard")
  }, [allowedViews])

  const stats = useMemo(() => {
    const entregas = data?.entregas || []

    const now = new Date()
    const startToday = new Date(now)
    startToday.setHours(0, 0, 0, 0)
    const endToday = new Date(now)
    endToday.setHours(23, 59, 59, 999)

    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)

    const pendientes = entregas.filter((e) => (e.estado || "").toLowerCase() === "pendiente")
    const entregadas = entregas.filter((e) => (e.estado || "").toLowerCase() === "entregada")
    const canceladas = entregas.filter((e) => (e.estado || "").toLowerCase() === "cancelada")

    const entregadasHoy = entregadas.filter((e) => isWithinRange(e.fecha_entrega, startToday, endToday))
    const entregadasMes = entregadas.filter((e) => isWithinRange(e.fecha_entrega, startMonth, endMonth))

    const ordered = [...entregas].sort((a, b) => {
      const da = toDate(a.fecha_creacion)?.getTime() || 0
      const db = toDate(b.fecha_creacion)?.getTime() || 0
      return db - da
    })

    const orderedPending = [...pendientes].sort((a, b) => {
      const da = toDate(a.fecha_creacion)?.getTime() || 0
      const db = toDate(b.fecha_creacion)?.getTime() || 0
      return da - db
    })

    return {
      pendientesCount: pendientes.length,
      entregadasCount: entregadas.length,
      canceladasCount: canceladas.length,
      entregadasHoyCount: entregadasHoy.length,
      entregadasMesCount: entregadasMes.length,
      recent: ordered.slice(0, 6),
      nextPending: orderedPending.slice(0, 6),
    }
  }, [data])

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1 text-balance">Inicio</h1>
          <p className="text-muted-foreground text-pretty">
            Panel del distribuidor{user?.nombre ? `: ${user.nombre}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Distribuidor</Badge>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {canEntregas && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Pendientes</CardTitle>
              <ClipboardList className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pendientesCount}</div>
              <p className="text-xs text-muted-foreground">Entregas por realizar</p>
            </CardContent>
          </Card>
        )}

        {canEntregas && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Entregadas Hoy</CardTitle>
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.entregadasHoyCount}</div>
              <p className="text-xs text-muted-foreground">Completadas hoy</p>
            </CardContent>
          </Card>
        )}

        {canEntregas && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Entregadas Este Mes</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.entregadasMesCount}</div>
              <p className="text-xs text-muted-foreground">Total del mes</p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Atajos</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {canEntregas && (
              <Link href="/dashboard/entregas" className="w-full">
                <Button className="w-full justify-between" size="sm">
                  Ver entregas
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </Link>
            )}
            {!canEntregas && (
              <p className="text-xs text-muted-foreground">No hay accesos configurados.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Mis accesos</CardTitle>
            <CardDescription>Vistas habilitadas para tu rol.</CardDescription>
          </CardHeader>
          <CardContent>
            {permittedViews.length === 0 ? (
              <p className="text-sm text-muted-foreground">Solo tienes acceso al inicio.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {permittedViews.map((v) => (
                  <Link key={v.key} href={v.key} className="block">
                    <div className="rounded-lg border p-3 hover:bg-muted transition-colors">
                      <p className="font-medium text-foreground">{v.label}</p>
                      <p className="text-xs text-muted-foreground truncate">{v.key}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {canEntregas && (
          <Card>
            <CardHeader>
              <CardTitle>Próximas entregas</CardTitle>
              <CardDescription>Las siguientes entregas pendientes asignadas.</CardDescription>
            </CardHeader>
            <CardContent>
              {stats.nextPending.length === 0 ? (
                <p className="text-sm text-muted-foreground">No tienes entregas pendientes.</p>
              ) : (
                <div className="space-y-3">
                  {stats.nextPending.map((e) => (
                    <div key={e.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">{e.consecutivo || e.id.slice(0, 8)}</p>
                        <p className="text-xs text-muted-foreground truncate">{e.cliente_nombre || "Cliente"}</p>
                        <p className="text-xs text-muted-foreground truncate">{e.cliente_direccion || ""}</p>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Package className="h-4 w-4" />
                        {(e.estado || "Pendiente").toString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {canEntregas && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Total entregadas</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.entregadasCount}</div>
              <p className="text-xs text-muted-foreground">Histórico</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Total canceladas</CardTitle>
              <XCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.canceladasCount}</div>
              <p className="text-xs text-muted-foreground">Histórico</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Entregas recientes</CardTitle>
              <Truck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.recent.length}</div>
              <p className="text-xs text-muted-foreground">Últimos registros</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
