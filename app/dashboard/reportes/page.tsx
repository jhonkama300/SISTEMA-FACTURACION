"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { useState, useEffect, useCallback, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import {
  collection,
  query,
  where,
  getDocs,
  DocumentData,
} from "firebase/firestore"
import { getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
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
} from "lucide-react"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

interface DateRange {
  start: Date
  end: Date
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

interface Entrega {
  id: string
  consecutivo?: string
  clienteNombre?: string
  distribuidorNombre?: string
  total?: number
  estado?: string
  fechaEntrega?: string
  horaEntrega?: string
  fechaCreacion?: unknown
}

interface Cliente {
  id: string
  nombre?: string
  email?: string
  telefono?: string
  poblacion?: string
}

interface VentaPorVendedor {
  vendedor: string
  monto: number
  cantidad: number
}

interface EntregasPorEstado {
  Pendiente: number
  Entregada: number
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

  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value
  }

  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value)
    return isNaN(d.getTime()) ? null : d
  }

  if (typeof value?.toDate === "function") {
    const d = value.toDate()
    return d instanceof Date && !isNaN(d.getTime()) ? d : null
  }

  if (
    typeof value === "object" &&
    value !== null &&
    typeof value.seconds === "number"
  ) {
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
  return d.toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

const toISO = (date: Date) => date.toISOString()

const getFieldDateString = (value?: any) => {
  const d = toDateValue(value)
  return d ? d.toISOString() : ""
}

const isWithinRange = (value: any, start: Date, end: Date) => {
  const d = toDateValue(value)
  if (!d) return false

  const startDay = new Date(start)
  startDay.setHours(0, 0, 0, 0)

  const endDay = new Date(end)
  endDay.setHours(23, 59, 59, 999)

  return d >= startDay && d <= endDay
}

export default function ReportesPage() {
  const { user } = useAuth()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState("dashboard")
  const [dateRange, setDateRange] = useState<DateRange>({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    end: new Date(),
  })
  const [loading, setLoading] = useState(false)

  const [ventasMes, setVentasMes] = useState(0)
  const [comprasMes, setComprasMes] = useState(0)
  const [gananciasMes, setGananciasMes] = useState(0)
  const [inventarioTotal, setInventarioTotal] = useState(0)
  const [entregasPendientes, setEntregasPendientes] = useState(0)
  const [clientesTotales, setClientesTotales] = useState(0)

  const [ventasData, setVentasData] = useState<Venta[]>([])
  const [ventasPorVendedor, setVentasPorVendedor] = useState<VentaPorVendedor[]>([])
  const [ventasChartData, setVentasChartData] = useState<ChartData[]>([])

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

  const [entregas, setEntregas] = useState<Entrega[]>([])
  const [entregasPorEstado, setEntregasPorEstado] = useState<EntregasPorEstado>({
    Pendiente: 0,
    Entregada: 0,
    Cancelada: 0,
  })

  const [comparativaData, setComparativaData] = useState<ChartData[]>([])
  const [comparativaVentas, setComparativaVentas] = useState(0)
  const [comparativaAnterior, setComparativaAnterior] = useState(0)

  const handleDateChange = (type: keyof DateRange, value: string) => {
    setDateRange((prev) => ({ ...prev, [type]: new Date(value) }))
  }

  const comprasFiltradas = useMemo(
    () => comprasData.filter((c) => isWithinRange(c.fecha, dateRange.start, dateRange.end)),
    [comprasData, dateRange]
  )

  const gastosFiltrados = useMemo(
    () => gastosData.filter((g) => isWithinRange(g.fecha, dateRange.start, dateRange.end)),
    [gastosData, dateRange]
  )

  useEffect(() => {
    if (!user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const start = toISO(dateRange.start)
        const end = toISO(dateRange.end)

        const [facturasSnap, comprasSnap, productosSnap, entregasSnap, clientesSnap] =
          await Promise.all([
            getDocs(
              query(
                collection(db, "facturas"),
                where("fecha", ">=", start),
                where("fecha", "<=", end)
              )
            ),
            getDocs(collection(db, "compras")),
            getDocs(collection(db, "productos")),
            getDocs(query(collection(db, "entregas"), where("estado", "==", "Pendiente"))),
            getDocs(collection(db, "clientes")),
          ])

        const tv = facturasSnap.docs.reduce(
          (s, d) => s + safeNumber(d.data().vrFactura || d.data().total),
          0
        )

        const comprasRows: Compra[] = comprasSnap.docs.map((doc) => {
          const d = doc.data() as DocumentData
          return {
            id: doc.id,
            noCompra: d.noCompra,
            proveedor: d.proveedor,
            totalCompra: safeNumber(d.totalCompra || d.total),
            fecha: d.fecha,
            estado: d.estado,
          }
        })

        const comprasDelPeriodo = comprasRows.filter((c) =>
          isWithinRange(c.fecha, dateRange.start, dateRange.end)
        )

        const tc = comprasDelPeriodo.reduce(
          (s, d) => s + safeNumber(d.totalCompra),
          0
        )

        setVentasMes(tv)
        setComprasMes(tc)
        setGananciasMes(tv - tc)
        setInventarioTotal(productosSnap.size)
        setEntregasPendientes(entregasSnap.size)
        setClientesTotales(clientesSnap.size)
      } catch (err) {
        console.error("[Reportes] Dashboard KPIs error:", err)
        toast({
          title: "Error",
          description: "No se pudieron cargar los KPIs.",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [dateRange, user, toast])

  useEffect(() => {
    if (activeTab !== "ventas" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const start = toISO(dateRange.start)
        const end = toISO(dateRange.end)

        const snap = await getDocs(
          query(
            collection(db, "facturas"),
            where("fecha", ">=", start),
            where("fecha", "<=", end)
          )
        )

        const ventas: Venta[] = snap.docs.map((doc) => {
          const d = doc.data() as DocumentData
          return {
            id: doc.id,
            noFactura: d.noFactura,
            nombreCliente: d.nombreCliente,
            vendedor: d.vendedor,
            vrFactura: safeNumber(d.vrFactura),
            total: safeNumber(d.total),
            fecha: getFieldDateString(d.fecha),
          }
        })

        setVentasData(ventas)

        const vendedorMap: Record<string, { monto: number; cantidad: number }> = {}
        ventas.forEach((v) => {
          const key = v.vendedor || "Sin asignar"
          const monto = safeNumber(v.vrFactura || v.total)
          if (!vendedorMap[key]) vendedorMap[key] = { monto: 0, cantidad: 0 }
          vendedorMap[key].monto += monto
          vendedorMap[key].cantidad += 1
        })

        const resumen = Object.entries(vendedorMap)
          .map(([vendedor, v]) => ({
            vendedor,
            monto: v.monto,
            cantidad: v.cantidad,
          }))
          .sort((a, b) => b.monto - a.monto)

        setVentasPorVendedor(resumen)
        setVentasChartData(resumen.map((r) => ({ name: r.vendedor, value: r.monto })))
      } catch (err) {
        console.error("[Reportes] Ventas error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, dateRange, user])

  useEffect(() => {
    if (activeTab !== "compras" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const snap = await getDocs(collection(db, "compras"))

        const compras: Compra[] = snap.docs
          .map((doc) => {
            const d = doc.data() as DocumentData
            return {
              id: doc.id,
              noCompra: d.noCompra,
              proveedor: d.proveedor,
              totalCompra: safeNumber(d.totalCompra || d.total),
              fecha: d.fecha,
              estado: d.estado,
            }
          })
          .filter((c) => isWithinRange(c.fecha, dateRange.start, dateRange.end))

        setComprasData(compras)

        const estadoMap: Record<string, number> = {}
        const proveedorMap: Record<string, number> = {}

        compras.forEach((c) => {
          const estado = c.estado || "Pendiente"
          estadoMap[estado] = (estadoMap[estado] || 0) + 1

          const proveedor = c.proveedor || "Sin proveedor"
          proveedorMap[proveedor] =
            (proveedorMap[proveedor] || 0) + safeNumber(c.totalCompra)
        })

        setComprasPorEstado(
          Object.entries(estadoMap).map(([name, value]) => ({ name, value }))
        )

        setComprasPorProveedor(
          Object.entries(proveedorMap)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 8)
        )
      } catch (err) {
        console.error("[Reportes] Compras error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, dateRange, user])

  useEffect(() => {
    if (activeTab !== "ganancias" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const start = toISO(dateRange.start)
        const end = toISO(dateRange.end)

        const [facSnap, compSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, "facturas"),
              where("fecha", ">=", start),
              where("fecha", "<=", end)
            )
          ),
          getDocs(collection(db, "compras")),
        ])

        const tv = facSnap.docs.reduce(
          (s, d) => s + safeNumber(d.data().vrFactura || d.data().total),
          0
        )

        const comprasRows = compSnap.docs
          .map((doc) => {
            const d = doc.data()
            return {
              total: safeNumber(d.totalCompra || d.total),
              fecha: d.fecha,
            }
          })
          .filter((c) => isWithinRange(c.fecha, dateRange.start, dateRange.end))

        const tc = comprasRows.reduce((s, d) => s + safeNumber(d.total), 0)

        const gan = tv - tc
        const margen = tv > 0 ? (gan / tv) * 100 : 0

        setTotalGanancias(gan)
        setMargenPromedio(margen)
        setGananciasData([
          { name: "Ventas", value: tv },
          { name: "Costos", value: tc },
          { name: "Ganancias netas", value: gan },
        ])
      } catch (err) {
        console.error("[Reportes] Ganancias error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, dateRange, user])

  useEffect(() => {
    if (activeTab !== "gastos" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const gastosSnap = await getDocs(collection(db, "gastos"))

        const gastosRows: Gasto[] = gastosSnap.docs
          .map((doc) => {
            const d = doc.data() as DocumentData
            return {
              id: doc.id,
              nombre: d.nombre,
              descripcion: d.descripcion,
              categoria: d.categoria,
              fecha: d.fecha,
              valor: safeNumber(d.valor),
              proveedor: d.proveedor,
              proveedorId: d.proveedorId ?? null,
              numeroComprobante: d.numeroComprobante,
              estadoPago: d.estadoPago,
              montoPagado: safeNumber(d.montoPagado),
              saldoPendiente: safeNumber(d.saldoPendiente),
              historialPagos: d.historialPagos || [],
              createdBy: d.createdBy,
              createdAt: d.createdAt,
            }
          })
          .filter((g) => isWithinRange(g.fecha, dateRange.start, dateRange.end))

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
          Object.entries(grouped)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
        )
      } catch (err) {
        console.error("[Reportes] Gastos error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, dateRange, user])

  useEffect(() => {
    if (activeTab !== "clientes" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const snap = await getDocs(collection(db, "clientes"))

        const clientes: Cliente[] = snap.docs.map((doc) => {
          const d = doc.data() as DocumentData
          return {
            id: doc.id,
            nombre: d.nombre,
            email: d.email,
            telefono: d.telefono,
            poblacion: d.poblacion,
          }
        })

        setClientesData(clientes)

        const pobMap: Record<string, number> = {}
        clientes.forEach((c) => {
          const pob = c.poblacion || "Sin población"
          pobMap[pob] = (pobMap[pob] || 0) + 1
        })

        setClientesPorCiudad(
          Object.entries(pobMap)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
        )
      } catch (err) {
        console.error("[Reportes] Clientes error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, user])

  useEffect(() => {
    if (activeTab !== "productos" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const start = toISO(dateRange.start)
        const end = toISO(dateRange.end)

        const snap = await getDocs(
          query(
            collection(db, "facturas"),
            where("fecha", ">=", start),
            where("fecha", "<=", end)
          )
        )

        const prodMap: Record<string, ProductoBestSeller> = {}

        snap.docs.forEach((doc) => {
          const factura = doc.data() as DocumentData
          ;(factura.productos || factura.items || []).forEach((p: any) => {
            const key = p.codigo || p.referencia || p.nombre
            if (!key) return

            if (!prodMap[key]) {
              prodMap[key] = {
                nombre: p.descripcion || p.nombre || key,
                codigo: key,
                cantidad: 0,
                total: 0,
              }
            }

            prodMap[key].cantidad += safeNumber(p.cantidad)
            prodMap[key].total += safeNumber(p.total || p.subtotal || p.subTotal)
          })
        })

        const sorted = Object.values(prodMap)
          .sort((a, b) => b.cantidad - a.cantidad)
          .slice(0, 10)

        setProductosTable(sorted)
        setProductosVendidos(
          sorted.map((p) => ({
            name: p.nombre.slice(0, 22),
            value: p.cantidad,
            total: p.total,
          }))
        )
      } catch (err) {
        console.error("[Reportes] Productos error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, dateRange, user])

  useEffect(() => {
    if (activeTab !== "categorias" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const snap = await getDocs(collection(db, "productos"))
        const catMap: Record<string, number> = {}

        snap.docs.forEach((doc) => {
          const d = doc.data() as DocumentData
          const cat = d.categoria || "Sin categoría"
          catMap[cat] = (catMap[cat] || 0) + safeNumber(d.stock)
        })

        setCategoriasData(
          Object.entries(catMap)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
        )
      } catch (err) {
        console.error("[Reportes] Categorías error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, user])

  useEffect(() => {
    if (activeTab !== "inventario" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const snap = await getDocs(collection(db, "productos"))

        const productos: Producto[] = snap.docs.map((doc) => {
          const d = doc.data() as DocumentData
          return {
            id: doc.id,
            codigo: d.codigo,
            nombre: d.nombre,
            categoria: d.categoria,
            stock: safeNumber(d.stock),
            stockMinimo: safeNumber(d.stockMinimo || 5),
            precioVenta: safeNumber(d.precioVenta || d.precio || 0),
            costoCompra: safeNumber(d.costoCompra || d.costo || 0),
          }
        })

        setInventarioLista(productos)
        setInventarioBajoStock(
          productos.filter((p) => safeNumber(p.stock) <= safeNumber(p.stockMinimo || 5))
        )
      } catch (err) {
        console.error("[Reportes] Inventario error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, user])

  useEffect(() => {
    if (activeTab !== "entregas" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const snap = await getDocs(collection(db, "entregas"))

        const data: Entrega[] = snap.docs.map((doc) => {
          const d = doc.data() as DocumentData

          const fechaFuente =
            d.fechaEntrega || d.fechaActualizacion || d.fecha || d.fechaCreacion

          const fechaEntrega = formatDate(fechaFuente)
          const horaEntrega = formatTime(fechaFuente)

          return {
            id: doc.id,
            consecutivo: d.consecutivo,
            clienteNombre: d.clienteNombre,
            distribuidorNombre: d.distribuidorNombre,
            total: safeNumber(d.total),
            estado: d.estado || "Pendiente",
            fechaEntrega: d.estado === "Entregada" ? fechaEntrega : "",
            horaEntrega: d.estado === "Entregada" ? horaEntrega : "",
            fechaCreacion: d.fechaCreacion,
          }
        })

        setEntregas(data)

        const porEstado: EntregasPorEstado = {
          Pendiente: 0,
          Entregada: 0,
          Cancelada: 0,
        }

        data.forEach((e) => {
          const est = e.estado || "Pendiente"
          if (est === "Pendiente") porEstado.Pendiente++
          else if (est === "Entregada") porEstado.Entregada++
          else if (est === "Cancelada") porEstado.Cancelada++
        })

        setEntregasPorEstado(porEstado)
      } catch (err) {
        console.error("[Reportes] Entregas error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, user])

  useEffect(() => {
    if (activeTab !== "comparativa" || !user) return

    const load = async () => {
      setLoading(true)
      try {
        const db = getDb()
        const actualStart = toISO(dateRange.start)
        const actualEnd = toISO(dateRange.end)

        const anteriorStart = new Date(dateRange.start)
        anteriorStart.setMonth(anteriorStart.getMonth() - 1)
        const anteriorEnd = new Date(dateRange.end)
        anteriorEnd.setMonth(anteriorEnd.getMonth() - 1)

        const [snapActual, snapAnterior] = await Promise.all([
          getDocs(
            query(
              collection(db, "facturas"),
              where("fecha", ">=", actualStart),
              where("fecha", "<=", actualEnd)
            )
          ),
          getDocs(
            query(
              collection(db, "facturas"),
              where("fecha", ">=", toISO(anteriorStart)),
              where("fecha", "<=", toISO(anteriorEnd))
            )
          ),
        ])

        const actual = snapActual.docs.reduce(
          (s, d) => s + safeNumber(d.data().vrFactura || d.data().total),
          0
        )
        const anterior = snapAnterior.docs.reduce(
          (s, d) => s + safeNumber(d.data().vrFactura || d.data().total),
          0
        )

        setComparativaVentas(actual)
        setComparativaAnterior(anterior)
        setComparativaData([
          { name: "Período Anterior", value: anterior },
          { name: "Período Actual", value: actual },
        ])
      } catch (err) {
        console.error("[Reportes] Comparativa error:", err)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [activeTab, dateRange, user])

  const exportPDF = useCallback(() => {
    const doc = new jsPDF("p", "mm", "a4")
    const pw = doc.internal.pageSize.getWidth()
    const ph = doc.internal.pageSize.getHeight()

    const ACCENT: [number, number, number] = [34, 197, 94]
    const ACCENT2: [number, number, number] = [59, 130, 246]
    const ACCENT_RED: [number, number, number] = [239, 68, 68]
    const ACCENT_AMBER: [number, number, number] = [245, 158, 11]

    const titles: Record<string, string> = {
      dashboard: "Reporte Dashboard",
      ventas: "Reporte de Ventas",
      compras: "Reporte de Compras",
      ganancias: "Reporte de Ganancias",
      gastos: "Reporte de Gastos",
      clientes: "Reporte de Clientes",
      productos: "Productos Best Sellers",
      categorias: "Reporte de Categorías",
      inventario: "Reporte de Inventario",
      entregas: "Reporte de Entregas",
      comparativa: "Comparativa de Períodos",
    }

    const title = titles[activeTab] || "Reporte"

    doc.setFillColor(...ACCENT)
    doc.rect(0, 0, pw, 34, "F")
    doc.setFont("helvetica", "bold")
    doc.setFontSize(18)
    doc.setTextColor(255, 255, 255)
    doc.text(title, 14, 15)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.text(
      `Período: ${formatDate(dateRange.start)} — ${formatDate(dateRange.end)}`,
      14,
      23
    )
    doc.text(`Generado: ${new Date().toLocaleString("es-CO")}`, 14, 29)
    doc.setTextColor(0, 0, 0)

    const sy = 42

    if (activeTab === "dashboard") {
      autoTable(doc, {
        startY: sy,
        head: [["Métrica", "Valor"]],
        body: [
          ["Ventas del período", formatCurrency(ventasMes)],
          ["Compras del período", formatCurrency(comprasMes)],
          ["Ganancias netas", formatCurrency(gananciasMes)],
          ["Productos en inventario", inventarioTotal.toString()],
          ["Entregas pendientes", entregasPendientes.toString()],
          ["Clientes registrados", clientesTotales.toString()],
        ],
        styles: { fontSize: 11, cellPadding: 5 },
        headStyles: { fillColor: ACCENT, textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [240, 253, 244] },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
      })
    }

    if (activeTab === "ventas") {
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.text("Resumen por Vendedor", 14, sy - 4)

      autoTable(doc, {
        startY: sy,
        head: [["#", "Vendedor", "Facturas", "Monto Total", "Promedio"]],
        body: ventasPorVendedor.map((r, i) => [
          i + 1,
          r.vendedor,
          r.cantidad,
          formatCurrency(r.monto),
          formatCurrency(r.cantidad > 0 ? r.monto / r.cantidad : 0),
        ]),
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: ACCENT2, textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [239, 246, 255] },
        columnStyles: { 3: { halign: "right", fontStyle: "bold" }, 4: { halign: "right" } },
        foot: [[
          "",
          "TOTAL",
          ventasPorVendedor.reduce((s, r) => s + r.cantidad, 0),
          formatCurrency(ventasMes),
          "",
        ]],
        footStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontStyle: "bold" },
      })

      const y2 = ((doc as any).lastAutoTable?.finalY || sy + 30) + 10
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.text("Detalle de Facturas", 14, y2 - 4)

      autoTable(doc, {
        startY: y2,
        head: [["Factura", "Cliente", "Vendedor", "Monto", "Fecha"]],
        body: ventasData.map((v) => [
          v.noFactura || "-",
          v.nombreCliente || "-",
          v.vendedor || "Sin asignar",
          formatCurrency(v.vrFactura || v.total || 0),
          formatDate(v.fecha),
        ]),
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [99, 102, 241], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [245, 243, 255] },
        columnStyles: { 3: { halign: "right", fontStyle: "bold" }, 4: { halign: "center" } },
      })
    }

    if (activeTab === "compras") {
      autoTable(doc, {
        startY: sy,
        head: [["Proveedor", "Total Comprado", "% del Total"]],
        body: comprasPorProveedor.map((r) => [
          r.name,
          formatCurrency(r.value),
          comprasMes > 0 ? `${((r.value / comprasMes) * 100).toFixed(1)}%` : "-",
        ]),
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: ACCENT_AMBER, textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [255, 251, 235] },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" }, 2: { halign: "right" } },
        foot: [["TOTAL", formatCurrency(comprasMes), "100%"]],
        footStyles: { fillColor: [146, 64, 14], textColor: [255, 255, 255], fontStyle: "bold" },
      })
    }

    if (activeTab === "ganancias") {
      autoTable(doc, {
        startY: sy,
        head: [["Indicador", "Valor"]],
        body: [
          ["Total Ventas del período", formatCurrency(ventasMes)],
          ["Total Costos (Compras)", formatCurrency(comprasMes)],
          ["Ganancias Netas", formatCurrency(totalGanancias)],
          ["Margen de Ganancia", `${margenPromedio.toFixed(2)}%`],
        ],
        styles: { fontSize: 11, cellPadding: 5 },
        headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [236, 253, 245] },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
      })
    }

    if (activeTab === "gastos") {
      const totalRow = gastosDetalleData.reduce((s, r) => s + r.value, 0)
      autoTable(doc, {
        startY: sy,
        head: [["Categoría / Proveedor", "Monto Gastado", "% del Total"]],
        body: gastosDetalleData.map((r) => [
          r.name,
          formatCurrency(r.value),
          totalRow > 0 ? `${((r.value / totalRow) * 100).toFixed(1)}%` : "-",
        ]),
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: ACCENT_RED, textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [255, 241, 242] },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" }, 2: { halign: "right" } },
        foot: [["TOTAL GASTOS", formatCurrency(totalRow), "100%"]],
        footStyles: { fillColor: [153, 27, 27], textColor: [255, 255, 255], fontStyle: "bold" },
      })

      const y2 = ((doc as any).lastAutoTable?.finalY || sy + 30) + 10
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.text("Detalle de Gastos", 14, y2 - 4)

      autoTable(doc, {
        startY: y2,
        head: [["Comprobante", "Nombre", "Categoría", "Proveedor", "Valor", "Fecha"]],
        body: gastosData.map((g) => [
          g.numeroComprobante || "-",
          g.nombre || "-",
          g.categoria || "-",
          g.proveedor || "-",
          formatCurrency(g.valor || 0),
          formatDate(g.fecha),
        ]),
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [190, 24, 93], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [252, 231, 243] },
        columnStyles: { 4: { halign: "right", fontStyle: "bold" } },
      })
    }

    if (activeTab === "clientes") {
      autoTable(doc, {
        startY: sy,
        head: [["Nombre", "Teléfono", "Población"]],
        body: clientesData.map((c) => [
          c.nombre || "-",
          c.telefono || "-",
          c.poblacion || "-",
        ]),
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: [139, 92, 246], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [245, 243, 255] },
      })
    }

    if (activeTab === "productos") {
      autoTable(doc, {
        startY: sy,
        head: [["#", "Producto", "Código", "Cantidad Vendida", "Ingresos"]],
        body: productosTable.map((p, i) => [
          i + 1,
          p.nombre,
          p.codigo,
          p.cantidad,
          formatCurrency(p.total),
        ]),
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: [236, 72, 153], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [253, 242, 248] },
        columnStyles: { 3: { halign: "center" }, 4: { halign: "right", fontStyle: "bold" } },
      })
    }

    if (activeTab === "categorias") {
      const totalStock = categoriasData.reduce((s, c) => s + c.value, 0)
      autoTable(doc, {
        startY: sy,
        head: [["Categoría", "Stock Total", "% del Inventario"]],
        body: categoriasData.map((c) => [
          c.name,
          c.value,
          totalStock > 0 ? `${((c.value / totalStock) * 100).toFixed(1)}%` : "-",
        ]),
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: [6, 182, 212], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [236, 254, 255] },
        columnStyles: { 1: { halign: "center", fontStyle: "bold" }, 2: { halign: "right" } },
        foot: [["TOTAL", totalStock, "100%"]],
        footStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255], fontStyle: "bold" },
      })
    }

    if (activeTab === "inventario") {
      const totalStock = inventarioLista.reduce((s, p) => s + safeNumber(p.stock), 0)
      const valorTotal = inventarioLista.reduce(
        (s, p) => s + safeNumber(p.stock) * safeNumber(p.precioVenta),
        0
      )

      autoTable(doc, {
        startY: sy,
        head: [["KPI", "Valor"]],
        body: [
          ["Productos Totales", inventarioLista.length.toString()],
          ["Con Bajo Stock", inventarioBajoStock.length.toString()],
          ["Stock Total (unidades)", totalStock.toString()],
          ["Valor en Inventario", formatCurrency(valorTotal)],
        ],
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: ACCENT_AMBER, textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [255, 251, 235] },
        columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
        tableWidth: 100,
      })

      if (inventarioBajoStock.length > 0) {
        const y2 = ((doc as any).lastAutoTable?.finalY || sy + 30) + 10
        doc.setFont("helvetica", "bold")
        doc.setFontSize(11)
        doc.setTextColor(180, 83, 9)
        doc.text(
          `Alerta: Productos con Bajo Stock (${inventarioBajoStock.length})`,
          14,
          y2 - 4
        )
        doc.setTextColor(0, 0, 0)

        autoTable(doc, {
          startY: y2,
          head: [["Código", "Nombre", "Categoría", "Stock", "Mínimo"]],
          body: inventarioBajoStock.map((p) => [
            p.codigo || "-",
            p.nombre || "-",
            p.categoria || "-",
            p.stock || 0,
            p.stockMinimo || 5,
          ]),
          styles: { fontSize: 8, cellPadding: 3 },
          headStyles: { fillColor: [217, 119, 6], textColor: [255, 255, 255], fontStyle: "bold" },
          alternateRowStyles: { fillColor: [255, 251, 235] },
          columnStyles: {
            3: { halign: "center", textColor: [185, 28, 28], fontStyle: "bold" },
            4: { halign: "center" },
          },
        })
      }

      const y3 = ((doc as any).lastAutoTable?.finalY || sy + 60) + 10
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.text("Inventario Completo", 14, y3 - 4)

      autoTable(doc, {
        startY: y3,
        head: [["Código", "Nombre", "Categoría", "Stock", "Precio Venta", "Valor"]],
        body: inventarioLista.map((p) => [
          p.codigo || "-",
          p.nombre || "-",
          p.categoria || "-",
          p.stock || 0,
          formatCurrency(p.precioVenta || 0),
          formatCurrency(safeNumber(p.stock) * safeNumber(p.precioVenta)),
        ]),
        styles: { fontSize: 7.5, cellPadding: 2.5 },
        headStyles: { fillColor: [249, 115, 22], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [255, 247, 237] },
        columnStyles: {
          3: { halign: "center" },
          4: { halign: "right" },
          5: { halign: "right", fontStyle: "bold" },
        },
        foot: [["", "TOTALES", "", totalStock, "", formatCurrency(valorTotal)]],
        footStyles: { fillColor: [154, 52, 18], textColor: [255, 255, 255], fontStyle: "bold" },
      })
    }

    if (activeTab === "entregas") {
      autoTable(doc, {
        startY: sy,
        head: [["Estado", "Cantidad", "% del Total"]],
        body: (() => {
          const total =
            entregasPorEstado.Pendiente +
            entregasPorEstado.Entregada +
            entregasPorEstado.Cancelada

          return [
            [
              "Pendiente",
              entregasPorEstado.Pendiente,
              total > 0
                ? `${((entregasPorEstado.Pendiente / total) * 100).toFixed(1)}%`
                : "-",
            ],
            [
              "Entregada",
              entregasPorEstado.Entregada,
              total > 0
                ? `${((entregasPorEstado.Entregada / total) * 100).toFixed(1)}%`
                : "-",
            ],
            [
              "Cancelada",
              entregasPorEstado.Cancelada,
              total > 0
                ? `${((entregasPorEstado.Cancelada / total) * 100).toFixed(1)}%`
                : "-",
            ],
          ]
        })(),
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [240, 253, 244] },
        columnStyles: { 1: { halign: "center", fontStyle: "bold" }, 2: { halign: "right" } },
        tableWidth: 100,
      })

      const y2 = ((doc as any).lastAutoTable?.finalY || sy + 30) + 10
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.text("Detalle de Entregas", 14, y2 - 4)

      autoTable(doc, {
        startY: y2,
        head: [["Consecutivo", "Cliente", "Distribuidor", "Total", "Estado", "Fecha Entrega", "Hora"]],
        body: entregas.map((e) => [
          e.consecutivo || "-",
          e.clienteNombre || "-",
          e.distribuidorNombre || "-",
          formatCurrency(e.total || 0),
          e.estado || "-",
          e.estado === "Entregada" ? e.fechaEntrega || "-" : "-",
          e.estado === "Entregada" ? e.horaEntrega || "-" : "-",
        ]),
        styles: { fontSize: 7.5, cellPadding: 2.5 },
        headStyles: { fillColor: ACCENT_RED, textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [255, 241, 242] },
        columnStyles: {
          3: { halign: "right", fontStyle: "bold" },
          4: { halign: "center" },
          5: { halign: "center" },
          6: { halign: "center" },
        },
      })
    }

    if (activeTab === "comparativa") {
      const variacion =
        comparativaAnterior > 0
          ? (((comparativaVentas - comparativaAnterior) / comparativaAnterior) * 100).toFixed(2)
          : "N/A"

      const diff = comparativaVentas - comparativaAnterior

      autoTable(doc, {
        startY: sy,
        head: [["Período", "Ventas", "Variación Absoluta", "Variación %"]],
        body: [
          ["Período Anterior", formatCurrency(comparativaAnterior), "—", "—"],
          ["Período Actual", formatCurrency(comparativaVentas), formatCurrency(diff), `${variacion}%`],
        ],
        styles: { fontSize: 11, cellPadding: 5 },
        headStyles: { fillColor: ACCENT2, textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [239, 246, 255] },
        columnStyles: {
          1: { halign: "right", fontStyle: "bold" },
          2: { halign: "right" },
          3: { halign: "right" },
        },
      })
    }

    doc.setFontSize(8)
    doc.setTextColor(160, 160, 160)
    doc.text("Sistema de Reportes — Exportación PDF", pw / 2, ph - 8, {
      align: "center",
    })

    doc.save(`${title.toLowerCase().replace(/\s+/g, "-")}.pdf`)
  }, [
    activeTab,
    dateRange,
    ventasMes,
    comprasMes,
    gananciasMes,
    inventarioTotal,
    entregasPendientes,
    clientesTotales,
    ventasPorVendedor,
    ventasData,
    comprasPorProveedor,
    totalGanancias,
    margenPromedio,
    gastosDetalleData,
    gastosData,
    clientesData,
    productosTable,
    categoriasData,
    inventarioLista,
    inventarioBajoStock,
    entregasPorEstado,
    entregas,
    comparativaVentas,
    comparativaAnterior,
  ])

  const exportCSV = useCallback(() => {
    const rows: (string | number)[][] = []
    const fileName = `reporte-${activeTab}.csv`

    if (activeTab === "dashboard") {
      rows.push(["Métrica", "Valor"])
      rows.push(
        ["Ventas", ventasMes],
        ["Compras", comprasMes],
        ["Ganancias", gananciasMes],
        ["Inventario (items)", inventarioTotal],
        ["Entregas Pendientes", entregasPendientes],
        ["Clientes", clientesTotales]
      )
    }

    if (activeTab === "ventas") {
      rows.push(["Factura", "Cliente", "Vendedor", "Monto", "Fecha"])
      ventasData.forEach((v) =>
        rows.push([
          v.noFactura || "",
          v.nombreCliente || "",
          v.vendedor || "",
          safeNumber(v.vrFactura || v.total),
          formatDate(v.fecha),
        ])
      )
    }

    if (activeTab === "compras") {
      rows.push(["Proveedor", "Total"])
      comprasPorProveedor.forEach((r) => rows.push([r.name, r.value]))
    }

    if (activeTab === "ganancias") {
      rows.push(["Indicador", "Valor"])
      rows.push(
        ["Total Ventas", ventasMes],
        ["Total Compras", comprasMes],
        ["Ganancias", totalGanancias],
        ["Margen %", margenPromedio.toFixed(2)]
      )
    }

    if (activeTab === "gastos") {
      rows.push(["Comprobante", "Nombre", "Categoría", "Proveedor", "Valor", "Fecha"])
      gastosData.forEach((g) =>
        rows.push([
          g.numeroComprobante || "",
          g.nombre || "",
          g.categoria || "",
          g.proveedor || "",
          safeNumber(g.valor),
          formatDate(g.fecha),
        ])
      )
    }

    if (activeTab === "clientes") {
      rows.push(["Nombre", "Teléfono", "Población"])
      clientesData.forEach((c) =>
        rows.push([c.nombre || "", c.telefono || "", c.poblacion || ""])
      )
    }

    if (activeTab === "productos") {
      rows.push(["Producto", "Código", "Cantidad", "Ingresos"])
      productosTable.forEach((p) =>
        rows.push([p.nombre, p.codigo, p.cantidad, p.total])
      )
    }

    if (activeTab === "categorias") {
      rows.push(["Categoría", "Stock"])
      categoriasData.forEach((c) => rows.push([c.name, c.value]))
    }

    if (activeTab === "inventario") {
      rows.push(["Código", "Nombre", "Categoría", "Stock", "Mínimo", "Precio Venta"])
      inventarioLista.forEach((p) =>
        rows.push([
          p.codigo || "",
          p.nombre || "",
          p.categoria || "",
          safeNumber(p.stock),
          safeNumber(p.stockMinimo || 5),
          safeNumber(p.precioVenta),
        ])
      )
    }

    if (activeTab === "entregas") {
      rows.push([
        "Consecutivo",
        "Cliente",
        "Distribuidor",
        "Total",
        "Estado",
        "Fecha Entrega",
        "Hora Entrega",
      ])
      entregas.forEach((e) =>
        rows.push([
          e.consecutivo || "",
          e.clienteNombre || "",
          e.distribuidorNombre || "",
          safeNumber(e.total),
          e.estado || "",
          e.estado === "Entregada" ? e.fechaEntrega || "" : "",
          e.estado === "Entregada" ? e.horaEntrega || "" : "",
        ])
      )
    }

    if (activeTab === "comparativa") {
      rows.push(["Período", "Ventas"])
      rows.push(
        ["Período Anterior", comparativaAnterior],
        ["Período Actual", comparativaVentas]
      )
    }

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n")

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [
    activeTab,
    ventasMes,
    comprasMes,
    gananciasMes,
    inventarioTotal,
    entregasPendientes,
    clientesTotales,
    ventasData,
    comprasPorProveedor,
    totalGanancias,
    margenPromedio,
    gastosData,
    clientesData,
    productosTable,
    categoriasData,
    inventarioLista,
    entregas,
    comparativaAnterior,
    comparativaVentas,
  ])

  const handleExport = (format: "csv" | "pdf") => {
    try {
      if (format === "csv") exportCSV()
      else exportPDF()

      toast({
        title: "Exportado",
        description: `Reporte exportado como ${format.toUpperCase()}.`,
      })
    } catch (err) {
      console.error("[Reportes] Export error:", err)
      toast({
        title: "Error al exportar",
        description: "Intenta de nuevo.",
        variant: "destructive",
      })
    }
  }

  const EmptyState = ({ message }: { message: string }) => (
    <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
      <BarChart3 className="h-10 w-10 opacity-30" />
      <p className="text-sm">{message}</p>
    </div>
  )

  const KPICard = ({
    title,
    value,
    icon: Icon,
    valueClass = "",
  }: {
    title: string
    value: string | number
    icon: React.ElementType
    valueClass?: string
  }) => (
    <Card>
      <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold tracking-tight ${valueClass}`}>
          {value}
        </div>
      </CardContent>
    </Card>
  )

  return (
    <ProtectedRoute requiredRole="Administrador">
      <div className="space-y-6 pb-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">
              Reportes Avanzados
            </h1>
            <p className="text-muted-foreground text-sm text-pretty">
              Análisis detallado de ventas, compras, gastos, inventario, entregas y más
            </p>
          </div>
          <div className="flex items-center gap-2">
            {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport("csv")}
              disabled={loading}
            >
              <Download className="h-4 w-4 mr-1.5" />
              CSV
            </Button>
            <Button size="sm" onClick={() => handleExport("pdf")} disabled={loading}>
              <Download className="h-4 w-4 mr-1.5" />
              PDF
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Rango de Fechas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 space-y-1">
                <Label htmlFor="start-date" className="text-xs text-muted-foreground">
                  Fecha inicio
                </Label>
                <Input
                  id="start-date"
                  type="date"
                  value={dateRange.start.toISOString().split("T")[0]}
                  onChange={(e) => handleDateChange("start", e.target.value)}
                />
              </div>
              <div className="flex-1 space-y-1">
                <Label htmlFor="end-date" className="text-xs text-muted-foreground">
                  Fecha fin
                </Label>
                <Input
                  id="end-date"
                  type="date"
                  value={dateRange.end.toISOString().split("T")[0]}
                  onChange={(e) => handleDateChange("end", e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap h-auto gap-1 bg-muted p-1">
            <TabsTrigger value="dashboard" className="flex items-center gap-1 text-xs sm:text-sm">
              <BarChart3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
              <span className="sm:hidden">KPIs</span>
            </TabsTrigger>
            <TabsTrigger value="ventas" className="flex items-center gap-1 text-xs sm:text-sm">
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Ventas</span>
            </TabsTrigger>
            <TabsTrigger value="compras" className="flex items-center gap-1 text-xs sm:text-sm">
              <Package className="h-3.5 w-3.5" />
              <span>Compras</span>
            </TabsTrigger>
            <TabsTrigger value="ganancias" className="flex items-center gap-1 text-xs sm:text-sm">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Ganancias</span>
            </TabsTrigger>
            <TabsTrigger value="gastos" className="flex items-center gap-1 text-xs sm:text-sm">
              <Receipt className="h-3.5 w-3.5" />
              <span>Gastos</span>
            </TabsTrigger>
            <TabsTrigger value="clientes" className="flex items-center gap-1 text-xs sm:text-sm">
              <Users className="h-3.5 w-3.5" />
              <span>Clientes</span>
            </TabsTrigger>
            <TabsTrigger value="productos" className="flex items-center gap-1 text-xs sm:text-sm">
              <DollarSign className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Top Productos</span>
              <span className="sm:hidden">Prod.</span>
            </TabsTrigger>
            <TabsTrigger value="categorias" className="flex items-center gap-1 text-xs sm:text-sm">
              <PieChartIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Categorías</span>
              <span className="sm:hidden">Cat.</span>
            </TabsTrigger>
            <TabsTrigger value="inventario" className="flex items-center gap-1 text-xs sm:text-sm">
              <Package className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Inventario</span>
              <span className="sm:hidden">Inv.</span>
            </TabsTrigger>
            <TabsTrigger value="entregas" className="flex items-center gap-1 text-xs sm:text-sm">
              <Truck className="h-3.5 w-3.5" />
              <span>Entregas</span>
            </TabsTrigger>
            <TabsTrigger value="comparativa" className="flex items-center gap-1 text-xs sm:text-sm">
              <BarChart3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Comparativa</span>
              <span className="sm:hidden">Comp.</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <KPICard title="Ventas del período" value={formatCurrency(ventasMes)} icon={ShoppingCart} />
              <KPICard title="Compras del período" value={formatCurrency(comprasMes)} icon={Package} />
              <KPICard
                title="Ganancias netas"
                value={formatCurrency(gananciasMes)}
                icon={TrendingUp}
                valueClass={gananciasMes >= 0 ? "text-green-600" : "text-red-600"}
              />
              <KPICard title="Productos en inventario" value={inventarioTotal} icon={Package} />
              <KPICard title="Entregas pendientes" value={entregasPendientes} icon={Truck} valueClass="text-orange-600" />
              <KPICard title="Clientes registrados" value={clientesTotales} icon={Users} />
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Resumen Financiero del Período</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart
                    data={[
                      { name: "Ventas", value: ventasMes },
                      { name: "Compras", value: comprasMes },
                      { name: "Ganancias", value: gananciasMes },
                    ]}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {["#3b82f6", "#ef4444", "#10b981"].map((color, i) => (
                        <Cell key={i} fill={color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ventas" className="space-y-4 pt-4">
            {ventasChartData.length > 0 ? (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Ventas por Vendedor</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={ventasChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" angle={-30} textAnchor="end" height={70} />
                        <YAxis tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                        <Bar dataKey="value" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Ranking de Vendedores</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Vendedor</TableHead>
                          <TableHead className="text-right">Facturas</TableHead>
                          <TableHead className="text-right">Monto Total</TableHead>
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
                            <TableCell className="text-right text-muted-foreground hidden sm:table-cell">
                              {formatCurrency(item.cantidad > 0 ? item.monto / item.cantidad : 0)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                {ventasData.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Detalle de Facturas</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Factura</TableHead>
                            <TableHead>Cliente</TableHead>
                            <TableHead className="hidden sm:table-cell">Vendedor</TableHead>
                            <TableHead className="text-right">Monto</TableHead>
                            <TableHead className="hidden md:table-cell">Fecha</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {ventasData.map((venta) => (
                            <TableRow key={venta.id}>
                              <TableCell className="font-mono text-xs">{venta.noFactura || "-"}</TableCell>
                              <TableCell>{venta.nombreCliente || "-"}</TableCell>
                              <TableCell className="hidden sm:table-cell text-muted-foreground">
                                {venta.vendedor || "Sin asignar"}
                              </TableCell>
                              <TableCell className="text-right font-semibold">
                                {formatCurrency(venta.vrFactura || venta.total || 0)}
                              </TableCell>
                              <TableCell className="hidden md:table-cell text-muted-foreground text-sm">
                                {formatDate(venta.fecha)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                )}
              </>
            ) : (
              <EmptyState message="No hay ventas registradas en el período seleccionado." />
            )}
          </TabsContent>

          <TabsContent value="compras" className="space-y-4 pt-4">
            {comprasFiltradas.length > 0 ? (
              <>
                <div className="grid md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Compras por Estado</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                          <Pie
                            data={comprasPorEstado}
                            cx="50%"
                            cy="50%"
                            outerRadius={100}
                            dataKey="value"
                            label={({ name, value }) => `${name}: ${value}`}
                            labelLine={false}
                          >
                            {comprasPorEstado.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Top Proveedores por Monto</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={comprasPorProveedor}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" angle={-30} textAnchor="end" height={70} />
                          <YAxis tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                          <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                          <Bar dataKey="value" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Detalle de Compras</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>N° Compra</TableHead>
                          <TableHead>Proveedor</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead className="hidden md:table-cell">Fecha</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {comprasFiltradas.map((compra) => (
                          <TableRow key={compra.id}>
                            <TableCell className="font-mono text-xs">{compra.noCompra || "-"}</TableCell>
                            <TableCell>{compra.proveedor || "-"}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  compra.estado === "Recibida"
                                    ? "default"
                                    : compra.estado === "Cancelada"
                                    ? "destructive"
                                    : "secondary"
                                }
                              >
                                {compra.estado || "Pendiente"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-semibold">
                              {formatCurrency(compra.totalCompra || 0)}
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-muted-foreground text-sm">
                              {formatDate(compra.fecha)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay compras registradas en el período seleccionado." />
            )}
          </TabsContent>

          <TabsContent value="ganancias" className="space-y-4 pt-4">
            {gananciasData.length > 0 ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <KPICard title="Total Ventas" value={formatCurrency(ventasMes)} icon={ShoppingCart} />
                  <KPICard title="Total Costos" value={formatCurrency(comprasMes)} icon={TrendingDown} valueClass="text-red-600" />
                  <KPICard
                    title="Ganancias Netas"
                    value={formatCurrency(totalGanancias)}
                    icon={DollarSign}
                    valueClass={totalGanancias >= 0 ? "text-green-600" : "text-red-600"}
                  />
                  <KPICard
                    title="Margen de Ganancia"
                    value={`${margenPromedio.toFixed(1)}%`}
                    icon={TrendingUp}
                    valueClass={margenPromedio >= 0 ? "text-green-600" : "text-red-600"}
                  />
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Análisis Financiero</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={gananciasData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          {["#3b82f6", "#ef4444", "#10b981"].map((color, i) => (
                            <Cell key={i} fill={color} />
                          ))}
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

          <TabsContent value="gastos" className="space-y-4 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <KPICard
                title="Total Gastos"
                value={formatCurrency(totalGastos)}
                icon={TrendingDown}
                valueClass="text-red-600"
              />
              <KPICard title="Categorías / Orígenes" value={gastosDetalleData.length} icon={Receipt} />
              <KPICard
                title="Promedio"
                value={gastosDetalleData.length > 0 ? formatCurrency(totalGastos / gastosDetalleData.length) : "$0"}
                icon={DollarSign}
              />
            </div>

            {gastosFiltrados.length > 0 ? (
              <>
                <div className="grid md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Distribución de Gastos</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                          <Pie
                            data={gastosDetalleData}
                            cx="50%"
                            cy="50%"
                            outerRadius={100}
                            dataKey="value"
                            label={({ name, percent }) =>
                              `${String(name).slice(0, 12)}: ${((percent || 0) * 100).toFixed(0)}%`
                            }
                            labelLine={false}
                          >
                            {gastosDetalleData.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Monto por Categoría / Proveedor</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={gastosDetalleData.slice(0, 8)} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis type="number" tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                          <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                          <Bar dataKey="value" fill="#ef4444" radius={[0, 6, 6, 0]}>
                            {gastosDetalleData.slice(0, 8).map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Detalle de Gastos</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Comprobante</TableHead>
                          <TableHead>Nombre</TableHead>
                          <TableHead className="hidden sm:table-cell">Categoría</TableHead>
                          <TableHead className="hidden md:table-cell">Proveedor</TableHead>
                          <TableHead className="text-right">Valor</TableHead>
                          <TableHead className="hidden lg:table-cell">Fecha</TableHead>
                          <TableHead>Estado</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {gastosFiltrados.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="font-mono text-xs">
                              {item.numeroComprobante || "-"}
                            </TableCell>
                            <TableCell className="font-medium">{item.nombre || "-"}</TableCell>
                            <TableCell className="hidden sm:table-cell">{item.categoria || "-"}</TableCell>
                            <TableCell className="hidden md:table-cell text-muted-foreground">
                              {item.proveedor || "-"}
                            </TableCell>
                            <TableCell className="text-right font-semibold">
                              {formatCurrency(item.valor || 0)}
                            </TableCell>
                            <TableCell className="hidden lg:table-cell text-muted-foreground text-sm">
                              {formatDate(item.fecha)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  item.estadoPago === "Pagado"
                                    ? "default"
                                    : item.estadoPago === "Parcial"
                                    ? "secondary"
                                    : "destructive"
                                }
                              >
                                {item.estadoPago || "Pendiente"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay gastos registrados en el período seleccionado." />
            )}
          </TabsContent>

          <TabsContent value="clientes" className="space-y-4 pt-4">
            <KPICard title="Total Clientes Registrados" value={clientesData.length} icon={Users} />

            {clientesData.length > 0 ? (
              <>
                {clientesPorCiudad.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Clientes por Población</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={clientesPorCiudad}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" angle={-30} textAnchor="end" height={70} />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="value" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Directorio de Clientes</CardTitle>
                  </CardHeader>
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
                        {clientesData.map((cliente) => (
                          <TableRow key={cliente.id}>
                            <TableCell className="font-medium">{cliente.nombre || "-"}</TableCell>
                            <TableCell className="hidden sm:table-cell text-muted-foreground text-sm">
                              {cliente.telefono || "-"}
                            </TableCell>
                            <TableCell>{cliente.poblacion || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay clientes registrados." />
            )}
          </TabsContent>

          <TabsContent value="productos" className="space-y-4 pt-4">
            {productosVendidos.length > 0 ? (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Top 10 Productos más Vendidos (por cantidad)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={productosVendidos} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" allowDecimals={false} />
                        <YAxis dataKey="name" type="category" width={180} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#ec4899" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Detalle de Productos Vendidos</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Producto</TableHead>
                          <TableHead className="hidden sm:table-cell">Código</TableHead>
                          <TableHead className="text-right">Cantidad</TableHead>
                          <TableHead className="text-right">Ingresos</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {productosTable.map((prod, i) => (
                          <TableRow key={i}>
                            <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                            <TableCell className="font-medium">{prod.nombre}</TableCell>
                            <TableCell className="hidden sm:table-cell font-mono text-xs text-muted-foreground">
                              {prod.codigo}
                            </TableCell>
                            <TableCell className="text-right">{prod.cantidad}</TableCell>
                            <TableCell className="text-right font-semibold">
                              {formatCurrency(prod.total)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay ventas con detalle de productos en el período seleccionado." />
            )}
          </TabsContent>

          <TabsContent value="categorias" className="space-y-4 pt-4">
            {categoriasData.length > 0 ? (
              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Distribución de Stock por Categoría</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={categoriasData}
                          cx="50%"
                          cy="50%"
                          outerRadius={110}
                          dataKey="value"
                          label={({ name, percent }) =>
                            `${String(name).slice(0, 12)}: ${((percent || 0) * 100).toFixed(0)}%`
                          }
                          labelLine={false}
                        >
                          {categoriasData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Stock por Categoría</CardTitle>
                  </CardHeader>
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
                        {categoriasData.map((cat, i) => {
                          const total = categoriasData.reduce((s, c) => s + c.value, 0)
                          return (
                            <TableRow key={i}>
                              <TableCell className="flex items-center gap-2">
                                <span
                                  className="w-3 h-3 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                                />
                                {cat.name}
                              </TableCell>
                              <TableCell className="text-right font-semibold">{cat.value}</TableCell>
                              <TableCell className="text-right text-muted-foreground hidden sm:table-cell">
                                {total > 0 ? `${((cat.value / total) * 100).toFixed(1)}%` : "-"}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <EmptyState message="No hay productos en inventario para analizar categorías." />
            )}
          </TabsContent>

          <TabsContent value="inventario" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KPICard title="Productos Totales" value={inventarioLista.length} icon={Package} />
              <KPICard title="Con Bajo Stock" value={inventarioBajoStock.length} icon={AlertTriangle} valueClass="text-red-600" />
              <KPICard
                title="Stock Total"
                value={inventarioLista.reduce((s, p) => s + safeNumber(p.stock), 0).toLocaleString("es-CO")}
                icon={Package}
              />
              <KPICard
                title="Valor en Inventario"
                value={formatCurrency(
                  inventarioLista.reduce(
                    (s, p) => s + safeNumber(p.stock) * safeNumber(p.precioVenta),
                    0
                  )
                )}
                icon={DollarSign}
              />
            </div>

            {inventarioLista.length > 0 && (
              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Stock por Categoría</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={Object.entries(
                          inventarioLista.reduce<Record<string, number>>((acc, p) => {
                            const cat = p.categoria || "Sin categoría"
                            acc[cat] = (acc[cat] || 0) + safeNumber(p.stock)
                            return acc
                          }, {})
                        )
                          .map(([name, value]) => ({ name, value }))
                          .sort((a, b) => b.value - a.value)
                          .slice(0, 8)}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" angle={-25} textAnchor="end" height={65} tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#f97316" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Estado del Stock</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {(() => {
                      const normal = inventarioLista.filter(
                        (p) => safeNumber(p.stock) > safeNumber(p.stockMinimo || 5)
                      ).length
                      const bajo = inventarioBajoStock.length
                      const sinStock = inventarioLista.filter(
                        (p) => safeNumber(p.stock) === 0
                      ).length

                      const statusData = [
                        { name: "Stock Normal", value: normal },
                        { name: "Bajo Stock", value: Math.max(0, bajo - sinStock) },
                        { name: "Sin Stock", value: sinStock },
                      ].filter((d) => d.value > 0)

                      return (
                        <ResponsiveContainer width="100%" height={260}>
                          <PieChart>
                            <Pie
                              data={statusData}
                              cx="50%"
                              cy="50%"
                              outerRadius={100}
                              dataKey="value"
                              label={({ name, value }) => `${name}: ${value}`}
                              labelLine={false}
                            >
                              <Cell fill="#10b981" />
                              <Cell fill="#f59e0b" />
                              <Cell fill="#ef4444" />
                            </Pie>
                            <Tooltip />
                            <Legend />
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
                    <AlertTriangle className="h-4 w-4" />
                    Productos con Bajo Stock ({inventarioBajoStock.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código</TableHead>
                        <TableHead>Nombre</TableHead>
                        <TableHead className="hidden sm:table-cell">Categoría</TableHead>
                        <TableHead className="text-right">Stock</TableHead>
                        <TableHead className="text-right">Mínimo</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventarioBajoStock.map((prod) => (
                        <TableRow key={prod.id} className="bg-amber-50/30">
                          <TableCell className="font-mono text-xs">{prod.codigo || "-"}</TableCell>
                          <TableCell className="font-medium">{prod.nombre || "-"}</TableCell>
                          <TableCell className="hidden sm:table-cell text-muted-foreground">
                            {prod.categoria || "-"}
                          </TableCell>
                          <TableCell className="text-right text-red-600 font-bold">
                            {prod.stock || 0}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {prod.stockMinimo || 5}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            {inventarioLista.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Inventario Completo</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código</TableHead>
                        <TableHead>Nombre</TableHead>
                        <TableHead className="hidden sm:table-cell">Categoría</TableHead>
                        <TableHead className="text-right">Stock</TableHead>
                        <TableHead className="text-right hidden md:table-cell">Precio Venta</TableHead>
                        <TableHead className="text-right hidden lg:table-cell">Valor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventarioLista.map((prod) => (
                        <TableRow key={prod.id}>
                          <TableCell className="font-mono text-xs">{prod.codigo || "-"}</TableCell>
                          <TableCell className="font-medium">{prod.nombre || "-"}</TableCell>
                          <TableCell className="hidden sm:table-cell text-muted-foreground">
                            {prod.categoria || "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <span
                              className={
                                safeNumber(prod.stock) <= safeNumber(prod.stockMinimo || 5)
                                  ? "text-red-600 font-semibold"
                                  : ""
                              }
                            >
                              {prod.stock || 0}
                            </span>
                          </TableCell>
                          <TableCell className="text-right hidden md:table-cell">
                            {formatCurrency(prod.precioVenta || 0)}
                          </TableCell>
                          <TableCell className="text-right hidden lg:table-cell text-muted-foreground">
                            {formatCurrency(safeNumber(prod.stock) * safeNumber(prod.precioVenta))}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="entregas" className="space-y-4 pt-4">
            <div className="grid grid-cols-3 gap-4">
              <KPICard title="Pendientes" value={entregasPorEstado.Pendiente} icon={Truck} valueClass="text-orange-600" />
              <KPICard title="Entregadas" value={entregasPorEstado.Entregada} icon={Truck} valueClass="text-green-600" />
              <KPICard title="Canceladas" value={entregasPorEstado.Cancelada} icon={Truck} valueClass="text-red-600" />
            </div>

            {entregas.length > 0 ? (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Distribución por Estado</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={[
                            { name: "Pendiente", value: entregasPorEstado.Pendiente },
                            { name: "Entregada", value: entregasPorEstado.Entregada },
                            { name: "Cancelada", value: entregasPorEstado.Cancelada },
                          ].filter((d) => d.value > 0)}
                          cx="50%"
                          cy="50%"
                          outerRadius={90}
                          dataKey="value"
                          label={({ name, value }) => `${name}: ${value}`}
                          labelLine={false}
                        >
                          <Cell fill="#f59e0b" />
                          <Cell fill="#10b981" />
                          <Cell fill="#ef4444" />
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Detalle de Entregas</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Consecutivo</TableHead>
                          <TableHead>Cliente</TableHead>
                          <TableHead className="hidden sm:table-cell">Distribuidor</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead className="hidden md:table-cell">Fecha Entrega</TableHead>
                          <TableHead className="hidden lg:table-cell">Hora</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {entregas.map((entrega) => (
                          <TableRow key={entrega.id}>
                            <TableCell className="font-mono text-xs">{entrega.consecutivo || "-"}</TableCell>
                            <TableCell>{entrega.clienteNombre || "-"}</TableCell>
                            <TableCell className="hidden sm:table-cell text-muted-foreground">
                              {entrega.distribuidorNombre || "-"}
                            </TableCell>
                            <TableCell className="text-right">{formatCurrency(entrega.total || 0)}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  entrega.estado === "Entregada"
                                    ? "default"
                                    : entrega.estado === "Cancelada"
                                    ? "destructive"
                                    : "secondary"
                                }
                              >
                                {entrega.estado}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-muted-foreground text-sm">
                              {entrega.estado === "Entregada" ? entrega.fechaEntrega || "-" : "-"}
                            </TableCell>
                            <TableCell className="hidden lg:table-cell text-muted-foreground text-sm">
                              {entrega.estado === "Entregada" ? entrega.horaEntrega || "-" : "-"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            ) : (
              <EmptyState message="No hay entregas registradas." />
            )}
          </TabsContent>

          <TabsContent value="comparativa" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <KPICard title="Período Anterior" value={formatCurrency(comparativaAnterior)} icon={TrendingDown} />
              <KPICard title="Período Actual" value={formatCurrency(comparativaVentas)} icon={TrendingUp} />
              <KPICard
                title="Variación"
                value={
                  comparativaAnterior > 0
                    ? `${(((comparativaVentas - comparativaAnterior) / comparativaAnterior) * 100).toFixed(1)}%`
                    : "N/A"
                }
                icon={BarChart3}
                valueClass={comparativaVentas >= comparativaAnterior ? "text-green-600" : "text-red-600"}
              />
            </div>

            {comparativaData.length > 0 ? (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Comparativa de Ventas</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={comparativaData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          <Cell fill="#94a3b8" />
                          <Cell fill="#3b82f6" />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Resumen Comparativo</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Período</TableHead>
                          <TableHead className="text-right">Ventas</TableHead>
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
                          <TableCell
                            className={`text-right font-semibold hidden sm:table-cell ${
                              comparativaVentas >= comparativaAnterior ? "text-green-600" : "text-red-600"
                            }`}
                          >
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
        </Tabs>
      </div>
    </ProtectedRoute>
  )
}