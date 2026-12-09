"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from "recharts"
import { getBackend, selectAll } from "@/lib/backend"
import { useAuth } from "@/contexts/auth-context"
import { useCompanyConfig } from "@/contexts/company-config-context"
import { useRealtime } from "@/contexts/realtime-provider"
import { useToast } from "@/hooks/use-toast"
import {
  Download,
  Calendar,
  TrendingUp,
  Package,
  Truck,
  ShoppingCart,
  BarChart3,
  DollarSign,
  Users,
  TrendingDown,
  PieChart as PieChartIcon,
  Loader2,
  AlertTriangle,
  Receipt,
  RotateCcw,
  Search,
  X,
  Percent,
} from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import * as XLSX from "xlsx"

interface DateRange {
  start: Date
  end: Date
}

// Colombia UTC-5: start = midnight COT = 05:00 UTC
function colStartISO(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, "0")
  const day = String(d.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}T05:00:00.000Z`
}

// Colombia UTC-5: date-only string for display
function colDateStr(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, "0")
  const day = String(d.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

// Colombia UTC-5: end = 23:59:59 COT = next day 04:59:59.999 UTC
function colEndISO(d: Date): string {
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1))
  const y = next.getUTCFullYear()
  const m = String(next.getUTCMonth() + 1).padStart(2, "0")
  const day = String(next.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}T04:59:59.999Z`
}

// Fecha de hoy en Colombia (UTC-5): medianoche UTC del día colombiano actual
function hoyColombia(): Date {
  const col = new Date(Date.now() - 5 * 60 * 60 * 1000)
  return new Date(Date.UTC(col.getUTCFullYear(), col.getUTCMonth(), col.getUTCDate()))
}

async function fetchAllFrom<T = any>(table: string, orderField = "id"): Promise<T[]> {
  const { selectAll } = await import("@/lib/backend")
  return selectAll<T>(table, { order: { column: orderField, ascending: false } })
}

interface Venta {
  id: string
  noFactura?: string
  nombreCliente?: string
  vendedor?: string
  vrFactura?: number
  total?: number
  fecha?: string
}

interface Compra {
  id: string
  noCompra?: string
  proveedor?: string
  totalCompra?: number
  fecha?: unknown
  estado?: string
}

interface Gasto {
  id: string
  nombre?: string
  descripcion?: string
  categoria?: string
  fecha?: unknown
  valor?: number
  proveedor?: string
  proveedorId?: string | null
  numeroComprobante?: string
  estadoPago?: "Pendiente" | "Parcial" | "Pagado" | string
  montoPagado?: number
  saldoPendiente?: number
  historialPagos?: any[]
  createdBy?: string
  createdAt?: unknown
}

interface Producto {
  id: string
  codigo?: string
  nombre?: string
  categoria?: string
  stock?: number
  stockMinimo?: number
  precioVenta?: number
  costoCompra?: number
}

interface MargenProducto {
  id: string
  codigo?: string
  nombre?: string
  categoria?: string
  stock: number
  costo: number
  precioVenta: number
  gananciaUnidad: number
  margenPct: number
  unidadesVendidas: number
  utilidadVendida: number
  gananciaPotencialVentas: number
}

interface Entrega {
  id: string
  consecutivo?: string
  clienteNombre?: string
  distribuidorNombre?: string
  distribuidorId?: string
  total?: number
  totalDevuelto?: number
  estado?: string
  fechaEntrega?: string
  horaEntrega?: string
  fechaCreacion?: unknown
  productos?: { nombre: string; codigo: string; cantidad: number; precioUnitario: number }[]
  cantidadProductos?: number
  devolucionesCount?: number
  devoluciones?: { consecutivo: string; total: number; productos?: { nombre: string; codigo: string; cantidadDevuelta: number; subtotal: number }[] }[]
  vendedor?: string
}

interface DevolucionProductoReporte {
  productoId: string
  nombre: string
  codigo: string
  cantidadOriginal: number
  cantidadDevuelta: number
  precioUnitario: number
  subtotal: number
  motivo: string
}

interface DevolucionReporte {
  id: string
  consecutivo: string
  noFactura: string
  clienteNombre: string
  vendedor: string
  distribuidor?: string
  productos: DevolucionProductoReporte[]
  total: number
  motivo: string
  estado: "Pendiente" | "Aprobada" | "Rechazada" | "Completada"
  creadaPor: string
  fechaCreacion: string
  stockRestaurado: boolean
  aprobadaPor?: string
  motivoRechazo?: string
}

interface Cliente {
  id: string
  nombre?: string
  telefono?: string
  celular?: string
  poblacion?: string
  negocio?: string
  nit?: string
  vendedor?: string
  estado?: string
}

interface VentaPorVendedor {
  vendedor: string
  monto: number
  cantidad: number
}

interface EntregasPorEstado {
  Pendiente: number
  Entregada: number
  Devuelta: number
  Cancelada: number
}

interface ChartData {
  name: string
  value: number
  [key: string]: any
}

interface ProductoBestSeller {
  nombre: string
  codigo: string
  cantidad: number
  total: number
}

const CHART_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
]

const formatCurrency = (value: number) =>
  `$${Number(value || 0).toLocaleString("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`

const safeNumber = (value: unknown) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

const toDateValue = (value: any): Date | null => {
  if (!value) return null
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(value + "T00:00:00Z")
    return isNaN(d.getTime()) ? null : d
  }
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value)
    return isNaN(d.getTime()) ? null : d
  }
  if (typeof value?.toDate === "function") {
    const d = value.toDate()
    return d instanceof Date && !isNaN(d.getTime()) ? d : null
  }
  if (typeof value === "object" && value !== null && typeof value.seconds === "number") {
    const d = new Date(value.seconds * 1000)
    return isNaN(d.getTime()) ? null : d
  }
  return null
}

const formatDate = (date?: any) => {
  const d = toDateValue(date)
  if (!d) return "-"
  return d.toLocaleDateString("es-CO")
}

const formatTime = (date?: any) => {
  const d = toDateValue(date)
  if (!d) return "-"
  return d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", hour12: true })
}

const toISO = (date: Date) => date.toISOString()

const getFieldDateString = (value?: any) => {
  const d = toDateValue(value)
  return d ? d.toISOString() : ""
}

