"use client"

import { useCallback, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  Package,
  Truck,
  Users,
  AlertTriangle,
  Clock,
  Calendar,
  CalendarDays,
  CalendarRange,
  CalendarClock,
  Receipt,
  FileText,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
  Activity,
  Wallet,
  PiggyBank,
  Percent,
  RotateCcw,
} from "lucide-react"
import { getBackend } from "@/lib/backend"
import { apiFetch } from "@/lib/api-client"
import { useRealtimeData } from "@/hooks/use-realtime-data"

// ─── Types ───────────────────────────────────────────────────────────────────

type TimePeriod = "today" | "week" | "month" | "custom"

interface DateRange {
  start: Date
  end: Date
  label: string
}

interface DashboardData {
  totalVentas: number
  totalCompras: number
  totalGastos: number
  gananciasNetas: number
  margenPromedio: number
  totalFacturas: number
  ticketPromedio: number
  totalEntregasPendientes: number
  totalEntregasEntregadas: number
  totalEntregasCanceladas: number
  totalEntregasDevueltas: number
  productosTotales: number
  productosBajoStock: number
  valorInventario: number
  clientesTotales: number
  proveedoresActivos: number

  // Chart data
  ventasVsCompras: { name: string; Ventas: number; Compras: number; Ganancia: number }[]
  ventasTrend: { date: string; ventas: number; compras: number }[]
  entregasPorEstado: { name: string; value: number }[]
  topProductos: { name: string; cantidad: number; total: number }[]
  gastosPorCategoria: { name: string; value: number }[]

  // Activity
  recentInvoices: { id: string; noFactura: string; cliente: string; monto: number; fecha: string; state: string }[]
  recentDeliveries: { id: string; cliente: string; estado: string; fecha: string }[]
  lowStockProducts: { id: string; nombre: string; stock: number; minimo: number }[]

  // Comparison
  ventasPeriodAnterior: number
  comprasPeriodAnterior: number
}

// ─── Constants ───────────────────────────────────────────────────────────────

const CHART_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"]

const CHART_CONFIG: ChartConfig = {
  ventas: { label: "Ventas", color: "#3b82f6" },
  compras: { label: "Compras", color: "#ef4444" },
  ganancia: { label: "Ganancia", color: "#10b981" },
}

const PIE_CONFIG: ChartConfig = {
  Pendiente: { label: "Pendiente", color: "#f59e0b" },
  Entregada: { label: "Entregada", color: "#10b981" },
  Cancelada: { label: "Cancelada", color: "#ef4444" },
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const safeNumber = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

const toDate = (v: any): Date | null => {
  if (!v) return null
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v
  if (typeof v === "string" || typeof v === "number") {
    const d = new Date(v)
    return isNaN(d.getTime()) ? null : d
  }
  if (typeof v?.toDate === "function") {
    const d = v.toDate()
    return d instanceof Date && !isNaN(d.getTime()) ? d : null
  }
  if (typeof v === "object" && typeof v.seconds === "number") {
    const d = new Date(v.seconds * 1000)
    return isNaN(d.getTime()) ? null : d
  }
  return null
}

const isWithinRange = (v: any, start: Date, end: Date) => {
  const d = toDate(v)
  if (!d) return false
  const s = new Date(start); s.setHours(0, 0, 0, 0)
  const e = new Date(end); e.setHours(23, 59, 59, 999)
  return d >= s && d <= e
}

const formatCurrency = (v: number) =>
  `$${Number(v || 0).toLocaleString("es-CO", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`

const formatDate = (v: any) => {
  const d = toDate(v)
  return d ? d.toLocaleDateString("es-CO") : "-"
}

const formatShortDate = (d: Date) => d.toLocaleDateString("es-CO", { day: "2-digit", month: "short" })

const getPeriodLabel = (p: TimePeriod) => {
  switch (p) {
    case "today": return "Hoy"
    case "week": return "Esta semana"
    case "month": return "Este mes"
    case "custom": return "Personalizado"
  }
}

const getDateRange = (period: TimePeriod, customStart?: Date, customEnd?: Date): DateRange => {
  const now = new Date()
  switch (period) {
    case "today": {
      const start = new Date(now); start.setHours(0, 0, 0, 0)
      const end = new Date(now); end.setHours(23, 59, 59, 999)
      return { start, end, label: getPeriodLabel(period) }
    }
    case "week": {
      const start = new Date(now); start.setDate(now.getDate() - now.getDay()); start.setHours(0, 0, 0, 0)
      const end = new Date(now); end.setHours(23, 59, 59, 999)
      return { start, end, label: getPeriodLabel(period) }
    }
    case "month": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1)
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
      return { start, end, label: getPeriodLabel(period) }
    }
    case "custom": {
      return {
        start: customStart || new Date(now.getFullYear(), now.getMonth(), 1),
        end: customEnd || now,
        label: `${customStart ? formatShortDate(customStart) : "..."} - ${customEnd ? formatShortDate(customEnd) : "..."}`
      }
    }
  }
}

