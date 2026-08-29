"use client"

import React, { useCallback, useEffect, useMemo } from "react"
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
  DollarSign,
  Loader2,
  ShoppingCart,
  Users,
} from "lucide-react"

type VentaRow = {
  id: string
  no_factura: string
  fecha: any
  cliente_nombre?: string
  total?: number
  vendedor_id?: string
}

type ClienteRow = {
  id: string
  vendedor_id?: string
  created_at?: any
}

type VendorDashboardData = {
  ventas: VentaRow[]
  clientes: ClienteRow[]
}

const formatCurrency = (v: number) =>
  `$${Number(v || 0).toLocaleString("es-CO", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`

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

export function VendedorDashboard() {
  const { user, allowedViews, canAccessView } = useAuth()

  const canVentas = canAccessView("/dashboard/ventas")
  const canClientes = canAccessView("/dashboard/clientes")

  const tables = useMemo(() => {
    const t: string[] = []
    if (canVentas) t.push("ventas")
    if (canClientes) t.push("clientes")
    return t
  }, [canVentas, canClientes])

  const loadData = useCallback(async (): Promise<VendorDashboardData> => {
    const insforge = getInsforge()

    const [ventasRes, clientesRes] = await Promise.all([
      canVentas && user?.id
        ? insforge.database
            .from("ventas")
            .select("id,no_factura,fecha,cliente_nombre,total,vendedor_id")
            .eq("vendedor_id", user.id)
            .order("fecha", { ascending: false })
            .limit(10000000)
        : Promise.resolve({ data: [] as any[] }),
      canClientes && user?.id
        ? insforge.database
            .from("clientes")
            .select("id,vendedor_id,created_at")
            .eq("vendedor_id", user.id)
            .order("created_at", { ascending: false })
            .limit(10000000)
        : Promise.resolve({ data: [] as any[] }),
    ])

    return {
      ventas: ((ventasRes as any)?.data || []) as VentaRow[],
      clientes: ((clientesRes as any)?.data || []) as ClienteRow[],
    }
  }, [canVentas, canClientes, user?.id])

  const { data, loading, refetch } = useRealtimeData(loadData, tables)

  // Polling fallback — cubre fallos del websocket
  useEffect(() => {
    const interval = setInterval(() => void refetch(), 60_000)
    return () => clearInterval(interval)
  }, [refetch])

  const permittedViews = useMemo(() => {
    const set = new Set(allowedViews)
    return APP_VIEWS.filter((v) => set.has(v.key) && v.key !== "/dashboard")
  }, [allowedViews])

  const stats = useMemo(() => {
    const ventas = data?.ventas || []
    const clientes = data?.clientes || []

    const now = new Date()
    const startToday = new Date(now)
    startToday.setHours(0, 0, 0, 0)
    const endToday = new Date(now)
    endToday.setHours(23, 59, 59, 999)

    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)

    const ventasHoy = ventas.filter((v) => isWithinRange(v.fecha, startToday, endToday))
    const ventasMes = ventas.filter((v) => isWithinRange(v.fecha, startMonth, endMonth))

    const totalHoy = ventasHoy.reduce((s, v) => s + Number(v.total || 0), 0)
    const totalMes = ventasMes.reduce((s, v) => s + Number(v.total || 0), 0)

    const ordered = [...ventas].sort((a, b) => {
      const da = toDate(a.fecha)?.getTime() || 0
      const db = toDate(b.fecha)?.getTime() || 0
      return db - da
    })

    return {
      ventasHoyCount: ventasHoy.length,
      ventasMesCount: ventasMes.length,
      totalHoy,
      totalMes,
      clientesCount: clientes.length,
      lastVentas: ordered.slice(0, 6),
    }
  }, [data])

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1 text-balance">Inicio</h1>
          <p className="text-muted-foreground text-pretty">
            Panel del vendedor{user?.nombre ? `: ${user.nombre}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Vendedor</Badge>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {canVentas && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Ventas Hoy</CardTitle>
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.ventasHoyCount}</div>
              <p className="text-xs text-muted-foreground">{formatCurrency(stats.totalHoy)}</p>
            </CardContent>
          </Card>
        )}

        {canVentas && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Ventas Este Mes</CardTitle>
              <ShoppingCart className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.ventasMesCount}</div>
              <p className="text-xs text-muted-foreground">{formatCurrency(stats.totalMes)}</p>
            </CardContent>
          </Card>
        )}

        {canClientes && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Clientes Asignados</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.clientesCount}</div>
              <p className="text-xs text-muted-foreground">Total de clientes a tu cargo</p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Atajos</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {canVentas && (
              <Link href="/dashboard/ventas" className="w-full">
                <Button className="w-full justify-between" size="sm">
                  Nueva venta
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </Link>
            )}
            {canClientes && (
              <Link href="/dashboard/clientes" className="w-full">
                <Button variant="outline" className="w-full justify-between" size="sm">
                  Clientes
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </Link>
            )}
            {!canVentas && !canClientes && (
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

        {canVentas && (
          <Card>
            <CardHeader>
              <CardTitle>Ventas recientes</CardTitle>
              <CardDescription>Últimas ventas registradas por ti.</CardDescription>
            </CardHeader>
            <CardContent>
              {stats.lastVentas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aún no tienes ventas registradas.</p>
              ) : (
                <div className="space-y-3">
                  {stats.lastVentas.map((v) => (
                    <div key={v.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">{v.no_factura}</p>
                        <p className="text-xs text-muted-foreground truncate">{v.cliente_nombre || "Cliente"}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-foreground">{formatCurrency(Number(v.total || 0))}</p>
                        <p className="text-xs text-muted-foreground">{toDate(v.fecha)?.toLocaleDateString("es-CO") || "-"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