const toDateStr = (d: Date) => {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, "0")
  const day = String(d.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

const isWithinRange = (value: any, start: Date, end: Date) => {
  const d = toDateValue(value)
  if (!d) return false
  const dStr = toDateStr(d)
  const sStr = toDateStr(start)
  const eStr = toDateStr(end)
  return dStr >= sStr && dStr <= eStr
}

export default function ReportesPage() {
  const { user } = useAuth()
  const { config: companyConfig } = useCompanyConfig()
  const { subscribe, unsubscribe, isConnected } = useRealtime()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState("dashboard")
  const [rangeActive, setRangeActive] = useState(true)
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const start = new Date(Date.UTC(2000, 0, 1))
    const end = hoyColombia()
    return { start, end }
  })
  const [activePreset, setActivePreset] = useState("all")
  const [loading, setLoading] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [tablePages, setTablePages] = useState<Record<string, number>>({})
  const PAGE_SIZE = 25
  const tp = (key: string) => tablePages[key] || 0
  const sp = (key: string, page: number) => setTablePages((prev) => ({ ...prev, [key]: page }))

  // Reset pagination when date range changes
  const prevRangeKey = useRef("")
  useEffect(() => {
    const key = `${dateRange.start.getTime()}-${dateRange.end.getTime()}`
    if (prevRangeKey.current && prevRangeKey.current !== key) {
      setTablePages({})
    }
    prevRangeKey.current = key
  }, [dateRange])

  // Realtime subscription for ALL tables (use global provider; avoids unsubscribing channels used elsewhere)
  useEffect(() => {
    if (!isConnected) return

    const client = getBackend()
    const tables = ["facturas", "compras", "productos", "entregas", "clientes", "gastos", "devoluciones"]
    const bump = () => setRefreshKey((k) => k + 1)

    for (const table of tables) {
      void subscribe(table)
      client.realtime.on(`${table}:*`, bump)
      client.realtime.on(`INSERT_${table}`, bump)
      client.realtime.on(`UPDATE_${table}`, bump)
      client.realtime.on(`DELETE_${table}`, bump)
    }

    return () => {
      for (const table of tables) {
        client.realtime.off(`${table}:*`, bump)
        client.realtime.off(`INSERT_${table}`, bump)
        client.realtime.off(`UPDATE_${table}`, bump)
        client.realtime.off(`DELETE_${table}`, bump)
        unsubscribe(table)
      }
    }
  }, [isConnected, subscribe, unsubscribe])

  const [ventasMes, setVentasMes] = useState(0)
  const [comprasMes, setComprasMes] = useState(0)
  const [gananciasMes, setGananciasMes] = useState(0)
  const [inventarioTotal, setInventarioTotal] = useState(0)
  const [entregasPendientes, setEntregasPendientes] = useState(0)
  const [clientesTotales, setClientesTotales] = useState(0)

  const [ventasData, setVentasData] = useState<Venta[]>([])

  const [comprasData, setComprasData] = useState<Compra[]>([])
  const [comprasPorEstado, setComprasPorEstado] = useState<ChartData[]>([])
  const [comprasPorProveedor, setComprasPorProveedor] = useState<ChartData[]>([])

  const [gananciasData, setGananciasData] = useState<ChartData[]>([])
  const [totalGanancias, setTotalGanancias] = useState(0)
  const [margenPromedio, setMargenPromedio] = useState(0)

  const [gastosData, setGastosData] = useState<Gasto[]>([])
  const [totalGastos, setTotalGastos] = useState(0)
  const [gastosDetalleData, setGastosDetalleData] = useState<ChartData[]>([])

  const [clientesData, setClientesData] = useState<Cliente[]>([])
  const [clientesPorCiudad, setClientesPorCiudad] = useState<ChartData[]>([])

  const [productosVendidos, setProductosVendidos] = useState<ChartData[]>([])
  const [productosTable, setProductosTable] = useState<ProductoBestSeller[]>([])

  const [categoriasData, setCategoriasData] = useState<ChartData[]>([])

  const [inventarioBajoStock, setInventarioBajoStock] = useState<Producto[]>([])
  const [inventarioLista, setInventarioLista] = useState<Producto[]>([])
  const [margenProductos, setMargenProductos] = useState<MargenProducto[]>([])

  const [entregas, setEntregas] = useState<Entrega[]>([])
  const [entregasPorEstado, setEntregasPorEstado] = useState<EntregasPorEstado>({
    Pendiente: 0,
    Entregada: 0,
    Devuelta: 0,
    Cancelada: 0,
  })

  const [comparativaData, setComparativaData] = useState<ChartData[]>([])
  const [comparativaVentas, setComparativaVentas] = useState(0)
  const [comparativaAnterior, setComparativaAnterior] = useState(0)

  const [devolucionesData, setDevolucionesData] = useState<DevolucionReporte[]>([])
  const [devViewMode, setDevViewMode] = useState<"devoluciones" | "productos">("devoluciones")
  const [filtroDevVendedor, setFiltroDevVendedor] = useState("todos")
  const [filtroDevCliente, setFiltroDevCliente] = useState("")
  const [filtroDevProducto, setFiltroDevProducto] = useState("")
  const [filtroDevEstado, setFiltroDevEstado] = useState("todos")
  const [filtroDevDistribuidor, setFiltroDevDistribuidor] = useState("todos")
  const [devSoloParciales, setDevSoloParciales] = useState(false)
  const [filtroVentasVendedor, setFiltroVentasVendedor] = useState("todos")
  const [filtroEstado, setFiltroEstado] = useState("todos")
  const [filtroDistribuidor, setFiltroDistribuidor] = useState("todos")
  const [filtroEntregasVendedor, setFiltroEntregasVendedor] = useState("todos")
  const [filtroUtilidadCategoria, setFiltroUtilidadCategoria] = useState("todos")
  const [filtroUtilidadVendedor, setFiltroUtilidadVendedor] = useState("todos")
  const [utilidadCategorias, setUtilidadCategorias] = useState<{ id: string; nombre: string }[]>([])
  const [utilidadVendedores, setUtilidadVendedores] = useState<string[]>([])
  const [entregaExpandId, setEntregaExpandId] = useState<string | null>(null)
  const entregaTabInitRef = useRef(false)
  const entregaLoadIdRef = useRef(0)

  const handleDateChange = (type: keyof DateRange, value: string) => {
    if (!value) return
    const d = new Date(value + "T00:00:00Z")
    if (isNaN(d.getTime())) return
    setDateRange((prev) => ({ ...prev, [type]: d }))
    setActivePreset("")
    setRangeActive(true)
  }

  const applyPreset = useCallback((preset: string) => {
    const nowUTC = hoyColombia()
    const start = new Date(nowUTC)
    if (preset === "today") { start.setUTCDate(start.getUTCDate()); setDateRange({ start, end: nowUTC }) }
    else if (preset === "week") {
      const day = start.getUTCDay()
      start.setUTCDate(start.getUTCDate() - day)
      setDateRange({ start, end: nowUTC })
    }
    else if (preset === "month") { start.setUTCDate(1); setDateRange({ start, end: nowUTC }) }
    else if (preset === "3months") { start.setUTCMonth(start.getUTCMonth() - 3); start.setUTCDate(1); setDateRange({ start, end: nowUTC }) }
    else if (preset === "6months") { start.setUTCMonth(start.getUTCMonth() - 6); start.setUTCDate(1); setDateRange({ start, end: nowUTC }) }
    else if (preset === "year") { start.setUTCFullYear(start.getUTCFullYear() - 1); start.setUTCDate(1); setDateRange({ start, end: nowUTC }) }
    else if (preset === "all") { start.setUTCFullYear(2000); start.setUTCMonth(0); start.setUTCDate(1); setDateRange({ start, end: nowUTC }) }
    setActivePreset(preset)
    setRangeActive(true)
  }, [])

  const comprasFiltradas = useMemo(
    () => comprasData.filter((c) => isWithinRange(c.fecha, dateRange.start, dateRange.end)),
    [comprasData, dateRange]
  )

  const gastosFiltrados = useMemo(
    () => gastosData.filter((g) => isWithinRange(g.fecha, dateRange.start, dateRange.end)),
    [gastosData, dateRange]
  )

  const devolucionesFiltradas = useMemo(() => {
    return devolucionesData.filter((d) => {
      const matchVendedor = filtroDevVendedor === "todos" || d.vendedor === filtroDevVendedor
      const matchCliente = !filtroDevCliente || d.clienteNombre.toLowerCase().includes(filtroDevCliente.toLowerCase())
      const matchEstado = filtroDevEstado === "todos" || d.estado === filtroDevEstado
      const matchDistribuidor = filtroDevDistribuidor === "todos" || (d.distribuidor || "") === filtroDevDistribuidor
      const matchProducto = !filtroDevProducto || d.productos.some(
        (p) =>
          p.nombre.toLowerCase().includes(filtroDevProducto.toLowerCase()) ||
          p.codigo.toLowerCase().includes(filtroDevProducto.toLowerCase())
      )
      return matchVendedor && matchCliente && matchEstado && matchDistribuidor && matchProducto
    })
  }, [devolucionesData, filtroDevVendedor, filtroDevCliente, filtroDevEstado, filtroDevDistribuidor, filtroDevProducto])

  // Devoluciones "parciales": al menos un producto se devolvió incompleto (cantidadDevuelta < cantidadOriginal)
  const devolucionesParciales = useMemo(
    () => devolucionesFiltradas.filter((d) => d.productos.some((p) => p.cantidadDevuelta < p.cantidadOriginal)),
    [devolucionesFiltradas]
  )

  const devolucionesParaExport = useMemo(
    () => (devSoloParciales ? devolucionesParciales : devolucionesFiltradas),
    [devSoloParciales, devolucionesParciales, devolucionesFiltradas]
  )

  const ventasFiltradas = useMemo(
    () => filtroVentasVendedor === "todos"
      ? ventasData
      : ventasData.filter((v) => v.vendedor === filtroVentasVendedor),
    [ventasData, filtroVentasVendedor]
  )

  const ventasPorVendedor = useMemo(() => {
    const vendedorMap: Record<string, { monto: number; cantidad: number }> = {}
    ventasFiltradas.forEach((v) => {
      const key = v.vendedor || "Sin asignar"
      const monto = safeNumber(v.vrFactura || v.total)
      if (!vendedorMap[key]) vendedorMap[key] = { monto: 0, cantidad: 0 }
      vendedorMap[key].monto += monto
      vendedorMap[key].cantidad += 1
    })
    return Object.entries(vendedorMap)
      .map(([vendedor, v]) => ({ vendedor, monto: v.monto, cantidad: v.cantidad }))
      .sort((a, b) => b.monto - a.monto)
  }, [ventasFiltradas])

  const ventasChartData = useMemo(
    () => ventasPorVendedor.map((r) => ({ name: r.vendedor, value: r.monto })),
    [ventasPorVendedor]
  )

  // ─── Dashboard KPIs ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const start = colStartISO(dateRange.start)
        const end = colEndISO(dateRange.end)

        const [
          facturasRows,
          comprasRows,
          productosRows,
          entregasRows,
          clientesRows,
          gastosRows,
        ] = await Promise.all([
          selectAll<any>("facturas", { columns: "vr_factura,total,anulada", eq: { anulada: false }, gte: { fecha: start }, lte: { fecha: end } }),
          selectAll<any>("compras", { columns: "total,numero_compra,proveedor_nombre,fecha,estado", gte: { fecha: start }, lte: { fecha: end } }),
          selectAll<any>("productos", { columns: "stock" }),
          selectAll<any>("entregas", { columns: "id,estado", eq: { estado: "Pendiente" } }),
          selectAll<any>("clientes", { columns: "id" }),
          selectAll<any>("gastos", { columns: "valor", gte: { fecha: start }, lte: { fecha: end } }),
        ])

        const tv = (facturasRows || []).reduce((s: number, r: any) => s + safeNumber(r.vr_factura || r.total), 0)

        const comprasFiltradas: Compra[] = (comprasRows || []).map((row: any) => ({
          id: row.id, noCompra: row.numero_compra, proveedor: row.proveedor_nombre,
          totalCompra: safeNumber(row.total), fecha: row.fecha, estado: row.estado
        }))
        const tc = comprasFiltradas.reduce((s, d) => s + safeNumber(d.totalCompra), 0)

        const tgastos = (gastosRows || []).reduce((s: number, g: any) => s + safeNumber(g.valor), 0)

        setVentasMes(tv)
        setComprasMes(tc)
        setGananciasMes(tv - tc - tgastos)
        setInventarioTotal((productosRows || []).length)
        setEntregasPendientes((entregasRows || []).length)
        setClientesTotales((clientesRows || []).length)
      } catch (err) {
        console.error("[Reportes] Dashboard KPIs error:", err)
        toast({ title: "Error", description: "No se pudieron cargar los KPIs.", variant: "destructive" })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [dateRange, user, toast, refreshKey, rangeActive])

  // ─── Ventas ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "ventas" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const start = colStartISO(dateRange.start)
        const end = colEndISO(dateRange.end)
        const rows = await selectAll<any>("facturas", {
          columns: "id,no_factura,nombre_cliente,vendedor,vr_factura,total,fecha",
          eq: { anulada: false },
          gte: { fecha: start },
          lte: { fecha: end },
        })
        const ventas: Venta[] = (rows || []).map((row: any) => ({
          id: row.id, noFactura: row.no_factura, nombreCliente: row.nombre_cliente,
          vendedor: row.vendedor, vrFactura: safeNumber(row.vr_factura),
          total: safeNumber(row.total), fecha: getFieldDateString(row.fecha)
        }))
        setVentasData(ventas)
      } catch (err) {
        console.error("[Reportes] Ventas error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, dateRange, user, refreshKey, rangeActive])

  // ─── Compras ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "compras" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const start = colStartISO(dateRange.start)
        const end = colEndISO(dateRange.end)
        const rows = await selectAll<any>("compras", {
          columns: "id,numero_compra,proveedor_nombre,total,fecha,estado",
          gte: { fecha: start },
          lte: { fecha: end },
        })
        const compras: Compra[] = (rows || []).map((row: any) => ({
          id: row.id, noCompra: row.numero_compra, proveedor: row.proveedor_nombre,
          totalCompra: safeNumber(row.total), fecha: row.fecha, estado: row.estado
        }))

        setComprasData(compras)

        const estadoMap: Record<string, number> = {}
        const proveedorMap: Record<string, number> = {}
        compras.forEach((c) => {
          const estado = c.estado || "Pendiente"
          estadoMap[estado] = (estadoMap[estado] || 0) + 1
          const proveedor = c.proveedor || "Sin proveedor"
          proveedorMap[proveedor] = (proveedorMap[proveedor] || 0) + safeNumber(c.totalCompra)
        })

        setComprasPorEstado(Object.entries(estadoMap).map(([name, value]) => ({ name, value })))
        setComprasPorProveedor(
          Object.entries(proveedorMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8)
        )
      } catch (err) {
        console.error("[Reportes] Compras error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, dateRange, user, refreshKey, rangeActive])

  // ─── Ganancias ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "ganancias" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const start = colStartISO(dateRange.start)
        const end = colEndISO(dateRange.end)
        const [facRows, compRows, gastosRows] = await Promise.all([
          selectAll<any>("facturas", { columns: "vr_factura,total", eq: { anulada: false }, gte: { fecha: start }, lte: { fecha: end } }),
          selectAll<any>("compras", { columns: "total", gte: { fecha: start }, lte: { fecha: end } }),
          selectAll<any>("gastos", { columns: "valor", gte: { fecha: start }, lte: { fecha: end } }),
        ])

        const tv = (facRows || []).reduce((s: number, r: any) => s + safeNumber(r.vr_factura || r.total), 0)
        const tc = (compRows || []).reduce((s: number, r: any) => s + safeNumber(r.total), 0)
        const tgastos = (gastosRows || []).reduce((s: number, r: any) => s + safeNumber(r.valor), 0)

        const gan = tv - tc - tgastos
        setTotalGanancias(gan)
        setMargenPromedio(tv > 0 ? (gan / tv) * 100 : 0)
        setGananciasData([
          { name: "Ventas", value: tv },
          { name: "Compras", value: tc },
          { name: "Gastos", value: tgastos },
          { name: "Ganancias netas", value: gan },
        ])
      } catch (err) {
        console.error("[Reportes] Ganancias error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, dateRange, user, refreshKey, rangeActive])

  // ─── Gastos ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "gastos" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const start = colStartISO(dateRange.start)
        const end = colEndISO(dateRange.end)
        const rows = await selectAll<any>("gastos", {
          columns: "id,nombre,descripcion,categoria,fecha,valor,proveedor,proveedor_id,numero_comprobante,estado_pago,monto_pagado,saldo_pendiente,historial_pagos,created_by,created_at",
          gte: { fecha: start },
          lte: { fecha: end },
        })
        const gastosRows: Gasto[] = (rows || []).map((row: any) => ({
          id: row.id, nombre: row.nombre, descripcion: row.descripcion, categoria: row.categoria,
          fecha: row.fecha, valor: safeNumber(row.valor), proveedor: row.proveedor,
          proveedorId: row.proveedor_id ?? null, numeroComprobante: row.numero_comprobante,
          estadoPago: row.estado_pago, montoPagado: safeNumber(row.monto_pagado),
          saldoPendiente: safeNumber(row.saldo_pendiente), historialPagos: row.historial_pagos || [],
          createdBy: row.created_by, createdAt: row.created_at,
        }))

        setGastosData(gastosRows)

        const grouped: Record<string, number> = {}
        let total = 0
        gastosRows.forEach((g) => {
          const val = safeNumber(g.valor)
          total += val
          const key = g.categoria || g.proveedor || "Sin categoría"
          grouped[key] = (grouped[key] || 0) + val
        })

        setTotalGastos(total)
        setGastosDetalleData(
          Object.entries(grouped).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
        )
      } catch (err) {
        console.error("[Reportes] Gastos error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, dateRange, user, refreshKey, rangeActive])

  // ─── Clientes ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "clientes" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const rows = await selectAll<any>("clientes", {
          columns: "id,nombre,telefono,poblacion,negocio,nit,vendedor,estado",
        })
        const clientes: Cliente[] = (rows || []).map((row: any) => ({
          id: row.id, nombre: row.nombre, telefono: row.telefono,
          poblacion: row.poblacion, negocio: row.negocio, nit: row.nit,
          vendedor: row.vendedor, estado: row.estado
        }))
        setClientesData(clientes)

        const pobMap: Record<string, number> = {}
        clientes.forEach((c) => {
          const pob = c.poblacion || "Sin población"
          pobMap[pob] = (pobMap[pob] || 0) + 1
        })
        setClientesPorCiudad(
          Object.entries(pobMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
        )
      } catch (err) {
        console.error("[Reportes] Clientes error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, user, refreshKey, rangeActive])

  // ─── Productos ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "productos" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const start = colStartISO(dateRange.start)
        const end = colEndISO(dateRange.end)
        const facturasRows = await selectAll<any>("facturas", {
          columns: "productos",
          eq: { anulada: false },
          gte: { fecha: start },
          lte: { fecha: end },
        })
        const prodMap: Record<string, ProductoBestSeller> = {}
        ;(facturasRows || []).forEach((row: any) => {
          ;(row.productos || row.items || []).forEach((p: any) => {
            const key = p.codigo || p.referencia || p.nombre
            if (!key) return
            if (!prodMap[key]) prodMap[key] = { nombre: p.descripcion || p.nombre || key, codigo: key, cantidad: 0, total: 0 }
            prodMap[key].cantidad += safeNumber(p.cantidad)
            prodMap[key].total += safeNumber(p.total || p.subtotal || p.subTotal)
          })
        })
        const sorted = Object.values(prodMap).sort((a, b) => b.cantidad - a.cantidad).slice(0, 10)
        setProductosTable(sorted)
        setProductosVendidos(sorted.map((p) => ({ name: p.nombre.slice(0, 22), value: p.cantidad, total: p.total })))
      } catch (err) {
        console.error("[Reportes] Productos error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, dateRange, user, refreshKey, rangeActive])

  // ─── Categorías ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "categorias" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const [prodRows, catRows] = await Promise.all([
          selectAll<any>("productos", { columns: "categoria_id,stock" }),
          selectAll<any>("categorias", { columns: "id,nombre" }),
        ])
        const catMap = new Map((catRows || []).map((c: any) => [c.id, c.nombre || ""]))
        const stockPorCat: Record<string, number> = {}
        ;(prodRows || []).forEach((row: any) => {
          const catNombre = catMap.get(row.categoria_id) || "Sin categoría"
          stockPorCat[catNombre] = (stockPorCat[catNombre] || 0) + safeNumber(row.stock)
        })
        setCategoriasData(
          Object.entries(stockPorCat).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
        )
      } catch (err) {
        console.error("[Reportes] Categorías error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, user, refreshKey, rangeActive])

  // ─── Inventario ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "inventario" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const [prodRows, catRows] = await Promise.all([
          selectAll<any>("productos", { columns: "id,codigo,nombre,categoria_id,stock,stock_minimo,precio_venta,precio_compra" }),
          selectAll<any>("categorias", { columns: "id,nombre" }),
        ])
        const catMap = new Map((catRows || []).map((c: any) => [c.id, c.nombre || ""]))
        const productos: Producto[] = (prodRows || []).map((row: any) => {
          return {
            id: row.id, codigo: row.codigo, nombre: row.nombre,
            categoria: catMap.get(row.categoria_id) || "Sin categoría",
            stock: safeNumber(row.stock), stockMinimo: safeNumber(row.stock_minimo || 5),
            precioVenta: safeNumber(row.precio_venta || 0),
            costoCompra: safeNumber(row.precio_compra || 0),
          }
        })
        setInventarioLista(productos)
        setInventarioBajoStock(productos.filter((p) => safeNumber(p.stock) <= safeNumber(p.stockMinimo || 5)))
      } catch (err) {
        console.error("[Reportes] Inventario error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, user, refreshKey, rangeActive])

  // ─── Utilidad por producto (venta vs costo) ────────────────────────────
  useEffect(() => {
    if (activeTab !== "utilidad" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const start = colStartISO(dateRange.start)
        const end = colEndISO(dateRange.end)
        const [prodRows, catRows, facturasRows, devRows] = await Promise.all([
          selectAll<any>("productos", { columns: "id,codigo,nombre,categoria_id,stock,precio_venta,precio_compra" }),
          selectAll<any>("categorias", { columns: "id,nombre" }),
          selectAll<any>("facturas", { columns: "productos,vendedor", eq: { anulada: false }, gte: { fecha: start }, lte: { fecha: end } }),
          selectAll<any>("devoluciones", { columns: "productos,estado,vendedor", gte: { fecha_creacion: start }, lte: { fecha_creacion: end } }),
        ])
        const catMap = new Map((catRows || []).map((c: any) => [c.id, c.nombre || ""]))
        setUtilidadCategorias((catRows || []).map((c: any) => ({ id: c.id, nombre: c.nombre || "" })))

        // Vendedores disponibles para el filtro (de las facturas del período)
        const vendedoresSet = new Set<string>()
        ;(facturasRows || []).forEach((row: any) => {
          if (row.vendedor) vendedoresSet.add(String(row.vendedor))
        })
        setUtilidadVendedores(Array.from(vendedoresSet).sort())

        // Unidades e ingresos reales por producto (facturas no anuladas del período)
        const ventasPorProducto: Record<string, { unidades: number; ingresos: number; nombre?: string }> = {}
        ;(facturasRows || [])
          .filter((row: any) => filtroUtilidadVendedor === "todos" || String(row.vendedor) === filtroUtilidadVendedor)
          .forEach((row: any) => {
            ;(row.productos || row.items || []).forEach((p: any) => {
              const key = p.codigo || p.referencia || p.nombre
              if (!key) return
              const cant = safeNumber(p.cantidad)
              const ingreso = safeNumber(p.total ?? p.subtotal ?? safeNumber(p.precioUnitario || p.vrVenta) * cant)
              const acc = ventasPorProducto[key] || (ventasPorProducto[key] = { unidades: 0, ingresos: 0, nombre: p.nombre || key })
              acc.unidades += cant
              acc.ingresos += ingreso
            })
          })

        // Unidades y valor devueltos por producto (solo devoluciones aprobadas o completadas del período)
        const devueltasPorProducto: Record<string, { unidades: number; valor: number }> = {}
        ;(devRows || [])
          .filter(
            (r: any) =>
              (r.estado === "Aprobada" || r.estado === "Completada") &&
              (filtroUtilidadVendedor === "todos" || String(r.vendedor) === filtroUtilidadVendedor)
          )
          .forEach((r: any) => {
            ;(r.productos || []).forEach((p: any) => {
              const key = p.codigo || p.referencia || p.nombre
              if (!key) return
              const cantDev = safeNumber(p.cantidadDevuelta)
              const valor = safeNumber(p.subtotal ?? safeNumber(p.precioUnitario) * cantDev)
              const acc = devueltasPorProducto[key] || (devueltasPorProducto[key] = { unidades: 0, valor: 0 })
              acc.unidades += cantDev
              acc.valor += valor
            })
          })

        // Unión: productos del catálogo vendidos en el período MÁS ítems de facturas
        // cuyos códigos no existen en el catálogo (así la tab cuadra con lo facturado)
        const catByCodigo = new Map((prodRows || []).map((p: any) => [String(p.codigo || p.nombre || ""), p]))
        const list: MargenProducto[] = Object.entries(ventasPorProducto)
          .filter(
            ([key]) =>
              filtroUtilidadCategoria === "todos" ||
              String(catByCodigo.get(String(key))?.categoria_id) === String(filtroUtilidadCategoria)
          )
          .map(([key, venta]) => {
            const row = catByCodigo.get(String(key))
            const costo = safeNumber(row?.precio_compra || 0)
            const devueltas = devueltasPorProducto[key] || { unidades: 0, valor: 0 }
            const unidadesVendidasBrutas = venta.unidades
            const unidadesVendidas = Math.max(0, unidadesVendidasBrutas - devueltas.unidades)
            const precioVenta = unidadesVendidasBrutas > 0 ? venta.ingresos / unidadesVendidasBrutas : 0
            const ingresosNetos = Math.max(0, venta.ingresos - devueltas.valor)
            const costoNeto = costo * unidadesVendidas
            const utilidadVendida = ingresosNetos - costoNeto
            const margenPct = ingresosNetos > 0 ? (utilidadVendida / ingresosNetos) * 100 : 0
            const gananciaUnidad = unidadesVendidas > 0 ? utilidadVendida / unidadesVendidas : precioVenta - costo
            const gananciaPotencialVentas = venta.ingresos - costo * unidadesVendidasBrutas
            return {
              id: row?.id || key,
              codigo: key,
              nombre: row?.nombre || venta.nombre || key,
              categoria: row?.categoria_id ? catMap.get(String(row.categoria_id)) || "Sin categoría" : "Sin categoría",
              stock: safeNumber(row?.stock),
              costo, precioVenta, gananciaUnidad, margenPct,
              unidadesVendidas,
              utilidadVendida,
              gananciaPotencialVentas,
            }
          })
        setMargenProductos(list)
      } catch (err) {
        console.error("[Reportes] Utilidad error:", err instanceof Error ? err.message : JSON.stringify(err))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, dateRange, user, refreshKey, rangeActive, filtroUtilidadVendedor, filtroUtilidadCategoria])

  // ─── Entregas ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab === "entregas" && !entregaTabInitRef.current) {
      entregaTabInitRef.current = true
      setRangeActive(false)
      setActivePreset("")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  useEffect(() => {
    if (activeTab !== "entregas" || !user) return
    const loadId = ++entregaLoadIdRef.current
    const shouldUseDateFilter = rangeActive && entregaTabInitRef.current
    const load = async () => {
      setLoading(true)
      try {
        const rows = await fetchAllFrom<Record<string, unknown>>("entregas", "consecutivo")

        // Fetch all devoluciones to link with entregas
        const devRows = await selectAll<any>("devoluciones", {
          columns: "consecutivo,total,productos,entrega_id,factura_id",
        })
        const devByEntregaId = new Map<string, { consecutivo: string; total: number; productos: { nombre: string; codigo: string; cantidadDevuelta: number; subtotal: number }[] }[]>()
        const devByFacturaId = new Map<string, { consecutivo: string; total: number }[]>()
        for (const d of (devRows || [])) {
          const devItem = {
            consecutivo: d.consecutivo,
            total: safeNumber(d.total),
            productos: (d.productos || []).filter((p: any) => (p.cantidadDevuelta || 0) > 0).map((p: any) => ({
              nombre: p.nombre || "",
              codigo: p.codigo || "",
              cantidadDevuelta: Number(p.cantidadDevuelta || 0),
              subtotal: Number(p.subtotal || 0),
            })),
          }
          const eid = d.entrega_id as string
          if (eid) {
            if (!devByEntregaId.has(eid)) devByEntregaId.set(eid, [])
            devByEntregaId.get(eid)!.push(devItem)
          }
          const fid = d.factura_id as string
          if (fid) {
            if (!devByFacturaId.has(fid)) devByFacturaId.set(fid, [])
            devByFacturaId.get(fid)!.push({ consecutivo: d.consecutivo, total: safeNumber(d.total) })
          }
        }

        // Build vendedor lookup from facturas
        const facturaRows = await selectAll<any>("facturas", {
          columns: "venta_id,vendedor",
        })
        const vendedorByVentaId = new Map<string, string>()
        for (const f of (facturaRows || [])) {
          if (f.venta_id && f.vendedor) {
            vendedorByVentaId.set(f.venta_id as string, f.vendedor as string)
          }
        }

        let entregasData: Entrega[] = (rows || []).map((row: any) => {
          const fechaFuente = row.fecha_entrega || row.fecha_actualizacion || row.fecha || row.fecha_creacion
          const prods = (row.productos || []) as any[]
          const cantidadProductos = prods.reduce((s: number, p: any) => s + Number(p.cantidad || 0), 0)
          const devs = devByEntregaId.get(row.id) || []
          const totalDevuelto = devs.reduce((s: number, d: any) => s + d.total, 0)
          return {
            id: row.id, consecutivo: row.consecutivo, clienteNombre: row.cliente_nombre,
            distribuidorNombre: row.distribuidor_nombre, distribuidorId: row.distribuidor_id,
            total: safeNumber(row.total), totalDevuelto,
            estado: row.estado || "Pendiente",
            fechaEntrega: row.estado === "Entregada" ? formatDate(fechaFuente) : "",
            horaEntrega: row.estado === "Entregada" ? formatTime(fechaFuente) : "",
            fechaCreacion: row.fecha_creacion,
            productos: prods,
            cantidadProductos,
            devolucionesCount: devs.length,
            devoluciones: devs,
            vendedor: vendedorByVentaId.get(row.venta_id) || undefined,
          }
        })

        // Filter by date range if active AND tab has been initialized
        if (shouldUseDateFilter) {
          entregasData = entregasData.filter((e) => isWithinRange(e.fechaCreacion, dateRange.start, dateRange.end))
        }

        // Only apply if this is still the latest load
        if (loadId === entregaLoadIdRef.current) {
          setEntregas(entregasData)
          const porEstado: EntregasPorEstado = { Pendiente: 0, Entregada: 0, Devuelta: 0, Cancelada: 0 }
          entregasData.forEach((e) => {
            const est = e.estado || "Pendiente"
            if (est === "Pendiente") porEstado.Pendiente++
            else if (est === "Entregada") porEstado.Entregada++
            else if (est === "Devuelta") porEstado.Devuelta++
            else if (est === "Cancelada") porEstado.Cancelada++
          })
          setEntregasPorEstado(porEstado)
        }
      } catch (err) {
        console.error("[Reportes] Entregas error:", err)
      } finally {
        if (loadId === entregaLoadIdRef.current) setLoading(false)
      }
    }
    load()
  }, [activeTab, user, refreshKey, rangeActive, dateRange])

  // ─── Devoluciones ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "devoluciones" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const start = colStartISO(dateRange.start)
        const end = colEndISO(dateRange.end)
        const rows = await selectAll<any>("devoluciones", {
          columns: "id,consecutivo,no_factura,cliente_nombre,vendedor,entrega_id,productos,total,motivo,estado,creada_por,fecha_creacion,stock_restaurado,aprobada_por,motivo_rechazo",
          gte: { fecha_creacion: start },
          lte: { fecha_creacion: end },
        })

        // Fetch entregas to get distribuidor
        const entregasRows = await selectAll<any>("entregas", {
          columns: "id,distribuidor_nombre",
        })
        const entregaDistribuidor = new Map<string, string>()
        for (const e of (entregasRows || [])) {
          if (e.distribuidor_nombre) entregaDistribuidor.set(e.id, e.distribuidor_nombre)
        }

        const mapped: DevolucionReporte[] = (rows || []).map((row: any) => ({
          id: row.id,
          consecutivo: row.consecutivo || "",
          noFactura: row.no_factura || "",
          clienteNombre: row.cliente_nombre || "",
          vendedor: row.vendedor || "",
          distribuidor: row.entrega_id ? (entregaDistribuidor.get(row.entrega_id as string) || undefined) : undefined,
          productos: (row.productos as DevolucionProductoReporte[]) || [],
          total: safeNumber(row.total),
          motivo: row.motivo || "",
          estado: row.estado || "Pendiente",
          creadaPor: row.creada_por || "",
          fechaCreacion: row.fecha_creacion || "",
          stockRestaurado: Boolean(row.stock_restaurado),
          aprobadaPor: row.aprobada_por || undefined,
          motivoRechazo: row.motivo_rechazo || undefined,
        }))
        setDevolucionesData(mapped)
      } catch (err) {
        console.error("[Reportes] Devoluciones error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, dateRange, user, refreshKey, rangeActive])

  // ─── Comparativa ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "comparativa" || !user || !rangeActive) return
    const load = async () => {
      setLoading(true)
      try {
        const anteriorStart = new Date(Date.UTC(dateRange.start.getUTCFullYear(), dateRange.start.getUTCMonth() - 1, dateRange.start.getUTCDate()))
        const anteriorEnd = new Date(Date.UTC(dateRange.end.getUTCFullYear(), dateRange.end.getUTCMonth() - 1, dateRange.end.getUTCDate()))

        // Fetch both periods with server-side filters in parallel
        const [actualRows, anteriorRows] = await Promise.all([
          selectAll<any>("facturas", { columns: "vr_factura,total", eq: { anulada: false }, gte: { fecha: colStartISO(dateRange.start) }, lte: { fecha: colEndISO(dateRange.end) } }),
          selectAll<any>("facturas", { columns: "vr_factura,total", eq: { anulada: false }, gte: { fecha: colStartISO(anteriorStart) }, lte: { fecha: colEndISO(anteriorEnd) } }),
        ])

        const actual = (actualRows || []).reduce((s: number, r: any) => s + safeNumber(r.vr_factura || r.total), 0)
        const anterior = (anteriorRows || []).reduce((s: number, r: any) => s + safeNumber(r.vr_factura || r.total), 0)

        setComparativaVentas(actual)
        setComparativaAnterior(anterior)
        setComparativaData([
          { name: "Período Anterior", value: anterior },
          { name: "Período Actual",   value: actual   },
        ])
      } catch (err) {
        console.error("[Reportes] Comparativa error:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [activeTab, dateRange, user, refreshKey, rangeActive])

  // ═══════════════════════════════════════════════════════════════════════════
  // EXPORT PDF — MEJORADO
  // ═══════════════════════════════════════════════════════════════════════════
  const exportPDF = useCallback(async () => {
    // Reportes con plantilla tipo HTML (jsPDF + autoTable)
    const formatDMY = (d: Date) =>
      d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" })

    const toDMY = (v: any) => {
      const d = toDateValue(v)
      return d ? formatDMY(d) : "-"
    }

    const formatMoney = (v: unknown) =>
      safeNumber(v).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

    const formatCount = (v: unknown) =>
      Math.round(safeNumber(v)).toLocaleString("es-CO")

    const period = `${formatDMY(dateRange.start)} - ${formatDMY(dateRange.end)}`
    const filePeriod = `${formatDMY(dateRange.start).replace(/\//g, "-")}_${formatDMY(dateRange.end).replace(/\//g, "-")}`
    const empresa = companyConfig?.nombre || ""
    const direccion = companyConfig?.direccion || ""
    const usuario = user?.nombre || "-"
    const generatedAt = new Date().toLocaleString("es-CO").replace(",", "")

    type Align = "left" | "center" | "right"
    type ColumnDef = { header: string; align?: Align }
    type FilterDef = { label: string; value: string }
    type SummaryDef = { label: string; value: string }

    const emptyRow = (cols: number, message: string) => {
      const row = Array.from({ length: cols }, () => "")
      row[Math.min(1, Math.max(0, cols - 1))] = message
      return [row]
    }

    const buildFilters = (clienteValue: string, detailLabel: string, detailValue: string): FilterDef[] => {
      const filters: FilterDef[] = [
        { label: "Cliente:", value: clienteValue },
        { label: "Usuario:", value: usuario },
        { label: "Empresa:", value: empresa },
        { label: "Dirección:", value: direccion },
        { label: detailLabel, value: detailValue },
      ]
      if (rangeActive) {
        filters.push({ label: "Periodo:", value: period })
      }
      return filters
    }

    const exportHtmlLikeReport = async (opts: {
      title: string
      fileBase: string
      orientation?: "p" | "l"
      filters: FilterDef[]
      columns: ColumnDef[]
      rows: (string | number)[][]
      foot?: any[][]
      summary?: SummaryDef[]
    }) => {
      const orientation = opts.orientation ?? "p"
      const doc = new jsPDF(orientation, "mm", "a4")
      const pw = doc.internal.pageSize.getWidth()
      const ph = doc.internal.pageSize.getHeight()

      const outer = 8
      const pad = 5
      const x0 = outer
      const y0 = outer
      const w0 = pw - outer * 2
      const h0 = ph - outer * 2

      const cx = x0 + pad
      const cy = y0 + pad
      const cw = w0 - pad * 2

      const footerH = 9
      const footerY = y0 + h0 - pad - footerH
      const bottomMargin = ph - footerY + 2

      // Marco externo
      doc.setDrawColor(0, 0, 0)
      doc.setLineWidth(0.8)
      doc.rect(x0, y0, w0, h0)

      // Header (periodo + titulo)
      const periodH = rangeActive ? 7 : 0
      const titleH = 12
      doc.setLineWidth(0.4)
      doc.rect(cx, cy, cw, periodH + titleH)
      if (rangeActive) doc.line(cx, cy + periodH, cx + cw, cy + periodH)

      if (rangeActive) {
        doc.setFont("helvetica", "normal")
        doc.setFontSize(10)
        doc.text(period, cx + 2, cy + periodH - 2)
      }

      doc.setFont("helvetica", "bold")
      doc.setFontSize(16)
      doc.text(opts.title.toUpperCase(), cx + cw / 2, cy + periodH + titleH / 2 + 1, {
        align: "center",
        baseline: "middle",
      })

      let y = cy + periodH + titleH + 4

      const rightMargin = pw - (cx + cw)
      const labelW = 32
      const valueW = cw / 2 - labelW

      const f = opts.filters
      const filterRows = [
        [
          { content: f[0]?.label || "", styles: { fontStyle: "bold" as const } },
          { content: f[0]?.value || "" },
          { content: f[1]?.label || "", styles: { fontStyle: "bold" as const } },
          { content: f[1]?.value || "" },
        ],
        [
          { content: f[2]?.label || "", styles: { fontStyle: "bold" as const } },
          { content: f[2]?.value || "" },
          { content: f[3]?.label || "", styles: { fontStyle: "bold" as const } },
          { content: f[3]?.value || "" },
        ],
        [
          { content: f[4]?.label || "", styles: { fontStyle: "bold" as const } },
          { content: f[4]?.value || "" },
          { content: f[5]?.label || "", styles: { fontStyle: "bold" as const } },
          { content: f[5]?.value || "" },
        ],
      ]

      // Filtros (cuadricula 2 columnas)
      autoTable(doc, {
        startY: y,
        theme: "grid",
        tableWidth: cw,
        margin: { left: cx, right: rightMargin, bottom: bottomMargin },
        body: filterRows,
        styles: {
          font: "helvetica",
          fontSize: 9.5,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.2,
          cellPadding: 2,
          valign: "middle",
          overflow: "linebreak",
        },
        bodyStyles: { fillColor: [255, 255, 255] },
        alternateRowStyles: { fillColor: [255, 255, 255] },
        columnStyles: {
          0: { cellWidth: labelW },
          1: { cellWidth: valueW },
          2: { cellWidth: labelW },
          3: { cellWidth: valueW },
        },
      })

      y = ((doc as any).lastAutoTable?.finalY ?? y) + 4

      const columnStyles: Record<number, any> = {}
      opts.columns.forEach((c, idx) => {
        if (c.align) columnStyles[idx] = { halign: c.align }
      })

      autoTable(doc, {
        startY: y,
        theme: "grid",
        tableWidth: cw,
        margin: { left: cx, right: rightMargin, top: cy, bottom: bottomMargin },
        head: [opts.columns.map((c) => c.header)],
        body: opts.rows,
        ...(opts.foot ? { foot: opts.foot } : {}),
        styles: {
          font: "helvetica",
          fontSize: 9.5,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.2,
          cellPadding: 2,
          valign: "middle",
          overflow: "linebreak",
        },
        bodyStyles: { fillColor: [255, 255, 255] },
        alternateRowStyles: { fillColor: [255, 255, 255] },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          fontStyle: "bold",
          lineColor: [0, 0, 0],
          lineWidth: 0.3,
        },
        footStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.2,
        },
        columnStyles,
      })

      y = ((doc as any).lastAutoTable?.finalY ?? y) + 6

      const summary = (opts.summary || []).filter((s) => (s.label || "").trim() !== "")
      if (summary.length > 0) {
        const summaryW = orientation === "l" ? 110 : 90
        const valueColW = orientation === "l" ? 45 : 35
        const summaryRowH = 8
        const summaryH = summaryRowH * summary.length

        if (y + summaryH > footerY - 2) {
          doc.addPage()
          y = cy
        }

        const pageCountNow = doc.getNumberOfPages()
        doc.setPage(pageCountNow)

        const sx = cx + cw - summaryW
        const sy = y
        const splitX = sx + summaryW - valueColW

        doc.setDrawColor(0, 0, 0)
        doc.setLineWidth(0.4)
        doc.rect(sx, sy, summaryW, summaryH)
        doc.line(splitX, sy, splitX, sy + summaryH)
        for (let i = 1; i < summary.length; i++) {
          doc.line(sx, sy + summaryRowH * i, sx + summaryW, sy + summaryRowH * i)
        }

        doc.setFont("helvetica", "bold")
        doc.setFontSize(9.5)
        summary.forEach((row, i) => {
          const yMid = sy + summaryRowH * i + summaryRowH / 2 + 1
          doc.text(String(row.label).toUpperCase(), sx + 2, yMid, { baseline: "middle" })
          doc.text(String(row.value), sx + summaryW - 2, yMid, { align: "right", baseline: "middle" })
        })
      }

      // Marco + footer por pagina
      const pages = doc.getNumberOfPages()
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i)
        doc.setDrawColor(0, 0, 0)
        doc.setLineWidth(0.8)
        doc.rect(x0, y0, w0, h0)

        const fy = y0 + h0 - pad - footerH
        doc.setLineWidth(0.4)
        doc.rect(cx, fy, cw, footerH)

        doc.setFont("helvetica", "normal")
        doc.setFontSize(9)
        doc.text(generatedAt, cx + 2, fy + footerH / 2 + 1, { baseline: "middle" })
        doc.text(`Página ${i}`, cx + cw - 2, fy + footerH / 2 + 1, { align: "right", baseline: "middle" })
      }

      doc.save(`${opts.fileBase}${rangeActive ? `_${filePeriod}` : ""}.pdf`)
    }

    // ── Templates por pestaña ─────────────────────────────────────────────
    if (activeTab === "dashboard") {
      await exportHtmlLikeReport({
        title: "Dashboard",
        fileBase: "reporte-dashboard",
        filters: buildFilters("Todos", "Detalle:", "KPIs generales"),
        columns: [
          { header: "Métrica", align: "left" },
          { header: "Valor", align: "right" },
        ],
        rows: [
          ["Ventas del período", formatMoney(ventasMes)],
          ["Compras del período", formatMoney(comprasMes)],
          ["Ganancias netas", formatMoney(gananciasMes)],
          ["Productos en inventario", formatCount(inventarioTotal)],
          ["Entregas pendientes", formatCount(entregasPendientes)],
          ["Clientes registrados", formatCount(clientesTotales)],
        ],
        summary: [
          { label: "Ventas", value: formatMoney(ventasMes) },
          { label: "Ganancias", value: formatMoney(gananciasMes) },
        ],
      })
      return
    }

    if (activeTab === "ventas") {
      const exportData = ventasFiltradas.length > 0 ? ventasFiltradas : ventasData
      const total = exportData.reduce((s, v) => s + safeNumber(v.vrFactura || v.total), 0)
      const rows = exportData.length
        ? exportData.map((v) => [
            v.noFactura || "-",
            v.nombreCliente || "-",
            v.vendedor || "-",
            toDMY(v.fecha),
            formatMoney(v.vrFactura || v.total || 0),
          ])
        : emptyRow(5, "Sin datos para el período seleccionado")

      await exportHtmlLikeReport({
        title: "Reporte de Ventas",
        fileBase: "reporte-ventas",
        filters: buildFilters("Todos los clientes", "Detalle:", "Facturas de venta"),
        columns: [
          { header: "Factura", align: "left" },
          { header: "Cliente", align: "left" },
          { header: "Vendedor", align: "left" },
          { header: "Fecha", align: "center" },
          { header: "Total", align: "right" },
        ],
        rows,
        foot: [
          [
            { content: "Totales", colSpan: 4, styles: { halign: "right", fontStyle: "bold" } },
            { content: formatMoney(total), styles: { halign: "right", fontStyle: "bold" } },
          ],
        ],
        summary: [
          { label: "Total ventas", value: formatMoney(total) },
          { label: "Facturas", value: formatCount(exportData.length) },
          { label: "Ticket prom.", value: formatMoney(exportData.length > 0 ? total / exportData.length : 0) },
        ],
      })
      return
    }

    if (activeTab === "compras") {
      const comprasRows = comprasData.filter((c) => isWithinRange(c.fecha, dateRange.start, dateRange.end))
      const total = comprasRows.reduce((s, c) => s + safeNumber(c.totalCompra), 0)
      const rows = comprasRows.length
        ? comprasRows.map((c) => [
            c.noCompra || "-",
            c.proveedor || "-",
            toDMY(c.fecha),
            c.estado || "Pendiente",
            formatMoney(c.totalCompra || 0),
          ])
        : emptyRow(5, "Sin datos para el período seleccionado")

      await exportHtmlLikeReport({
        title: "Reporte de Compras",
        fileBase: "reporte-compras",
        filters: buildFilters("Todos los proveedores", "Detalle:", "Órdenes de compra"),
        columns: [
          { header: "N° Compra", align: "left" },
          { header: "Proveedor", align: "left" },
          { header: "Fecha", align: "center" },
          { header: "Estado", align: "center" },
          { header: "Total", align: "right" },
        ],
        rows,
        foot: [
          [
            { content: "Totales", colSpan: 4, styles: { halign: "right", fontStyle: "bold" } },
            { content: formatMoney(total), styles: { halign: "right", fontStyle: "bold" } },
          ],
        ],
        summary: [
          { label: "Total compras", value: formatMoney(total) },
          { label: "Órdenes", value: formatCount(comprasRows.length) },
          { label: "Promedio", value: formatMoney(comprasRows.length > 0 ? total / comprasRows.length : 0) },
        ],
      })
      return
    }

    if (activeTab === "ganancias") {
      await exportHtmlLikeReport({
        title: "Reporte de Ganancias",
        fileBase: "reporte-ganancias",
        filters: buildFilters("Todos", "Detalle:", "Estado de resultados"),
        columns: [
          { header: "Concepto", align: "left" },
          { header: "Valor", align: "right" },
        ],
        rows: [
          ["Ventas", formatMoney(ventasMes)],
          ["Compras", formatMoney(comprasMes)],
          ["Ganancia neta", formatMoney(totalGanancias)],
          ["Margen", `${margenPromedio.toFixed(2)}%`],
        ],
        summary: [
          { label: "Ganancia", value: formatMoney(totalGanancias) },
          { label: "Margen", value: `${margenPromedio.toFixed(2)}%` },
        ],
      })
      return
    }

    if (activeTab === "gastos") {
      const gastosRows = gastosData.filter((g) => isWithinRange(g.fecha, dateRange.start, dateRange.end))
      const total = gastosRows.reduce((s, g) => s + safeNumber(g.valor), 0)
      const pendientes = gastosRows.filter((g) => (g.estadoPago || "Pendiente") === "Pendiente").length
      const parciales = gastosRows.filter((g) => g.estadoPago === "Parcial").length
      const pagados = gastosRows.filter((g) => g.estadoPago === "Pagado").length

      const rows = gastosRows.length
        ? gastosRows.map((g) => [
            g.numeroComprobante || "-",
            g.nombre || "-",
            g.categoria || "-",
            g.proveedor || "-",
            toDMY(g.fecha),
            formatMoney(g.valor || 0),
            g.estadoPago || "Pendiente",
          ])
        : emptyRow(7, "Sin datos para el período seleccionado")

      await exportHtmlLikeReport({
        title: "Reporte de Gastos",
        fileBase: "reporte-gastos",
        orientation: "l",
        filters: buildFilters("Todos los proveedores", "Detalle:", "Registros de gastos"),
        columns: [
          { header: "Comprobante", align: "left" },
          { header: "Nombre", align: "left" },
          { header: "Categoría", align: "left" },
          { header: "Proveedor", align: "left" },
          { header: "Fecha", align: "center" },
          { header: "Valor", align: "right" },
          { header: "Estado pago", align: "center" },
        ],
        rows,
        foot: [
          [
            { content: "Totales", colSpan: 5, styles: { halign: "right", fontStyle: "bold" } },
            { content: formatMoney(total), styles: { halign: "right", fontStyle: "bold" } },
            { content: "", styles: {} },
          ],
        ],
        summary: [
          { label: "Total", value: formatMoney(total) },
          { label: "Registros", value: formatCount(gastosRows.length) },
          { label: "Pendientes", value: formatCount(pendientes) },
          { label: "Parciales", value: formatCount(parciales) },
          { label: "Pagados", value: formatCount(pagados) },
        ],
      })
      return
    }

    if (activeTab === "clientes") {
      const ciudades = new Set((clientesData || []).map((c) => c.poblacion).filter(Boolean)).size
      const conTelefono = clientesData.filter((c) => c.telefono || c.celular).length
      const rows = clientesData.length
        ? clientesData.map((c) => [c.nombre || "-", c.telefono || c.celular || "-", c.negocio || c.poblacion || "-"])
        : emptyRow(3, "Sin clientes registrados")

      await exportHtmlLikeReport({
        title: "Reporte de Clientes",
        fileBase: "reporte-clientes",
        filters: buildFilters("Todos los clientes", "Detalle:", "Directorio de clientes"),
        columns: [
          { header: "Nombre", align: "left" },
          { header: "Teléfono", align: "center" },
          { header: "Población / Negocio", align: "left" },
        ],
        rows,
        summary: [
          { label: "Clientes", value: formatCount(clientesData.length) },
          { label: "Con teléfono", value: formatCount(conTelefono) },
          { label: "Ciudades", value: formatCount(ciudades) },
        ],
      })
      return
    }

    if (activeTab === "productos") {
      const baseTotal = productosTable.reduce((s, p) => s + safeNumber(p.total), 0)
      const totalTotal = baseTotal
      const rows = productosTable.length
        ? productosTable.map((p) => [
            p.codigo || "",
            p.nombre || "",
            safeNumber(p.cantidad).toLocaleString("es-CO"),
            "UND",
            formatMoney(safeNumber(p.total)),
            formatMoney(safeNumber(p.total)),
          ])
        : emptyRow(6, "Sin datos para el período seleccionado")

      await exportHtmlLikeReport({
        title: "Ventas por producto",
        fileBase: "ventas-por-producto",
        filters: buildFilters("Todos los clientes & proveedores", "Producto:", "Todos los productos"),
        columns: [
          { header: "Código", align: "left" },
          { header: "Producto", align: "left" },
          { header: "Cantidad", align: "right" },
          { header: "UM", align: "center" },
          { header: "Base imponible", align: "right" },
          { header: "Total", align: "right" },
        ],
        rows,
        foot: [
          [
            { content: "Totales", colSpan: 4, styles: { halign: "right", fontStyle: "bold" } },
            { content: formatMoney(baseTotal), styles: { halign: "right", fontStyle: "bold" } },
            { content: formatMoney(totalTotal), styles: { halign: "right", fontStyle: "bold" } },
          ],
        ],
        summary: [
          { label: "Base imponible", value: formatMoney(baseTotal) },
          { label: "Total", value: formatMoney(totalTotal) },
        ],
      })
      return
    }

    if (activeTab === "categorias") {
      const totalStock = categoriasData.reduce((s, c) => s + safeNumber(c.value), 0)
      const rows = categoriasData.length
        ? categoriasData.map((c) => [c.name || "-", formatCount(c.value)])
        : emptyRow(2, "Sin categorías")

      await exportHtmlLikeReport({
        title: "Reporte de Categorías",
        fileBase: "reporte-categorias",
        filters: buildFilters("Todos los productos", "Detalle:", "Stock por categoría"),
        columns: [
          { header: "Categoría", align: "left" },
          { header: "Stock", align: "right" },
        ],
        rows,
        foot: [
          [
            { content: "Totales", styles: { halign: "right", fontStyle: "bold" } },
            { content: formatCount(totalStock), styles: { halign: "right", fontStyle: "bold" } },
          ],
        ],
        summary: [
          { label: "Categorías", value: formatCount(categoriasData.length) },
          { label: "Stock total", value: formatCount(totalStock) },
        ],
      })
      return
    }

    if (activeTab === "inventario") {
      const totalStock = inventarioLista.reduce((s, p) => s + safeNumber(p.stock), 0)
      const valorTotal = inventarioLista.reduce((s, p) => s + safeNumber(p.stock) * safeNumber(p.precioVenta), 0)
      const rows = inventarioLista.length
        ? inventarioLista.map((p) => {
            const stock = safeNumber(p.stock)
            const min = safeNumber(p.stockMinimo || 0)
            const precio = safeNumber(p.precioVenta)
            return [
              p.codigo || "-",
              p.nombre || "-",
              p.categoria || "-",
              formatCount(stock),
              formatCount(min),
              formatMoney(precio),
              formatMoney(stock * precio),
            ]
          })
        : emptyRow(7, "Sin productos")

      await exportHtmlLikeReport({
        title: "Reporte de Inventario",
        fileBase: "reporte-inventario",
        orientation: "l",
        filters: buildFilters("Todos los productos", "Detalle:", "Inventario completo"),
        columns: [
          { header: "Código", align: "left" },
          { header: "Producto", align: "left" },
          { header: "Categoría", align: "left" },
          { header: "Stock", align: "right" },
          { header: "Mínimo", align: "right" },
          { header: "Precio venta", align: "right" },
          { header: "Valor total", align: "right" },
        ],
        rows,
        foot: [
          [
            { content: "Totales", colSpan: 3, styles: { halign: "right", fontStyle: "bold" } },
            { content: formatCount(totalStock), styles: { halign: "right", fontStyle: "bold" } },
            { content: "", styles: {} },
            { content: "", styles: {} },
            { content: formatMoney(valorTotal), styles: { halign: "right", fontStyle: "bold" } },
          ],
        ],
        summary: [
          { label: "Productos", value: formatCount(inventarioLista.length) },
          { label: "Stock", value: formatCount(totalStock) },
          { label: "Valor", value: formatMoney(valorTotal) },
          { label: "Bajo stock", value: formatCount(inventarioBajoStock.length) },
        ],
      })
      return
    }

    if (activeTab === "utilidad") {
      const ordenados = margenProductos.slice().sort((a, b) => b.utilidadVendida - a.utilidadVendida)
      const conDatos = margenProductos.filter((p) => p.precioVenta > 0)
      const margenProm = conDatos.length ? conDatos.reduce((s, p) => s + p.margenPct, 0) / conDatos.length : 0
      const gananciaPromUnd = conDatos.length ? conDatos.reduce((s, p) => s + p.gananciaUnidad, 0) / conDatos.length : 0
      const gananciaVentasTotal = margenProductos.reduce((s, p) => s + safeNumber(p.gananciaPotencialVentas), 0)
      const totalVendidas = margenProductos.reduce((s, p) => s + safeNumber(p.unidadesVendidas), 0)
      const utilidadVendidaTotal = margenProductos.reduce((s, p) => s + safeNumber(p.utilidadVendida), 0)

      const rows = ordenados.length
        ? ordenados.map((p) => [
            p.codigo || "-",
            p.nombre || "-",
            p.categoria || "-",
            formatCount(safeNumber(p.stock)),
            formatCount(safeNumber(p.unidadesVendidas)),
            formatMoney(p.costo),
            formatMoney(p.precioVenta),
            formatMoney(p.gananciaUnidad),
            `${p.margenPct.toFixed(1)}%`,
            formatMoney(p.utilidadVendida),
            formatMoney(p.gananciaPotencialVentas),
          ])
        : emptyRow(11, "Sin productos")

      await exportHtmlLikeReport({
        title: "Utilidad por Producto",
        fileBase: "reporte-utilidad-productos",
        orientation: "l",
        filters: buildFilters("Todos los productos", "Detalle:", "Venta vs costo según ventas del período"),
        columns: [
          { header: "Código", align: "left" },
          { header: "Producto", align: "left" },
          { header: "Categoría", align: "left" },
          { header: "Stock", align: "right" },
          { header: "Vendidas", align: "right" },
          { header: "Costo", align: "right" },
          { header: "Venta", align: "right" },
          { header: "Ganancia/Und", align: "right" },
          { header: "Margen %", align: "right" },
          { header: "Utilidad Vendida", align: "right" },
          { header: "Ganancia Ventas", align: "right" },
        ],
        rows,
        foot: [
          [
            { content: "Totales", colSpan: 4, styles: { halign: "right", fontStyle: "bold" } },
            { content: formatCount(totalVendidas), styles: { halign: "right", fontStyle: "bold" } },
            { content: "", styles: {} },
            { content: "", styles: {} },
            { content: formatMoney(gananciaPromUnd), styles: { halign: "right", fontStyle: "bold" } },
            { content: `${margenProm.toFixed(1)}%`, styles: { halign: "right", fontStyle: "bold" } },
            { content: formatMoney(utilidadVendidaTotal), styles: { halign: "right", fontStyle: "bold" } },
            { content: formatMoney(gananciaVentasTotal), styles: { halign: "right", fontStyle: "bold" } },
          ],
        ],
        summary: [
          { label: "Productos", value: formatCount(margenProductos.length) },
          { label: "Und. vendidas", value: formatCount(totalVendidas) },
          { label: "Utilidad vendida", value: formatMoney(utilidadVendidaTotal) },
          { label: "Margen prom.", value: `${margenProm.toFixed(1)}%` },
          { label: "Ganancia de ventas", value: formatMoney(gananciaVentasTotal) },
        ],
      })
      return
    }

    if (activeTab === "entregas") {
      const entregasFiltradas = entregas.filter(
        (e) => (filtroEstado === "todos" || (e.estado || "").toLowerCase() === filtroEstado.toLowerCase()) && (filtroDistribuidor === "todos" || (e.distribuidorNombre || "").toLowerCase() === filtroDistribuidor.toLowerCase())
      )
      const total = entregasFiltradas.reduce((s, e) => s + safeNumber(e.total), 0)
      const montoNeto = entregasFiltradas.reduce((s, e) => s + safeNumber(e.total) - safeNumber(e.totalDevuelto), 0)
      const pendientes = entregasFiltradas.filter((e) => (e.estado || "Pendiente").toLowerCase() === "pendiente").length
      const entregadas = entregasFiltradas.filter((e) => (e.estado || "").toLowerCase() === "entregada").length
      const devueltas  = entregasFiltradas.filter((e) => (e.estado || "").toLowerCase() === "devuelta").length
      const canceladas = entregasFiltradas.filter((e) => (e.estado || "").toLowerCase() === "cancelada").length

      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "letter" })
      const pw2 = pdf.internal.pageSize.getWidth()
      const ph2 = pdf.internal.pageSize.getHeight()
      const outer = 8, pad = 5
      const x0 = outer, y0 = outer
      const w0 = pw2 - outer * 2, h0 = ph2 - outer * 2
      const cx = x0 + pad, cy = y0 + pad
      const cw = w0 - pad * 2

      const addPage = () => { pdf.addPage(); y = cy + 2 }

      // ── Draw page frame (no footer) ─────────────────────────────────────────
      const drawFrame = () => {
        const pp = pdf.getNumberOfPages()
        for (let i = 1; i <= pp; i++) {
          pdf.setPage(i)
          pdf.setDrawColor(0, 0, 0)
          pdf.setLineWidth(0.8)
          pdf.rect(x0, y0, w0, h0)
        }
      }

      // ── Header ──────────────────────────────────────────────────────────────
      const periodStr = rangeActive ? `${formatDMY(dateRange.start)} - ${formatDMY(dateRange.end)}` : ""
      const periodH2 = periodStr ? 7 : 0, titleH2 = 12
      pdf.setDrawColor(0, 0, 0)
      pdf.setLineWidth(0.4)
      pdf.rect(cx, cy, cw, periodH2 + titleH2)
      if (periodStr) {
        pdf.line(cx, cy + periodH2, cx + cw, cy + periodH2)
        pdf.setFont("helvetica", "normal")
        pdf.setFontSize(10)
        pdf.setTextColor(0, 0, 0)
        pdf.text(periodStr, cx + 2, cy + periodH2 - 2)
      }
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(16)
      pdf.setTextColor(0, 0, 0)
      pdf.text("REPORTE DE ENTREGAS", cx + cw / 2, cy + periodH2 + titleH2 / 2 + 1, { align: "center", baseline: "middle" })

      let y = cy + periodH2 + titleH2 + 4

      // ── Filters ─────────────────────────────────────────────────────────────
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(8)
      pdf.setTextColor(0, 0, 0)
      const filterLines: string[] = []
      filterLines.push(`Estado: ${filtroEstado !== "todos" ? filtroEstado : "Todos"}`)
      filterLines.push(`Distribuidor: ${filtroDistribuidor !== "todos" ? filtroDistribuidor! : "Todos"}`)
      filterLines.push(`Registros: ${entregasFiltradas.length}`)
      filterLines.forEach((line) => { pdf.text(line, cx + 2, y); y += 4 })
      y += 2

      // ── Table header first ──────────────────────────────────────────────────
      const colHeaders = ["Consec.", "Cliente", "Distribuidor", "Estado", "Total", "V. Devuelto", "Neto", "Unid.", "Dev."]

      // ── Each entrega row + detail, one by one ──────────────────────────────
      let rowTotal = 0
      let rowCantProd = 0
      let rowDevCount = 0
      const HEADER_H = 7
      const ROW_H = 6
      // Column widths: Consec 8%, Cliente 20%, Distribuidor 20%, Estado 8%, Total 14%, V.Dev 11%, Neto 11%, Unid 4%, Dev 4%
      const colWidths = [cw * 0.08, cw * 0.20, cw * 0.20, cw * 0.08, cw * 0.14, cw * 0.11, cw * 0.11, cw * 0.04, cw * 0.04]
      const colAligns: ("left" | "center" | "right")[] = ["left", "left", "left", "left", "right", "right", "right", "center", "center"]

      // Helper: draw a single cell
      const drawCell = (x: number, w: number, text: string, align: "left" | "center" | "right", fontSize: number, bold: boolean, color: number[]) => {
        pdf.setFont("helvetica", bold ? "bold" : "normal")
        pdf.setFontSize(fontSize)
        pdf.setTextColor(color[0], color[1], color[2])
        const pad = 0.8
        if (align === "right") {
          pdf.text(text, x + w - pad, y + ROW_H / 2 + 1.5, { align: "right" })
        } else if (align === "center") {
          pdf.text(text, x + w / 2, y + ROW_H / 2 + 1.5, { align: "center" })
        } else {
          pdf.text(text, x + pad, y + ROW_H / 2 + 1.5)
        }
      }

      // Truncate to fit width at given font size
      const truncate = (text: string, maxWidth: number, fontSize: number): string => {
        const charW = fontSize * 0.24 // approximate
        const maxChars = Math.floor(maxWidth / charW)
        if (maxChars < 1) return ""
        return text.length > maxChars ? text.substring(0, maxChars - 1) + "…" : text
      }

      // Draw table header
      const drawHeader = () => {
        pdf.setFillColor(0, 0, 0)
        pdf.rect(cx, y, cw, HEADER_H, "F")
        pdf.setTextColor(255, 255, 255)
        pdf.setFont("helvetica", "bold")
        pdf.setFontSize(7)
        let hx = cx
        colHeaders.forEach((h, i) => {
          pdf.text(h, hx + (colAligns[i] === "right" ? colWidths[i] - 1 : colAligns[i] === "center" ? colWidths[i] / 2 : 1), y + HEADER_H / 2 + 1, { align: colAligns[i] })
          hx += colWidths[i]
        })
        y += HEADER_H
      }

      drawHeader()

      for (const e of entregasFiltradas) {
        // If at top of new page (detail overflowed), draw header; else if near bottom, new page + header
        if (y < cy + 10) { drawHeader() }
        else if (y + ROW_H + 30 > y0 + h0 - pad) { addPage(); drawHeader() }

        rowTotal += e.total || 0
        rowCantProd += e.cantidadProductos || 0
        rowDevCount += e.devolucionesCount || 0

        const vals = [
          truncate(e.consecutivo || "-", colWidths[0], 6),
          truncate(e.clienteNombre || "-", colWidths[1], 6),
          truncate(e.distribuidorNombre || "-", colWidths[2], 6),
          truncate(e.estado || "-", colWidths[3], 6),
          formatMoney(e.total || 0),
          e.totalDevuelto ? formatMoney(e.totalDevuelto) : "—",
          formatMoney((e.total || 0) - (e.totalDevuelto || 0)),
          String(e.cantidadProductos ?? 0),
          String(e.devolucionesCount ?? 0),
        ]
        // Truncate monetary values to fit 11-14% columns
        vals[4] = truncate(vals[4], colWidths[4], 6)
        vals[5] = truncate(vals[5], colWidths[5], 6)
        vals[6] = truncate(vals[6], colWidths[6], 6)

        pdf.setDrawColor(0, 0, 0)
        pdf.setLineWidth(0.1)
        pdf.rect(cx, y, cw, ROW_H)
        let vx = cx
        vals.forEach((v, i) => {
          drawCell(vx, colWidths[i], String(v), colAligns[i], 6, false, [0, 0, 0])
          vx += colWidths[i]
        })
        y += ROW_H

        // Build dev qty map
        const devQtyMap = new Map<string, number>()
        if (e.devoluciones) {
          for (const d of e.devoluciones) {
            for (const p of (d.productos || [])) {
              const k = `${p.codigo}|${p.nombre}`
              devQtyMap.set(k, (devQtyMap.get(k) || 0) + p.cantidadDevuelta)
            }
          }
        }

        // Products detail
        if (e.productos && e.productos.length > 0) {
          if (y + 20 > y0 + h0 - pad) { addPage(); drawHeader() }
          y += 5
          pdf.setFont("helvetica", "bold")
          pdf.setFontSize(7)
          pdf.setTextColor(0, 0, 0)
          pdf.text("Productos", cx + 2, y)
          y += 4
          for (const p of e.productos) {
            if (y + 8 > y0 + h0 - pad) { addPage() }
            const k = `${p.codigo || ""}|${p.nombre || ""}`
            const devQty = devQtyMap.get(k) || 0
            const restante = (p.cantidad || 0) - devQty
            const parts = [
              { text: truncate(p.nombre || "", colWidths[0] + colWidths[1], 5.5), w: colWidths[0] + colWidths[1], align: "left" as const },
              { text: `O:${p.cantidad}`, w: colWidths[2] + colWidths[3], align: "left" as const },
              { text: devQty ? `D:${devQty}` : "—", w: colWidths[4], align: "center" as const },
              { text: String(restante), w: colWidths[5], align: "center" as const },
              { text: truncate(formatMoney(restante * (p.precioUnitario || 0)), colWidths[6], 5.5), w: colWidths[6], align: "right" as const },
            ]
            let xx = cx
            pdf.setFont("helvetica", "normal")
            pdf.setFontSize(5.5)
            pdf.setTextColor(0, 0, 0)
            parts.forEach((part) => {
              pdf.text(part.text, xx + (part.align === "right" ? part.w - 0.5 : 0.5), y, { align: part.align })
              xx += part.w
            })
            y += 3
          }
        }

        // Devoluciones detail
        if (e.devoluciones && e.devoluciones.length > 0) {
          if (y + 15 > y0 + h0 - pad) { addPage(); drawHeader() }
          y += 2
          pdf.setFont("helvetica", "bold")
          pdf.setFontSize(7)
          pdf.setTextColor(0, 0, 0)
          pdf.text("Devoluciones", cx + 2, y)
          y += 4
          for (const d of e.devoluciones) {
            if (y + 8 > y0 + h0 - pad) { addPage() }
            const dName = truncate(d.productos?.map((p) => `${p.nombre} x${p.cantidadDevuelta}`).join(", ") || "—", colWidths[1] + colWidths[2] + colWidths[3], 5.5)
            const devParts = [
              { text: d.consecutivo, w: colWidths[0], align: "left" as const },
              { text: dName, w: colWidths[1] + colWidths[2] + colWidths[3], align: "left" as const },
              { text: truncate(formatMoney(d.total), colWidths[4] + colWidths[5] + colWidths[6], 5.5), w: colWidths[4] + colWidths[5] + colWidths[6], align: "right" as const },
            ]
            let xx = cx
            pdf.setFont("helvetica", "normal")
            pdf.setFontSize(5.5)
            pdf.setTextColor(0, 0, 0)
            devParts.forEach((part) => {
              pdf.text(part.text, xx + (part.align === "right" ? part.w - 0.5 : 0.5), y, { align: part.align })
              xx += part.w
            })
            y += 3
          }
        }

        // Neto final line
        if (e.totalDevuelto) {
          y += 2
          pdf.setFont("helvetica", "bold")
          pdf.setFontSize(6.5)
          pdf.setTextColor(0, 0, 0)
          pdf.text(`Neto final: ${formatMoney((e.total || 0) - (e.totalDevuelto || 0))}`, cx + cw - 2, y, { align: "right" })
          y += 5
        }

        y += 3
      }

      // Totals row
      if (y + ROW_H > y0 + h0 - pad) addPage()
      pdf.setFillColor(0, 0, 0)
      pdf.rect(cx, y, cw, ROW_H, "F")
      const totalVals = [
        "TOTALES", "", "", "",
        truncate(formatMoney(rowTotal), colWidths[4], 7),
        "", truncate(formatMoney(montoNeto), colWidths[6], 7),
        String(rowCantProd), String(rowDevCount),
      ]
      let tx = cx
      totalVals.forEach((v, i) => {
        drawCell(tx, colWidths[i], String(v), colAligns[i], 7, true, [255, 255, 255])
        tx += colWidths[i]
      })

      drawFrame()
      pdf.save(`reporte-entregas.pdf`)
      return
    }

    if (activeTab === "comparativa") {
      const diff = comparativaVentas - comparativaAnterior
      const pct = comparativaAnterior > 0 ? (diff / comparativaAnterior) * 100 : null

      await exportHtmlLikeReport({
        title: "Comparativa de Períodos",
        fileBase: "reporte-comparativa",
        filters: buildFilters("Todos", "Detalle:", "Período actual vs anterior"),
        columns: [
          { header: "Período", align: "left" },
          { header: "Ventas", align: "right" },
        ],
        rows: [
          ["Período Anterior", formatMoney(comparativaAnterior)],
          ["Período Actual", formatMoney(comparativaVentas)],
        ],
        summary: [
          { label: "Diferencia", value: formatMoney(diff) },
          { label: "Variación %", value: pct === null ? "-" : `${pct.toFixed(2)}%` },
        ],
      })
      return
    }

    if (activeTab === "devoluciones") {
      if (devViewMode === "productos") {
        // Reporte de Productos Devueltos (agregado)
        const allProductos = devolucionesParaExport.flatMap((d) => d.productos)
        const agrupado: Record<string, { nombre: string; codigo: string; totalDevuelto: number; totalMonto: number; veces: number }> = {}
        devolucionesParaExport.forEach((dev) =>
          dev.productos.forEach((prod) => {
            const key = prod.productoId || prod.codigo || prod.nombre
            if (!agrupado[key]) agrupado[key] = { nombre: prod.nombre, codigo: prod.codigo, totalDevuelto: 0, totalMonto: 0, veces: 0 }
            agrupado[key].totalDevuelto += prod.cantidadDevuelta
            agrupado[key].totalMonto += prod.subtotal
            agrupado[key].veces++
          })
        )
        const top = Object.values(agrupado).sort((a, b) => b.totalDevuelto - a.totalDevuelto)
        const titulo = devSoloParciales ? "Reporte de Productos Devueltos (solo parciales)" : "Reporte de Productos Devueltos"
        await exportHtmlLikeReport({
          title: titulo,
          fileBase: "reporte-productos-devueltos",
          filters: [],
          orientation: "l",
          columns: [
            { header: "#", align: "center" },
            { header: "Código", align: "left" },
            { header: "Producto", align: "left" },
            { header: "Veces Devuelto", align: "center" },
            { header: "Total Unidades", align: "right" },
            { header: "Monto Total", align: "right" },
          ],
          rows: top.length
            ? top.map((p, i) => [String(i + 1), p.codigo || "-", p.nombre, String(p.veces), formatCount(p.totalDevuelto), formatMoney(p.totalMonto)])
            : emptyRow(6, "Sin productos devueltos"),
          foot: [
            [{ content: "Totales", colSpan: 4, styles: { halign: "right", fontStyle: "bold" } }, { content: formatCount(top.reduce((s, p) => s + p.totalDevuelto, 0)), styles: { halign: "right", fontStyle: "bold" } }, { content: formatMoney(top.reduce((s, p) => s + p.totalMonto, 0)), styles: { halign: "right", fontStyle: "bold" } }],
          ],
          summary: [
            { label: "Productos distintos", value: formatCount(top.length) },
            { label: "Total unidades devueltas", value: formatCount(top.reduce((s, p) => s + p.totalDevuelto, 0)) },
            { label: "Monto total", value: formatMoney(top.reduce((s, p) => s + p.totalMonto, 0)) },
          ],
        })
        return
      }

      const total = devolucionesParaExport.reduce((s, d) => s + safeNumber(d.total), 0)
      const aprobadas = devolucionesParaExport.filter((d) => d.estado === "Aprobada" || d.estado === "Completada").length
      const pendientes = devolucionesParaExport.filter((d) => d.estado === "Pendiente").length
      const rechazadas = devolucionesParaExport.filter((d) => d.estado === "Rechazada").length

      const rows = devolucionesParaExport.length
        ? devolucionesParaExport.map((d) => [
            d.consecutivo || "-",
            d.noFactura || "-",
            d.clienteNombre || "-",
            d.vendedor || "-",
            toDMY(d.fechaCreacion),
            d.estado || "-",
            formatMoney(d.total),
            formatCount(d.productos.length),
          ])
        : emptyRow(8, "Sin devoluciones para el período seleccionado")

      await exportHtmlLikeReport({
        title: devSoloParciales ? "Consolidado de Devoluciones (solo parciales)" : "Consolidado de Devoluciones",
        fileBase: "reporte-devoluciones",
        orientation: "l",
        filters: buildFilters(
          filtroDevCliente || "Todos los clientes",
          "Vendedor:",
          filtroDevVendedor === "todos" ? "Todos los vendedores" : filtroDevVendedor
        ),
        columns: [
          { header: "Consecutivo", align: "left" },
          { header: "Factura", align: "left" },
          { header: "Cliente", align: "left" },
          { header: "Vendedor", align: "left" },
          { header: "Fecha", align: "center" },
          { header: "Estado", align: "center" },
          { header: "Total", align: "right" },
          { header: "Productos", align: "right" },
        ],
        rows,
        foot: [
          [
            { content: "Totales", colSpan: 6, styles: { halign: "right", fontStyle: "bold" } },
            { content: formatMoney(total), styles: { halign: "right", fontStyle: "bold" } },
            { content: "", styles: {} },
          ],
        ],
        summary: [
          { label: "Total devuelto", value: formatMoney(total) },
          { label: "Registros", value: formatCount(devolucionesParaExport.length) },
          { label: "Aprobadas", value: formatCount(aprobadas) },
          { label: "Pendientes", value: formatCount(pendientes) },
          { label: "Rechazadas", value: formatCount(rechazadas) },
        ],
      })
      return
    }

    throw new Error("Reporte no soportado")

    /*
    // Plantilla (Ventas por producto) usando jsPDF + autoTable
    if (activeTab === "productos") {
      const formatDMY = (d: Date) =>
        d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" })

      const formatMoney = (v: number) =>
        safeNumber(v).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

      const doc = new jsPDF("p", "mm", "a4")
      const pw = doc.internal.pageSize.getWidth()
      const ph = doc.internal.pageSize.getHeight()

      const outer = 8
      const pad = 5
      const x0 = outer
      const y0 = outer
      const w0 = pw - outer * 2
      const h0 = ph - outer * 2

      const cx = x0 + pad
      const cy = y0 + pad
      const cw = w0 - pad * 2

      const title = "VENTAS POR PRODUCTO"
      const period = `${formatDMY(dateRange.start)} - ${formatDMY(dateRange.end)}`

      const empresa = companyConfig?.nombre || ""
      const direccion = companyConfig?.direccion || ""

      const footerH = 9
      const footerY = y0 + h0 - pad - footerH
      const bottomMargin = ph - footerY + 2

      // Marco externo
      doc.setDrawColor(0, 0, 0)
      doc.setLineWidth(0.8)
      doc.rect(x0, y0, w0, h0)

      // Header (periodo + titulo)
      const periodH = 7
      const titleH = 12
      doc.setLineWidth(0.4)
      doc.rect(cx, cy, cw, periodH + titleH)
      doc.line(cx, cy + periodH, cx + cw, cy + periodH)

      doc.setFont("helvetica", "normal")
      doc.setFontSize(10)
      doc.text(period, cx + 2, cy + periodH - 2)

      doc.setFont("helvetica", "bold")
      doc.setFontSize(16)
      doc.text(title, cx + cw / 2, cy + periodH + titleH / 2 + 1, { align: "center", baseline: "middle" })

      let y = cy + periodH + titleH + 4

      const rightMargin = pw - (cx + cw)
      const labelW = 28
      const valueW = cw / 2 - labelW

      // Filtros (cuadricula 2 columnas)
      autoTable(doc, {
        startY: y,
        theme: "grid",
        tableWidth: cw,
        margin: { left: cx, right: rightMargin, bottom: bottomMargin },
        body: [
          [
            { content: "Cliente:", styles: { fontStyle: "bold" } },
            { content: "Todos los clientes & proveedores" },
            { content: "Usuario:", styles: { fontStyle: "bold" } },
            { content: "Todos los usuarios" },
          ],
          [
            { content: "Empresa:", styles: { fontStyle: "bold" } },
            { content: empresa },
            { content: "Dirección:", styles: { fontStyle: "bold" } },
            { content: direccion },
          ],
          [
            { content: "Producto:", styles: { fontStyle: "bold" } },
            { content: "Todos los productos" },
            { content: "Periodo:", styles: { fontStyle: "bold" } },
            { content: period },
          ],
        ],
        styles: {
          font: "helvetica",
          fontSize: 9.5,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.2,
          cellPadding: 2,
          valign: "middle",
        },
        columnStyles: {
          0: { cellWidth: labelW },
          1: { cellWidth: valueW },
          2: { cellWidth: labelW },
          3: { cellWidth: valueW },
        },
      })

      y = ((doc as any).lastAutoTable?.finalY ?? y) + 4

      const baseTotal = productosTable.reduce((s, p) => s + safeNumber(p.total), 0)
      const totalTotal = baseTotal

      const rows = productosTable.length
        ? productosTable.map((p) => [
            p.codigo || "",
            p.nombre || "",
            safeNumber(p.cantidad).toLocaleString("es-CO"),
            "UND",
            formatMoney(safeNumber(p.total)),
            formatMoney(safeNumber(p.total)),
          ])
        : [["", "Sin datos para el período seleccionado", "", "", "", ""]]

      autoTable(doc, {
        startY: y,
        theme: "grid",
        tableWidth: cw,
        margin: { left: cx, right: rightMargin, top: cy, bottom: bottomMargin },
        head: [["Código", "Producto", "Cantidad", "UM", "Base imponible", "Total"]],
        body: rows,
        foot: [[
          { content: "Totales", colSpan: 4, styles: { halign: "right", fontStyle: "bold" } },
          { content: formatMoney(baseTotal), styles: { halign: "right", fontStyle: "bold" } },
          { content: formatMoney(totalTotal), styles: { halign: "right", fontStyle: "bold" } },
        ]],
        styles: {
          font: "helvetica",
          fontSize: 9.5,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.2,
          cellPadding: 2,
          valign: "middle",
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          fontStyle: "bold",
          lineColor: [0, 0, 0],
          lineWidth: 0.3,
        },
        footStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.2,
        },
        columnStyles: {
          2: { halign: "right" },
          3: { halign: "center" },
          4: { halign: "right" },
          5: { halign: "right" },
        },
      })

      y = ((doc as any).lastAutoTable?.finalY ?? y) + 6

      // Summary box (solo en la ultima pagina)
      const summaryW = 90
      const valueColW = 35
      const summaryRowH = 8
      const summaryH = summaryRowH * 2

      if (y + summaryH > footerY - 2) {
        doc.addPage()
        y = cy
      }

      const pageCountNow = doc.getNumberOfPages()
      doc.setPage(pageCountNow)

      const sx = cx + cw - summaryW
      const sy = y
      const splitX = sx + summaryW - valueColW

      doc.setDrawColor(0, 0, 0)
      doc.setLineWidth(0.4)
      doc.rect(sx, sy, summaryW, summaryH)
      doc.line(sx, sy + summaryRowH, sx + summaryW, sy + summaryRowH)
      doc.line(splitX, sy, splitX, sy + summaryH)

      doc.setFont("helvetica", "bold")
      doc.setFontSize(9.5)
      doc.text("BASE IMPONIBLE", sx + 2, sy + summaryRowH / 2 + 1, { baseline: "middle" })
      doc.text(formatMoney(baseTotal), sx + summaryW - 2, sy + summaryRowH / 2 + 1, { align: "right", baseline: "middle" })
      doc.text("TOTAL", sx + 2, sy + summaryRowH + summaryRowH / 2 + 1, { baseline: "middle" })
      doc.text(formatMoney(totalTotal), sx + summaryW - 2, sy + summaryRowH + summaryRowH / 2 + 1, { align: "right", baseline: "middle" })

      // Marco + footer por pagina
      const pages = doc.getNumberOfPages()
      const generatedAt = new Date().toLocaleString("es-CO").replace(",", "")

      for (let i = 1; i <= pages; i++) {
        doc.setPage(i)
        doc.setDrawColor(0, 0, 0)
        doc.setLineWidth(0.8)
        doc.rect(x0, y0, w0, h0)

        const fy = y0 + h0 - pad - footerH
        doc.setLineWidth(0.4)
        doc.rect(cx, fy, cw, footerH)

        doc.setFont("helvetica", "normal")
        doc.setFontSize(9)
        doc.text(generatedAt, cx + 2, fy + footerH / 2 + 1, { baseline: "middle" })
        doc.text(`Página ${i}`, cx + cw - 2, fy + footerH / 2 + 1, { align: "right", baseline: "middle" })
      }

      const filePeriod = `${formatDMY(dateRange.start).replace(/\//g, "-")}_${formatDMY(dateRange.end).replace(/\//g, "-")}`
      doc.save(`ventas-por-producto_${filePeriod}.pdf`)
      return
    }

    type RGB = [number, number, number]

    const BRAND: RGB       = [34, 197, 94]
    const BRAND_DARK: RGB  = [21, 128, 61]
    const BLUE: RGB        = [59, 130, 246]
    const BLUE_DARK: RGB   = [30, 64, 175]
    const RED: RGB         = [239, 68, 68]
    const RED_DARK: RGB    = [153, 27, 27]
    const AMBER: RGB       = [245, 158, 11]
    const AMBER_DARK: RGB  = [146, 64, 14]
    const PURPLE: RGB      = [139, 92, 246]
    const CYAN: RGB        = [6, 182, 212]
    const PINK: RGB        = [236, 72, 153]
    const TEAL: RGB        = [20, 184, 166]
    const GRAY: RGB        = [100, 116, 139]

    const BG_GREEN: RGB    = [240, 253, 244]
    const BG_BLUE: RGB     = [239, 246, 255]
    const BG_RED: RGB      = [255, 241, 242]
    const BG_AMBER: RGB    = [255, 251, 235]
    const BG_PURPLE: RGB   = [245, 243, 255]
    const BG_CYAN: RGB     = [236, 254, 255]
    const BG_PINK: RGB     = [253, 242, 248]
    const BG_GRAY: RGB     = [248, 250, 252]

    const doc = new jsPDF("p", "mm", "a4")
    const pw  = doc.internal.pageSize.getWidth()
    const ph  = doc.internal.pageSize.getHeight()

    const ACCENT_MAP: Record<string, { main: RGB; dark: RGB; bg: RGB }> = {
      dashboard:  { main: BRAND,  dark: BRAND_DARK,    bg: BG_GREEN  },
      ventas:     { main: BLUE,   dark: BLUE_DARK,     bg: BG_BLUE   },
      compras:    { main: AMBER,  dark: AMBER_DARK,    bg: BG_AMBER  },
      ganancias:  { main: TEAL,   dark: [13,148,136],  bg: [240,253,250] },
      gastos:     { main: RED,    dark: RED_DARK,      bg: BG_RED    },
      clientes:   { main: PURPLE, dark: [109,40,217],  bg: BG_PURPLE },
      productos:  { main: PINK,   dark: [157,23,77],   bg: BG_PINK   },
      categorias: { main: CYAN,   dark: [14,116,144],  bg: BG_CYAN   },
      inventario: { main: AMBER,  dark: AMBER_DARK,    bg: BG_AMBER  },
      entregas:   { main: BRAND,  dark: BRAND_DARK,    bg: BG_GREEN  },
      comparativa:{ main: BLUE,   dark: BLUE_DARK,     bg: BG_BLUE   },
    }

    const accent = ACCENT_MAP[activeTab] ?? ACCENT_MAP.dashboard
    let pageCount = 1

    // ── Page header ─────────────────────────────────────────────────────────
    const drawPageHeader = (isFirstPage = false, title = "") => {
      doc.setFillColor(...accent.main)
      doc.rect(0, 0, pw, isFirstPage ? 42 : 14, "F")

      if (isFirstPage) {
        doc.setFont("helvetica", "bold")
        doc.setFontSize(20)
        doc.setTextColor(255, 255, 255)
        doc.text(title, 14, 16)
        doc.setFont("helvetica", "normal")
        doc.setFontSize(8.5)
        doc.text(`Período: ${formatDate(dateRange.start)} — ${formatDate(dateRange.end)}`, 14, 25)
        doc.text(`Generado: ${new Date().toLocaleString("es-CO")}`, 14, 31)
      } else {
        doc.setFont("helvetica", "bold")
        doc.setFontSize(8)
        doc.setTextColor(255, 255, 255)
        doc.text(`${title}  ·  continuación`, 14, 9)
        doc.text(`Período: ${formatDate(dateRange.start)} — ${formatDate(dateRange.end)}`, pw - 14, 9, { align: "right" })
      }
      doc.setTextColor(0, 0, 0)
    }

    // ── Page footer ─────────────────────────────────────────────────────────
    const drawPageFooter = () => {
      doc.setDrawColor(220, 220, 220)
      doc.line(14, ph - 12, pw - 14, ph - 12)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(7.5)
      doc.setTextColor(160, 160, 160)
      doc.text("Sistema de Reportes — Exportación PDF", 14, ph - 7)
      doc.text(`Pág. ${pageCount}`, pw - 14, ph - 7, { align: "right" })
      doc.setTextColor(0, 0, 0)
    }

    // ── Section title ────────────────────────────────────────────────────────
    const drawSectionTitle = (text: string, y: number, color: RGB = accent.main): number => {
      doc.setFillColor(...color)
      doc.rect(14, y, 4, 6, "F")
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.setTextColor(...color)
      doc.text(text, 21, y + 5)
      doc.setTextColor(0, 0, 0)
      return y + 10
    }

    // ── KPI grid ────────────────────────────────────────────────────────────
    const drawKPIGrid = (
      kpis: { label: string; value: string | number; color?: RGB }[],
      startY: number,
      cols = 3
    ): number => {
      const margin = 14
      const gap    = 4
      const boxW   = (pw - margin * 2 - gap * (cols - 1)) / cols
      const boxH   = 20

      kpis.forEach((kpi, i) => {
        const col = i % cols
        const row = Math.floor(i / cols)
        const x   = margin + col * (boxW + gap)
        const y   = startY + row * (boxH + gap)

        const bg: RGB = kpi.color
          ? ([Math.min(255, kpi.color[0] * 0.15 + 230), Math.min(255, kpi.color[1] * 0.15 + 230), Math.min(255, kpi.color[2] * 0.15 + 230)] as RGB)
          : BG_GRAY

        doc.setFillColor(...bg)
        doc.roundedRect(x, y, boxW, boxH, 3, 3, "F")
        doc.setDrawColor(...(kpi.color ?? GRAY))
        doc.setLineWidth(0.4)
        doc.roundedRect(x, y, boxW, boxH, 3, 3, "S")
        doc.setLineWidth(0.2)

        doc.setFont("helvetica", "normal")
        doc.setFontSize(7)
        doc.setTextColor(100, 100, 100)
        doc.text(kpi.label.toUpperCase(), x + boxW / 2, y + 6, { align: "center" })

        doc.setFont("helvetica", "bold")
        doc.setFontSize(11)
        doc.setTextColor(...(kpi.color ?? ([30, 30, 30] as RGB)))
        doc.text(String(kpi.value), x + boxW / 2, y + 15, { align: "center" })
      })

      doc.setTextColor(0, 0, 0)
      return startY + Math.ceil(kpis.length / cols) * (boxH + gap) + 4
    }

    // ── Helpers ──────────────────────────────────────────────────────────────
    const needsNewPage = (currentY: number, needed = 30) => currentY + needed > ph - 18

    const addPage = (title: string) => {
      drawPageFooter()
      doc.addPage()
      pageCount++
      drawPageHeader(false, title)
      return 20
    }

    const at = (opts: any): number => {
      autoTable(doc, opts)
      return (doc as any).lastAutoTable?.finalY ?? opts.startY + 20
    }

    // ── Title map ─────────────────────────────────────────────────────────
    const titles: Record<string, string> = {
      dashboard:  "Dashboard — KPIs Generales",
      ventas:     "Reporte de Ventas",
      compras:    "Reporte de Compras",
      ganancias:  "Reporte de Ganancias",
      gastos:     "Reporte de Gastos",
      clientes:   "Reporte de Clientes",
      productos:  "Productos Best Sellers",
      categorias: "Reporte de Categorías",
      inventario: "Reporte de Inventario",
      entregas:   "Reporte de Entregas",
      comparativa:"Comparativa de Períodos",
    }
    const title = titles[activeTab] ?? "Reporte"

    drawPageHeader(true, title)
    drawPageFooter()
    let y = 50

    // ═══════════════════════════════════════════════════════════════════════
    // DASHBOARD
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "dashboard") {
      y = drawKPIGrid([
        { label: "Ventas del período",      value: formatCurrency(ventasMes),    color: BLUE   },
        { label: "Compras del período",     value: formatCurrency(comprasMes),   color: AMBER  },
        { label: "Ganancias netas",         value: formatCurrency(gananciasMes), color: gananciasMes >= 0 ? BRAND : RED },
        { label: "Productos en inventario", value: inventarioTotal,              color: CYAN   },
        { label: "Entregas pendientes",     value: entregasPendientes,           color: AMBER  },
        { label: "Clientes registrados",    value: clientesTotales,              color: PURPLE },
      ], y)

      y = drawSectionTitle("Resumen Financiero del Período", y + 4)
      y = at({
        startY: y,
        head: [["Concepto", "Monto", "% sobre Ventas"]],
        body: [
          ["Ventas totales", formatCurrency(ventasMes), "100%"],
          ["Costos (Compras)", formatCurrency(comprasMes), ventasMes > 0 ? `${((comprasMes / ventasMes) * 100).toFixed(1)}%` : "-"],
          ["Ganancias netas", formatCurrency(gananciasMes), ventasMes > 0 ? `${((gananciasMes / ventasMes) * 100).toFixed(1)}%` : "-"],
        ],
        styles: { fontSize: 10, cellPadding: 5 },
        headStyles: { fillColor: accent.main, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: accent.bg },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" }, 2: { halign: "right" } },
        foot: [["Margen bruto", "", ventasMes > 0 ? `${((gananciasMes / ventasMes) * 100).toFixed(2)}%` : "N/A"]],
        footStyles: { fillColor: accent.dark, textColor: [255,255,255], fontStyle: "bold" },
      }) + 8

      y = drawSectionTitle("Indicadores Operativos", y)
      at({
        startY: y,
        head: [["Indicador", "Estado", "Valor"]],
        body: [
          ["Rentabilidad", gananciasMes >= 0 ? "Positiva" : "Negativa", formatCurrency(gananciasMes)],
          ["Ratio Compras / Ventas", ventasMes > 0 ? (comprasMes / ventasMes > 0.8 ? "Alto" : "Controlado") : "N/A", ventasMes > 0 ? `${((comprasMes / ventasMes) * 100).toFixed(1)}%` : "-"],
          ["Entregas en espera", entregasPendientes > 10 ? "Revisar" : "Normal", entregasPendientes.toString()],
        ],
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: GRAY, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_GRAY },
        columnStyles: { 2: { halign: "right", fontStyle: "bold" } },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // VENTAS
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "ventas") {
      const totalFacturas = ventasData.length
      const ticketProm    = totalFacturas > 0 ? ventasMes / totalFacturas : 0
      const topVendedor   = ventasPorVendedor[0]

      y = drawKPIGrid([
        { label: "Total ventas",       value: formatCurrency(ventasMes),     color: BLUE   },
        { label: "N° facturas",        value: totalFacturas,                  color: CYAN   },
        { label: "Ticket promedio",    value: formatCurrency(ticketProm),     color: PURPLE },
        { label: "Vendedores activos", value: ventasPorVendedor.length,       color: TEAL   },
        { label: "Top vendedor",       value: topVendedor?.vendedor ?? "-",   color: BRAND  },
        { label: "Máximo factura",     value: formatCurrency(Math.max(...ventasData.map(v => safeNumber(v.vrFactura || v.total)), 0)), color: PINK },
      ], y)

      y = drawSectionTitle("Ranking de Vendedores", y + 4, BLUE)
      y = at({
        startY: y,
        head: [["#", "Vendedor", "Facturas", "Monto Total", "Promedio / Fact.", "% del Total"]],
        body: ventasPorVendedor.map((r, i) => [
          i + 1, r.vendedor, r.cantidad,
          formatCurrency(r.monto),
          formatCurrency(r.cantidad > 0 ? r.monto / r.cantidad : 0),
          ventasMes > 0 ? `${((r.monto / ventasMes) * 100).toFixed(1)}%` : "-",
        ]),
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: BLUE, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_BLUE },
        columnStyles: { 0: { halign: "center", cellWidth: 10 }, 2: { halign: "center" }, 3: { halign: "right", fontStyle: "bold" }, 4: { halign: "right" }, 5: { halign: "right" } },
        foot: [["", "TOTAL", ventasPorVendedor.reduce((s,r) => s + r.cantidad, 0), formatCurrency(ventasMes), formatCurrency(ticketProm), "100%"]],
        footStyles: { fillColor: BLUE_DARK, textColor: [255,255,255], fontStyle: "bold" },
      }) + 8

      if (needsNewPage(y, 40)) y = addPage(title)

      y = drawSectionTitle("Detalle de Facturas", y, BLUE)
      at({
        startY: y,
        head: [["Factura", "Cliente", "Vendedor", "Monto", "Fecha"]],
        body: ventasData.map(v => [
          v.noFactura || "-", v.nombreCliente || "-", v.vendedor || "Sin asignar",
          formatCurrency(v.vrFactura || v.total || 0), formatDate(v.fecha),
        ]),
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [99,102,241], textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_PURPLE },
        columnStyles: { 3: { halign: "right", fontStyle: "bold" }, 4: { halign: "center" } },
        foot: [["", "", "TOTAL", formatCurrency(ventasMes), ""]],
        footStyles: { fillColor: [67,56,202], textColor: [255,255,255], fontStyle: "bold" },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // COMPRAS
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "compras") {
      const comprasDelPeriodo = comprasData.filter(c => isWithinRange(c.fecha, dateRange.start, dateRange.end))
      const totalComp  = comprasDelPeriodo.reduce((s,c) => s + safeNumber(c.totalCompra), 0)
      const numProv    = new Set(comprasDelPeriodo.map(c => c.proveedor)).size
      const recibidas  = comprasDelPeriodo.filter(c => c.estado === "Recibida").length
      const pendComp   = comprasDelPeriodo.filter(c => !c.estado || c.estado === "Pendiente").length

      y = drawKPIGrid([
        { label: "Total compras",      value: formatCurrency(totalComp),         color: AMBER  },
        { label: "N° órdenes",         value: comprasDelPeriodo.length,          color: CYAN   },
        { label: "Proveedores únicos", value: numProv,                           color: PURPLE },
        { label: "Recibidas",          value: recibidas,                         color: BRAND  },
        { label: "Pendientes",         value: pendComp,                          color: RED    },
        { label: "Compra promedio",    value: formatCurrency(comprasDelPeriodo.length > 0 ? totalComp / comprasDelPeriodo.length : 0), color: TEAL },
      ], y)

      y = drawSectionTitle("Compras por Estado", y + 4, AMBER)
      const estadoMap: Record<string, { count: number; total: number }> = {}
      comprasDelPeriodo.forEach(c => {
        const k = c.estado || "Pendiente"
        if (!estadoMap[k]) estadoMap[k] = { count: 0, total: 0 }
        estadoMap[k].count++
        estadoMap[k].total += safeNumber(c.totalCompra)
      })

      y = at({
        startY: y,
        head: [["Estado", "N° Órdenes", "Monto Total", "% del Total"]],
        body: Object.entries(estadoMap).map(([estado, d]) => [
          estado, d.count, formatCurrency(d.total),
          totalComp > 0 ? `${((d.total / totalComp) * 100).toFixed(1)}%` : "-",
        ]),
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: AMBER, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_AMBER },
        columnStyles: { 1: { halign: "center" }, 2: { halign: "right", fontStyle: "bold" }, 3: { halign: "right" } },
      }) + 8

      y = drawSectionTitle("Top Proveedores por Monto", y, AMBER)
      y = at({
        startY: y,
        head: [["Proveedor", "Total Comprado", "% del Total", "N° Órdenes"]],
        body: comprasPorProveedor.map(r => {
          const ordenes = comprasDelPeriodo.filter(c => c.proveedor === r.name).length
          return [r.name, formatCurrency(r.value), totalComp > 0 ? `${((r.value / totalComp) * 100).toFixed(1)}%` : "-", ordenes]
        }),
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: AMBER_DARK, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_AMBER },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" }, 2: { halign: "right" }, 3: { halign: "center" } },
        foot: [["TOTAL", formatCurrency(totalComp), "100%", comprasDelPeriodo.length.toString()]],
        footStyles: { fillColor: AMBER_DARK, textColor: [255,255,255], fontStyle: "bold" },
      }) + 8

      if (needsNewPage(y, 40)) y = addPage(title)

      y = drawSectionTitle("Detalle de Órdenes de Compra", y, AMBER)
      at({
        startY: y,
        head: [["N° Compra", "Proveedor", "Estado", "Total", "Fecha"]],
        body: comprasDelPeriodo.map(c => [
          c.noCompra || "-", c.proveedor || "-", c.estado || "Pendiente",
          formatCurrency(c.totalCompra || 0), formatDate(c.fecha),
        ]),
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [180,120,0], textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_AMBER },
        columnStyles: { 2: { halign: "center" }, 3: { halign: "right", fontStyle: "bold" }, 4: { halign: "center" } },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // GANANCIAS
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "ganancias") {
      const TEAL_C: RGB  = [20, 184, 166]
      const TEAL_D: RGB  = [13, 148, 136]

      y = drawKPIGrid([
        { label: "Total Ventas",       value: formatCurrency(ventasMes),      color: BLUE  },
        { label: "Total Costos",       value: formatCurrency(comprasMes),     color: RED   },
        { label: "Ganancias Netas",    value: formatCurrency(totalGanancias), color: totalGanancias >= 0 ? TEAL_C : RED },
        { label: "Margen de Ganancia", value: `${margenPromedio.toFixed(2)}%`, color: margenPromedio >= 30 ? BRAND : margenPromedio >= 10 ? AMBER : RED },
        { label: "Rentabilidad",       value: totalGanancias >= 0 ? "Positiva" : "Negativa", color: totalGanancias >= 0 ? BRAND : RED },
        { label: "ROI estimado",       value: comprasMes > 0 ? `${((totalGanancias / comprasMes) * 100).toFixed(1)}%` : "N/A", color: PURPLE },
      ], y)

      y = drawSectionTitle("Estado de Resultados del Período", y + 4, TEAL_C)
      y = at({
        startY: y,
        head: [["Concepto", "Monto", "% sobre Ventas", "Evaluación"]],
        body: [
          ["Ingresos por Ventas", formatCurrency(ventasMes), "100%", "Base de cálculo"],
          ["(-) Costos de Compras", formatCurrency(comprasMes), ventasMes > 0 ? `${((comprasMes / ventasMes) * 100).toFixed(1)}%` : "-", comprasMes / Math.max(ventasMes, 1) < 0.7 ? "Controlado" : "Revisar"],
          ["= Utilidad Bruta", formatCurrency(totalGanancias), ventasMes > 0 ? `${margenPromedio.toFixed(1)}%` : "-", margenPromedio >= 30 ? "Excelente" : margenPromedio >= 15 ? "Bueno" : margenPromedio >= 0 ? "Bajo" : "Pérdida"],
        ],
        styles: { fontSize: 10, cellPadding: 5 },
        headStyles: { fillColor: TEAL_C, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [240,253,250] },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" }, 2: { halign: "right" }, 3: { halign: "center" } },
      }) + 8

      y = drawSectionTitle("Análisis de Márgenes", y, TEAL_C)
      at({
        startY: y,
        head: [["Indicador", "Valor", "Referencia", "Estado"]],
        body: [
          ["Margen Bruto", `${margenPromedio.toFixed(2)}%`, "> 30% ideal", margenPromedio >= 30 ? "Óptimo" : margenPromedio >= 15 ? "Aceptable" : "Bajo"],
          ["Ratio Costo/Venta", ventasMes > 0 ? `${((comprasMes/ventasMes)*100).toFixed(2)}%` : "N/A", "< 70%", (comprasMes/Math.max(ventasMes,1)) < 0.7 ? "Bien" : "Alto"],
          ["ROI sobre Costos", comprasMes > 0 ? `${((totalGanancias/comprasMes)*100).toFixed(2)}%` : "N/A", "> 20% bueno", comprasMes > 0 && (totalGanancias/comprasMes) >= 0.2 ? "Bien" : "Revisar"],
          ["Ticket prom. de venta", formatCurrency(ventasData.length > 0 ? ventasMes / ventasData.length : 0), "Referencia histórica", "—"],
        ],
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: TEAL_D, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [240,253,250] },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" }, 2: { halign: "center" }, 3: { halign: "center" } },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // GASTOS
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "gastos") {
      const pagados    = gastosData.filter(g => g.estadoPago === "Pagado").length
      const parciales  = gastosData.filter(g => g.estadoPago === "Parcial").length
      const pendGastos = gastosData.filter(g => !g.estadoPago || g.estadoPago === "Pendiente").length
      const maxGasto   = gastosData.reduce((m, g) => Math.max(m, safeNumber(g.valor)), 0)
      const promGasto  = gastosData.length > 0 ? totalGastos / gastosData.length : 0

      y = drawKPIGrid([
        { label: "Total Gastos",              value: formatCurrency(totalGastos), color: RED   },
        { label: "N° registros",              value: gastosData.length,           color: CYAN  },
        { label: "Gasto promedio",            value: formatCurrency(promGasto),   color: AMBER },
        { label: "Mayor gasto",               value: formatCurrency(maxGasto),    color: PINK  },
        { label: "Pagados",                   value: pagados,                     color: BRAND },
        { label: "Pendientes / Parciales",    value: pendGastos + parciales,      color: RED   },
      ], y)

      y = drawSectionTitle("Distribución por Categoría / Proveedor", y + 4, RED)
      const totalCats = gastosDetalleData.reduce((s,r) => s + r.value, 0)
      y = at({
        startY: y,
        head: [["Categoría / Proveedor", "Monto", "% del Total", "N° Gastos"]],
        body: gastosDetalleData.map(r => {
          const count = gastosData.filter(g => (g.categoria || g.proveedor || "Sin categoría") === r.name).length
          return [r.name, formatCurrency(r.value), totalCats > 0 ? `${((r.value / totalCats) * 100).toFixed(1)}%` : "-", count]
        }),
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: RED, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_RED },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" }, 2: { halign: "right" }, 3: { halign: "center" } },
        foot: [["TOTAL", formatCurrency(totalCats), "100%", gastosData.length.toString()]],
        footStyles: { fillColor: RED_DARK, textColor: [255,255,255], fontStyle: "bold" },
      }) + 8

      y = drawSectionTitle("Resumen por Estado de Pago", y, RED)
      y = at({
        startY: y,
        head: [["Estado", "N° Registros", "Monto Total", "% del Total"]],
        body: (() => {
          const groups: Record<string, { count: number; total: number }> = {}
          gastosData.forEach(g => {
            const k = g.estadoPago || "Pendiente"
            if (!groups[k]) groups[k] = { count: 0, total: 0 }
            groups[k].count++
            groups[k].total += safeNumber(g.valor)
          })
          return Object.entries(groups).map(([estado, d]) => [
            estado, d.count, formatCurrency(d.total),
            totalGastos > 0 ? `${((d.total / totalGastos) * 100).toFixed(1)}%` : "-",
          ])
        })(),
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: [190,24,93], textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_PINK },
        columnStyles: { 1: { halign: "center" }, 2: { halign: "right", fontStyle: "bold" }, 3: { halign: "right" } },
        tableWidth: 140,
      }) + 8

      if (needsNewPage(y, 40)) y = addPage(title)

      y = drawSectionTitle("Detalle Completo de Gastos", y, RED)
      at({
        startY: y,
        head: [["Comprobante", "Nombre", "Categoría", "Proveedor", "Valor", "Estado", "Fecha"]],
        body: gastosData.map(g => [
          g.numeroComprobante || "-", g.nombre || "-", g.categoria || "-", g.proveedor || "-",
          formatCurrency(g.valor || 0), g.estadoPago || "Pendiente", formatDate(g.fecha),
        ]),
        styles: { fontSize: 7.5, cellPadding: 2.8 },
        headStyles: { fillColor: [190,24,93], textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_RED },
        columnStyles: { 4: { halign: "right", fontStyle: "bold" }, 5: { halign: "center" }, 6: { halign: "center" } },
        foot: [["", "", "", "TOTAL", formatCurrency(totalGastos), "", ""]],
        footStyles: { fillColor: RED_DARK, textColor: [255,255,255], fontStyle: "bold" },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // CLIENTES
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "clientes") {
      const ciudades = new Set(clientesData.map(c => c.poblacion).filter(Boolean)).size
      const conTel   = clientesData.filter(c => c.telefono).length
      const conEmail = clientesData.filter(c => c.email).length

      y = drawKPIGrid([
        { label: "Total clientes",        value: clientesData.length,  color: PURPLE },
        { label: "Ciudades / Poblaciones",value: ciudades,             color: CYAN   },
        { label: "Con teléfono",          value: conTel,               color: BRAND  },
        { label: "Con email",             value: conEmail,             color: BLUE   },
        { label: "Sin contacto",          value: clientesData.length - Math.max(conTel, conEmail), color: AMBER },
        { label: "Top ciudad",            value: clientesPorCiudad[0]?.name ?? "-", color: PINK },
      ], y)

      y = drawSectionTitle("Distribución por Población / Ciudad", y + 4, PURPLE)
      y = at({
        startY: y,
        head: [["Población / Ciudad", "N° Clientes", "% del Total", "Ranking"]],
        body: clientesPorCiudad.map((c, i) => [
          c.name, c.value,
          clientesData.length > 0 ? `${((c.value / clientesData.length) * 100).toFixed(1)}%` : "-",
          i + 1,
        ]),
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: PURPLE, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_PURPLE },
        columnStyles: { 1: { halign: "center", fontStyle: "bold" }, 2: { halign: "right" }, 3: { halign: "center" } },
        foot: [["TOTAL", clientesData.length, "100%", ""]],
        footStyles: { fillColor: [109,40,217], textColor: [255,255,255], fontStyle: "bold" },
      }) + 8

      if (needsNewPage(y, 40)) y = addPage(title)

      y = drawSectionTitle("Directorio Completo de Clientes", y, PURPLE)
      at({
        startY: y,
        head: [["#", "Nombre", "Teléfono", "Email", "Población"]],
        body: clientesData.map((c, i) => [i + 1, c.nombre || "-", c.telefono || "-", c.email || "-", c.poblacion || "-"]),
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [109,40,217], textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_PURPLE },
        columnStyles: { 0: { halign: "center", cellWidth: 10 }, 2: { halign: "center" }, 3: { halign: "center" }, 4: { halign: "center" } },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PRODUCTOS BEST SELLERS
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "productos") {
      const totalCantidad = productosTable.reduce((s, p) => s + p.cantidad, 0)
      const totalIngresos = productosTable.reduce((s, p) => s + p.total, 0)
      const topProd       = productosTable[0]
      const promPrecio    = totalCantidad > 0 ? totalIngresos / totalCantidad : 0

      y = drawKPIGrid([
        { label: "Ingresos top 10",       value: formatCurrency(totalIngresos),          color: PINK   },
        { label: "Unidades vendidas",     value: totalCantidad,                          color: BLUE   },
        { label: "Precio prom. unitario", value: formatCurrency(promPrecio),             color: CYAN   },
        { label: "Producto #1",           value: topProd?.nombre?.slice(0,20) ?? "-",    color: BRAND  },
        { label: "Cant. producto #1",     value: topProd?.cantidad ?? 0,                 color: TEAL   },
        { label: "Ingreso producto #1",   value: formatCurrency(topProd?.total ?? 0),    color: PURPLE },
      ], y)

      y = drawSectionTitle("Top 10 Productos Más Vendidos", y + 4, PINK)
      at({
        startY: y,
        head: [["Rank", "Producto", "Código", "Cant. Vendida", "Ingresos", "% Ingresos", "Precio Prom."]],
        body: productosTable.map((p, i) => [
          i + 1, p.nombre, p.codigo, p.cantidad,
          formatCurrency(p.total),
          totalIngresos > 0 ? `${((p.total / totalIngresos) * 100).toFixed(1)}%` : "-",
          formatCurrency(p.cantidad > 0 ? p.total / p.cantidad : 0),
        ]),
        styles: { fontSize: 8.5, cellPadding: 3.5 },
        headStyles: { fillColor: PINK, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_PINK },
        columnStyles: { 0: { halign: "center", cellWidth: 12, fontStyle: "bold" }, 3: { halign: "center" }, 4: { halign: "right", fontStyle: "bold" }, 5: { halign: "right" }, 6: { halign: "right" } },
        foot: [["", "TOTAL TOP 10", "", totalCantidad, formatCurrency(totalIngresos), "100%", ""]],
        footStyles: { fillColor: [157,23,77], textColor: [255,255,255], fontStyle: "bold" },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // CATEGORÍAS
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "categorias") {
      const totalStock = categoriasData.reduce((s, c) => s + c.value, 0)
      const topCat     = categoriasData[0]
      const sinCat     = categoriasData.find(c => c.name === "Sin categoría")?.value ?? 0

      y = drawKPIGrid([
        { label: "Total categorías",  value: categoriasData.length,                     color: CYAN   },
        { label: "Stock total",       value: totalStock.toLocaleString("es-CO"),        color: BLUE   },
        { label: "Categoría #1",      value: topCat?.name ?? "-",                       color: BRAND  },
        { label: "Stock cat. #1",     value: topCat?.value ?? 0,                        color: TEAL   },
        { label: "% cat. #1",         value: totalStock > 0 ? `${((topCat?.value ?? 0) / totalStock * 100).toFixed(1)}%` : "-", color: PURPLE },
        { label: "Sin categoría",     value: sinCat,                                    color: sinCat > 0 ? AMBER : GRAY },
      ], y)

      y = drawSectionTitle("Stock por Categoría", y + 4, CYAN)
      at({
        startY: y,
        head: [["Categoría", "Stock Total", "% del Inventario", "Rank", "Evaluación"]],
        body: categoriasData.map((c, i) => [
          c.name, c.value,
          totalStock > 0 ? `${((c.value / totalStock) * 100).toFixed(1)}%` : "-",
          i + 1,
          c.value === 0 ? "✗ Sin stock" : c.value < 10 ? "⚠ Bajo" : "✓ OK",
        ]),
        styles: { fontSize: 9.5, cellPadding: 4 },
        headStyles: { fillColor: CYAN, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_CYAN },
        columnStyles: { 1: { halign: "center", fontStyle: "bold" }, 2: { halign: "right" }, 3: { halign: "center" }, 4: { halign: "center" } },
        foot: [["TOTAL", totalStock, "100%", "", ""]],
        footStyles: { fillColor: [14,116,144], textColor: [255,255,255], fontStyle: "bold" },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // INVENTARIO
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "inventario") {
      const totalStock = inventarioLista.reduce((s, p) => s + safeNumber(p.stock), 0)
      const valorTotal = inventarioLista.reduce((s, p) => s + safeNumber(p.stock) * safeNumber(p.precioVenta), 0)
      const sinStock   = inventarioLista.filter(p => safeNumber(p.stock) === 0).length
      const normal     = inventarioLista.filter(p => safeNumber(p.stock) > safeNumber(p.stockMinimo || 5)).length

      y = drawKPIGrid([
        { label: "Productos totales",    value: inventarioLista.length,                 color: AMBER  },
        { label: "Stock total (uds.)",   value: totalStock.toLocaleString("es-CO"),     color: BLUE   },
        { label: "Valor en inventario",  value: formatCurrency(valorTotal),             color: BRAND  },
        { label: "Con bajo stock",       value: inventarioBajoStock.length,             color: inventarioBajoStock.length > 0 ? RED : BRAND },
        { label: "Sin stock",            value: sinStock,                               color: sinStock > 0 ? RED : GRAY },
        { label: "Stock normal",         value: normal,                                 color: BRAND  },
      ], y)

      if (inventarioBajoStock.length > 0) {
        doc.setFillColor(254, 243, 199)
        doc.setDrawColor(...AMBER)
        doc.setLineWidth(0.5)
        doc.roundedRect(14, y + 4, pw - 28, 10, 2, 2, "FD")
        doc.setFont("helvetica", "bold")
        doc.setFontSize(9)
        doc.setTextColor(...AMBER_DARK)
        doc.text(
          `⚠  ALERTA: ${inventarioBajoStock.length} producto(s) por debajo del stock mínimo requieren reabastecimiento.`,
          pw / 2, y + 10.5, { align: "center" }
        )
        doc.setLineWidth(0.2)
        y += 18
      }

      y = drawSectionTitle(`Productos con Bajo Stock (${inventarioBajoStock.length})`, y + 2, AMBER)
      y = at({
        startY: y,
        head: [["Código", "Nombre", "Categoría", "Stock Actual", "Stock Mínimo", "Déficit", "Estado"]],
        body: inventarioBajoStock.map(p => {
          const stock = safeNumber(p.stock)
          const min   = safeNumber(p.stockMinimo || 5)
          return [p.codigo || "-", p.nombre || "-", p.categoria || "-", stock, min, Math.max(0, min - stock), stock === 0 ? "✗ Sin stock" : "⚠ Bajo"]
        }),
        styles: { fontSize: 8, cellPadding: 3.5 },
        headStyles: { fillColor: [217,119,6], textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_AMBER },
        columnStyles: { 3: { halign: "center", textColor: [185,28,28], fontStyle: "bold" }, 4: { halign: "center" }, 5: { halign: "center", textColor: [185,28,28] }, 6: { halign: "center" } },
      }) + 8

      if (needsNewPage(y, 40)) y = addPage(title)

      y = drawSectionTitle("Inventario Completo", y, AMBER)
      at({
        startY: y,
        head: [["Código", "Nombre", "Categoría", "Stock", "Mín.", "Precio Venta", "Costo", "Valor Total"]],
        body: inventarioLista.map(p => [
          p.codigo || "-", p.nombre || "-", p.categoria || "-",
          safeNumber(p.stock), safeNumber(p.stockMinimo || 5),
          formatCurrency(p.precioVenta || 0), formatCurrency(p.costoCompra || 0),
          formatCurrency(safeNumber(p.stock) * safeNumber(p.precioVenta)),
        ]),
        styles: { fontSize: 7.2, cellPadding: 2.5 },
        headStyles: { fillColor: [249,115,22], textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_AMBER },
        columnStyles: { 3: { halign: "center" }, 4: { halign: "center" }, 5: { halign: "right" }, 6: { halign: "right" }, 7: { halign: "right", fontStyle: "bold" } },
        foot: [["", "TOTALES", "", totalStock, "", "", "", formatCurrency(valorTotal)]],
        footStyles: { fillColor: [154,52,18], textColor: [255,255,255], fontStyle: "bold" },
      })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // ENTREGAS
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "entregas") {
      const entregasFiltradas = entregas.filter(
        (e) => (filtroEstado === "todos" || (e.estado || "").toLowerCase() === filtroEstado.toLowerCase()) && (filtroDistribuidor === "todos" || (e.distribuidorNombre || "").toLowerCase() === filtroDistribuidor.toLowerCase())
      )
      const total       = entregasFiltradas.length
      const montoTotal  = entregasFiltradas.reduce((s, e) => s + safeNumber(e.total), 0)
      const distribUnicos = new Set(entregasFiltradas.map(e => e.distribuidorNombre).filter(Boolean)).size
      const entregadas  = entregasFiltradas.filter((e) => e.estado === "Entregada").length
      const pendientes  = entregasFiltradas.filter((e) => e.estado === "Pendiente").length
      const devueltas   = entregasFiltradas.filter((e) => e.estado === "Devuelta").length
      const canceladas  = entregasFiltradas.filter((e) => e.estado === "Cancelada").length
      const tasaExito   = total > 0 ? ((entregadas / total) * 100).toFixed(1) : "0"

      y = drawKPIGrid([
        { label: "Total entregas",        value: total,                        color: BRAND  },
        { label: "Entregadas ✓",          value: entregadas,                   color: BRAND  },
        { label: "Pendientes",            value: pendientes,                   color: AMBER  },
        { label: "Devueltas",             value: devueltas,                    color: PURPLE },
        { label: "Canceladas",            value: canceladas,                   color: RED    },
        { label: "Tasa de éxito",         value: `${tasaExito}%`,              color: parseFloat(tasaExito) >= 80 ? BRAND : AMBER },
        { label: "Distribuidores activos",value: distribUnicos,                color: PURPLE },
      ], y)

      y = drawSectionTitle("Resumen por Estado", y + 4, BRAND)
      y = at({
        startY: y,
        head: [["Estado", "Cantidad", "% del Total", "Monto Asociado"]],
        body: [
          ["✓ Entregada", entregadas, total > 0 ? `${((entregadas / total) * 100).toFixed(1)}%` : "-", formatCurrency(entregasFiltradas.filter(e => e.estado === "Entregada").reduce((s,e) => s + safeNumber(e.total), 0))],
          ["⏳ Pendiente", pendientes, total > 0 ? `${((pendientes / total) * 100).toFixed(1)}%` : "-", formatCurrency(entregasFiltradas.filter(e => e.estado === "Pendiente").reduce((s,e) => s + safeNumber(e.total), 0))],
          ["↩ Devuelta",   devueltas,  total > 0 ? `${((devueltas / total) * 100).toFixed(1)}%` : "-", formatCurrency(entregasFiltradas.filter(e => e.estado === "Devuelta").reduce((s,e) => s + safeNumber(e.total), 0))],
          ["✗ Cancelada",  canceladas, total > 0 ? `${((canceladas / total) * 100).toFixed(1)}%` : "-", formatCurrency(entregasFiltradas.filter(e => e.estado === "Cancelada").reduce((s,e) => s + safeNumber(e.total), 0))],
        ],
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: BRAND, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_GREEN },
        columnStyles: { 1: { halign: "center", fontStyle: "bold" }, 2: { halign: "right" }, 3: { halign: "right", fontStyle: "bold" } },
        foot: [["TOTAL", total, "100%", formatCurrency(montoTotal)]],
        footStyles: { fillColor: BRAND_DARK, textColor: [255,255,255], fontStyle: "bold" },
        tableWidth: 150,
      }) + 8

      if (needsNewPage(y, 40)) y = addPage(title)

      y = drawSectionTitle("Detalle de Entregas", y, BRAND)
      at({
        startY: y,
        head: [["Consec.", "Cliente", "Distribuidor", "Prod.", "Dev.", "Total", "V. Devuelto", "Estado", "Fecha"]],
        body: entregasFiltradas.map(e => [
          e.consecutivo || "-", e.clienteNombre || "-", e.distribuidorNombre || "-",
          String(e.cantidadProductos ?? "-"), e.devolucionesCount ? String(e.devolucionesCount) : "—",
          formatCurrency(e.total || 0),
          e.totalDevuelto ? formatCurrency(e.totalDevuelto) : "—",
          e.estado || "-",
          e.estado === "Entregada" ? e.fechaEntrega || "-" : "-",
        ]),
        styles: { fontSize: 7.5, cellPadding: 2.5 },
        headStyles: { fillColor: BRAND_DARK, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_GREEN },
        columnStyles: { 5: { halign: "right", fontStyle: "bold" }, 6: { halign: "right" }, 7: { halign: "center" }, 8: { halign: "center" } },
        foot: [["", "", "", "", "TOTAL", formatCurrency(montoTotal), "", "", ""]],
        footStyles: { fillColor: BRAND_DARK, textColor: [255,255,255], fontStyle: "bold" },
      })

      // Devoluciones por entrega
      const devRows: string[][] = []
      for (const e of entregasFiltradas) {
        if (e.devoluciones && e.devoluciones.length > 0) {
          for (const d of e.devoluciones) {
            devRows.push([
              e.consecutivo || "-", d.consecutivo,
              d.productos?.map((p) => `${p.nombre} x${p.cantidadDevuelta}`).join(", ") || "—",
              formatCurrency(d.total),
            ])
          }
        }
      }
      if (devRows.length > 0) {
        if (needsNewPage(y, 30)) y = addPage(title)
        y = drawSectionTitle("Devoluciones por Entrega", y, AMBER)
        at({
          startY: y,
          head: [["Entrega", "Devolución", "Productos Devueltos", "Total"]],
          body: devRows,
          styles: { fontSize: 7, cellPadding: 2 },
          headStyles: { fillColor: AMBER, textColor: [255,255,255], fontStyle: "bold" },
          alternateRowStyles: { fillColor: BG_GREEN },
          columnStyles: { 2: { fontStyle: "italic" }, 3: { halign: "right", fontStyle: "bold" } },
          foot: [["", "", "TOTAL DEVUELTO", formatCurrency(entregasFiltradas.reduce((s, e) => s + safeNumber(e.totalDevuelto), 0))]],
          footStyles: { fillColor: AMBER_DARK, textColor: [255,255,255], fontStyle: "bold" },
          tableWidth: 180,
        })
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // COMPARATIVA
    // ═══════════════════════════════════════════════════════════════════════
    if (activeTab === "comparativa") {
      const diff    = comparativaVentas - comparativaAnterior
      const variPct = comparativaAnterior > 0 ? (diff / comparativaAnterior) * 100 : null
      const tendencia = diff >= 0 ? "Positiva ▲" : "Negativa ▼"

      y = drawKPIGrid([
        { label: "Período anterior",     value: formatCurrency(comparativaAnterior),  color: GRAY  },
        { label: "Período actual",       value: formatCurrency(comparativaVentas),    color: BLUE  },
        { label: "Variación absoluta",   value: formatCurrency(diff),                color: diff >= 0 ? BRAND : RED },
        { label: "Variación %",          value: variPct !== null ? `${variPct >= 0 ? "+" : ""}${variPct.toFixed(2)}%` : "N/A", color: variPct === null ? GRAY : variPct >= 0 ? BRAND : RED },
        { label: "Tendencia",            value: tendencia,                           color: diff >= 0 ? BRAND : RED },
        { label: "Rendimiento",          value: variPct !== null ? (variPct >= 10 ? "Excelente ✓" : variPct >= 0 ? "Bueno ✓" : "Cayó ✗") : "Sin ref.", color: diff >= 0 ? BRAND : RED },
      ], y)

      y = drawSectionTitle("Tabla Comparativa", y + 4, BLUE)
      y = at({
        startY: y,
        head: [["Período", "Ventas", "Var. Absoluta", "Var. %", "Evaluación"]],
        body: [
          ["Período Anterior", formatCurrency(comparativaAnterior), "—", "Línea base", "Referencia"],
          [
            "Período Actual", formatCurrency(comparativaVentas),
            `${diff >= 0 ? "+" : ""}${formatCurrency(diff)}`,
            variPct !== null ? `${variPct >= 0 ? "+" : ""}${variPct.toFixed(2)}%` : "N/A",
            diff >= 0 ? "✓ Mejora" : "✗ Caída",
          ],
        ],
        styles: { fontSize: 11, cellPadding: 5 },
        headStyles: { fillColor: BLUE, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_BLUE },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "center" } },
      }) + 8

      y = drawSectionTitle("Análisis de Desempeño", y, BLUE)
      at({
        startY: y,
        head: [["Indicador", "Resultado", "Interpretación"]],
        body: [
          [
            "Crecimiento de ventas",
            variPct !== null ? `${variPct.toFixed(2)}%` : "Sin datos base",
            variPct === null ? "No hay período anterior con datos" :
            variPct >= 20  ? "Crecimiento muy fuerte" :
            variPct >= 10  ? "Crecimiento sólido" :
            variPct >= 0   ? "Crecimiento moderado" :
            variPct >= -10 ? "Leve caída — revisar causas" :
                             "Caída significativa — acción requerida",
          ],
          [
            "Variación monetaria",
            formatCurrency(diff),
            diff >= 0
              ? `Se facturaron ${formatCurrency(diff)} adicionales respecto al período anterior`
              : `Se facturaron ${formatCurrency(Math.abs(diff))} menos que el período anterior`,
          ],
          [
            "Período analizado",
            `${formatDate(dateRange.start)} — ${formatDate(dateRange.end)}`,
            "Período de referencia: mes anterior al seleccionado",
          ],
        ],
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: BLUE_DARK, textColor: [255,255,255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: BG_BLUE },
        columnStyles: { 1: { halign: "right", fontStyle: "bold", cellWidth: 45 } },
      })
    }

    drawPageFooter()
    doc.save(`${title.toLowerCase().replace(/\s+/g, "-")}.pdf`)
    */
  }, [
    activeTab, dateRange, companyConfig, user,
    ventasMes, comprasMes, gananciasMes, inventarioTotal, entregasPendientes, clientesTotales,
    ventasPorVendedor, ventasData, ventasFiltradas,
    comprasData, comprasPorProveedor,
    totalGanancias, margenPromedio,
    gastosDetalleData, gastosData, totalGastos,
    clientesData, clientesPorCiudad,
    productosTable,
    categoriasData,
    inventarioLista, inventarioBajoStock,
    margenProductos,
    entregasPorEstado, entregas,
    comparativaVentas, comparativaAnterior,
    devolucionesParaExport, devSoloParciales, devolucionesFiltradas, filtroDevVendedor, filtroDevCliente, filtroVentasVendedor,
    filtroEstado, filtroDistribuidor,
  ])

  // ═══════════════════════════════════════════════════════════════════════════
  // EXPORT XLSX
  // ═══════════════════════════════════════════════════════════════════════════
  const exportXLSX = useCallback(() => {
    const rows: (string | number)[][] = []
    const fileName = `reporte-${activeTab}.xlsx`

    if (activeTab === "dashboard") {
      rows.push(["Métrica", "Valor"])
      rows.push(["Ventas", ventasMes], ["Compras", comprasMes], ["Ganancias", gananciasMes], ["Inventario (items)", inventarioTotal], ["Entregas Pendientes", entregasPendientes], ["Clientes", clientesTotales])
    }
    if (activeTab === "ventas") {
      rows.push(["Factura", "Cliente", "Vendedor", "Monto", "Fecha"])
      const exportData = ventasFiltradas.length > 0 ? ventasFiltradas : ventasData
      exportData.forEach((v) => rows.push([v.noFactura || "", v.nombreCliente || "", v.vendedor || "", safeNumber(v.vrFactura || v.total), formatDate(v.fecha)]))
    }
    if (activeTab === "compras") {
      rows.push(["Proveedor", "Total"])
      comprasPorProveedor.forEach((r) => rows.push([r.name, r.value]))
    }
    if (activeTab === "ganancias") {
      rows.push(["Indicador", "Valor"])
      rows.push(["Total Ventas", ventasMes], ["Total Compras", comprasMes], ["Ganancias", totalGanancias], ["Margen %", margenPromedio.toFixed(2)])
    }
    if (activeTab === "gastos") {
      rows.push(["Comprobante", "Nombre", "Categoría", "Proveedor", "Valor", "Fecha"])
      gastosData.forEach((g) => rows.push([g.numeroComprobante || "", g.nombre || "", g.categoria || "", g.proveedor || "", safeNumber(g.valor), formatDate(g.fecha)]))
    }
    if (activeTab === "clientes") {
      rows.push(["Nombre", "Teléfono", "Población"])
      clientesData.forEach((c) => rows.push([c.nombre || "", c.telefono || "", c.poblacion || ""]))
    }
    if (activeTab === "productos") {
      rows.push(["Producto", "Código", "Cantidad", "Ingresos"])
      productosTable.forEach((p) => rows.push([p.nombre, p.codigo, p.cantidad, p.total]))
    }
    if (activeTab === "categorias") {
      rows.push(["Categoría", "Stock"])
      categoriasData.forEach((c) => rows.push([c.name, c.value]))
    }
    if (activeTab === "inventario") {
      rows.push(["Código", "Nombre", "Categoría", "Stock", "Mínimo", "Precio Venta"])
      inventarioLista.forEach((p) => rows.push([p.codigo || "", p.nombre || "", p.categoria || "", safeNumber(p.stock), safeNumber(p.stockMinimo || 5), safeNumber(p.precioVenta)]))
    }
    if (activeTab === "utilidad") {
      rows.push(["Código", "Nombre", "Categoría", "Stock", "Vendidas", "Costo", "Precio Venta", "Ganancia/Und", "Margen %", "Utilidad Vendida", "Ganancia Ventas"])
      margenProductos.slice().sort((a, b) => b.utilidadVendida - a.utilidadVendida).forEach((p) =>
        rows.push([p.codigo || "", p.nombre || "", p.categoria || "", safeNumber(p.stock), safeNumber(p.unidadesVendidas), p.costo, p.precioVenta, p.gananciaUnidad, Number(p.margenPct.toFixed(1)), p.utilidadVendida, p.gananciaPotencialVentas])
      )
    }
    if (activeTab === "entregas") {
      const entregasFiltradas = entregas.filter(
        (e) => (filtroEstado === "todos" || (e.estado || "").toLowerCase() === filtroEstado.toLowerCase()) && (filtroDistribuidor === "todos" || (e.distribuidorNombre || "").toLowerCase() === filtroDistribuidor.toLowerCase())
      )
      rows.push(["Consecutivo", "Cliente", "Distribuidor", "Productos", "Dev.", "Total", "V. Devuelto", "Neto", "Estado", "Fecha Entrega"])
      entregasFiltradas.forEach((e) => {
        const total = safeNumber(e.total)
        const devuelto = safeNumber(e.totalDevuelto)
        rows.push([
          e.consecutivo || "", e.clienteNombre || "", e.distribuidorNombre || "",
          e.cantidadProductos ?? 0, e.devolucionesCount ?? 0, total,
          devuelto, total - devuelto, e.estado || "",
          e.estado === "Entregada" ? (e.fechaEntrega || "") : ""
        ])
      })
    }
    if (activeTab === "comparativa") {
      rows.push(["Período", "Ventas"])
      rows.push(["Período Anterior", comparativaAnterior], ["Período Actual", comparativaVentas])
    }
    if (activeTab === "devoluciones") {
      rows.push(["Consecutivo", "Factura", "Cliente", "Vendedor", "Fecha", "Estado", "Total", "Cant. Productos"])
      devolucionesParaExport.forEach((d) =>
        rows.push([
          d.consecutivo || "",
          d.noFactura || "",
          d.clienteNombre || "",
          d.vendedor || "",
          formatDate(d.fechaCreacion),
          d.estado || "",
          safeNumber(d.total),
          d.productos.length,
        ])
      )
    }

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet(rows)
    XLSX.utils.book_append_sheet(wb, ws, "Reporte")
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" })
    const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement("a")
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [activeTab, ventasMes, comprasMes, gananciasMes, inventarioTotal, entregasPendientes, clientesTotales, ventasData, ventasFiltradas, comprasPorProveedor, totalGanancias, margenPromedio, gastosData, clientesData, productosTable, categoriasData, inventarioLista, margenProductos, entregas, comparativaAnterior, comparativaVentas, devolucionesParaExport, devSoloParciales, filtroEstado, filtroDistribuidor])

  const handleExport = async (format: "xlsx" | "pdf") => {
    try {
      if (format === "xlsx") {
        exportXLSX()
      } else {
        await exportPDF()
      }
      toast({ title: "Exportado", description: `Reporte exportado como ${format.toUpperCase()}.` })
    } catch (err) {
      console.error("[Reportes] Export error:", err)
      toast({ title: "Error al exportar", description: "Intenta de nuevo.", variant: "destructive" })
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // UI HELPERS
  // ═══════════════════════════════════════════════════════════════════════════
  const EmptyState = ({ message }: { message: string }) => (
    <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
      <BarChart3 className="h-10 w-10 opacity-30" />
      <p className="text-sm">{message}</p>
    </div>
  )

  const KPICard = ({ title, value, icon: Icon, valueClass = "" }: { title: string; value: string | number; icon: React.ElementType; valueClass?: string }) => (
    <Card>
      <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold tracking-tight ${valueClass}`}>{value}</div>
      </CardContent>
    </Card>
  )

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════

  function Paginate({ dataKey, total }: { dataKey: string; total: number }) {
    const page = tp(dataKey)
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
    if (totalPages <= 1) return null
    return (
      <div className="flex items-center justify-between pt-2">
        <span className="text-xs text-muted-foreground">
          {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} de {total}
        </span>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => sp(dataKey, page - 1)}>
            Anterior
          </Button>
          <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => sp(dataKey, page + 1)}>
            Siguiente
          </Button>
        </div>
      </div>
    )
  }

  return (
    <ProtectedRoute>
      <div className="space-y-4 pb-10">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Reportes Avanzados</h1>
            <p className="text-muted-foreground text-xs">Análisis detallado de ventas, compras, gastos, inventario, entregas y más</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            {activeTab === "devoluciones" && (
              <label className="flex items-center gap-2 cursor-pointer select-none border border-border rounded-lg px-2.5 py-1.5 text-sm">
                <Checkbox
                  id="dev-solo-parciales-top"
                  checked={devSoloParciales}
                  onCheckedChange={(v) => setDevSoloParciales(!!v)}
                />
                <Label htmlFor="dev-solo-parciales-top" className="cursor-pointer">Parciales</Label>
              </label>
            )}
            <Button variant="outline" size="sm" onClick={() => handleExport("xlsx")} disabled={loading}>
              <Download className="h-4 w-4" /> Excel
            </Button>
            <Button size="sm" onClick={() => handleExport("pdf")} disabled={loading}>
              <Download className="h-4 w-4" /> PDF
            </Button>
          </div>
        </div>

        {/* Date Range + Filters bar */}
        <div className="flex flex-wrap items-end gap-3 bg-card border border-border rounded-lg p-3">
          <div className="flex items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="start-date" className="text-xs text-muted-foreground">Fecha inicio</Label>
              <Input id="start-date" type="date" className={`h-9 w-40 ${!rangeActive ? "text-muted-foreground" : ""}`}
                value={rangeActive ? colDateStr(dateRange.start) : ""}
                placeholder="--/--/----"
                onChange={(e) => handleDateChange("start", e.target.value)} />
            </div>
            <span className="text-muted-foreground pb-2">→</span>
            <div className="space-y-1">
              <Label htmlFor="end-date" className="text-xs text-muted-foreground">Fecha fin</Label>
              <Input id="end-date" type="date" className={`h-9 w-40 ${!rangeActive ? "text-muted-foreground" : ""}`}
                value={rangeActive ? colDateStr(dateRange.end) : ""}
                placeholder="--/--/----"
                onChange={(e) => handleDateChange("end", e.target.value)} />
              {rangeActive && (
                <Button variant="ghost" size="sm" className="h-9 w-9 p-0 mb-px" onClick={() => { setRangeActive(false); setActivePreset("") }} title="Limpiar filtro de fechas">
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            {activeTab !== "entregas" && (
              <div className="flex items-end gap-1 pb-px">
                {(["today","week","month","3months","6months","year","all"] as const).map((key) => (
                  <Button key={key} variant={activePreset === key ? "default" : "outline"} size="sm" className="h-9 text-xs" onClick={() => applyPreset(key)}>
                    {{today:"Hoy",week:"Semana",month:"Mes","3months":"3M","6months":"6M",year:"Año",all:"Todo"}[key]}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {/* Tab-specific filters */}
          {activeTab === "ventas" && (() => {
            const vendedoresUnicos = Array.from(new Set(ventasData.map((v) => v.vendedor).filter((v): v is string => !!v))).sort()
            const hasFilter = filtroVentasVendedor !== "todos"
            return (
              <div className="flex items-end gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Vendedor</Label>
                  <Select value={filtroVentasVendedor} onValueChange={setFiltroVentasVendedor}>
                    <SelectTrigger className="h-9 w-44">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos los vendedores</SelectItem>
                      {vendedoresUnicos.map((v) => (
                        <SelectItem key={v} value={v}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {hasFilter && (
                  <Button variant="ghost" size="sm" className="h-9 w-9 p-0" onClick={() => setFiltroVentasVendedor("todos")}>
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )
          })()}

          {activeTab === "entregas" && (() => {
            const distribuidoresUnicos = Array.from(
              new Map(entregas.filter(e => e.distribuidorNombre).map(e => [(e.distribuidorNombre || "").toLowerCase(), e.distribuidorNombre!])).values()
            ).sort()
            const vendedoresUnicos = Array.from(new Set(entregas.map((e) => e.vendedor).filter(Boolean))).sort()
            return (
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Estado</Label>
                  <select
                    value={filtroEstado}
                    onChange={(e) => setFiltroEstado(e.target.value)}
                    className="h-9 text-xs border rounded px-2 bg-background"
                  >
                    <option value="todos">Todos</option>
                    <option value="Pendiente">Pendientes</option>
                    <option value="Entregada">Entregadas</option>
                    <option value="Devuelta">Devueltas</option>
                    <option value="Cancelada">Canceladas</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Vendedor</Label>
                  <select
                    value={filtroEntregasVendedor}
                    onChange={(e) => setFiltroEntregasVendedor(e.target.value)}
                    className="h-9 text-xs border rounded px-2 bg-background"
                  >
                    <option value="todos">Todos</option>
                    {vendedoresUnicos.map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Distribuidor</Label>
                  <select
                    value={filtroDistribuidor}
                    onChange={(e) => setFiltroDistribuidor(e.target.value)}
                    className="h-9 text-xs border rounded px-2 bg-background"
                  >
                    <option value="todos">Todos</option>
                    {distribuidoresUnicos.map((n) => (
                      <option key={n.toLowerCase()} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              </div>
            )
          })()}

          {activeTab === "devoluciones" && (() => {
            const vendedoresUnicos = Array.from(new Set(devolucionesData.map((d) => d.vendedor).filter(Boolean))).sort()
            const hasFilter = filtroDevVendedor !== "todos" || !!filtroDevCliente || !!filtroDevProducto || filtroDevEstado !== "todos"
            return (
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Vista</Label>
                  <Select value={devViewMode} onValueChange={(v) => setDevViewMode(v as "devoluciones" | "productos")}>
                    <SelectTrigger className="h-9 w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="devoluciones">Devoluciones</SelectItem>
                      <SelectItem value="productos">Productos Devueltos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Vendedor</Label>
                  <Select value={filtroDevVendedor} onValueChange={setFiltroDevVendedor}>
                    <SelectTrigger className="h-9 w-36">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {vendedoresUnicos.map((v) => (
                        <SelectItem key={v} value={v}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Cliente</Label>
                  <Input placeholder="Buscar cliente..." value={filtroDevCliente} onChange={(e) => setFiltroDevCliente(e.target.value)} className="h-9 w-32" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Producto</Label>
                  <Input placeholder="Nombre o código..." value={filtroDevProducto} onChange={(e) => setFiltroDevProducto(e.target.value)} className="h-9 w-32" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Estado</Label>
                  <Select value={filtroDevEstado} onValueChange={setFiltroDevEstado}>
                    <SelectTrigger className="h-9 w-28">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      <SelectItem value="Pendiente">Pendiente</SelectItem>
                      <SelectItem value="Aprobada">Aprobada</SelectItem>
                      <SelectItem value="Completada">Completada</SelectItem>
                      <SelectItem value="Rechazada">Rechazada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Distribuidor</Label>
                  <Select value={filtroDevDistribuidor} onValueChange={setFiltroDevDistribuidor}>
                    <SelectTrigger className="h-9 w-36">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      {Array.from(new Set(devolucionesData.map((d) => d.distribuidor).filter(Boolean) as string[])).sort().map((d) => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {hasFilter && (
                  <Button variant="ghost" size="sm" className="h-9 w-9 p-0" onClick={() => { setFiltroDevVendedor("todos"); setFiltroDevCliente(""); setFiltroDevProducto(""); setFiltroDevEstado("todos"); setFiltroDevDistribuidor("todos") }}>
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )
          })()}

          {activeTab === "utilidad" && (() => {
            const hasFilter = filtroUtilidadCategoria !== "todos" || filtroUtilidadVendedor !== "todos"
            return (
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Categoría</Label>
                  <Select value={filtroUtilidadCategoria} onValueChange={setFiltroUtilidadCategoria}>
                    <SelectTrigger className="h-9 w-44">
                      <SelectValue placeholder="Todas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todas las categorías</SelectItem>
                      {utilidadCategorias.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Vendedor</Label>
                  <Select value={filtroUtilidadVendedor} onValueChange={setFiltroUtilidadVendedor}>
                    <SelectTrigger className="h-9 w-44">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos los vendedores</SelectItem>
                      {utilidadVendedores.map((v) => (
                        <SelectItem key={v} value={v}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {hasFilter && (
                  <Button variant="ghost" size="sm" className="h-9 w-9 p-0" onClick={() => { setFiltroUtilidadCategoria("todos"); setFiltroUtilidadVendedor("todos") }}>
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )
          })()}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap h-auto gap-1 bg-muted p-1">
            <TabsTrigger value="dashboard" className="flex items-center gap-1 text-xs sm:text-sm">
              <BarChart3 className="h-3.5 w-3.5" /><span className="hidden sm:inline">Dashboard</span><span className="sm:hidden">KPIs</span>
            </TabsTrigger>
            <TabsTrigger value="ventas" className="flex items-center gap-1 text-xs sm:text-sm">
              <ShoppingCart className="h-3.5 w-3.5" /><span>Ventas</span>
            </TabsTrigger>
            <TabsTrigger value="compras" className="flex items-center gap-1 text-xs sm:text-sm">
              <Package className="h-3.5 w-3.5" /><span>Compras</span>
            </TabsTrigger>
            <TabsTrigger value="ganancias" className="flex items-center gap-1 text-xs sm:text-sm">
              <TrendingUp className="h-3.5 w-3.5" /><span>Ganancias</span>
            </TabsTrigger>
            <TabsTrigger value="gastos" className="flex items-center gap-1 text-xs sm:text-sm">
              <Receipt className="h-3.5 w-3.5" /><span>Gastos</span>
            </TabsTrigger>
            <TabsTrigger value="clientes" className="flex items-center gap-1 text-xs sm:text-sm">
              <Users className="h-3.5 w-3.5" /><span>Clientes</span>
            </TabsTrigger>
            <TabsTrigger value="productos" className="flex items-center gap-1 text-xs sm:text-sm">
              <DollarSign className="h-3.5 w-3.5" /><span className="hidden sm:inline">Top Productos</span><span className="sm:hidden">Prod.</span>
            </TabsTrigger>
            <TabsTrigger value="categorias" className="flex items-center gap-1 text-xs sm:text-sm">
              <PieChartIcon className="h-3.5 w-3.5" /><span className="hidden sm:inline">Categorías</span><span className="sm:hidden">Cat.</span>
            </TabsTrigger>
            <TabsTrigger value="inventario" className="flex items-center gap-1 text-xs sm:text-sm">
              <Package className="h-3.5 w-3.5" /><span className="hidden sm:inline">Inventario</span><span className="sm:hidden">Inv.</span>
            </TabsTrigger>
            <TabsTrigger value="utilidad" className="flex items-center gap-1 text-xs sm:text-sm">
              <Percent className="h-3.5 w-3.5" /><span className="hidden sm:inline">Utilidad</span><span className="sm:hidden">Util.</span>
            </TabsTrigger>
            <TabsTrigger value="entregas" className="flex items-center gap-1 text-xs sm:text-sm">
              <Truck className="h-3.5 w-3.5" /><span>Entregas</span>
            </TabsTrigger>
            <TabsTrigger value="comparativa" className="flex items-center gap-1 text-xs sm:text-sm">
              <BarChart3 className="h-3.5 w-3.5" /><span className="hidden sm:inline">Comparativa</span><span className="sm:hidden">Comp.</span>
            </TabsTrigger>
            <TabsTrigger value="devoluciones" className="flex items-center gap-1 text-xs sm:text-sm">
              <RotateCcw className="h-3.5 w-3.5" /><span className="hidden sm:inline">Devoluciones</span><span className="sm:hidden">Dev.</span>
            </TabsTrigger>
          </TabsList>

          {/* ── Dashboard ─────────────────────────────────────────────────── */}
          <TabsContent value="dashboard" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <KPICard title="Ventas del período"     value={formatCurrency(ventasMes)}    icon={ShoppingCart} />
              <KPICard title="Compras del período"    value={formatCurrency(comprasMes)}   icon={Package} />
              <KPICard title="Ganancias netas"        value={formatCurrency(gananciasMes)} icon={TrendingUp} valueClass={gananciasMes >= 0 ? "text-green-600" : "text-red-600"} />
              <KPICard title="Productos en inventario"value={inventarioTotal}              icon={Package} />
              <KPICard title="Entregas pendientes"    value={entregasPendientes}           icon={Truck}   valueClass="text-orange-600" />
              <KPICard title="Clientes registrados"   value={clientesTotales}              icon={Users} />
            </div>
            <Card>
              <CardHeader><CardTitle className="text-base">Resumen Financiero del Período</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={[{ name: "Ventas", value: ventasMes }, { name: "Compras", value: comprasMes }, { name: "Ganancias", value: gananciasMes }]}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                    <Bar dataKey="value" radius={[6,6,0,0]}>
                      {["#3b82f6","#ef4444","#10b981"].map((color, i) => <Cell key={i} fill={color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Ventas ────────────────────────────────────────────────────── */}
          <TabsContent value="ventas" className="space-y-4 pt-4">
            {ventasChartData.length > 0 ? (
              <>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <Card>
                      <CardHeader><CardTitle className="text-base">Ventas por Vendedor</CardTitle></CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={350}>
                          <BarChart data={ventasChartData} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis type="number" tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                            <YAxis type="category" dataKey="name" width={120} />
                            <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                            <Bar dataKey="value" fill="#3b82f6" radius={[0,6,6,0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader><CardTitle className="text-base">Ranking de Vendedores</CardTitle></CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>#</TableHead><TableHead>Vendedor</TableHead>
                              <TableHead className="text-right">Facturas</TableHead><TableHead className="text-right">Monto Total</TableHead>
                              <TableHead className="text-right hidden sm:table-cell">Promedio</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {ventasPorVendedor.map((item, i) => (
                              <TableRow key={item.vendedor}>
                                <TableCell className="font-medium text-muted-foreground">{i + 1}</TableCell>
                                <TableCell className="font-medium">{item.vendedor}</TableCell>
                                <TableCell className="text-right">{item.cantidad}</TableCell>
                                <TableCell className="text-right font-semibold">{formatCurrency(item.monto)}</TableCell>
                                <TableCell className="text-right text-muted-foreground hidden sm:table-cell">{formatCurrency(item.cantidad > 0 ? item.monto / item.cantidad : 0)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  </div>
                  {ventasFiltradas.length > 0 && (
                    <Card>
                      <CardHeader><CardTitle className="text-base">Detalle de Facturas</CardTitle></CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Factura</TableHead><TableHead>Cliente</TableHead>
                              <TableHead className="hidden sm:table-cell">Vendedor</TableHead>
                              <TableHead className="text-right">Monto</TableHead>
                              <TableHead className="hidden md:table-cell">Fecha</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {ventasFiltradas.slice(tp("ventas") * PAGE_SIZE, (tp("ventas") + 1) * PAGE_SIZE).map((venta) => (
                              <TableRow key={venta.id}>
                                <TableCell className="font-mono text-xs">{venta.noFactura || "-"}</TableCell>
                                <TableCell>{venta.nombreCliente || "-"}</TableCell>
                                <TableCell className="hidden sm:table-cell text-muted-foreground">{venta.vendedor || "Sin asignar"}</TableCell>
                                <TableCell className="text-right font-semibold">{formatCurrency(venta.vrFactura || venta.total || 0)}</TableCell>
                                <TableCell className="hidden md:table-cell text-muted-foreground text-sm">{formatDate(venta.fecha)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        <Paginate dataKey="ventas" total={ventasFiltradas.length} />
                      </CardContent>
                    </Card>
                  )}
                </>
              ) : (
                <EmptyState message="No hay ventas registradas en el período seleccionado." />
              )}
          </TabsContent>

          {/* ── Compras ───────────────────────────────────────────────────── */}
          <TabsContent value="compras" className="space-y-4 pt-4">
            {comprasFiltradas.length > 0 ? (
              <>
                <div className="grid md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader><CardTitle className="text-base">Compras por Estado</CardTitle></CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                          <Pie data={comprasPorEstado} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                            {comprasPorEstado.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                          </Pie>
                          <Tooltip /><Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle className="text-base">Top Proveedores por Monto</CardTitle></CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={comprasPorProveedor}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" angle={-30} textAnchor="end" height={70} />
                          <YAxis tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                          <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                          <Bar dataKey="value" fill="#f59e0b" radius={[6,6,0,0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
                <Card>
                  <CardHeader><CardTitle className="text-base">Detalle de Compras</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>N° Compra</TableHead><TableHead>Proveedor</TableHead>
                          <TableHead>Estado</TableHead><TableHead className="text-right">Total</TableHead>
                          <TableHead className="hidden md:table-cell">Fecha</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {comprasFiltradas.slice(tp("compras") * PAGE_SIZE, (tp("compras") + 1) * PAGE_SIZE).map((compra) => (
                          <TableRow key={compra.id}>
                            <TableCell className="font-mono text-xs">{compra.noCompra || "-"}</TableCell>
                            <TableCell>{compra.proveedor || "-"}</TableCell>
                            <TableCell>
                              <Badge variant={compra.estado === "Recibida" ? "default" : compra.estado === "Cancelada" ? "destructive" : "secondary"}>
                                {compra.estado || "Pendiente"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-semibold">{formatCurrency(compra.totalCompra || 0)}</TableCell>
                            <TableCell className="hidden md:table-cell text-muted-foreground text-sm">{formatDate(compra.fecha)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <Paginate dataKey="compras" total={comprasFiltradas.length} />
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay compras registradas en el período seleccionado." />
            )}
          </TabsContent>

          {/* ── Ganancias ─────────────────────────────────────────────────── */}
          <TabsContent value="ganancias" className="space-y-4 pt-4">
            {gananciasData.length > 0 ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <KPICard title="Total Ventas"      value={formatCurrency(ventasMes)}      icon={ShoppingCart} />
                  <KPICard title="Total Costos"      value={formatCurrency(comprasMes)}     icon={TrendingDown} valueClass="text-red-600" />
                  <KPICard title="Ganancias Netas"   value={formatCurrency(totalGanancias)} icon={DollarSign}   valueClass={totalGanancias >= 0 ? "text-green-600" : "text-red-600"} />
                  <KPICard title="Margen de Ganancia"value={`${margenPromedio.toFixed(1)}%`}icon={TrendingUp}   valueClass={margenPromedio >= 0 ? "text-green-600" : "text-red-600"} />
                </div>
                <Card>
                  <CardHeader><CardTitle className="text-base">Análisis Financiero</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={gananciasData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                        <Bar dataKey="value" radius={[6,6,0,0]}>
                          {["#3b82f6","#ef4444","#10b981"].map((color, i) => <Cell key={i} fill={color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay datos de ganancias para el período seleccionado." />
            )}
          </TabsContent>

          {/* ── Gastos ────────────────────────────────────────────────────── */}
          <TabsContent value="gastos" className="space-y-4 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <KPICard title="Total Gastos"        value={formatCurrency(totalGastos)}   icon={TrendingDown} valueClass="text-red-600" />
              <KPICard title="Categorías / Orígenes"value={gastosDetalleData.length}     icon={Receipt} />
              <KPICard title="Promedio"            value={gastosDetalleData.length > 0 ? formatCurrency(totalGastos / gastosDetalleData.length) : "$0"} icon={DollarSign} />
            </div>
            {gastosFiltrados.length > 0 ? (
              <>
                <div className="grid md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader><CardTitle className="text-base">Distribución de Gastos</CardTitle></CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                          <Pie data={gastosDetalleData} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, percent }) => `${String(name).slice(0,12)}: ${((percent||0)*100).toFixed(0)}%`} labelLine={false}>
                            {gastosDetalleData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                          </Pie>
                          <Tooltip formatter={(v: any) => formatCurrency(Number(v))} /><Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle className="text-base">Monto por Categoría / Proveedor</CardTitle></CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={gastosDetalleData.slice(0,8)} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis type="number" tickFormatter={(v) => `$${(Number(v)/1000).toFixed(0)}k`} />
                          <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                          <Bar dataKey="value" fill="#ef4444" radius={[0,6,6,0]}>
                            {gastosDetalleData.slice(0,8).map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
                <Card>
                  <CardHeader><CardTitle className="text-base">Detalle de Gastos</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Comprobante</TableHead><TableHead>Nombre</TableHead>
                          <TableHead className="hidden sm:table-cell">Categoría</TableHead>
                          <TableHead className="hidden md:table-cell">Proveedor</TableHead>
                          <TableHead className="text-right">Valor</TableHead>
                          <TableHead className="hidden lg:table-cell">Fecha</TableHead>
                          <TableHead>Estado</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {gastosFiltrados.slice(tp("gastos") * PAGE_SIZE, (tp("gastos") + 1) * PAGE_SIZE).map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="font-mono text-xs">{item.numeroComprobante || "-"}</TableCell>
                            <TableCell className="font-medium">{item.nombre || "-"}</TableCell>
                            <TableCell className="hidden sm:table-cell">{item.categoria || "-"}</TableCell>
                            <TableCell className="hidden md:table-cell text-muted-foreground">{item.proveedor || "-"}</TableCell>
                            <TableCell className="text-right font-semibold">{formatCurrency(item.valor || 0)}</TableCell>
                            <TableCell className="hidden lg:table-cell text-muted-foreground text-sm">{formatDate(item.fecha)}</TableCell>
                            <TableCell>
                              <Badge variant={item.estadoPago === "Pagado" ? "default" : item.estadoPago === "Parcial" ? "secondary" : "destructive"}>
                                {item.estadoPago || "Pendiente"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <Paginate dataKey="gastos" total={gastosFiltrados.length} />
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay gastos registrados en el período seleccionado." />
            )}
          </TabsContent>

          {/* ── Clientes ──────────────────────────────────────────────────── */}
          <TabsContent value="clientes" className="space-y-4 pt-4">
            <KPICard title="Total Clientes Registrados" value={clientesData.length} icon={Users} />
            {clientesData.length > 0 ? (
              <>
                {clientesPorCiudad.length > 0 && (
                  <Card>
                    <CardHeader><CardTitle className="text-base">Clientes por Población</CardTitle></CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={clientesPorCiudad}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" angle={-30} textAnchor="end" height={70} />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="value" fill="#8b5cf6" radius={[6,6,0,0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                )}
                <Card>
                  <CardHeader><CardTitle className="text-base">Directorio de Clientes</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nombre</TableHead>
                          <TableHead className="hidden sm:table-cell">Teléfono</TableHead>
                          <TableHead>Población</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {clientesData.slice(tp("clientes") * PAGE_SIZE, (tp("clientes") + 1) * PAGE_SIZE).map((cliente) => (
                          <TableRow key={cliente.id}>
                            <TableCell className="font-medium">{cliente.nombre || "-"}</TableCell>
                            <TableCell className="hidden sm:table-cell text-muted-foreground text-sm">{cliente.telefono || "-"}</TableCell>
                            <TableCell>{cliente.poblacion || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <Paginate dataKey="clientes" total={clientesData.length} />
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay clientes registrados." />
            )}
          </TabsContent>

          {/* ── Productos ─────────────────────────────────────────────────── */}
          <TabsContent value="productos" className="space-y-4 pt-4">
            {productosVendidos.length > 0 ? (
              <>
                <Card>
                  <CardHeader><CardTitle className="text-base">Top 10 Productos más Vendidos (por cantidad)</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={productosVendidos} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" allowDecimals={false} />
                        <YAxis dataKey="name" type="category" width={180} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#ec4899" radius={[0,6,6,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">Detalle de Productos Vendidos</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead><TableHead>Producto</TableHead>
                          <TableHead className="hidden sm:table-cell">Código</TableHead>
                          <TableHead className="text-right">Cantidad</TableHead><TableHead className="text-right">Ingresos</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {productosTable.slice(tp("productos") * PAGE_SIZE, (tp("productos") + 1) * PAGE_SIZE).map((prod, i) => (
                          <TableRow key={i}>
                            <TableCell className="text-muted-foreground">{tp("productos") * PAGE_SIZE + i + 1}</TableCell>
                            <TableCell className="font-medium">{prod.nombre}</TableCell>
                            <TableCell className="hidden sm:table-cell font-mono text-xs text-muted-foreground">{prod.codigo}</TableCell>
                            <TableCell className="text-right">{prod.cantidad}</TableCell>
                            <TableCell className="text-right font-semibold">{formatCurrency(prod.total)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <Paginate dataKey="productos" total={productosTable.length} />
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay ventas con detalle de productos en el período seleccionado." />
            )}
          </TabsContent>

          {/* ── Categorías ────────────────────────────────────────────────── */}
          <TabsContent value="categorias" className="space-y-4 pt-4">
            {categoriasData.length > 0 ? (
              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader><CardTitle className="text-base">Distribución de Stock por Categoría</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie data={categoriasData} cx="50%" cy="50%" outerRadius={110} dataKey="value" label={({ name, percent }) => `${String(name).slice(0,12)}: ${((percent||0)*100).toFixed(0)}%`} labelLine={false}>
                          {categoriasData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                        </Pie>
                        <Tooltip /><Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">Stock por Categoría</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Categoría</TableHead>
                          <TableHead className="text-right">Stock Total</TableHead>
                          <TableHead className="text-right hidden sm:table-cell">% del Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {categoriasData.slice(tp("categorias") * PAGE_SIZE, (tp("categorias") + 1) * PAGE_SIZE).map((cat, i) => {
                          const total = categoriasData.reduce((s, c) => s + c.value, 0)
                          return (
                            <TableRow key={i}>
                              <TableCell className="flex items-center gap-2">
                                <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: CHART_COLORS[(tp("categorias") * PAGE_SIZE + i) % CHART_COLORS.length] }} />
                                {cat.name}
                              </TableCell>
                              <TableCell className="text-right font-semibold">{cat.value}</TableCell>
                              <TableCell className="text-right text-muted-foreground hidden sm:table-cell">{total > 0 ? `${((cat.value / total) * 100).toFixed(1)}%` : "-"}</TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                    <Paginate dataKey="categorias" total={categoriasData.length} />
                  </CardContent>
                </Card>
              </div>
            ) : (
              <EmptyState message="No hay productos en inventario para analizar categorías." />
            )}
          </TabsContent>

          {/* ── Inventario ────────────────────────────────────────────────── */}
          <TabsContent value="inventario" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KPICard title="Productos Totales" value={inventarioLista.length} icon={Package} />
              <KPICard title="Con Bajo Stock"    value={inventarioBajoStock.length} icon={AlertTriangle} valueClass="text-red-600" />
              <KPICard title="Stock Total"       value={inventarioLista.reduce((s,p) => s + safeNumber(p.stock), 0).toLocaleString("es-CO")} icon={Package} />
              <KPICard title="Valor en Inventario" value={formatCurrency(inventarioLista.reduce((s,p) => s + safeNumber(p.stock) * safeNumber(p.precioVenta), 0))} icon={DollarSign} />
            </div>
            {inventarioLista.length > 0 && (
              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader><CardTitle className="text-base">Stock por Categoría</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={Object.entries(inventarioLista.reduce<Record<string,number>>((acc,p) => { const cat = p.categoria||"Sin categoría"; acc[cat]=(acc[cat]||0)+safeNumber(p.stock); return acc }, {})).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value).slice(0,8)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" angle={-25} textAnchor="end" height={65} tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#f97316" radius={[6,6,0,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">Estado del Stock</CardTitle></CardHeader>
                  <CardContent>
                    {(() => {
                      const normal   = inventarioLista.filter(p => safeNumber(p.stock) > safeNumber(p.stockMinimo||5)).length
                      const bajo     = inventarioBajoStock.length
                      const sinStock = inventarioLista.filter(p => safeNumber(p.stock) === 0).length
                      const statusData = [{ name:"Stock Normal",value:normal },{ name:"Bajo Stock",value:Math.max(0,bajo-sinStock) },{ name:"Sin Stock",value:sinStock }].filter(d=>d.value>0)
                      return (
                        <ResponsiveContainer width="100%" height={260}>
                          <PieChart>
                            <Pie data={statusData} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                              <Cell fill="#10b981" /><Cell fill="#f59e0b" /><Cell fill="#ef4444" />
                            </Pie>
                            <Tooltip /><Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      )
                    })()}
                  </CardContent>
                </Card>
              </div>
            )}
            {inventarioBajoStock.length > 0 && (
              <Card className="border-amber-300">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-amber-700">
                    <AlertTriangle className="h-4 w-4" /> Productos con Bajo Stock ({inventarioBajoStock.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código</TableHead><TableHead>Nombre</TableHead>
                        <TableHead className="hidden sm:table-cell">Categoría</TableHead>
                        <TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Mínimo</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventarioBajoStock.slice(tp("inv-bajo") * PAGE_SIZE, (tp("inv-bajo") + 1) * PAGE_SIZE).map((prod) => (
                        <TableRow key={prod.id} className="bg-amber-50/30">
                          <TableCell className="font-mono text-xs">{prod.codigo || "-"}</TableCell>
                          <TableCell className="font-medium">{prod.nombre || "-"}</TableCell>
                          <TableCell className="hidden sm:table-cell text-muted-foreground">{prod.categoria || "-"}</TableCell>
                          <TableCell className="text-right text-red-600 font-bold">{prod.stock || 0}</TableCell>
                          <TableCell className="text-right text-muted-foreground">{prod.stockMinimo || 5}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Paginate dataKey="inv-bajo" total={inventarioBajoStock.length} />
                </CardContent>
              </Card>
            )}
            {inventarioLista.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">Inventario Completo</CardTitle></CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código</TableHead><TableHead>Nombre</TableHead>
                        <TableHead className="hidden sm:table-cell">Categoría</TableHead>
                        <TableHead className="text-right">Stock</TableHead>
                        <TableHead className="text-right hidden md:table-cell">Precio Venta</TableHead>
                        <TableHead className="text-right hidden lg:table-cell">Valor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventarioLista.slice(tp("inventario") * PAGE_SIZE, (tp("inventario") + 1) * PAGE_SIZE).map((prod) => (
                        <TableRow key={prod.id}>
                          <TableCell className="font-mono text-xs">{prod.codigo || "-"}</TableCell>
                          <TableCell className="font-medium">{prod.nombre || "-"}</TableCell>
                          <TableCell className="hidden sm:table-cell text-muted-foreground">{prod.categoria || "-"}</TableCell>
                          <TableCell className="text-right">
                            <span className={safeNumber(prod.stock) <= safeNumber(prod.stockMinimo||5) ? "text-red-600 font-semibold" : ""}>{prod.stock || 0}</span>
                          </TableCell>
                          <TableCell className="text-right hidden md:table-cell">{formatCurrency(prod.precioVenta || 0)}</TableCell>
                          <TableCell className="text-right hidden lg:table-cell text-muted-foreground">{formatCurrency(safeNumber(prod.stock) * safeNumber(prod.precioVenta))}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Paginate dataKey="inventario" total={inventarioLista.length} />
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* ── Utilidad por producto ───────────────────────────────────── */}
          <TabsContent value="utilidad" className="space-y-4 pt-4">
            {(() => {
              const conDatos = margenProductos.filter((p) => p.precioVenta > 0)
              const margenProm = conDatos.length ? conDatos.reduce((s, p) => s + p.margenPct, 0) / conDatos.length : 0
              const gananciaPromUnd = conDatos.length ? conDatos.reduce((s, p) => s + p.gananciaUnidad, 0) / conDatos.length : 0
const gananciaVentasTotal = margenProductos.reduce((s, p) => s + safeNumber(p.gananciaPotencialVentas), 0)
              const totalVendidas = margenProductos.reduce((s, p) => s + safeNumber(p.unidadesVendidas), 0)
              const utilidadVendidaTotal = margenProductos.reduce((s, p) => s + safeNumber(p.utilidadVendida), 0)
              const ordenados = margenProductos.slice().sort((a, b) => b.utilidadVendida - a.utilidadVendida)
              if (margenProductos.length === 0) {
                return <EmptyState message="No hay productos vendidos en el período o con los filtros seleccionados." />
              }
              return (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <KPICard title="Productos Analizados (período)" value={margenProductos.length} icon={Package} />
                    <KPICard title="Und. Vendidas Netas (período)" value={totalVendidas.toLocaleString("es-CO")} icon={ShoppingCart} />
                    <KPICard title="Margen Promedio (período)" value={`${margenProm.toFixed(1)}%`} icon={Percent} valueClass="text-emerald-600" />
                    <KPICard title="Ganancia Promedio/Und (período)" value={formatCurrency(gananciaPromUnd)} icon={DollarSign} />
                    <KPICard title="Utilidad Vendida (período)" value={formatCurrency(utilidadVendidaTotal)} icon={TrendingUp} valueClass="text-green-600" />
                    <KPICard title="Ganancia de Ventas (período)" value={formatCurrency(gananciaVentasTotal)} icon={Package} valueClass="text-blue-600" />
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <Card>
                      <CardHeader><CardTitle className="text-base">Utilidad vendida por producto (período)</CardTitle></CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={280}>
                          <BarChart data={ordenados.slice(0, 10).map((p) => ({ name: (p.nombre || p.codigo || "—").slice(0, 22), value: p.utilidadVendida }))}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" angle={-25} textAnchor="end" height={65} tick={{ fontSize: 11 }} />
                            <YAxis tickFormatter={(v: any) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                            <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                            <Bar dataKey="value" fill="#10b981" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader><CardTitle className="text-base">Ganancia de ventas por producto (período)</CardTitle></CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={280}>
                          <BarChart data={margenProductos.slice().sort((a, b) => b.gananciaPotencialVentas - a.gananciaPotencialVentas).slice(0, 10).map((p) => ({ name: (p.nombre || p.codigo || "—").slice(0, 22), value: p.gananciaPotencialVentas }))}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" angle={-25} textAnchor="end" height={65} tick={{ fontSize: 11 }} />
                            <YAxis tickFormatter={(v: any) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                            <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                            <Bar dataKey="value" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                  </div>
                  <Card>
                    <CardHeader><CardTitle className="text-base">Utilidad por producto (venta − costo)</CardTitle></CardHeader>
                    <CardContent>
                      <div className="overflow-auto max-h-[600px] rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Código</TableHead>
                            <TableHead>Nombre</TableHead>
                            <TableHead className="hidden sm:table-cell">Categoría</TableHead>
                            <TableHead className="text-right hidden md:table-cell">Stock</TableHead>
                            <TableHead className="text-right">Vendidas Netas</TableHead>
                            <TableHead className="text-right hidden lg:table-cell">Costo</TableHead>
                            <TableHead className="text-right hidden lg:table-cell">Venta</TableHead>
                            <TableHead className="text-right hidden md:table-cell">Ganancia/Und</TableHead>
                            <TableHead className="text-right">Utilidad Vendida</TableHead>
                            <TableHead className="text-right">Margen</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {ordenados.map((p) => (
                            <TableRow key={p.id} className="hover:bg-muted/30">
                              <TableCell className="font-mono text-xs">{p.codigo || "-"}</TableCell>
                              <TableCell className="font-medium">{p.nombre || "-"}</TableCell>
                              <TableCell className="hidden sm:table-cell text-muted-foreground">{p.categoria || "-"}</TableCell>
                              <TableCell className="text-right hidden md:table-cell">{p.stock || 0}</TableCell>
                              <TableCell className="text-right font-medium">{p.unidadesVendidas || 0}</TableCell>
                              <TableCell className="text-right hidden lg:table-cell text-muted-foreground">{formatCurrency(p.costo)}</TableCell>
                              <TableCell className="text-right hidden lg:table-cell">{formatCurrency(p.precioVenta)}</TableCell>
                              <TableCell className="text-right hidden md:table-cell text-muted-foreground">{formatCurrency(p.gananciaUnidad)}</TableCell>
                              <TableCell className="text-right font-semibold text-emerald-700">{formatCurrency(p.utilidadVendida)}</TableCell>
                              <TableCell className="text-right">
                                <Badge variant={p.margenPct >= 30 ? "default" : p.margenPct >= 0 ? "secondary" : "destructive"} className={p.margenPct >= 0 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400" : ""}>
                                  {p.margenPct.toFixed(1)}%
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )
            })()}
          </TabsContent>

          {/* ── Entregas ──────────────────────────────────────────────────── */}
          <TabsContent value="entregas" className="space-y-4 pt-4">
            <div className="grid grid-cols-3 gap-4">
              <KPICard title="Pendientes"  value={entregasPorEstado.Pendiente}  icon={Truck} valueClass="text-orange-600" />
              <KPICard title="Entregadas"  value={entregasPorEstado.Entregada}  icon={Truck} valueClass="text-green-600" />
              <KPICard title="Canceladas"  value={entregasPorEstado.Cancelada}  icon={Truck} valueClass="text-red-600" />
            </div>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base">Detalle de Entregas</CardTitle>
                <span className="text-xs text-muted-foreground">Click en una fila para expandir</span>
              </CardHeader>
              <CardContent>
                <div className="overflow-auto max-h-[600px] rounded-lg border">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-card">
                      <TableRow>
                        <TableHead className="w-8"></TableHead>
                        <TableHead>Consecutivo</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead className="hidden sm:table-cell">Distribuidor</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right hidden md:table-cell">V. Devuelto</TableHead>
                        <TableHead className="text-right hidden lg:table-cell bg-emerald-50/50">Neto</TableHead>
                        <TableHead className="text-center">Unid.</TableHead>
                        <TableHead className="text-center">Dev.</TableHead>
                        <TableHead className="hidden md:table-cell">Fecha</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {entregas.length > 0 ? (
                        entregas
                          .filter((e) => (filtroEstado === "todos" || (e.estado || "").toLowerCase() === filtroEstado.toLowerCase()) && (filtroDistribuidor === "todos" || (e.distribuidorNombre || "").toLowerCase() === filtroDistribuidor.toLowerCase()) && (filtroEntregasVendedor === "todos" || (e.vendedor || "") === filtroEntregasVendedor))
                          .slice(tp("entregas") * PAGE_SIZE, (tp("entregas") + 1) * PAGE_SIZE)
                          .flatMap((entrega) => {
                            const isExpanded = entregaExpandId === entrega.id
                            const items: React.ReactNode[] = []
                            items.push(
                              <TableRow key={entrega.id} className="cursor-pointer hover:bg-muted/50 border-b" onClick={() => setEntregaExpandId(isExpanded ? null : entrega.id)}>
                                <TableCell className="text-xs text-muted-foreground">{isExpanded ? "▼" : "▶"}</TableCell>
                                <TableCell className="font-mono text-xs font-semibold">{entrega.consecutivo || "-"}</TableCell>
                                <TableCell className="text-xs">{entrega.clienteNombre || "-"}</TableCell>
                                <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">{entrega.distribuidorNombre || "-"}</TableCell>
                                <TableCell>
                                  <Badge variant={entrega.estado === "Entregada" ? "default" : entrega.estado === "Cancelada" ? "destructive" : "secondary"} className="text-[10px]">
                                    {entrega.estado}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right text-xs font-semibold">{formatCurrency(entrega.total || 0)}</TableCell>
                                <TableCell className="text-right text-xs text-amber-600 hidden md:table-cell">
                                  {entrega.totalDevuelto ? formatCurrency(entrega.totalDevuelto) : "—"}
                                </TableCell>
                                <TableCell className="text-right text-xs font-bold text-emerald-700 bg-emerald-50/50 hidden lg:table-cell">
                                  {formatCurrency((entrega.total || 0) - (entrega.totalDevuelto || 0))}
                                </TableCell>
                                <TableCell className="text-center text-xs">{entrega.cantidadProductos ?? "-"}</TableCell>
                                <TableCell className="text-center">
                                  {entrega.devolucionesCount ? (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400">
                                      <RotateCcw className="h-2.5 w-2.5" />
                                      {entrega.devolucionesCount}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-muted-foreground">—</span>
                                  )}
                                </TableCell>
                                <TableCell className="hidden md:table-cell text-xs text-muted-foreground">{entrega.fechaEntrega || "-"}</TableCell>
                              </TableRow>
                            )
                            if (isExpanded) {
                              items.push(
                                <TableRow key={`${entrega.id}-detail`} className="border-0">
                                  <TableCell colSpan={11} className="p-0 border-b">
                                    <div className="bg-slate-50 dark:bg-slate-900/30 px-6 py-3 space-y-3">
                                      {entrega.productos && entrega.productos.length > 0 && (
                                        <div>
                                          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-1">Productos</p>
                                          {entrega.productos.map((p, pi) => {
                                            const k = `${p.codigo || ""}|${p.nombre || ""}`
                                            const devQty = entrega.devoluciones?.reduce((s, d) => s + (d.productos?.filter(dp => dp.codigo === p.codigo && dp.nombre === p.nombre).reduce((ss, dp) => ss + dp.cantidadDevuelta, 0) || 0), 0) || 0
                                            const restante = (p.cantidad || 0) - devQty
                                            return (
                                              <div key={pi} className="flex items-center gap-4 text-xs py-1 border-b border-slate-200 dark:border-slate-700 last:border-0">
                                                <span className="flex-1 font-medium">{p.nombre}</span>
                                                <span className="w-12 text-center text-muted-foreground">Orig: {p.cantidad}</span>
                                                <span className="w-16 text-center text-amber-600 font-semibold">{devQty > 0 ? `Dev: ${devQty}` : "—"}</span>
                                                <span className="w-12 text-center font-bold">{restante}</span>
                                                <span className="w-20 text-right font-semibold">{formatCurrency(restante * (p.precioUnitario || 0))}</span>
                                              </div>
                                            )
                                          })}
                                        </div>
                                      )}
                                      {entrega.devoluciones && entrega.devoluciones.length > 0 && (
                                        <div>
                                          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wide mb-1">Devoluciones</p>
                                          {entrega.devoluciones.map((d, di) => (
                                            <div key={di} className="flex items-center gap-4 text-xs py-1 border-b border-amber-200 dark:border-amber-800 last:border-0">
                                              <span className="w-24 font-mono text-amber-700 font-semibold">{d.consecutivo}</span>
                                              <span className="flex-1 text-muted-foreground">{d.productos?.map((p) => `${p.nombre} x${p.cantidadDevuelta}`).join(", ") || "—"}</span>
                                              <span className="w-20 text-right font-bold text-amber-700">{formatCurrency(d.total)}</span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                      <div className="flex justify-end items-center gap-4 pt-1">
                                        <span className="text-xs font-semibold">Neto final:</span>
                                        <span className="text-sm font-bold text-emerald-600">{formatCurrency((entrega.total || 0) - (entrega.totalDevuelto || 0))}</span>
                                      </div>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              )
                            }
                            return items
                          })
                      ) : (
                        <TableRow>
                          <TableCell colSpan={11} className="text-center py-8 text-muted-foreground text-sm">
                            No hay entregas para los filtros seleccionados.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
                <Paginate dataKey="entregas" total={entregas.filter((e) => (filtroEstado === "todos" || (e.estado || "").toLowerCase() === filtroEstado.toLowerCase()) && (filtroDistribuidor === "todos" || (e.distribuidorNombre || "").toLowerCase() === filtroDistribuidor.toLowerCase())).length} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Comparativa ───────────────────────────────────────────────── */}
          <TabsContent value="comparativa" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <KPICard title="Período Anterior" value={formatCurrency(comparativaAnterior)} icon={TrendingDown} />
              <KPICard title="Período Actual"   value={formatCurrency(comparativaVentas)}   icon={TrendingUp} />
              <KPICard
                title="Variación"
                value={comparativaAnterior > 0 ? `${(((comparativaVentas - comparativaAnterior) / comparativaAnterior) * 100).toFixed(1)}%` : "N/A"}
                icon={BarChart3}
                valueClass={comparativaVentas >= comparativaAnterior ? "text-green-600" : "text-red-600"}
              />
            </div>
            {comparativaData.length > 0 ? (
              <>
                <Card>
                  <CardHeader><CardTitle className="text-base">Comparativa de Ventas</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={comparativaData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis tickFormatter={(v) => `$${(Number(v)/1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                        <Bar dataKey="value" radius={[6,6,0,0]}>
                          <Cell fill="#94a3b8" /><Cell fill="#3b82f6" />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">Resumen Comparativo</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Período</TableHead><TableHead className="text-right">Ventas</TableHead>
                          <TableHead className="text-right hidden sm:table-cell">Variación Abs.</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <TableRow>
                          <TableCell>Período Anterior</TableCell>
                          <TableCell className="text-right font-semibold">{formatCurrency(comparativaAnterior)}</TableCell>
                          <TableCell className="text-right text-muted-foreground hidden sm:table-cell">—</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell>Período Actual</TableCell>
                          <TableCell className="text-right font-semibold">{formatCurrency(comparativaVentas)}</TableCell>
                          <TableCell className={`text-right font-semibold hidden sm:table-cell ${comparativaVentas >= comparativaAnterior ? "text-green-600" : "text-red-600"}`}>
                            {formatCurrency(comparativaVentas - comparativaAnterior)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay datos para comparar. Ajusta el rango de fechas." />
            )}
          </TabsContent>

          {/* ── Devoluciones ──────────────────────────────────────────────── */}
          <TabsContent value="devoluciones" className="space-y-4 pt-4">
            {(() => {
              const visibleDev = devolucionesParaExport
              return devViewMode === "devoluciones" ? (() => {
              const totalMonto = visibleDev.reduce((s, d) => s + safeNumber(d.total), 0)
              const aprobadas = visibleDev.filter((d) => d.estado === "Aprobada" || d.estado === "Completada").length
              const pendientes = visibleDev.filter((d) => d.estado === "Pendiente").length
              const rechazadas = visibleDev.filter((d) => d.estado === "Rechazada").length
              const estadoColor: Record<string, string> = {
                Pendiente: "bg-amber-100 text-amber-800",
                Aprobada: "bg-emerald-100 text-emerald-800",
                Rechazada: "bg-red-100 text-red-800",
                Completada: "bg-blue-100 text-blue-800",
              }

              return (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <KPICard title="Total devoluciones" value={visibleDev.length} icon={RotateCcw} />
                    <KPICard title="Monto total devuelto" value={formatCurrency(totalMonto)} icon={DollarSign} valueClass="text-red-600" />
                    <KPICard title="Aprobadas / Completadas" value={aprobadas} icon={TrendingDown} valueClass="text-emerald-600" />
                    <KPICard title="Pendientes" value={pendientes} icon={AlertTriangle} valueClass="text-amber-600" />
                  </div>

                  {devolucionesData.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {[
                        { label: "Pendientes", count: pendientes, className: "border-l-4 border-l-amber-400" },
                        { label: "Aprobadas", count: aprobadas, className: "border-l-4 border-l-emerald-400" },
                        { label: "Rechazadas", count: rechazadas, className: "border-l-4 border-l-red-400" },
                        { label: "Monto devuelto", count: formatCurrency(totalMonto), className: "border-l-4 border-l-blue-400" },
                      ].map((item) => (
                        <Card key={item.label} className={item.className}>
                          <CardContent className="p-4">
                            <p className="text-xs text-muted-foreground uppercase tracking-wide">{item.label}</p>
                            <p className="text-xl font-bold mt-1">{item.count}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <RotateCcw className="h-4 w-4 text-muted-foreground" />
                        Detalle de Devoluciones
                        <Badge variant="outline" className="ml-auto text-xs font-normal">
                          {visibleDev.length} registro{visibleDev.length !== 1 ? "s" : ""}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      {loading ? (
                        <div className="flex items-center justify-center py-16">
                          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                      ) : visibleDev.length === 0 ? (
                        <EmptyState message={devSoloParciales ? "No hay devoluciones parciales para el período y filtros seleccionados." : "No hay devoluciones para el período y filtros seleccionados."} />
                      ) : (
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/40">
                                <TableHead className="font-semibold">Consecutivo</TableHead>
                                <TableHead className="font-semibold">Factura</TableHead>
                                <TableHead className="font-semibold">Cliente</TableHead>
                                <TableHead className="font-semibold">Vendedor</TableHead>
                                <TableHead className="font-semibold">Fecha</TableHead>
                                <TableHead className="font-semibold">Estado</TableHead>
                                <TableHead className="font-semibold text-right">Total</TableHead>
                                <TableHead className="font-semibold text-center">Productos</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {visibleDev.slice(tp("devoluciones") * PAGE_SIZE, (tp("devoluciones") + 1) * PAGE_SIZE).map((dev) => (
                                <TableRow key={dev.id} className="hover:bg-muted/30">
                                  <TableCell className="font-mono text-sm font-semibold text-primary">
                                    {dev.consecutivo || "-"}
                                  </TableCell>
                                  <TableCell className="text-sm">{dev.noFactura || "-"}</TableCell>
                                  <TableCell className="font-medium">{dev.clienteNombre || "-"}</TableCell>
                                  <TableCell className="text-sm text-muted-foreground">{dev.vendedor || "-"}</TableCell>
                                  <TableCell className="text-sm">{formatDate(dev.fechaCreacion)}</TableCell>
                                  <TableCell>
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${estadoColor[dev.estado] ?? "bg-gray-100 text-gray-700"}`}>
                                      {dev.estado}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-right font-semibold text-red-600">
                                    {formatCurrency(dev.total)}
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <Badge variant="outline" className="text-xs">
                                      {dev.productos.length} ítem{dev.productos.length !== 1 ? "s" : ""}
                                    </Badge>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                          <Paginate dataKey="devoluciones" total={visibleDev.length} />
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {visibleDev.some((d) => d.productos.length > 0) && (
                    <>
                      {/* ── Resumen consolidado de productos devueltos ── */}
                      {(() => {
                        const agrupado: Record<string, { nombre: string; codigo: string; totalDevuelto: number; totalMonto: number; veces: number }> = {}
                        visibleDev.forEach((dev) =>
                          dev.productos.forEach((prod) => {
                            const key = prod.productoId || prod.codigo || prod.nombre
                            if (!agrupado[key]) agrupado[key] = { nombre: prod.nombre, codigo: prod.codigo, totalDevuelto: 0, totalMonto: 0, veces: 0 }
                            agrupado[key].totalDevuelto += prod.cantidadDevuelta
                            agrupado[key].totalMonto += prod.subtotal
                            agrupado[key].veces++
                          })
                        )
                        const top = Object.values(agrupado).sort((a, b) => b.totalDevuelto - a.totalDevuelto)
                        return (
                          <div className="grid gap-4 lg:grid-cols-2">
                            <Card>
                              <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                  <Package className="h-4 w-4 text-muted-foreground" />
                                  Productos más devueltos
                                </CardTitle>
                              </CardHeader>
                              <CardContent>
                                {top.length > 0 ? (
                                  <div className="space-y-3">
                                    {top.slice(0, 10).map((p, i) => {
                                      const maxQty = top[0].totalDevuelto
                                      const pct = maxQty > 0 ? (p.totalDevuelto / maxQty) * 100 : 0
                                      return (
                                        <div key={p.codigo || p.nombre} className="space-y-1">
                                          <div className="flex items-center justify-between text-sm">
                                            <span className="font-medium truncate flex-1">
                                              {i + 1}. {p.nombre}
                                            </span>
                                            <span className="font-semibold text-red-600 ml-2">{p.totalDevuelto} uds</span>
                                          </div>
                                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                                            <div className="h-full rounded-full bg-red-500" style={{ width: `${pct}%` }} />
                                          </div>
                                          <div className="flex justify-between text-xs text-muted-foreground">
                                            <span>{p.veces} devolución(es)</span>
                                            <span>{formatCurrency(p.totalMonto)}</span>
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                ) : (
                                  <EmptyState message="Sin datos" />
                                )}
                              </CardContent>
                            </Card>

                            <Card>
                              <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                                  Totales por producto
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="p-0">
                                <div className="overflow-x-auto">
                                  <Table>
                                    <TableHeader>
                                      <TableRow className="bg-muted/40">
                                        <TableHead className="font-semibold">Producto</TableHead>
                                        <TableHead className="font-semibold text-right">Veces</TableHead>
                                        <TableHead className="font-semibold text-right">Total Devuelto</TableHead>
                                        <TableHead className="font-semibold text-right">Monto</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {top.slice(0, 15).map((p, i) => (
                                        <TableRow key={p.codigo || p.nombre} className="hover:bg-muted/30">
                                          <TableCell className="font-medium truncate max-w-[200px]">{p.nombre}</TableCell>
                                          <TableCell className="text-right">{p.veces}</TableCell>
                                          <TableCell className="text-right font-semibold text-red-600">{p.totalDevuelto}</TableCell>
                                          <TableCell className="text-right font-semibold">{formatCurrency(p.totalMonto)}</TableCell>
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              </CardContent>
                            </Card>
                          </div>
                        )
                      })()}

                      {/* ── Detalle de productos devueltos por devolución ── */}
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base">Detalle de Productos Devueltos</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                          <div className="overflow-x-auto">
                            <Table>
                              <TableHeader>
                                <TableRow className="bg-muted/40">
                                  <TableHead className="font-semibold">Devolución</TableHead>
                                  <TableHead className="font-semibold">Código</TableHead>
                                  <TableHead className="font-semibold">Producto</TableHead>
                                  <TableHead className="font-semibold text-right">Cant. Original</TableHead>
                                  <TableHead className="font-semibold text-right">Cant. Devuelta</TableHead>
                                  <TableHead className="font-semibold text-right">Precio Unit.</TableHead>
                                  <TableHead className="font-semibold text-right">Subtotal</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {(() => {
                                  const allProductos = visibleDev.flatMap((dev) =>
                                    dev.productos.map((prod, idx) => ({ dev, prod, idx }))
                                  )
                                  const p = tp("dev-productos")
                                  const slice = allProductos.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE)
                                  return slice.map(({ dev, prod, idx }) => (
                                    <TableRow key={`${dev.id}-${idx}`} className="hover:bg-muted/30">
                                      <TableCell className="font-mono text-xs text-primary">{dev.consecutivo}</TableCell>
                                      <TableCell className="text-sm font-medium">{prod.codigo || "-"}</TableCell>
                                      <TableCell>{prod.nombre || "-"}</TableCell>
                                      <TableCell className="text-right text-muted-foreground">{prod.cantidadOriginal}</TableCell>
                                      <TableCell className="text-right font-semibold text-red-600">{prod.cantidadDevuelta}</TableCell>
                                      <TableCell className="text-right">{formatCurrency(prod.precioUnitario)}</TableCell>
                                      <TableCell className="text-right font-semibold">{formatCurrency(prod.subtotal)}</TableCell>
                                    </TableRow>
                                  ))
                                })()}
                              </TableBody>
                            </Table>
                            <Paginate dataKey="dev-productos" total={visibleDev.reduce((s, d) => s + d.productos.length, 0)} />
                          </div>
                        </CardContent>
                      </Card>
                    </>
                  )}
                </>
              )
            })() : (() => {
              // Vista "Productos Devueltos" — resumen consolidado + detalle
              const allProductos = visibleDev.flatMap((d) => d.productos)
              const agrupado: Record<string, { nombre: string; codigo: string; totalDevuelto: number; totalMonto: number; veces: number }> = {}
              visibleDev.forEach((dev) =>
                dev.productos.forEach((prod) => {
                  const key = prod.productoId || prod.codigo || prod.nombre
                  if (!agrupado[key]) agrupado[key] = { nombre: prod.nombre, codigo: prod.codigo, totalDevuelto: 0, totalMonto: 0, veces: 0 }
                  agrupado[key].totalDevuelto += prod.cantidadDevuelta
                  agrupado[key].totalMonto += prod.subtotal
                  agrupado[key].veces++
                })
              )
              const top = Object.values(agrupado).sort((a, b) => b.totalDevuelto - a.totalDevuelto)
              return (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Package className="h-5 w-5 text-muted-foreground" />
                      <span className="font-semibold text-lg">Productos Devueltos</span>
                      <Badge variant="outline">{allProductos.length} ítems</Badge>
                      {devSoloParciales && <Badge variant="secondary">Parciales</Badge>}
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <Checkbox
                          id="dev-solo-parciales"
                          checked={devSoloParciales}
                          onCheckedChange={(v) => setDevSoloParciales(!!v)}
                        />
                        <Label htmlFor="dev-solo-parciales" className="text-sm cursor-pointer">Parciales</Label>
                      </label>
                      <Button variant="outline" size="sm" className="bg-transparent" onClick={async () => {
                      const { default: jsPDF } = await import("jspdf")
                      const { default: autoTable } = await import("jspdf-autotable")
                      const exportProductos = devolucionesParaExport.flatMap((d) => d.productos)
                      const exportAgrupado: Record<string, { nombre: string; codigo: string; totalDevuelto: number; totalMonto: number; veces: number }> = {}
                      devolucionesParaExport.forEach((dev) =>
                        dev.productos.forEach((prod) => {
                          const key = prod.productoId || prod.codigo || prod.nombre
                          if (!exportAgrupado[key]) exportAgrupado[key] = { nombre: prod.nombre, codigo: prod.codigo, totalDevuelto: 0, totalMonto: 0, veces: 0 }
                          exportAgrupado[key].totalDevuelto += prod.cantidadDevuelta
                          exportAgrupado[key].totalMonto += prod.subtotal
                          exportAgrupado[key].veces++
                        })
                      )
                      const topExport = Object.values(exportAgrupado).sort((a, b) => b.totalDevuelto - a.totalDevuelto)
                      const doc = new jsPDF("l", "mm", "a4")
                      const pw = doc.internal.pageSize.getWidth()
                      doc.setFontSize(14)
                      doc.text("Reporte de Productos Devueltos", pw / 2, 15, { align: "center" })
                      doc.setFontSize(8)
                      doc.text(`Generado: ${new Date().toLocaleDateString("es-CO")}`, pw / 2, 21, { align: "center" })
                      doc.setFontSize(9)
                      doc.text(`Productos: ${topExport.length} | Ítems devueltos: ${exportProductos.length}`, pw / 2, 26, { align: "center" })
                      const body = topExport.map((p, i) => [String(i + 1), p.codigo || "-", p.nombre, String(p.veces), String(p.totalDevuelto), `$${p.totalMonto.toLocaleString("es-CO")}`])
                      autoTable(doc, {
                        startY: 30, head: [["#", "Código", "Producto", "Veces", "Total Devuelto", "Total $"]],
                        body, styles: { fontSize: 8 }, headStyles: { fillColor: [59, 130, 246] },
                      })
                      doc.save("reporte-productos-devueltos.pdf")
                    }}>
                      <Download className="h-4 w-4 mr-1" />
                      PDF
                    </Button>
                    </div>
                  </div>
                  {top.length > 0 ? (
                    <div className="grid gap-4 lg:grid-cols-2">
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <BarChart3 className="h-4 w-4 text-muted-foreground" />
                            Productos más devueltos
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            {top.slice(0, 10).map((p, i) => {
                              const maxQty = top[0].totalDevuelto
                              const pct = maxQty > 0 ? (p.totalDevuelto / maxQty) * 100 : 0
                              return (
                                <div key={p.codigo || p.nombre} className="space-y-1">
                                  <div className="flex items-center justify-between text-sm">
                                    <span className="font-medium truncate flex-1">{i + 1}. {p.nombre}</span>
                                    <span className="font-semibold text-red-600 ml-2">{p.totalDevuelto} uds</span>
                                  </div>
                                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                                    <div className="h-full rounded-full bg-red-500" style={{ width: `${pct}%` }} />
                                  </div>
                                  <div className="flex justify-between text-xs text-muted-foreground">
                                    <span>{p.veces} devolución(es)</span>
                                    <span>{formatCurrency(p.totalMonto)}</span>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <BarChart3 className="h-4 w-4 text-muted-foreground" />
                            Totales por producto
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                          <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                            <Table>
                              <TableHeader>
                                <TableRow className="bg-muted/40">
                                  <TableHead className="font-semibold">Producto</TableHead>
                                  <TableHead className="font-semibold text-right">Veces</TableHead>
                                  <TableHead className="font-semibold text-right">Total Devuelto</TableHead>
                                  <TableHead className="font-semibold text-right">Monto</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {top.map((p, i) => (
                                  <TableRow key={p.codigo || p.nombre} className="hover:bg-muted/30">
                                    <TableCell className="font-medium truncate max-w-[200px]">{p.nombre}</TableCell>
                                    <TableCell className="text-right">{p.veces}</TableCell>
                                    <TableCell className="text-right font-semibold text-red-600">{p.totalDevuelto}</TableCell>
                                    <TableCell className="text-right font-semibold">{formatCurrency(p.totalMonto)}</TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  ) : (
                    <EmptyState message="No hay productos devueltos en el período seleccionado." />
                  )}
                </>
              )
            })()
            })()}
          </TabsContent>
        </Tabs>
      </div>
    </ProtectedRoute>
  )
}