const getPreviousRange = (range: DateRange): DateRange => {
  const duration = range.end.getTime() - range.start.getTime()
  const prevStart = new Date(range.start.getTime() - duration)
  const prevEnd = new Date(range.start.getTime() - 1)
  return { start: prevStart, end: prevEnd, label: "Periodo anterior" }
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function AdminDashboard() {
  const router = useRouter()
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("month")
  const [customStart, setCustomStart] = useState("")
  const [customEnd, setCustomEnd] = useState("")
  const [showCustomDates, setShowCustomDates] = useState(false)

  const dateRange = useMemo(() => {
    if (timePeriod === "custom" && customStart && customEnd) {
      return getDateRange("custom", new Date(customStart + "T00:00:00"), new Date(customEnd + "T23:59:59"))
    }
    return getDateRange(timePeriod)
  }, [timePeriod, customStart, customEnd])

  const prevRange = useMemo(() => getPreviousRange(dateRange), [dateRange])

  // ─── Helper: fetch all rows with pagination ──────────────────────────────

  const fetchAll = useCallback(async <T,>(table: string, columnas = "*", pageSize = 1000): Promise<T[]> => {
    const insf = getBackend()
    const all: T[] = []
    let offset = 0
    while (true) {
      const { data } = await insf.database
        .from(table)
        .select(columnas)
        .range(offset, offset + pageSize - 1)
      if (!data || (data as T[]).length === 0) break
      all.push(...(data as T[]))
      offset += pageSize
      if ((data as T[]).length < pageSize) break
    }
    return all
  }, [])

  // ─── Data Loading ──────────────────────────────────────────────────────────

  const loadDashboardData = useCallback(async (): Promise<DashboardData> => {
    const backend = getBackend()

    // Columnas mínimas: evita descargar snapshots JSON gigantes.
    const [facturas, compras, productos, entregas, clientes, gastos, reporteVentas] = await Promise.all([
      fetchAll<any>("facturas", "id,no_factura,fecha,nombre_cliente,cliente,vr_factura,total,anulada").then((rows) =>
        (rows || []).map((f: any) => ({
          id: f.id,
          no_factura: f.no_factura,
          consecutivo: f.no_factura,
          fecha: f.fecha,
          nombre_cliente: f.nombre_cliente,
          cliente: f.cliente,
          vr_factura: f.vr_factura,
          total: f.total,
          anulada: f.anulada,
        }))
      ),
      fetchAll<any>("compras", "id,fecha,total,proveedor_id,proveedor").then((rows) =>
        (rows || []).map((c: any) => ({ id: c.id, fecha: c.fecha, total: c.total, proveedor_id: c.proveedor_id, proveedor: c.proveedor }))
      ),
      fetchAll<any>("productos", "id,nombre,stock,stock_minimo,precio_venta,precio_compra").then((rows) =>
        (rows || []).map((p: any) => ({
          id: p.id,
          nombre: p.nombre,
          stock: p.stock,
          stock_minimo: p.stock_minimo,
          stockMinimo: p.stock_minimo,
          precio_venta: p.precio_venta,
          precioVenta: p.precio_venta,
          precio_compra: p.precio_compra,
        }))
      ),
      fetchAll<any>("entregas", "id,cliente_nombre,cliente,estado,fecha_entrega,fecha_creacion").then((rows) =>
        (rows || []).map((e: any) => ({
          id: e.id,
          cliente_nombre: e.cliente_nombre,
          cliente: e.cliente,
          estado: e.estado,
          fecha_entrega: e.fecha_entrega,
          fecha_creacion: e.fecha_creacion,
        }))
      ),
      fetchAll<any>("clientes", "id,vendedor_id").then((rows) =>
        (rows || []).map((c: any) => ({ id: c.id, vendedor_id: c.vendedor_id }))
      ),
      fetchAll<any>("gastos", "id,fecha,valor,categoria").then((rows) =>
        (rows || []).map((g: any) => ({ fecha: g.fecha, valor: g.valor, categoria: g.categoria }))
      ),
      apiFetch<{ data: { top_productos?: any[] } }>(
        `/reportes/ventas?fecha_from=${encodeURIComponent(dateRange.start.toISOString())}&fecha_to=${encodeURIComponent(dateRange.end.toISOString())}`
      ).then((r) => r?.data ?? {}).catch(() => ({ top_productos: [] })),
    ])

    // Filter by date range
    const facturasInRange = facturas.filter((f) => isWithinRange(f.fecha, dateRange.start, dateRange.end))
    const comprasInRange = compras.filter((c) => isWithinRange(c.fecha, dateRange.start, dateRange.end))
    const gastosInRange = gastos.filter((g) => isWithinRange(g.fecha, dateRange.start, dateRange.end))

    // Previous period for comparison
    const facturasPrev = facturas.filter((f) => isWithinRange(f.fecha, prevRange.start, prevRange.end))
    const comprasPrev = compras.filter((c) => isWithinRange(c.fecha, prevRange.start, prevRange.end))

    // KPIs
    const activeFacturas = facturasInRange.filter((f) => f.anulada !== true && f.anulada !== "true")
    const totalVentas = activeFacturas.reduce((s, f) => s + safeNumber(f.vr_factura || f.total), 0)
    const totalCompras = comprasInRange.reduce((s, c) => s + safeNumber(c.total), 0)
    const totalGastos = gastosInRange.reduce((s, g) => s + safeNumber(g.valor), 0)
    const gananciasNetas = totalVentas - totalCompras - totalGastos
    const margenPromedio = totalVentas > 0 ? (gananciasNetas / totalVentas) * 100 : 0
    const ticketPromedio = activeFacturas.length > 0 ? totalVentas / activeFacturas.length : 0

    const entregasPendientes = entregas.filter((e) => e.estado === "Pendiente")
    const entregasEntregadas = entregas.filter((e) => e.estado === "Entregada")
    const entregasCanceladas = entregas.filter((e) => e.estado === "Cancelada")
    const entregasDevueltas = entregas.filter((e) => e.estado === "Devuelta")

    const bajoStock = productos.filter((p) => (safeNumber(p.stock) || 0) <= 10)
    const valorInventario = productos.reduce((s, p) => s + safeNumber(p.stock) * safeNumber(p.precio_venta || p.precioVenta), 0)

    // Unique suppliers for compras in range
    const proveedoresUnicos = new Set(comprasInRange.map((c) => c.proveedor_id || c.proveedor)).size

    // ─── Chart Data: Ventas vs Compras (monthly trend) ─────────────────────
    const ventasVsCompras: { name: string; Ventas: number; Compras: number; Ganancia: number }[] = []

    // Generate data for the last 6 months
    for (let i = 5; i >= 0; i--) {
      const d = new Date()
      const monthStart = new Date(d.getFullYear(), d.getMonth() - i, 1)
      const monthEnd = new Date(d.getFullYear(), d.getMonth() - i + 1, 0, 23, 59, 59, 999)
      const monthLabel = monthStart.toLocaleDateString("es-CO", { month: "short", year: "2-digit" })

      const v = facturas
        .filter((f) => isWithinRange(f.fecha, monthStart, monthEnd) && f.anulada !== true && f.anulada !== "true")
        .reduce((s, f) => s + safeNumber(f.vr_factura || f.total), 0)

      const c = compras
        .filter((co) => isWithinRange(co.fecha, monthStart, monthEnd))
        .reduce((s, co) => s + safeNumber(co.total), 0)

      ventasVsCompras.push({ name: monthLabel, Ventas: v, Compras: c, Ganancia: v - c })
    }

    // ─── Chart Data: Daily trend (last 7 days) ────────────────────────────
    const ventasTrend: { date: string; ventas: number; compras: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const day = new Date()
      day.setDate(day.getDate() - i)
      const dayStart = new Date(day); dayStart.setHours(0, 0, 0, 0)
      const dayEnd = new Date(day); dayEnd.setHours(23, 59, 59, 999)
      const dayLabel = day.toLocaleDateString("es-CO", { weekday: "short", day: "2-digit" })

      const v = facturas
        .filter((f) => isWithinRange(f.fecha, dayStart, dayEnd) && f.anulada !== true && f.anulada !== "true")
        .reduce((s, f) => s + safeNumber(f.vr_factura || f.total), 0)

      const c = compras
        .filter((co) => isWithinRange(co.fecha, dayStart, dayEnd))
        .reduce((s, co) => s + safeNumber(co.total), 0)

      ventasTrend.push({ date: dayLabel, ventas: v, compras: c })
    }

    // ─── Chart Data: Entregas por estado ──────────────────────────────────
    const entregasPorEstado = [
      { name: "Pendiente", value: entregasPendientes.length },
      { name: "Entregada", value: entregasEntregadas.length },
      { name: "Devuelta", value: entregasDevueltas.length },
      { name: "Cancelada", value: entregasCanceladas.length },
    ].filter((d) => d.value > 0)

    // ─── Chart Data: Top productos vendidos ───────────────────────────────
    const topProductos = (reporteVentas?.top_productos || []).map((p: any) => ({
      name: p.nombre || "Sin nombre",
      cantidad: safeNumber(p.cantidad),
      total: safeNumber(p.total),
    }))

    // ─── Chart Data: Gastos por categoria ─────────────────────────────────
    const gastosCategoriaMap: Record<string, number> = {}
    gastosInRange.forEach((g) => {
      const cat = g.categoria || "Sin categoria"
      gastosCategoriaMap[cat] = (gastosCategoriaMap[cat] || 0) + safeNumber(g.valor)
    })
    const gastosPorCategoria = Object.entries(gastosCategoriaMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)

    // ─── Recent Activity ──────────────────────────────────────────────────
    const recentInvoices = [...facturas]
      .sort((a, b) => (toDate(b.fecha)?.getTime() || 0) - (toDate(a.fecha)?.getTime() || 0))
      .slice(0, 8)
      .map((f) => ({
        id: f.id,
        noFactura: f.no_factura || f.consecutivo || f.id.slice(0, 8),
        cliente: f.nombre_cliente || f.cliente || "Sin cliente",
        monto: safeNumber(f.vr_factura || f.total),
        fecha: f.fecha,
        state: f.anulada === true || f.anulada === "true" ? "anulada" : "activa",
      }))

    const recentDeliveries = [...entregas]
      .sort((a, b) => (toDate(b.fecha_entrega || b.fecha_creacion)?.getTime() || 0) - (toDate(a.fecha_entrega || a.fecha_creacion)?.getTime() || 0))
      .slice(0, 5)
      .map((e) => ({
        id: e.id,
        cliente: e.cliente_nombre || e.cliente || "Sin cliente",
        estado: e.estado || "Pendiente",
        fecha: e.fecha_entrega || e.fecha_creacion,
      }))

    const lowStockProducts = productos
      .filter((p) => (safeNumber(p.stock) || 0) <= (safeNumber(p.stock_minimo || p.stockMinimo) || 10))
      .sort((a, b) => safeNumber(a.stock) - safeNumber(b.stock))
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        nombre: p.nombre || "Sin nombre",
        stock: safeNumber(p.stock),
        minimo: safeNumber(p.stock_minimo || p.stockMinimo) || 10,
      }))

    // ─── Previous period comparison ───────────────────────────────────────
    const activePrev = facturasPrev.filter((f) => f.anulada !== true && f.anulada !== "true")
    const ventasPeriodAnterior = activePrev.reduce((s, f) => s + safeNumber(f.vr_factura || f.total), 0)
    const comprasPeriodAnterior = comprasPrev.reduce((s, c) => s + safeNumber(c.total), 0)

    return {
      totalVentas,
      totalCompras,
      totalGastos,
      gananciasNetas,
      margenPromedio,
      totalFacturas: activeFacturas.length,
      ticketPromedio,
      totalEntregasPendientes: entregasPendientes.length,
      totalEntregasEntregadas: entregasEntregadas.length,
      totalEntregasCanceladas: entregasCanceladas.length,
      totalEntregasDevueltas: entregasDevueltas.length,
      productosTotales: productos.length,
      productosBajoStock: bajoStock.length,
      valorInventario,
      clientesTotales: clientes.length,
      proveedoresActivos: proveedoresUnicos,
      ventasVsCompras,
      ventasTrend,
      entregasPorEstado,
      topProductos,
      gastosPorCategoria,
      recentInvoices,
      recentDeliveries,
      lowStockProducts,
      ventasPeriodAnterior,
      comprasPeriodAnterior,
    }
  }, [dateRange, prevRange, fetchAll])

  const { data, loading, lastUpdate, refetch } = useRealtimeData(
    loadDashboardData,
    ["facturas", "compras", "productos", "entregas", "clientes", "gastos", "devoluciones"]
  )

  // ─── Computed trend percentages ────────────────────────────────────────────

  const trends = useMemo(() => {
    const d = data
    if (!d) return null
    const ventasVar = d.ventasPeriodAnterior > 0
      ? ((d.totalVentas - d.ventasPeriodAnterior) / d.ventasPeriodAnterior) * 100
      : 0
    const comprasVar = d.comprasPeriodAnterior > 0
      ? ((d.totalCompras - d.comprasPeriodAnterior) / d.comprasPeriodAnterior) * 100
      : 0

    return {
      ventas: { value: Math.abs(ventasVar).toFixed(1), isPositive: ventasVar >= 0 },
      compras: { value: Math.abs(comprasVar).toFixed(1), isPositive: comprasVar <= 0 },
      ganancias: { value: d.margenPromedio.toFixed(1), isPositive: d.gananciasNetas >= 0 },
    }
  }, [data])

  // ─── Custom date handler ──────────────────────────────────────────────────

  const handlePeriodChange = (p: TimePeriod) => {
    setTimePeriod(p)
    setShowCustomDates(p === "custom")
  }

  // ─── Loading State ────────────────────────────────────────────────────────

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Cargando dashboard...</p>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center space-y-3">
          <p className="text-muted-foreground">No se pudo cargar el dashboard.</p>
          <Button variant="outline" className="bg-transparent" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      </div>
    )
  }

  const d = data

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Tablero Estadistico Principal</h1>
          <p className="text-muted-foreground mt-1">
            Resumen general de tu negocio &mdash; {dateRange.label}
          </p>
          {lastUpdate && (
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <RotateCcw className="h-3 w-3" />
              Actualizado: {lastUpdate.toLocaleTimeString("es-CO")}
            </p>
          )}
        </div>

        {/* Time Period Selector */}
        <div className="flex flex-col gap-2">
          <Tabs value={timePeriod} onValueChange={(v) => handlePeriodChange(v as TimePeriod)}>
            <TabsList className="grid grid-cols-4 h-9">
              <TabsTrigger value="today" className="text-xs px-2">
                <CalendarClock className="h-3.5 w-3.5 sm:mr-1" />
                <span className="hidden sm:inline">Hoy</span>
              </TabsTrigger>
              <TabsTrigger value="week" className="text-xs px-2">
                <CalendarDays className="h-3.5 w-3.5 sm:mr-1" />
                <span className="hidden sm:inline">Semana</span>
              </TabsTrigger>
              <TabsTrigger value="month" className="text-xs px-2">
                <CalendarRange className="h-3.5 w-3.5 sm:mr-1" />
                <span className="hidden sm:inline">Mes</span>
              </TabsTrigger>
              <TabsTrigger value="custom" className="text-xs px-2">
                <Calendar className="h-3.5 w-3.5 sm:mr-1" />
                <span className="hidden sm:inline">Custom</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {showCustomDates && (
            <div className="flex gap-2">
              <Input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-8 text-xs"
              />
              <Input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* ─── KPI Cards — single row of 8 ────────────────────────────────── */}
      <div className="grid gap-2 grid-cols-4 lg:grid-cols-8">
        <KpiCard title="Total Ventas"        value={formatCurrency(d.totalVentas)}              icon={DollarSign}   iconColor="text-emerald-600" iconBg="bg-emerald-50 dark:bg-emerald-950/30" change={`${trends?.ventas.value}% vs anterior`}                    trend={trends?.ventas.isPositive ? "up" : "down"} />
        <KpiCard title="Ganancias Netas"     value={formatCurrency(d.gananciasNetas)}            icon={PiggyBank}    iconColor="text-blue-600"    iconBg="bg-blue-50 dark:bg-blue-950/30"       change={`Margen: ${d.margenPromedio.toFixed(1)}%`}                 trend={d.gananciasNetas >= 0 ? "up" : "down"} />
        <KpiCard title="Total Compras"       value={formatCurrency(d.totalCompras)}              icon={ShoppingCart} iconColor="text-violet-600"  iconBg="bg-violet-50 dark:bg-violet-950/30"   change={`${trends?.compras.value}% vs anterior`}                   trend={trends?.compras.isPositive ? "up" : "down"} />
        <KpiCard title="Ticket Promedio"     value={formatCurrency(d.ticketPromedio)}            icon={Receipt}      iconColor="text-amber-600"   iconBg="bg-amber-50 dark:bg-amber-950/30"     change={`${d.totalFacturas} facturas`}                             trend="up" />
        <KpiCard title="Entregas Pendientes" value={d.totalEntregasPendientes.toString()}        icon={Truck}        iconColor="text-orange-600"  iconBg="bg-orange-50 dark:bg-orange-950/30"   change={`${d.totalEntregasEntregadas} entregadas · ${d.totalEntregasDevueltas} devueltas`}                 trend={d.totalEntregasPendientes > 5 ? "down" : "up"} />
        <KpiCard title="Productos"           value={d.productosTotales.toString()}               icon={Package}      iconColor="text-cyan-600"    iconBg="bg-cyan-50 dark:bg-cyan-950/30"       change={`${d.productosBajoStock} bajo stock`}                      trend={d.productosBajoStock > 0 ? "down" : "up"} />
        <KpiCard title="Clientes"            value={d.clientesTotales.toString()}                icon={Users}        iconColor="text-purple-600"  iconBg="bg-purple-50 dark:bg-purple-950/30"   change={`${d.proveedoresActivos} proveedores`}                     trend="up" />
        <KpiCard title="Valor Inventario"    value={formatCurrency(d.valorInventario)}           icon={Wallet}       iconColor="text-teal-600"    iconBg="bg-teal-50 dark:bg-teal-950/30"       change={`${d.productosTotales} productos`}                         trend="up" />
      </div>

      {/* ─── Charts Row 1: Revenue + Trend ───────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Ventas vs Compras vs Ganancia */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart className="h-5 w-5 text-primary" />
              Ventas vs Compras (6 meses)
            </CardTitle>
            <CardDescription>Comparativa mensual de ingresos y costos</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={CHART_CONFIG} className="min-h-[250px]">
              <BarChart data={d.ventasVsCompras}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" className="text-xs" tick={{ fontSize: 11 }} />
                <YAxis className="text-xs" tick={{ fontSize: 11 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Legend />
                <Bar dataKey="Ventas" fill="var(--color-ventas)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Compras" fill="var(--color-compras)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Ganancia" fill="var(--color-ganancia)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Tendencia 7 dias */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-5 w-5 text-primary" />
              Tendencia Diaria (7 dias)
            </CardTitle>
            <CardDescription>Flujo de ventas y compras por dia</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={CHART_CONFIG} className="min-h-[250px]">
              <LineChart data={d.ventasTrend}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" className="text-xs" tick={{ fontSize: 11 }} />
                <YAxis className="text-xs" tick={{ fontSize: 11 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Legend />
                <Line type="monotone" dataKey="ventas" stroke="var(--color-ventas)" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="compras" stroke="var(--color-compras)" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* ─── Charts Row 2: Entregas + Top Productos ──────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Entregas por Estado */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Truck className="h-5 w-5 text-primary" />
              Estado Entregas
            </CardTitle>
            <CardDescription>Distribucion general</CardDescription>
          </CardHeader>
          <CardContent>
            {d.entregasPorEstado.length > 0 ? (
              <ChartContainer config={PIE_CONFIG} className="min-h-[200px]">
                <PieChart>
                  <Pie
                    data={d.entregasPorEstado}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {d.entregasPorEstado.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <ChartTooltip content={<ChartTooltipContent />} />
                </PieChart>
              </ChartContainer>
            ) : (
              <div className="flex items-center justify-center h-[200px] text-muted-foreground">
                Sin entregas registradas
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Productos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-5 w-5 text-primary" />
              Top Productos
            </CardTitle>
            <CardDescription>Mas vendidos por ingresos</CardDescription>
          </CardHeader>
          <CardContent>
            {d.topProductos.length > 0 ? (
              <div className="space-y-3">
                {d.topProductos.slice(0, 6).map((p, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-mono text-muted-foreground w-5">{i + 1}</span>
                      <span className="text-sm truncate">{p.name}</span>
                    </div>
                    <span className="text-sm font-semibold text-foreground ml-2">{formatCurrency(p.total)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-[200px] text-muted-foreground">
                Sin datos de productos
              </div>
            )}
          </CardContent>
        </Card>

        {/* Gastos por Categoria */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Percent className="h-5 w-5 text-primary" />
              Gastos por Categoria
            </CardTitle>
            <CardDescription>Distribucion en el periodo</CardDescription>
          </CardHeader>
          <CardContent>
            {d.gastosPorCategoria.length > 0 ? (
              <div className="space-y-3">
                {d.gastosPorCategoria.slice(0, 6).map((g, i) => {
                  const total = d.gastosPorCategoria.reduce((s, x) => s + x.value, 0)
                  const pct = total > 0 ? ((g.value / total) * 100).toFixed(0) : "0"
                  return (
                    <div key={i} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{g.name}</span>
                        <span className="font-semibold">{formatCurrency(g.value)}</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center h-[200px] text-muted-foreground">
                Sin gastos registrados
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ─── Activity Row ────────────────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Invoices */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-5 w-5 text-primary" />
              Facturas Recientes
            </CardTitle>
            <CardDescription>Ultimas facturas registradas</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
              {d.recentInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors cursor-pointer"
                  onClick={() => router.push(`/dashboard/facturacion?preview=${encodeURIComponent(inv.noFactura)}`)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {inv.state === "anulada" ? (
                      <XCircle className="h-8 w-8 text-destructive flex-shrink-0" />
                    ) : (
                      <CheckCircle2 className="h-8 w-8 text-emerald-500 flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{inv.noFactura} - {inv.cliente}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(inv.fecha)}</p>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-3">
                    <p className="text-sm font-bold">{formatCurrency(inv.monto)}</p>
                    <Badge variant={inv.state === "anulada" ? "destructive" : "default"} className="text-[10px]">
                      {inv.state === "anulada" ? "Anulada" : "Activa"}
                    </Badge>
                  </div>
                </div>
              ))}
              {d.recentInvoices.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-10 w-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Sin facturas registradas</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Low Stock Alerts + Recent Deliveries */}
        <div className="space-y-6">
          {/* Low Stock Alert */}
          {d.lowStockProducts.length > 0 && (
            <Card className="border-amber-300 dark:border-amber-800">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="h-5 w-5" />
                  Alertas de Stock Bajo
                </CardTitle>
                <CardDescription>Productos que requieren reabastecimiento</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {d.lowStockProducts.map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-2 rounded-lg bg-amber-50 dark:bg-amber-950/20">
                      <div>
                        <p className="text-sm font-medium">{p.nombre}</p>
                        <p className="text-xs text-muted-foreground">Minimo requerido: {p.minimo}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-red-600">{p.stock}</p>
                        <p className="text-[10px] text-muted-foreground">unidades</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent Deliveries */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Truck className="h-5 w-5 text-primary" />
                Entregas Recientes
              </CardTitle>
              <CardDescription>Ultimas entregas realizadas</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-[250px] overflow-y-auto pr-2">
                {d.recentDeliveries.map((del) => (
                  <div
                    key={del.id}
                    className="flex items-center justify-between p-3 rounded-lg border bg-card"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{del.cliente}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(del.fecha)}</p>
                    </div>
                    <Badge
                      variant={
                        del.estado === "Entregada" ? "default" :
                        del.estado === "Cancelada" ? "destructive" :
                        "secondary"
                      }
                      className="flex-shrink-0 ml-3"
                    >
                      {del.estado}
                    </Badge>
                  </div>
                ))}
                {d.recentDeliveries.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Truck className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">Sin entregas registradas</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function KpiCard({
  title,
  value,
  icon: Icon,
  iconColor,
  iconBg,
  change,
  trend,
}: {
  title: string
  value: string
  icon: React.ComponentType<{ className?: string }>
  iconColor: string
  iconBg: string
  change: string
  trend: "up" | "down"
}) {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-3">
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-[11px] font-medium text-muted-foreground leading-tight">{title}</p>
          <div className={`p-1 rounded-md ${iconBg}`}>
            <Icon className={`h-3 w-3 ${iconColor}`} />
          </div>
        </div>
        <div className="text-base font-bold text-foreground leading-tight">{value}</div>
        <div className={`flex items-center gap-0.5 text-[10px] mt-1 ${
          trend === "up" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
        }`}>
          {trend === "up" ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
          <span className="truncate">{change}</span>
        </div>
      </CardContent>
    </Card>
  )
}
