"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { useState, useCallback, useEffect, useMemo, useRef } from "react"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Calculator,
  FileText,
  Search,
  Loader2,
  User,
  Calendar,
  MapPin,
  Building2,
  DollarSign,
  RotateCcw,
  CreditCard,
  TrendingUp,
  Package,
  ChevronDown,
  ChevronRight,
  FileDown,
  FileSpreadsheet,
  ChevronLeft,
  Percent,
  Eye,
  X,
} from "lucide-react"
import { getBackend, nowISO, selectAll } from "@/lib/backend"
import { generateFacturaPdfBlob } from "@/lib/factura-pdf"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import * as XLSX from "xlsx"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface ProductoFactura {
  nombre?: string
  codigo?: string
  cantidad: number
  precioUnitario?: number
  descuentoPorcentaje?: number
  descuentoBruto?: number
  total?: number
}

interface Factura {
  id: string
  noFactura: string
  fecha: string
  nombreCliente: string
  razonSocial: string
  poblacion: string
  direccion: string
  vrFactura: number
  total: number
  vendedor: string
  anulada: boolean
  clienteId: string
  ventaId: string
  telefono: string
  productos: ProductoFactura[]
  subtotal: number
  descuentoTotal: number
  iva: number
  ivaAplicable: boolean
  condicionPago: string
  metodoPago: string
  devolucionEstado: string
  vrDevolucion: number
  totalDevuelto: number
  abono: number
  noAfectaInventario: boolean
}

interface GrupoLiquidacion {
  vendedor: string
  facturas: Factura[]
  totalVrFactura: number
  totalDevoluciones: number
  totalAbonos: number
  totalNeto: number
}

interface ComisionRow {
  vendedor: string
  noFactura: string
  fecha: string
  codigo: string
  nombre: string
  cantidad: number
  vrCosto: number
  totalCosto: number
  vrVenta: number
  totalVenta: number
  pctComision: number
  comision: number
  utilidad: number
  precioTier: string
}

const currencyFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
})
const formatCurrency = (value: number) => currencyFormatter.format(value)

const ITEMS_PER_PAGE = 10

function toColombiaDate(isoDate: string): string {
  if (!isoDate || isoDate === "sin-fecha") return isoDate
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate
  const date = new Date(isoDate)
  if (isNaN(date.getTime())) return isoDate.split("T")[0] || isoDate
  const formatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  const parts = formatter.formatToParts(date)
  const year = parts.find((p) => p.type === "year")!.value
  const month = parts.find((p) => p.type === "month")!.value
  const day = parts.find((p) => p.type === "day")!.value
  return `${year}-${month}-${day}`
}

function formatColombiaDate(fecha: string): string {
  if (!fecha) return "—"
  const d = new Date(fecha + "T12:00:00-05:00")
  if (isNaN(d.getTime())) return fecha
  return d.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota",
  })
}

const TABS = [
  { key: "relacion-facturas", label: "Relación Facturas", icon: FileText },
  { key: "comisiones", label: "Comisiones", icon: Percent },
]

export default function LiquidacionesPage() {
  const { user } = useAuth()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState("relacion-facturas")
  const [searchText, setSearchText] = useState("")
  const [filterVendedor, setFilterVendedor] = useState("todos")
  const [filterDesde, setFilterDesde] = useState("")
  const [filterHasta, setFilterHasta] = useState("")
  const [vendedoresLista, setVendedoresLista] = useState<string[]>([])
  const [gastosViajeInput, setGastosViajeInput] = useState<Record<string, string>>({})
  const [descuentoSaludInput, setDescuentoSaludInput] = useState<Record<string, string>>({})
  const [descuentoVendedorInput, setDescuentoVendedorInput] = useState<Record<string, string>>({})
  const [efectivoRecibidoInput, setEfectivoRecibidoInput] = useState<Record<string, string>>({})
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [abonosEdit, setAbonosEdit] = useState<Record<string, string>>({})
  const debounceAbono = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const [currentPage, setCurrentPage] = useState(1)
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null)
  const [productosCostos, setProductosCostos] = useState<Record<string, number>>({})
  const [productosPrecios, setProductosPrecios] = useState<Record<string, { base: number; p1: number; p2: number; p3: number; p4: number }>>({})
  const [productosPorcentajes, setProductosPorcentajes] = useState<Record<string, number>>({})
  const [ventasEntregadas, setVentasEntregadas] = useState<Set<string>>(new Set())
  const [comFilterVendedor, setComFilterVendedor] = useState("todos")
  const [comFilterDesde, setComFilterDesde] = useState("")
  const [comFilterHasta, setComFilterHasta] = useState("")
  const [comExporting, setComExporting] = useState<"pdf" | "xlsx" | null>(null)
  const [comExpandedVendedores, setComExpandedVendedores] = useState<Set<string>>(new Set())
  const [comPagePorVendedor, setComPagePorVendedor] = useState<Record<string, number>>({})
  const COM_ITEMS_PER_PAGE = 20
  const toggleComVendedor = (v: string) => {
    setComExpandedVendedores((prev) => {
      const next = new Set(prev)
      if (next.has(v)) next.delete(v); else next.add(v)
      return next
    })
  }
  const [previewFactura, setPreviewFactura] = useState<Factura | null>(null)
  const [previewFacturaUrl, setPreviewFacturaUrl] = useState("")
  const [previewFacturaLoading, setPreviewFacturaLoading] = useState(false)

  // ── Persistencia de Gastos Viaje y Desc. Salud ──
  const gastosViajeRef = useRef(gastosViajeInput)
  gastosViajeRef.current = gastosViajeInput
  const descuentoSaludRef = useRef(descuentoSaludInput)
  descuentoSaludRef.current = descuentoSaludInput
  const descuentoVendedorRef = useRef(descuentoVendedorInput)
  descuentoVendedorRef.current = descuentoVendedorInput
  const efectivoRecibidoRef = useRef(efectivoRecibidoInput)
  efectivoRecibidoRef.current = efectivoRecibidoInput
  const debounceSave = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const saveGastosConfig = useCallback(async (vendedor: string, fecha: string, gastosViaje: number, descuentoSalud: number, descuentoVendedor: number, efectivoRecibido: number) => {
    try {
      const backend = getBackend()
      const { error } = await backend.database.rpc("upsert_liquidaciones_gastos", {
        p_vendedor: vendedor,
        p_fecha: fecha,
        p_gastos_viaje: gastosViaje,
        p_descuento_salud: descuentoSalud,
        p_descuento_vendedor: descuentoVendedor,
        p_efectivo_recibido: efectivoRecibido,
      })
      if (error) {
        const errObj = error as any
        toast({ title: "Error al guardar", description: errObj.message || "Error guardando gastos", variant: "destructive" })
      }
    } catch (err) {
      toast({ title: "Error al guardar", description: "No se pudieron guardar los gastos", variant: "destructive" })
    }
  }, [toast])

  const handleAbonoChange = (facturaId: string, value: string) => {
    const cleaned = value.replace(/[^0-9]/g, "")
    setAbonosEdit((prev) => ({ ...prev, [facturaId]: cleaned }))
    if (debounceAbono.current[facturaId]) clearTimeout(debounceAbono.current[facturaId])
    debounceAbono.current[facturaId] = setTimeout(async () => {
      try {
        const backend = getBackend()
        await backend.database.from("facturas").update({ abono: Number(cleaned || "0") }).eq("id", facturaId)
      } catch (err) {
        toast({ title: "Error al guardar abono", description: "No se pudo guardar el abono", variant: "destructive" })
      }
    }, 600)
  }

  const getAbonoValue = (factura: Factura) => Number(abonosEdit[factura.id] ?? (factura.abono ?? 0))

  // vr_factura ahora siempre guarda el total facturado original (bruto);
  // la devolución vive aparte en vrDevolucion/total_devuelto
  const getEffectiveVrFactura = (f: Factura) => f.vrFactura || 0

  const scheduleSave = useCallback((key: string) => {
    if (debounceSave.current[key]) clearTimeout(debounceSave.current[key])
    debounceSave.current[key] = setTimeout(async () => {
      if (!key) return
      const gastosViaje = Number(gastosViajeRef.current[key] || "0")
      const descuentoSalud = Number(descuentoSaludRef.current[key] || "0")
      const descuentoVendedor = Number(descuentoVendedorRef.current[key] || "0")
      const efectivoRecibido = Number(efectivoRecibidoRef.current[key] || "0")
      await saveGastosConfig(key, "general", gastosViaje, descuentoSalud, descuentoVendedor, efectivoRecibido)
    }, 600)
  }, [saveGastosConfig])

  // ── Cargar liquidaciones_gastos (realtime) ──
  const loadGastos = useCallback(async () => {
    const backend = getBackend()
    const { data } = await backend.database.from("liquidaciones_gastos").select().limit(10000000)
    if (data) {
      const gastos: Record<string, string> = {}
      const salud: Record<string, string> = {}
      const descuentoVend: Record<string, string> = {}
      const efectivo: Record<string, string> = {}
      const seenVendedor = new Set<string>()
      const rows = (data as Array<Record<string, unknown>>).sort(
        (a, b) => String(b.fecha || "").localeCompare(String(a.fecha || ""))
      )
      for (const row of rows) {
        const vendedor = (row.vendedor as string) || ""
        if (!vendedor || seenVendedor.has(vendedor)) continue
        seenVendedor.add(vendedor)
        if (row.gastos_viaje) gastos[vendedor] = String(row.gastos_viaje)
        if (row.descuento_salud) salud[vendedor] = String(row.descuento_salud)
        if (row.descuento_vendedor) descuentoVend[vendedor] = String(row.descuento_vendedor)
        if (row.efectivo_recibido) efectivo[vendedor] = String(row.efectivo_recibido)
      }
      return { gastos, salud, descuentoVendedor: descuentoVend, efectivoRecibido: efectivo }
    }
    return { gastos: {} as Record<string, string>, salud: {} as Record<string, string>, descuentoVendedor: {} as Record<string, string>, efectivoRecibido: {} as Record<string, string> }
  }, [])
  const { data: gastosData } = useRealtimeData(loadGastos, ["liquidaciones_gastos"])
  useEffect(() => {
    if (gastosData) {
      setGastosViajeInput(gastosData.gastos)
      setDescuentoSaludInput(gastosData.salud)
      setDescuentoVendedorInput(gastosData.descuentoVendedor)
      setEfectivoRecibidoInput(gastosData.efectivoRecibido)
    }
  }, [gastosData])

  // ── Cargar productos (costos, precios, % comisión) con realtime ──
  const loadProductos = useCallback(async () => {
    const data = await selectAll<Record<string, unknown>>("productos", {
      columns: "codigo, precio_compra, precio_venta, precio_venta_opcion1, precio_venta_opcion2, precio_venta_opcion3, precio_venta_opcion4, porcentaje_comision, nombre"
    })
    if (data) {
      const costos: Record<string, number> = {}
      const precios: Record<string, { base: number; p1: number; p2: number; p3: number; p4: number }> = {}
      const porcentajes: Record<string, number> = {}
      for (const row of data) {
        const codigo = String(row.codigo || "").trim()
        if (!codigo) continue
        costos[codigo] = Number(row.precio_compra || 0)
        precios[codigo] = {
          base: Number(row.precio_venta || 0),
          p1: Number(row.precio_venta_opcion1 || 0),
          p2: Number(row.precio_venta_opcion2 || 0),
          p3: Number(row.precio_venta_opcion3 || 0),
          p4: Number(row.precio_venta_opcion4 || 0),
        }
        porcentajes[codigo] = Number(row.porcentaje_comision || 0)
      }
      return { costos, precios, porcentajes }
    }
    return { costos: {} as Record<string, number>, precios: {} as Record<string, { base: number; p1: number; p2: number; p3: number; p4: number }>, porcentajes: {} as Record<string, number> }
  }, [])
  const { data: productosData } = useRealtimeData(loadProductos, ["productos"])

  // ── Cargar devoluciones para descontar cantidades devueltas en comisiones ──
  const loadDevolucionesCom = useCallback(async () => {
    const data = await selectAll<Record<string, unknown>>("devoluciones", {
      columns: "id, factura_id, productos",
    })
    return data || []
  }, [])
  const { data: devolucionesCom } = useRealtimeData(loadDevolucionesCom, ["devoluciones"])
  useEffect(() => {
    if (productosData) {
      setProductosCostos(productosData.costos)
      setProductosPrecios(productosData.precios)
      setProductosPorcentajes(productosData.porcentajes)
    }
  }, [productosData])

  // ── Cargar entregas (con realtime) para saber qué facturas están entregadas ──
  const loadEntregas = useCallback(async () => {
    const data = await selectAll<Record<string, unknown>>("entregas", { columns: "venta_id, estado" })
    const set = new Set<string>()
    if (data) {
      for (const row of data) {
        if (row.estado === "Entregada" || row.estado === "Devuelta") {
          const v = row.venta_id as string
          if (v) set.add(v)
        }
      }
    }
    return set
  }, [])
  const { data: entregasData } = useRealtimeData(loadEntregas, ["entregas"])
  useEffect(() => {
    if (entregasData) {
      setVentasEntregadas(entregasData)
    }
  }, [entregasData])

  const loadLiquidacionesData = useCallback(async () => {
    const facturasData = await selectAll("facturas")

    const mappedFacturas = ((facturasData || [])
      .filter((row: any) => !Boolean(row.anulada))
      .map((row: Record<string, unknown>) => ({
      id: row.id as string,
      noFactura: (row.no_factura as string) || "",
      fecha: (row.fecha as string) || "",
      nombreCliente: (row.nombre_cliente as string) || "",
      razonSocial: (row.razon_social as string) || "",
      poblacion: (row.poblacion as string) || "",
      direccion: (row.direccion as string) || "",
      vrFactura: Number(row.vr_factura || 0),
      total: Number(row.total || 0),
      vendedor: (row.vendedor as string) || "",
      anulada: Boolean(row.anulada || false),
      clienteId: (row.cliente_id as string) || "",
      ventaId: (row.venta_id as string) || "",
      telefono: (row.telefono as string) || "",
      productos: (row.productos as Record<string, unknown>[]) || [],
      subtotal: Number(row.subtotal || 0),
      descuentoTotal: Number(row.descuento_total || 0),
      iva: Number(row.iva || 0),
      ivaAplicable: Boolean(row.iva_aplicable || false),
      condicionPago: (row.condicion_pago as string) || "Contado",
      metodoPago: (row.metodo_pago as string) || "Efectivo",
      devolucionEstado: (row.devolucion_estado as string) || "Ninguna",
      vrDevolucion: Number(row.vr_devolucion || 0),
      totalDevuelto: Number(row.total_devuelto || 0),
      abono: Number(row.abono || 0),
      noAfectaInventario: Boolean(row.no_afecta_inventario || false),
    })) as unknown as Factura[])

    // Agrupar por vendedor (con facturas organizadas por día en zona horaria Colombia UTC-5)
    const grupos: GrupoLiquidacion[] = []
    const gruposMap = new Map<string, GrupoLiquidacion>()

    for (const f of mappedFacturas) {
      const key = f.vendedor || "Sin vendedor"

      if (!gruposMap.has(key)) {
        gruposMap.set(key, {
          vendedor: f.vendedor || "Sin vendedor",
          facturas: [],
          totalVrFactura: 0,
          totalDevoluciones: 0,
          totalAbonos: 0,
          totalNeto: 0,
        })
      }

      const grupo = gruposMap.get(key)!
      grupo.facturas.push(f)
      grupo.totalVrFactura += getEffectiveVrFactura(f)
      grupo.totalDevoluciones += f.vrDevolucion || 0
      grupo.totalAbonos += f.condicionPago === "Credito" ? (f.abono || 0) : 0
      grupo.totalNeto += Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? (f.abono || 0) : 0))
    }

    for (const grupo of gruposMap.values()) {
      grupo.facturas.sort((a, b) => {
        const dateCompare = a.fecha.localeCompare(b.fecha)
        if (dateCompare !== 0) return dateCompare
        return a.noFactura.localeCompare(b.noFactura)
      })
    }

    return Array.from(gruposMap.values()).sort((a, b) =>
      a.vendedor.localeCompare(b.vendedor)
    )
  }, [])

  const { data: grupos, loading, refetch } = useRealtimeData(loadLiquidacionesData, ["facturas"])

  const gruposFiltrados = useMemo(() => {
    if (!grupos) return []
    const result: GrupoLiquidacion[] = []
    for (const g of grupos) {
      // Filtro por texto de vendedor
      if (searchText) {
        const s = searchText.toLowerCase()
        if (!g.vendedor.toLowerCase().includes(s)) continue
      }
      // Filtro por vendedor select
      if (filterVendedor !== "todos" && g.vendedor !== filterVendedor) continue

      // Filtrar facturas por rango de fechas
      let facturasFiltradas = g.facturas
      if (filterDesde || filterHasta) {
        facturasFiltradas = g.facturas.filter((f) => {
          const d = toColombiaDate(f.fecha)
          if (filterDesde && d < filterDesde) return false
          if (filterHasta && d > filterHasta) return false
          return true
        })
        if (facturasFiltradas.length === 0) continue
      }

      // Recalcular totales del grupo filtrado
      const totalVrFactura = facturasFiltradas.reduce((s, f) => s + getEffectiveVrFactura(f), 0)
      const totalDevoluciones = facturasFiltradas.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
      const totalAbonos = facturasFiltradas.reduce((s, f) => s + (f.condicionPago === "Credito" ? getAbonoValue(f) : 0), 0)
      const totalNeto = facturasFiltradas.reduce((s, f) => s + Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? getAbonoValue(f) : 0)), 0)

      result.push({
        vendedor: g.vendedor,
        facturas: facturasFiltradas.sort((a, b) => {
          const dc = toColombiaDate(a.fecha).localeCompare(toColombiaDate(b.fecha))
          if (dc !== 0) return dc
          return a.noFactura.localeCompare(b.noFactura)
        }),
        totalVrFactura,
        totalDevoluciones,
        totalAbonos,
        totalNeto,
      })
    }
    return result
  }, [grupos, searchText, filterVendedor, filterDesde, filterHasta, abonosEdit])

  const comGruposFiltrados = useMemo(() => {
    if (!grupos) return []
    const result: GrupoLiquidacion[] = []
    for (const g of grupos) {
      if (comFilterVendedor !== "todos" && g.vendedor !== comFilterVendedor) continue
      let facturasFiltradas = g.facturas
      if (comFilterDesde || comFilterHasta) {
        facturasFiltradas = g.facturas.filter((f) => {
          const d = toColombiaDate(f.fecha)
          if (comFilterDesde && d < comFilterDesde) return false
          if (comFilterHasta && d > comFilterHasta) return false
          return true
        })
        if (facturasFiltradas.length === 0) continue
      }
      const totalVrFactura = facturasFiltradas.reduce((s, f) => s + getEffectiveVrFactura(f), 0)
      const totalDevoluciones = facturasFiltradas.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
      const totalAbonos = facturasFiltradas.reduce((s, f) => s + (f.condicionPago === "Credito" ? getAbonoValue(f) : 0), 0)
      const totalNeto = facturasFiltradas.reduce((s, f) => s + Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? getAbonoValue(f) : 0)), 0)
      result.push({
        vendedor: g.vendedor,
        facturas: facturasFiltradas.sort((a, b) => {
          const dc = toColombiaDate(a.fecha).localeCompare(toColombiaDate(b.fecha))
          if (dc !== 0) return dc
          return a.noFactura.localeCompare(b.noFactura)
        }),
        totalVrFactura,
        totalDevoluciones,
        totalAbonos,
        totalNeto,
      })
    }
    return result
  }, [grupos, comFilterVendedor, comFilterDesde, comFilterHasta])

  // Extract unique vendedores
  useEffect(() => {
    if (grupos) {
      const vendedores = Array.from(new Set(grupos.map((g) => g.vendedor))).sort()
      setVendedoresLista(vendedores)
    }
  }, [grupos])

  const handleGastosViajeChange = (key: string, value: string) => {
    const cleaned = value.replace(/[^0-9]/g, "")
    setGastosViajeInput((prev) => ({ ...prev, [key]: cleaned }))
    scheduleSave(key)
  }

  const handleDescuentoSaludChange = (key: string, value: string) => {
    const cleaned = value.replace(/[^0-9]/g, "")
    setDescuentoSaludInput((prev) => ({ ...prev, [key]: cleaned }))
    scheduleSave(key)
  }

  const handleDescuentoVendedorChange = (key: string, value: string) => {
    const cleaned = value.replace(/[^0-9]/g, "")
    setDescuentoVendedorInput((prev) => ({ ...prev, [key]: cleaned }))
    scheduleSave(key)
  }

  const handleEfectivoRecibidoChange = (key: string, value: string) => {
    const cleaned = value.replace(/[^0-9]/g, "")
    setEfectivoRecibidoInput((prev) => ({ ...prev, [key]: cleaned }))
    scheduleSave(key)
  }

  const getGastosViaje = (key: string) => Number(gastosViajeInput[key] || "0")
  const getDescuentoSalud = (key: string) => Number(descuentoSaludInput[key] || "0")
  const getDescuentoVendedor = (key: string) => Number(descuentoVendedorInput[key] || "0")
  const getEfectivoRecibido = (key: string) => Number(efectivoRecibidoInput[key] || "0")

  const getTotalARecibir = (grupo: GrupoLiquidacion) => {
    const key = grupo.vendedor
    const creditos = grupo.facturas
      .filter((f) => f.condicionPago === "Credito")
      .reduce((s, f) => s + Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - getAbonoValue(f)), 0)
    return grupo.totalNeto - getGastosViaje(key) - getDescuentoSalud(key) - getDescuentoVendedor(key) + grupo.totalAbonos - creditos - getEfectivoRecibido(key)
  }

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  const getEstadoBadge = (factura: Factura) => {
    if (factura.devolucionEstado === "Aprobada" && factura.vrDevolucion >= getEffectiveVrFactura(factura)) {
      return <Badge className="bg-red-600 hover:bg-red-700 text-white border-0 text-[10px]">DEVOLUCION</Badge>
    }
    if (factura.condicionPago === "Credito") {
      return <Badge className="bg-amber-600 hover:bg-amber-700 text-white border-0 text-[10px]">PENDIENTE</Badge>
    }
    return <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white border-0 text-[10px]">CONTADO</Badge>
  }

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchText, filterVendedor, filterDesde, filterHasta])

  const totalPages = Math.ceil((gruposFiltrados?.length || 0) / ITEMS_PER_PAGE)
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const endIndex = startIndex + ITEMS_PER_PAGE
  const gruposPaginados = gruposFiltrados.slice(startIndex, endIndex)

  // ── Comisiones ──
  const comisionRows = useMemo(() => {
    const rows: ComisionRow[] = []

    // Mapa de cantidades devueltas por factura/producto (devoluciones aprobadas)
    const devPorFactura = new Map<string, Map<string, number>>()
    for (const d of (devolucionesCom || []) as any[]) {
      const fid = String(d.factura_id || "")
      if (!fid) continue
      let inner = devPorFactura.get(fid)
      if (!inner) {
        inner = new Map()
        devPorFactura.set(fid, inner)
      }
      for (const p of (d.productos || []) as any[]) {
        const key = `${String(p.codigo || "").trim()}|${String(p.nombre || "").trim()}`
        inner.set(key, (inner.get(key) || 0) + Number(p.cantidadDevuelta || p.cantidad || 0))
      }
    }

    for (const grupo of comGruposFiltrados) {
      for (const f of grupo.facturas) {
        if ((f.vrDevolucion || 0) >= (f.vrFactura || 0)) continue
        const productos = (f.productos || []) as ProductoFactura[]
        const totalEntregado = f.vrFactura || 0
        const sumaProductos = productos.reduce((s, p) => s + (p.total || (p.cantidad || 0) * (p.precioUnitario || 0)), 0)
        const ajuste = sumaProductos > 0 && totalEntregado > 0 && sumaProductos !== totalEntregado
          ? totalEntregado / sumaProductos
          : 1
        for (const p of productos) {
          const codigo = String(p.codigo || "").trim()
          const codigoKey = productosCostos[codigo] !== undefined ? codigo
            : (/^\d+$/.test(codigo) ? String(parseInt(codigo, 10)) : codigo)
          const cantidad = p.cantidad || 0
          const vrVenta = p.precioUnitario || 0

          // Descontar lo devuelto de este producto en esta factura
          const devuelto = devPorFactura.get(f.id)?.get(`${codigo}|${String(p.nombre || "").trim()}`) || 0
          const cantidadNeta = Math.max(0, cantidad - devuelto)
          if (cantidadNeta === 0) continue

          const baseTotal = p.total || (cantidad * vrVenta)
          const totalVenta = cantidad > 0 ? baseTotal * (cantidadNeta / cantidad) * ajuste : 0
          const vrCosto = codigoKey ? (productosCostos[codigoKey] || 0) : 0
          const totalCosto = cantidadNeta * vrCosto
          const pctProducto = codigoKey ? (productosPorcentajes[codigoKey] || 0) : 0
          const pctEfectivo = pctProducto > 0 ? pctProducto : 0
          const comision = totalVenta * (pctEfectivo / 100)
          const utilidad = totalVenta - totalCosto - comision
          // Detectar qué precio de venta se usó
          const precios = codigoKey ? productosPrecios[codigoKey] : undefined
          let precioTier = "—"
          if (precios) {
            const pv = Math.round(vrVenta)
            if (pv === Math.round(precios.base)) precioTier = "Base"
            else if (pv === Math.round(precios.p1)) precioTier = "P1"
            else if (pv === Math.round(precios.p2)) precioTier = "P2"
            else if (pv === Math.round(precios.p3)) precioTier = "P3"
            else if (pv === Math.round(precios.p4)) precioTier = "P4"
            else precioTier = "Aleatorio"
          }
          rows.push({
            vendedor: grupo.vendedor,
            noFactura: f.noFactura,
            fecha: f.fecha,
            codigo,
            nombre: p.nombre || "",
            cantidad,
            vrCosto,
            totalCosto,
            vrVenta,
            totalVenta,
            pctComision: pctEfectivo,
            comision,
            utilidad,
            precioTier,
          })
        }
      }
    }
    return rows.sort((a, b) => a.vendedor.localeCompare(b.vendedor) || a.codigo.localeCompare(b.codigo))
  }, [comGruposFiltrados, productosCostos, productosPrecios, productosPorcentajes, devolucionesCom])

  // ── Export PDF ──
  const exportPDF = useCallback(async () => {
    if (!gruposFiltrados.length) return
    setExporting("pdf")
    try {
      const doc = new jsPDF({ orientation: "landscape" })
      const pageW = doc.internal.pageSize.getWidth()

      let yOffset = 15

      // Title
      doc.setFontSize(16)
      doc.text("Liquidaciones", pageW / 2, yOffset, { align: "center" })
      yOffset += 8

      // Filters info
      doc.setFontSize(9)
      doc.setTextColor(100)
      const filterParts: string[] = []
      if (filterVendedor !== "todos") filterParts.push(`Vendedor: ${filterVendedor}`)
      if (filterDesde) filterParts.push(`Desde: ${filterDesde}`)
      if (filterHasta) filterParts.push(`Hasta: ${filterHasta}`)
      if (filterParts.length) doc.text(filterParts.join("  |  "), pageW / 2, yOffset, { align: "center" })
      yOffset += 7

      doc.setTextColor(0)

      for (const grupo of gruposFiltrados) {
        const pageH = doc.internal.pageSize.getHeight()

        // Organize by day
        const facturasPorDia = grupo.facturas.reduce<Record<string, Factura[]>>((acc, f) => {
          const d = toColombiaDate(f.fecha) || "sin-fecha"
          if (!acc[d]) acc[d] = []
          acc[d].push(f)
          return acc
        }, {})
        const dias = Object.entries(facturasPorDia).sort(([a], [b]) => a.localeCompare(b))

        // Group header
        if (yOffset > pageH - 50) {
          doc.addPage()
          yOffset = 15
        }
        doc.setFontSize(12)
        doc.setFont("helvetica", "bold")
        const diasLabel = dias.length > 1
          ? `${formatColombiaDate(dias[0][0])} – ${formatColombiaDate(dias[dias.length - 1][0])}`
          : formatColombiaDate(dias[0][0])
        doc.text(`${grupo.vendedor} (${diasLabel})`, 14, yOffset)
        yOffset += 6

        doc.setFont("helvetica", "normal")
        doc.setFontSize(7)

        const tableHead = ["No. Factura", "Población", "Cliente", "Razón Social", "Estado", "Vr. Factura", "Vr. Devolución", "Abono", "Neto"]

        for (const [fechaKey, facturasDelDia] of dias) {
          if (yOffset > pageH - 45) {
            doc.addPage()
            yOffset = 15
          }

          // Day sub-header
          doc.setFontSize(8)
          doc.setFont("helvetica", "bold")
          doc.setTextColor(59, 130, 246)
          doc.text(formatColombiaDate(fechaKey), 14, yOffset)
          yOffset += 4
          doc.setFont("helvetica", "normal")
          doc.setFontSize(7)
          doc.setTextColor(0)

          const tableBody = facturasDelDia.map((f) => [
            f.noFactura || "—",
            f.poblacion || "—",
            f.nombreCliente || "—",
            f.razonSocial || "—",
              f.devolucionEstado === "Aprobada" && f.vrDevolucion >= getEffectiveVrFactura(f)
              ? "DEVOLUCION"
              : f.condicionPago === "Credito"
              ? "PENDIENTE"
              : "CONTADO",
            formatCurrency(getEffectiveVrFactura(f)),
            f.vrDevolucion ? formatCurrency(f.vrDevolucion) : "—",
            formatCurrency(getAbonoValue(f)),
            formatCurrency(Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? getAbonoValue(f) : 0))),
          ])

          // Day totals row
          const totalVrDia = facturasDelDia.reduce((s, f) => s + getEffectiveVrFactura(f), 0)
          const totalDevDia = facturasDelDia.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
          const totalAbonoDia = facturasDelDia.reduce((s, f) => s + (f.condicionPago === "Credito" ? getAbonoValue(f) : 0), 0)
          const totalNetoDia = Math.max(0, totalVrDia - totalDevDia - totalAbonoDia)
          tableBody.push([
            { content: "Subtotal día", colSpan: 5, styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6 } } as any,
            { content: formatCurrency(totalVrDia), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6 } } as any,
            { content: formatCurrency(totalDevDia), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6 } } as any,
            { content: formatCurrency(totalAbonoDia), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6 } } as any,
            { content: formatCurrency(totalNetoDia), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6 } } as any,
          ])

          autoTable(doc, {
            startY: yOffset,
            head: [tableHead],
            body: tableBody,
            styles: { fontSize: 7, cellPadding: 2 },
            headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: "bold", fontSize: 7 },
            columnStyles: {
              0: { cellWidth: 22 },
              1: { cellWidth: 16 },
              2: { cellWidth: 28 },
              3: { cellWidth: 28 },
              4: { cellWidth: 16, halign: "center" },
              5: { cellWidth: 24, halign: "right" },
              6: { cellWidth: 24, halign: "right" },
              7: { cellWidth: 22, halign: "right" },
              8: { cellWidth: 24, halign: "right" },
            },
            margin: { left: 14, right: 14 },
          })

          yOffset = (doc as any).lastAutoTable.finalY + 5
        }

        // Grand total for seller
        if (yOffset > pageH - 50) {
          doc.addPage()
          yOffset = 15
        }
        doc.setFontSize(8)
        doc.setFont("helvetica", "bold")
        doc.text(`Total ${grupo.vendedor}: Entregado ${formatCurrency(grupo.totalVrFactura - grupo.totalDevoluciones)}  |  Neto ${formatCurrency(grupo.totalNeto)}`, 14, yOffset)
        yOffset += 5
        const gKey = grupo.vendedor
        const gastos = Number(gastosViajeInput[gKey] || "0")
        const salud = Number(descuentoSaludInput[gKey] || "0")
        const descVendedor = Number(descuentoVendedorInput[gKey] || "0")
        const efectivo = Number(efectivoRecibidoInput[gKey] || "0")

        // Créditos
        const creditos = grupo.facturas
          .filter((f) => f.condicionPago === "Credito")
          .reduce((s, f) => s + Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - getAbonoValue(f)), 0)
        const creditosDevueltos = grupo.facturas
          .filter((f) => f.condicionPago === "Credito")
          .reduce((s, f) => s + (f.vrDevolucion || 0), 0)
        const totalARecibir = grupo.totalNeto - gastos - salud - descVendedor + grupo.totalAbonos - creditos - efectivo
        doc.setFont("helvetica", "normal")
        doc.setFontSize(7)
        doc.text(`Gastos Viaje: ${formatCurrency(gastos)}  |  Desc. Salud: ${formatCurrency(salud)}  |  Desc. Vendedor: ${formatCurrency(descVendedor)}  |  Efectivo Recibido: ${formatCurrency(efectivo)}  |  Total a Recibir: ${formatCurrency(totalARecibir)}`, 14, yOffset)
        yOffset += 5

        if (creditos > 0) {
          doc.text(`Créditos: ${formatCurrency(creditos)}  |  Dev. Créditos: ${formatCurrency(creditosDevueltos)}`, 14, yOffset)
          yOffset += 5
        }

        yOffset += 3
      }

      doc.save(`liquidaciones_${new Date().toISOString().slice(0, 10)}.pdf`)
      toast({ title: "PDF exportado", description: "Liquidaciones exportadas correctamente" })
    } catch (err) {
      toast({ title: "Error al exportar PDF", description: "Intenta de nuevo", variant: "destructive" })
    } finally {
      setExporting(null)
    }
  }, [gruposFiltrados, filterVendedor, filterDesde, filterHasta, gastosViajeInput, descuentoSaludInput, descuentoVendedorInput, efectivoRecibidoInput, toast])

  // ── Export XLSX ──
  const exportXLSX = useCallback(() => {
    if (!gruposFiltrados.length) return
    setExporting("xlsx")
    try {
      const rows: (string | number)[][] = []
      rows.push(["Liquidaciones"])
      const filterParts: string[] = []
      if (filterVendedor !== "todos") filterParts.push(`Vendedor: ${filterVendedor}`)
      if (filterDesde) filterParts.push(`Desde: ${filterDesde}`)
      if (filterHasta) filterParts.push(`Hasta: ${filterHasta}`)
      if (filterParts.length) rows.push([filterParts.join("  |  ")])
      rows.push([])

      for (const grupo of gruposFiltrados) {
        const facturasPorDia = grupo.facturas.reduce<Record<string, Factura[]>>((acc, f) => {
          const d = toColombiaDate(f.fecha) || "sin-fecha"
          if (!acc[d]) acc[d] = []
          acc[d].push(f)
          return acc
        }, {})
        const dias = Object.entries(facturasPorDia).sort(([a], [b]) => a.localeCompare(b))

        const diasLabel = dias.length > 1
          ? `${formatColombiaDate(dias[0][0])} – ${formatColombiaDate(dias[dias.length - 1][0])}`
          : formatColombiaDate(dias[0][0])
        rows.push([`${grupo.vendedor} (${diasLabel})`])

        for (const [fechaKey, facturasDelDia] of dias) {
          rows.push([`  ${formatColombiaDate(fechaKey)}`])
          rows.push(["No. Factura", "Población", "Cliente", "Razón Social", "Estado", "Vr. Factura", "Vr. Devolución", "Total Entregado", "Abono", "Neto"])

          for (const f of facturasDelDia) {
            rows.push([
              f.noFactura || "—",
              f.poblacion || "—",
              f.nombreCliente || "—",
              f.razonSocial || "—",
            f.devolucionEstado === "Aprobada" && f.vrDevolucion >= getEffectiveVrFactura(f)
                ? "DEVOLUCION"
                : f.condicionPago === "Credito"
                ? "PENDIENTE"
                : "CONTADO",
              getEffectiveVrFactura(f),
              f.vrDevolucion || 0,
              getEffectiveVrFactura(f) - (f.vrDevolucion || 0),
              getAbonoValue(f),
              Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? getAbonoValue(f) : 0)),
            ])
          }

          const totalVrDia = facturasDelDia.reduce((s, f) => s + getEffectiveVrFactura(f), 0)
          const totalDevDia = facturasDelDia.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
          const totalAbonoDia = facturasDelDia.reduce((s, f) => s + (f.condicionPago === "Credito" ? getAbonoValue(f) : 0), 0)
          const totalNetoDia = Math.max(0, totalVrDia - totalDevDia - totalAbonoDia)
          rows.push([
            "Subtotal día", "", "", "", "",
            totalVrDia, totalDevDia, totalVrDia - totalDevDia, totalAbonoDia, totalNetoDia,
          ])
          rows.push([])
        }

        rows.push([
          `Total ${grupo.vendedor}`, "", "", "", "",
          grupo.totalVrFactura,
          grupo.totalDevoluciones,
          grupo.totalVrFactura - grupo.totalDevoluciones,
          grupo.totalAbonos,
          grupo.totalNeto,
        ])
        const gKey = grupo.vendedor
        const gastos = Number(gastosViajeInput[gKey] || "0")
        const salud = Number(descuentoSaludInput[gKey] || "0")
        const descVendedor = Number(descuentoVendedorInput[gKey] || "0")
        const efectivo = Number(efectivoRecibidoInput[gKey] || "0")
        const creditos = grupo.facturas
          .filter((f) => f.condicionPago === "Credito")
          .reduce((s, f) => s + Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - getAbonoValue(f)), 0)
        const creditosDevueltos = grupo.facturas
          .filter((f) => f.condicionPago === "Credito")
          .reduce((s, f) => s + (f.vrDevolucion || 0), 0)
        const totalARecibir = grupo.totalNeto - gastos - salud - descVendedor + grupo.totalAbonos - creditos - efectivo
        rows.push([`Gastos Viaje: ${formatCurrency(gastos)}  |  Desc. Salud: ${formatCurrency(salud)}  |  Desc. Vendedor: ${formatCurrency(descVendedor)}  |  Efectivo Recibido: ${formatCurrency(efectivo)}  |  Total a Recibir: ${formatCurrency(totalARecibir)}`])
        if (creditos > 0) {
          rows.push(["Creditos: " + formatCurrency(creditos) + "  |  Dev. Creditos: " + formatCurrency(creditosDevueltos)])
        }
        rows.push([])
      }

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.aoa_to_sheet(rows)
      ws["!cols"] = [
        { wch: 14 }, { wch: 16 }, { wch: 24 }, { wch: 24 },
        { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
      ]
      XLSX.utils.book_append_sheet(wb, ws, "Liquidaciones")
      XLSX.writeFile(wb, `liquidaciones_${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast({ title: "Excel exportado", description: "Liquidaciones exportadas correctamente" })
    } catch (err) {
      toast({ title: "Error al exportar Excel", description: "Intenta de nuevo", variant: "destructive" })
    } finally {
      setExporting(null)
    }
  }, [gruposFiltrados, filterVendedor, filterDesde, filterHasta, gastosViajeInput, descuentoSaludInput, descuentoVendedorInput, efectivoRecibidoInput, toast])

  // ── Export Comisiones PDF ──
  const exportComisionesPDF = useCallback(async () => {
    if (!comisionRows.length) return
    setComExporting("pdf")
    try {
      const doc = new jsPDF({ orientation: "landscape" })
      const pageW = doc.internal.pageSize.getWidth()

      let yOffset = 15
      doc.setFontSize(16)
      doc.text("Comisiones", pageW / 2, yOffset, { align: "center" })
      yOffset += 8

      doc.setFontSize(9)
      doc.setTextColor(100)
      const filterParts: string[] = []
      if (comFilterVendedor !== "todos") filterParts.push(`Vendedor: ${comFilterVendedor}`)
      if (comFilterDesde) filterParts.push(`Desde: ${comFilterDesde}`)
      if (comFilterHasta) filterParts.push(`Hasta: ${comFilterHasta}`)
      if (filterParts.length) doc.text(filterParts.join("  |  "), pageW / 2, yOffset, { align: "center" })
      yOffset += 7
      doc.setTextColor(0)

      const rowsPorVendedor: Record<string, ComisionRow[]> = {}
      for (const row of comisionRows) {
        if (!rowsPorVendedor[row.vendedor]) rowsPorVendedor[row.vendedor] = []
        rowsPorVendedor[row.vendedor].push(row)
      }

      const tableHead = ["Referencia", "Descripción", "Cant", "Vr. Costo", "Total Costo", "Vr. Venta", "Total Venta", "%", "Comisión", "Utilidad"]

      for (const [vendedor, rows] of Object.entries(rowsPorVendedor)) {
        const pageH = doc.internal.pageSize.getHeight()
        if (yOffset > pageH - 50) {
          doc.addPage()
          yOffset = 15
        }

        doc.setFontSize(12)
        doc.setFont("helvetica", "bold")
        doc.text(vendedor, 14, yOffset)
        yOffset += 6
        doc.setFont("helvetica", "normal")
        doc.setFontSize(7)

        const tableBody = rows.map((r) => [
          r.codigo || "—",
          r.nombre || "—",
          r.cantidad,
          { content: formatCurrency(r.vrCosto), styles: { halign: "right" } } as any,
          { content: formatCurrency(r.totalCosto), styles: { halign: "right" } } as any,
          { content: formatCurrency(r.vrVenta), styles: { halign: "right" } } as any,
          { content: formatCurrency(r.totalVenta), styles: { halign: "right" } } as any,
          `${r.pctComision}%`,
          { content: formatCurrency(r.comision), styles: { halign: "right" } } as any,
          { content: formatCurrency(r.utilidad), styles: { halign: "right" } } as any,
        ])

        const totalVenta = rows.reduce((s, r) => s + r.totalVenta, 0)
        const totalCosto = rows.reduce((s, r) => s + r.totalCosto, 0)
        const totalComision = rows.reduce((s, r) => s + r.comision, 0)
        const totalUtilidad = rows.reduce((s, r) => s + r.utilidad, 0)

        tableBody.push([
          { content: "Total", colSpan: 2, styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6 } } as any,
          { content: rows.reduce((s, r) => s + r.cantidad, 0), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6, halign: "center" } } as any,
          { content: "", styles: { fillColor: [240, 240, 240] } } as any,
          { content: formatCurrency(totalCosto), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6, halign: "right" } } as any,
          { content: "", styles: { fillColor: [240, 240, 240] } } as any,
          { content: formatCurrency(totalVenta), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6, halign: "right" } } as any,
          { content: "—", styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6, halign: "center" } } as any,
          { content: formatCurrency(totalComision), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6, halign: "right" } } as any,
          { content: formatCurrency(totalUtilidad), styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6, halign: "right" } } as any,
        ])

        autoTable(doc, {
          startY: yOffset,
          head: [tableHead],
          body: tableBody,
          styles: { fontSize: 7, cellPadding: 2 },
          headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: "bold", fontSize: 7 },
          columnStyles: {
            0: { cellWidth: 20 },
            1: { cellWidth: 50 },
            2: { cellWidth: 12, halign: "center" },
            3: { cellWidth: 22, halign: "right" },
            4: { cellWidth: 24, halign: "right" },
            5: { cellWidth: 22, halign: "right" },
            6: { cellWidth: 24, halign: "right" },
            7: { cellWidth: 12, halign: "center" },
            8: { cellWidth: 22, halign: "right" },
            9: { cellWidth: 24, halign: "right" },
          },
          margin: { left: 14, right: 14 },
        })

        yOffset = (doc as any).lastAutoTable.finalY + 5

        const descSalud = getDescuentoSalud(vendedor)
        const descVendedor = getDescuentoVendedor(vendedor)
        if (descSalud > 0 || descVendedor > 0) {
          doc.setFontSize(7)
          doc.setFont("helvetica", "normal")
          let descLine = ""
          if (descSalud > 0) descLine += `Desc. Salud: -${formatCurrency(descSalud)}  `
          if (descVendedor > 0) descLine += `Desc. Vendedor: -${formatCurrency(descVendedor)}  `
          descLine += `Comisión Neta: ${formatCurrency(totalComision - descSalud - descVendedor)}`
          doc.text(descLine, 14, yOffset)
          yOffset += 5
        }
      }

      const pageH = doc.internal.pageSize.getHeight()
      if (yOffset > pageH - 30) {
        doc.addPage()
        yOffset = 15
      }
      doc.setFontSize(10)
      doc.setFont("helvetica", "bold")
      doc.text(
        `Totales generales — Ventas: ${formatCurrency(comisionRows.reduce((s, r) => s + r.totalVenta, 0))}  |  Costos: ${formatCurrency(comisionRows.reduce((s, r) => s + r.totalCosto, 0))}  |  Comisiones: ${formatCurrency(comisionRows.reduce((s, r) => s + r.comision, 0))}  |  Utilidad: ${formatCurrency(comisionRows.reduce((s, r) => s + r.utilidad, 0))}`,
        14, yOffset
      )

      doc.save(`comisiones_${new Date().toISOString().slice(0, 10)}.pdf`)
      toast({ title: "PDF exportado", description: "Comisiones exportadas correctamente" })
    } catch (err) {
      toast({ title: "Error al exportar PDF", description: "Intenta de nuevo", variant: "destructive" })
    } finally {
      setComExporting(null)
    }
  }, [comisionRows, comFilterVendedor, comFilterDesde, comFilterHasta, descuentoSaludInput, descuentoVendedorInput, toast])

  // ── Export Comisiones XLSX ──
  const exportComisionesXLSX = useCallback(() => {
    if (!comisionRows.length) return
    setComExporting("xlsx")
    try {
      const data: (string | number)[][] = []
      data.push(["Comisiones"])
      const filterParts: string[] = []
      if (comFilterVendedor !== "todos") filterParts.push(`Vendedor: ${comFilterVendedor}`)
      if (comFilterDesde) filterParts.push(`Desde: ${comFilterDesde}`)
      if (comFilterHasta) filterParts.push(`Hasta: ${comFilterHasta}`)
      if (filterParts.length) data.push([filterParts.join("  |  ")])
      data.push([])

      const rowsPorVendedor: Record<string, ComisionRow[]> = {}
      for (const row of comisionRows) {
        if (!rowsPorVendedor[row.vendedor]) rowsPorVendedor[row.vendedor] = []
        rowsPorVendedor[row.vendedor].push(row)
      }

      for (const [vendedor, rows] of Object.entries(rowsPorVendedor)) {
        data.push([vendedor])
        data.push(["Referencia", "Descripción", "Cantidad", "Vr. Costo", "Total Costo", "Vr. Venta", "Total Venta", "% Comisión", "Comisión", "Utilidad"])
        for (const r of rows) {
          data.push([
            r.codigo || "—",
            r.nombre || "—",
            r.cantidad,
            r.vrCosto,
            r.totalCosto,
            r.vrVenta,
            r.totalVenta,
          `${r.pctComision}%`,
            r.comision,
            r.utilidad,
          ])
        }
        const totalVenta = rows.reduce((s, r) => s + r.totalVenta, 0)
        const totalCosto = rows.reduce((s, r) => s + r.totalCosto, 0)
        const totalComision = rows.reduce((s, r) => s + r.comision, 0)
        const totalUtilidad = rows.reduce((s, r) => s + r.utilidad, 0)
        data.push([
          "Total", "", rows.reduce((s, r) => s + r.cantidad, 0), "",
          totalCosto, "", totalVenta, "—", totalComision, totalUtilidad,
        ])
        const descSalud = getDescuentoSalud(vendedor)
        const descVendedor = getDescuentoVendedor(vendedor)
        if (descSalud > 0 || descVendedor > 0) {
          if (descSalud > 0) data.push(["", "", "", "", "", "", "", "Desc. Salud", `-${descSalud}`, `-${descSalud}`])
          if (descVendedor > 0) data.push(["", "", "", "", "", "", "", "Desc. Vendedor", `-${descVendedor}`, `-${descVendedor}`])
          data.push(["", "", "", "", "", "", "", "Comisión Neta", totalComision - descSalud - descVendedor, totalUtilidad])
        }
        data.push([])
      }

      const allVenta = comisionRows.reduce((s, r) => s + r.totalVenta, 0)
      const allCosto = comisionRows.reduce((s, r) => s + r.totalCosto, 0)
      const allComision = comisionRows.reduce((s, r) => s + r.comision, 0)
      const allUtilidad = comisionRows.reduce((s, r) => s + r.utilidad, 0)
      data.push(["Totales generales", "", "", "", allCosto, "", allVenta, "—", allComision, allUtilidad])

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.aoa_to_sheet(data)
      ws["!cols"] = [
        { wch: 18 }, { wch: 40 }, { wch: 10 }, { wch: 14 },
        { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 14 },
      ]
      XLSX.utils.book_append_sheet(wb, ws, "Comisiones")
      XLSX.writeFile(wb, `comisiones_${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast({ title: "Excel exportado", description: "Comisiones exportadas correctamente" })
    } catch (err) {
      toast({ title: "Error al exportar Excel", description: "Intenta de nuevo", variant: "destructive" })
    } finally {
      setComExporting(null)
    }
  }, [comisionRows, comFilterVendedor, comFilterDesde, comFilterHasta, descuentoSaludInput, descuentoVendedorInput, toast])

  return (
    <ProtectedRoute>
      <div className="p-2 sm:p-4 md:p-6 space-y-4 max-w-full overflow-hidden">
        {/* ── Header ── */}
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 shadow-sm">
            <Calculator className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Liquidaciones
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Gestión de liquidaciones de vendedores
            </p>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="flex gap-1 border-b border-slate-200 dark:border-slate-700">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px cursor-pointer ${
                  activeTab === tab.key
                    ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {activeTab === "relacion-facturas" && (
          <>
            {/* ── Filters ── */}
            <Card>
              <CardContent className="p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Vendedor</Label>
                    <Select value={filterVendedor} onValueChange={setFilterVendedor}>
                      <SelectTrigger className="h-9 text-sm cursor-pointer">
                        <SelectValue placeholder="Todos los vendedores" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos los vendedores</SelectItem>
                        {vendedoresLista.map((v) => (
                          <SelectItem key={v} value={v}>{v}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Desde</Label>
                    <Input
                      type="date"
                      value={filterDesde}
                      onChange={(e) => setFilterDesde(e.target.value)}
                      className="h-9 text-sm cursor-pointer"
                    />
                  </div>

                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Hasta</Label>
                    <Input
                      type="date"
                      value={filterHasta}
                      onChange={(e) => setFilterHasta(e.target.value)}
                      className="h-9 text-sm cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs text-slate-400">
                    {gruposFiltrados.length > 0 && (
                      <span>{gruposFiltrados.length} vendedor{gruposFiltrados.length !== 1 ? "es" : ""} · {gruposFiltrados.reduce((s, g) => s + g.facturas.length, 0)} facturas</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={exportPDF}
                      disabled={exporting === "pdf" || !gruposFiltrados.length}
                      className="h-8 text-xs gap-1.5"
                    >
                      {exporting === "pdf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5 text-red-500" />}
                      PDF
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={exportXLSX}
                      disabled={exporting === "xlsx" || !gruposFiltrados.length}
                      className="h-8 text-xs gap-1.5"
                    >
                      {exporting === "xlsx" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />}
                      Excel
                    </Button>
                    <div className="w-px h-5 bg-slate-200 dark:bg-slate-700" />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setFilterVendedor("todos")
                        setFilterDesde("")
                        setFilterHasta("")
                      }}
                      className="h-8 text-xs text-slate-500 hover:text-slate-900"
                    >
                      Limpiar filtros
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* ── Tabla de grupos ── */}
            {loading ? (
              <div className="p-12 flex flex-col items-center gap-3 text-slate-500">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span>Cargando liquidaciones...</span>
              </div>
            ) : gruposFiltrados.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center text-slate-500">
                  No hay datos de liquidación para mostrar
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="space-y-6">
                  {gruposPaginados.map((grupo) => {
                    const grupoKey = grupo.vendedor
                    const totalARecibir = getTotalARecibir(grupo)

                    // Organizar facturas por día
                    const facturasPorDia = grupo.facturas.reduce<Record<string, Factura[]>>((acc, f) => {
                      const d = toColombiaDate(f.fecha) || "sin-fecha"
                      if (!acc[d]) acc[d] = []
                      acc[d].push(f)
                      return acc
                    }, {})
                    const dias = Object.entries(facturasPorDia).sort(([a], [b]) => a.localeCompare(b))

                    // Rango de fechas para el header
                    const rangoFechas = dias.length > 1
                      ? `${formatColombiaDate(dias[0][0])} – ${formatColombiaDate(dias[dias.length - 1][0])}`
                      : dias.length === 1
                      ? formatColombiaDate(dias[0][0])
                      : "—"

                    const isExpanded = expandedGroups.has(grupoKey)

                    return (
                      <Card key={grupoKey} className="overflow-hidden border-t-4 border-t-blue-500">
                        {/* ── Encabezado del grupo (clickeable) ── */}
                        <CardHeader
                          className="bg-gradient-to-r from-blue-50 to-white dark:from-blue-950/20 dark:to-slate-900 py-3 px-4 cursor-pointer select-none hover:brightness-95 dark:hover:brightness-110 transition-all"
                          onClick={() => toggleGroup(grupoKey)}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-blue-500 shrink-0" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                              )}
                              <User className="h-5 w-5 text-blue-600 shrink-0" />
                              <CardTitle className="text-base font-bold text-slate-900 dark:text-white truncate">
                                {grupo.vendedor}
                              </CardTitle>
                              <Badge variant="outline" className="text-xs font-mono shrink-0">
                                <Calendar className="h-3 w-3 mr-1" />
                                {rangoFechas}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-3 text-sm ml-7 sm:ml-0">
                              <span className="text-slate-500">
                                Facturas: <strong className="text-slate-900 dark:text-white">{grupo.facturas.length}</strong>
                              </span>
                              <span className="hidden sm:inline text-slate-300">|</span>
                              <span className="hidden sm:inline text-slate-500">
                                Neto: <strong className="text-emerald-600">{formatCurrency(grupo.totalNeto)}</strong>
                              </span>
                            </div>
                          </div>
                        </CardHeader>

                        {isExpanded && (
                          <CardContent className="p-0">
                            {dias.map(([fechaKey, facturasDelDia]) => {
                              const totalVrDia = facturasDelDia.reduce((s, f) => s + getEffectiveVrFactura(f), 0)
                              const totalDevDia = facturasDelDia.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
                              const totalAbonoDia = facturasDelDia.reduce((s, f) => s + getAbonoValue(f), 0)
const totalNetoDia = Math.max(0, totalVrDia - totalDevDia)

                              return (
                                <div key={fechaKey} className="border-b border-slate-200 dark:border-slate-700 last:border-b-0">
                                  {/* ── Sub-header del día ── */}
                                  <div className="bg-slate-50 dark:bg-slate-800/40 px-4 py-2 flex items-center gap-3">
                                    <Calendar className="h-3.5 w-3.5 text-blue-500" />
                                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                                      {formatColombiaDate(fechaKey)}
                                    </span>
                                    <span className="text-xs text-slate-400">
                                      ({facturasDelDia.length} factura{facturasDelDia.length !== 1 ? "s" : ""})
                                    </span>
                                    <span className="text-xs text-slate-400 ml-auto hidden sm:inline">
                                      Neto: <strong className="text-emerald-600">{formatCurrency(totalNetoDia)}</strong>
                                    </span>
                                  </div>

                                  {/* ── Tabla de facturas del día ── */}
                                  <div className="overflow-x-auto">
                                    <Table>
                                      <TableHeader>
                                        <TableRow className="bg-slate-100 dark:bg-slate-800">
                                          <TableHead className="font-bold text-xs py-2 px-3 w-10">#</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3">No. Factura</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3">Población</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3">Cliente</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3 hidden md:table-cell">Razón Social</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3 text-center">Estado</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3 text-right">Vr. Factura</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3 text-right">Vr. Devolución</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3 text-right">Abono</TableHead>
                                          <TableHead className="font-bold text-xs py-2 px-3 text-right">Neto</TableHead>
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {facturasDelDia.map((factura, idx) => (
                                          <TableRow
                                            key={factura.id}
                                            className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                                              factura.devolucionEstado === "Aprobada"
                                                ? "bg-red-50/40 dark:bg-red-950/20"
                                                : factura.condicionPago === "Credito"
                                                ? "bg-amber-50/30 dark:bg-amber-950/10"
                                                : ""
                                            }`}
                                          >
                                            <TableCell className="py-2 px-3 text-xs text-center text-slate-500 font-mono">
                                              {idx + 1}
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-xs font-mono">
                                              <button
                                                onClick={async () => {
                                                  if (previewFacturaUrl) { URL.revokeObjectURL(previewFacturaUrl); setPreviewFacturaUrl("") }
                                                  setPreviewFactura(factura)
                                                  setPreviewFacturaLoading(true)
                                                  try {
                                                    const blob = await generateFacturaPdfBlob(factura)
                                                    setPreviewFacturaUrl(URL.createObjectURL(blob))
                                                  } catch {
                                                    toast({ title: "Error al generar vista previa", variant: "destructive" })
                                                  } finally {
                                                    setPreviewFacturaLoading(false)
                                                  }
                                                }}
                                                className="text-blue-600 hover:text-blue-800 hover:underline underline-offset-2 transition-colors cursor-pointer"
                                              >
                                                {factura.noFactura || "—"}
                                              </button>
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-xs">
                                              <span className="flex items-center gap-1">
                                                <MapPin className="h-3 w-3 text-slate-400" />
                                                {factura.poblacion || "—"}
                                              </span>
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-sm font-medium text-slate-900 dark:text-white max-w-[200px] truncate">
                                              {factura.nombreCliente}
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-xs text-slate-600 dark:text-slate-400 max-w-[180px] truncate hidden md:table-cell">
                                              {factura.razonSocial || "—"}
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-center">
                                              {getEstadoBadge(factura)}
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums">
                                              {formatCurrency(getEffectiveVrFactura(factura))}
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums text-red-600">
                                              {factura.vrDevolucion ? formatCurrency(factura.vrDevolucion) : "—"}
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-right">
                                              {factura.condicionPago === "Credito" ? (
                                                <Input
                                                  type="text"
                                                  inputMode="numeric"
                                                  placeholder="$0"
                                                  value={abonosEdit[factura.id] ?? (factura.abono ? String(factura.abono) : "")}
                                                  onChange={(e) => handleAbonoChange(factura.id, e.target.value)}
                                                  className="h-7 w-24 text-xs font-mono text-right"
                                                />
                                              ) : (
                                                <span className="text-xs text-slate-400">—</span>
                                              )}
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                                              {formatCurrency(Math.max(0, getEffectiveVrFactura(factura) - (factura.vrDevolucion || 0) - (factura.condicionPago === "Credito" ? getAbonoValue(factura) : 0)))}
                                            </TableCell>
                                          </TableRow>
                                        ))}
                                      </TableBody>
                                    </Table>
                                  </div>

                                  <div className="px-4 py-1.5 bg-slate-50/50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center justify-end">
                                      <div className="text-xs text-slate-500">
                                        Neto día: <strong className="text-slate-800 dark:text-slate-200">{formatCurrency(totalNetoDia)}</strong>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )
                            })}

                            {/* ── Totales generales del vendedor ── */}
                            <div className="border-t-2 border-slate-300 dark:border-slate-600">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 p-4">
                                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
                                    Total Vr. Factura
                                  </p>
                                  <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                                    {formatCurrency(grupo.totalVrFactura)}
                                  </p>
                                </div>

                                <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20">
                                  <p className="text-[10px] uppercase tracking-wider text-blue-600 font-semibold mb-1 flex items-center gap-1">
                                    <Package className="h-3 w-3" /> Total Entregado
                                  </p>
                                  <p className="text-lg font-bold text-blue-600 tabular-nums">
                                    {formatCurrency(grupo.totalVrFactura - grupo.totalDevoluciones)}
                                  </p>
                                </div>

                                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/20">
                                  <p className="text-[10px] uppercase tracking-wider text-red-600 font-semibold mb-1 flex items-center gap-1">
                                    <RotateCcw className="h-3 w-3" /> Devoluciones
                                  </p>
                                  <p className="text-lg font-bold text-red-600 tabular-nums">
                                    {formatCurrency(grupo.totalDevoluciones)}
                                  </p>
                                </div>

                                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20">
                                  <p className="text-[10px] uppercase tracking-wider text-amber-600 font-semibold mb-1 flex items-center gap-1">
                                    <CreditCard className="h-3 w-3" /> Abonos
                                  </p>
                                  <p className="text-lg font-bold text-amber-600 tabular-nums">
                                    {formatCurrency(grupo.facturas.reduce((s, f) => s + getAbonoValue(f), 0))}
                                  </p>
                                </div>

                                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/20">
                                  <p className="text-[10px] uppercase tracking-wider text-emerald-600 font-semibold mb-1 flex items-center gap-1">
                                    <TrendingUp className="h-3 w-3" /> Total Neto
                                  </p>
                                  <p className="text-lg font-bold text-emerald-600 tabular-nums">
                                    {formatCurrency(grupo.totalNeto)}
                                  </p>
                                </div>
                              </div>

                               {/* ── Gastos Viaje + Desc. Salud + Desc. Vendedor + Efectivo Recibido ── */}
                               <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3">
                                 <div className="flex flex-wrap items-center gap-4">
                                   <div className="flex items-center gap-2">
                                     <Label className="text-xs text-slate-500 whitespace-nowrap">Gastos Viaje:</Label>
                                     <Input
                                       type="text"
                                       inputMode="numeric"
                                       placeholder="$0"
                                       value={gastosViajeInput[grupoKey] ?? ""}
                                       onChange={(e) => handleGastosViajeChange(grupoKey, e.target.value)}
                                       className="h-8 text-sm font-mono w-28"
                                     />
                                   </div>
                                   <div className="flex items-center gap-2">
                                     <Label className="text-xs text-slate-500 whitespace-nowrap">Desc. Salud:</Label>
                                     <Input
                                       type="text"
                                       inputMode="numeric"
                                       placeholder="$0"
                                       value={descuentoSaludInput[grupoKey] ?? ""}
                                       onChange={(e) => handleDescuentoSaludChange(grupoKey, e.target.value)}
                                       className="h-8 text-sm font-mono w-28"
                                     />
                                   </div>
                                   <div className="flex items-center gap-2">
                                     <Label className="text-xs text-slate-500 whitespace-nowrap">Desc. Vendedor:</Label>
                                     <Input
                                       type="text"
                                       inputMode="numeric"
                                       placeholder="$0"
                                       value={descuentoVendedorInput[grupoKey] ?? ""}
                                       onChange={(e) => handleDescuentoVendedorChange(grupoKey, e.target.value)}
                                       className="h-8 text-sm font-mono w-28"
                                     />
                                   </div>
                                   <div className="flex items-center gap-2">
                                     <Label className="text-xs text-slate-500 whitespace-nowrap">Efectivo Recibido:</Label>
                                     <Input
                                       type="text"
                                       inputMode="numeric"
                                       placeholder="$0"
                                       value={efectivoRecibidoInput[grupoKey] ?? ""}
                                       onChange={(e) => handleEfectivoRecibidoChange(grupoKey, e.target.value)}
                                       className="h-8 text-sm font-mono w-28"
                                     />
                                   </div>
                                 </div>
                               </div>

                              {/* ── Total a Recibir ── */}
                              <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3">
                                <div className="flex items-center justify-end gap-2">
                                  <span className="text-xs text-slate-500">Total a Recibir:</span>
                                  <span className="text-xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
                                    {formatCurrency(totalARecibir)}
                                  </span>
                                </div>
                              </div>

                              {/* ── Créditos ── */}
                              {(() => {
                                const creditos = grupo.facturas
                                  .filter((f) => f.condicionPago === "Credito")
                                  .reduce((s, f) => s + Math.max(0, getEffectiveVrFactura(f) - (f.vrDevolucion || 0) - getAbonoValue(f)), 0)
                                const creditosDevueltos = grupo.facturas
                                  .filter((f) => f.condicionPago === "Credito")
                                  .reduce((s, f) => s + (f.vrDevolucion || 0), 0)
                                if (creditos > 0) {
                                  return (
                                    <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-2 bg-amber-50/50 dark:bg-amber-950/10">
                                      <div className="flex flex-wrap items-center gap-4 text-xs">
                                        <span className="text-slate-600">
                                          Créditos: <strong className="text-amber-600">{formatCurrency(creditos)}</strong>
                                        </span>
                                        <span className="text-slate-400">|</span>
                                        <span className="text-slate-600">
                                          Dev. Créditos: <strong className="text-red-600">{formatCurrency(creditosDevueltos)}</strong>
                                        </span>
                                        <span className="text-slate-400">|</span>
                                        <span className="text-slate-600">
                                          Por Cobrar: <strong className="text-blue-600">{formatCurrency(creditos)}</strong>
                                        </span>
                                      </div>
                                    </div>
                                  )
                                }
                                return null
                              })()}
                            </div>
                          </CardContent>
                        )}
                      </Card>
                    )
                  })}
              </div>

              {/* ── Paginación ── */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-700">
                  <div className="text-sm text-slate-500">
                    Mostrando {startIndex + 1}–{Math.min(endIndex, gruposFiltrados.length)} de {gruposFiltrados.length} grupos
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="h-8 text-xs bg-transparent"
                    >
                      <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                      Anterior
                    </Button>
                    <div className="flex gap-1">
                      {(() => {
                        const pages: (number | "...")[] = []
                        if (totalPages <= 7) {
                          for (let i = 1; i <= totalPages; i++) pages.push(i)
                        } else {
                          pages.push(1)
                          if (currentPage > 3) pages.push("...")
                          for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) pages.push(i)
                          if (currentPage < totalPages - 2) pages.push("...")
                          pages.push(totalPages)
                        }
                        return pages.map((page, idx) =>
                          page === "..." ? (
                            <span key={`e-${idx}`} className="px-2 py-1 text-sm text-slate-400 self-center">...</span>
                          ) : (
                            <Button
                              key={page}
                              variant={currentPage === page ? "default" : "outline"}
                              size="sm"
                              onClick={() => setCurrentPage(page)}
                              className={`h-8 text-xs min-w-[32px] ${currentPage === page ? "" : "bg-transparent"}`}
                            >
                              {page}
                            </Button>
                          )
                        )
                      })()}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="h-8 text-xs bg-transparent"
                    >
                      Siguiente
                      <ChevronRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </>
            )}
          </>
        )}

        {activeTab === "comisiones" && (
          <div className="space-y-4">
            {/* ── Comisiones Filters ── */}
            <Card>
              <CardContent className="p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Vendedor</Label>
                    <Select value={comFilterVendedor} onValueChange={setComFilterVendedor}>
                      <SelectTrigger className="h-9 text-sm cursor-pointer">
                        <SelectValue placeholder="Todos los vendedores" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos los vendedores</SelectItem>
                        {vendedoresLista.map((v) => (
                          <SelectItem key={v} value={v}>{v}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Desde</Label>
                    <Input
                      type="date"
                      value={comFilterDesde}
                      onChange={(e) => setComFilterDesde(e.target.value)}
                      className="h-9 text-sm cursor-pointer"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Hasta</Label>
                    <Input
                      type="date"
                      value={comFilterHasta}
                      onChange={(e) => setComFilterHasta(e.target.value)}
                      className="h-9 text-sm cursor-pointer"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs text-slate-400">
                    {comisionRows.length > 0 && (
                      <span>{comisionRows.length} línea{comisionRows.length !== 1 ? "s" : ""} · {new Set(comisionRows.map(r => r.vendedor)).size} vendedor{new Set(comisionRows.map(r => r.vendedor)).size !== 1 ? "es" : ""}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={exportComisionesPDF}
                      disabled={comExporting === "pdf" || !comisionRows.length}
                      className="h-8 text-xs gap-1.5"
                    >
                      {comExporting === "pdf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5 text-red-500" />}
                      PDF
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={exportComisionesXLSX}
                      disabled={comExporting === "xlsx" || !comisionRows.length}
                      className="h-8 text-xs gap-1.5"
                    >
                      {comExporting === "xlsx" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />}
                      Excel
                    </Button>
                    <div className="w-px h-5 bg-slate-200 dark:bg-slate-700" />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setComFilterVendedor("todos")
                        setComFilterDesde("")
                        setComFilterHasta("")
                      }}
                      className="h-8 text-xs text-slate-500 hover:text-slate-900"
                    >
                      Limpiar filtros
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* ── Tabla de comisiones ── */}
            {comisionRows.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center text-slate-500">
                  No hay datos de comisiones para mostrar
                </CardContent>
              </Card>
            ) : (
              (() => {
                const rowsPorVendedor: Record<string, ComisionRow[]> = {}
                for (const row of comisionRows) {
                  if (!rowsPorVendedor[row.vendedor]) rowsPorVendedor[row.vendedor] = []
                  rowsPorVendedor[row.vendedor].push(row)
                }

                return (
                  <div className="space-y-6">
                    {Object.entries(rowsPorVendedor).map(([vendedor, rows]) => {
                      const totalVenta = rows.reduce((s, r) => s + r.totalVenta, 0)
                      const totalCosto = rows.reduce((s, r) => s + r.totalCosto, 0)
                      const totalComision = rows.reduce((s, r) => s + r.comision, 0)
                      const totalUtilidad = rows.reduce((s, r) => s + r.utilidad, 0)
                      const comPage = comPagePorVendedor[vendedor] || 1
                      const comTotalPages = Math.ceil(rows.length / COM_ITEMS_PER_PAGE)
                      const comStartIdx = (comPage - 1) * COM_ITEMS_PER_PAGE
                      const comEndIdx = Math.min(comStartIdx + COM_ITEMS_PER_PAGE, rows.length)
                      const paginatedRows = rows.slice(comStartIdx, comEndIdx)
                      const setComPage = (p: number) => setComPagePorVendedor((prev) => ({ ...prev, [vendedor]: p }))

                      return (
                        <Card key={vendedor} className="overflow-hidden border-t-4 border-t-emerald-500">
                          <div className="sticky top-0 z-10">
                            <button
                              type="button"
                              onClick={() => toggleComVendedor(vendedor)}
                              className="w-full text-left"
                            >
                              <CardHeader className="bg-gradient-to-r from-emerald-50 to-white dark:from-emerald-950/20 dark:to-slate-900 py-3 px-4 hover:brightness-95 dark:hover:brightness-110 transition-all cursor-pointer">
                                <div className="flex items-center gap-3">
                                  {comExpandedVendedores.has(vendedor)
                                    ? <ChevronDown className="h-4 w-4 text-emerald-500 shrink-0" />
                                    : <ChevronRight className="h-4 w-4 text-emerald-500 shrink-0" />
                                  }
                                  <User className="h-5 w-5 text-emerald-600 shrink-0" />
                                  <CardTitle className="text-base font-bold text-slate-900 dark:text-white">
                                    {vendedor}
                                  </CardTitle>
                                   <span className="text-xs text-slate-400 ml-auto">
                                     {rows.length} producto{rows.length !== 1 ? "s" : ""} · Venta: {formatCurrency(totalVenta)} · Comisión: {formatCurrency(totalComision - getDescuentoSalud(vendedor) - getDescuentoVendedor(vendedor))} · Utilidad: {formatCurrency(totalUtilidad)}
                                   </span>
                                </div>
                              </CardHeader>
                            </button>
                          </div>
                          {comExpandedVendedores.has(vendedor) && (
                          <CardContent className="p-0">
                              {/* ── Totales por vendedor ── */}
                              <div className="border-b border-slate-200 dark:border-slate-700 p-3 bg-slate-50 dark:bg-slate-800/40">
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                                  <div>
                                    <span className="text-slate-500">Total Venta:</span>
                                    <p className="font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(totalVenta)}</p>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">Total Costo:</span>
                                    <p className="font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(totalCosto)}</p>
                                  </div>
                                  <div>
                                   <span className="text-slate-500">Comisión:</span>
                                   {(() => {
                                     const descSalud = getDescuentoSalud(vendedor)
                                     const descVendedor = getDescuentoVendedor(vendedor)
                                     const comNeta = totalComision - descSalud - descVendedor
                                     return (
                                       <p className="font-bold text-amber-600 tabular-nums">
                                         {formatCurrency(comNeta)}
                                         {(descSalud > 0 || descVendedor > 0) && (
                                           <span className="block text-[10px] font-normal text-slate-400">Bruto: {formatCurrency(totalComision)}</span>
                                         )}
                                       </p>
                                     )
                                   })()}
                                  </div>
                                  <div>
                                    <span className="text-slate-500">Utilidad:</span>
                                    <p className="font-bold text-emerald-600 tabular-nums">{formatCurrency(totalUtilidad)}</p>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">Margen:</span>
                                    <p className="font-bold text-blue-600 tabular-nums">{totalVenta > 0 ? ((totalUtilidad / totalVenta) * 100).toFixed(1) : "0.0"}%</p>
                                  </div>
                                </div>
                                {(() => {
                                 const descSalud = getDescuentoSalud(vendedor)
                                 const descVendedor = getDescuentoVendedor(vendedor)
                                 const comisionNeta = totalComision - descSalud - descVendedor
                                 if (descSalud > 0 || descVendedor > 0) {
                                   return (
                                     <div className="flex flex-wrap items-center gap-4 mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-xs">
                                       {descSalud > 0 && (
                                         <span className="text-slate-500">Desc. Salud: <strong className="text-red-600">-{formatCurrency(descSalud)}</strong></span>
                                       )}
                                       {descVendedor > 0 && (
                                         <span className="text-slate-500">Desc. Vendedor: <strong className="text-red-600">-{formatCurrency(descVendedor)}</strong></span>
                                       )}
                                       <span className="text-slate-500">Comisión Neta: <strong className="text-emerald-600">{formatCurrency(comisionNeta)}</strong></span>
                                     </div>
                                   )
                                 }
                                 return null
                               })()}
                             </div>

                            {/* ── Tabla ── */}
                            <div className="overflow-x-auto">
                              <Table>
                                <TableHeader>
                                  <TableRow className="bg-slate-100 dark:bg-slate-800">
                                    <TableHead className="font-bold text-xs py-2 px-3 w-10">#</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3">Factura</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3">Referencia</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-center">Cant</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3">Descripción</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-center w-12">PV</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-right">Vr. Costo</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-right">Total Costo</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-right">Vr. Venta</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-right">Total Venta</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-right">% Comisión</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-right">Comisión</TableHead>
                                    <TableHead className="font-bold text-xs py-2 px-3 text-right">Utilidad</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {paginatedRows.map((row, idx) => {
                                    const globalIdx = comStartIdx + idx
                                    return (
                                    <TableRow key={`${row.noFactura}-${row.codigo}-${globalIdx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                      <TableCell className="py-2 px-3 text-xs text-center text-slate-500 font-mono">{globalIdx + 1}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs font-mono text-slate-600">
                                        <button
                                          onClick={async () => {
                                            if (previewFacturaUrl) { URL.revokeObjectURL(previewFacturaUrl); setPreviewFacturaUrl("") }
                                            for (const g of grupos || []) {
                                              const f = g.facturas.find(fa => fa.noFactura === row.noFactura)
                                              if (f) {
                                                setPreviewFactura(f)
                                                setPreviewFacturaLoading(true)
                                                try {
                                                  const blob = await generateFacturaPdfBlob(f)
                                                  setPreviewFacturaUrl(URL.createObjectURL(blob))
                                                } catch {
                                                  toast({ title: "Error al generar vista previa", variant: "destructive" })
                                                } finally {
                                                  setPreviewFacturaLoading(false)
                                                }
                                                break
                                              }
                                            }
                                          }}
                                          className="text-blue-600 hover:text-blue-800 hover:underline underline-offset-2 transition-colors cursor-pointer"
                                        >
                                          {row.noFactura || "—"}
                                        </button>
                                      </TableCell>
                                      <TableCell className="py-2 px-3 text-xs font-mono text-blue-600 font-medium">{row.codigo || "—"}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-center font-mono">{row.cantidad}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs max-w-[200px] truncate">{row.nombre || "—"}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-center font-mono">
                                        {row.precioTier !== "—" ? (
                                          <span className={`inline-flex items-center justify-center w-14 h-5 rounded text-[10px] font-bold ${
                                            row.precioTier === "Base"
                                              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                                              : row.precioTier === "Aleatorio"
                                              ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300"
                                              : "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                                          }`}>
                                            {row.precioTier}
                                          </span>
                                        ) : (
                                          <span className="text-slate-300">—</span>
                                        )}
                                      </TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums">{formatCurrency(row.vrCosto)}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums">{formatCurrency(row.totalCosto)}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums">{formatCurrency(row.vrVenta)}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums font-medium">{formatCurrency(row.totalVenta)}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums">{row.pctComision}%</TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums text-amber-600 font-medium">{formatCurrency(row.comision)}</TableCell>
                                      <TableCell className="py-2 px-3 text-xs text-right font-mono tabular-nums font-bold text-emerald-600">{formatCurrency(row.utilidad)}</TableCell>
                                    </TableRow>
                                  )})}
                                </TableBody>
                              </Table>
                            </div>

                            {/* ── Paginación ── */}
                            {comTotalPages > 1 && (
                              <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                                <span className="text-xs text-slate-500">
                                  Mostrando {comStartIdx + 1}–{comEndIdx} de {rows.length}
                                </span>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-xs"
                                    disabled={comPage <= 1}
                                    onClick={() => setComPage(comPage - 1)}
                                  >
                                    <ChevronLeft className="h-3 w-3" />
                                    Anterior
                                  </Button>
                                  <span className="text-xs text-slate-500 px-2">
                                    {comPage} / {comTotalPages}
                                  </span>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-xs"
                                    disabled={comPage >= comTotalPages}
                                    onClick={() => setComPage(comPage + 1)}
                                  >
                                    Siguiente
                                    <ChevronRight className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                            )}

                             {/* ── Totales por vendedor (abajo) ── */}
                             <div className="border-t border-slate-200 dark:border-slate-700 p-3 bg-slate-50 dark:bg-slate-800/40">
                               <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                                 <div>
                                   <span className="text-slate-500">Total Venta:</span>
                                   <p className="font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(totalVenta)}</p>
                                 </div>
                                 <div>
                                   <span className="text-slate-500">Total Costo:</span>
                                   <p className="font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(totalCosto)}</p>
                                 </div>
                                 <div>
                                   <span className="text-slate-500">Comisión:</span>
                                   {(() => {
                                     const descSalud = getDescuentoSalud(vendedor)
                                     const descVendedor = getDescuentoVendedor(vendedor)
                                     const comNeta = totalComision - descSalud - descVendedor
                                     return (
                                       <p className="font-bold text-amber-600 tabular-nums">
                                         {formatCurrency(comNeta)}
                                         {(descSalud > 0 || descVendedor > 0) && (
                                           <span className="block text-[10px] font-normal text-slate-400">Bruto: {formatCurrency(totalComision)}</span>
                                         )}
                                       </p>
                                     )
                                   })()}
                                 </div>
                                 <div>
                                   <span className="text-slate-500">Utilidad:</span>
                                   <p className="font-bold text-emerald-600 tabular-nums">{formatCurrency(totalUtilidad)}</p>
                                 </div>
                                 <div>
                                   <span className="text-slate-500">Margen:</span>
                                   <p className="font-bold text-blue-600 tabular-nums">{totalVenta > 0 ? ((totalUtilidad / totalVenta) * 100).toFixed(1) : "0.0"}%</p>
                                 </div>
                               </div>
                               {/* ── Descuentos + Comisión Neta ── */}
                               <div className="flex flex-wrap items-center gap-4 mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                                 <div className="flex items-center gap-2">
                                   <Label className="text-xs text-slate-500 whitespace-nowrap">Desc. Salud:</Label>
                                   <Input
                                     type="text"
                                     inputMode="numeric"
                                     placeholder="$0"
                                     value={descuentoSaludInput[vendedor] ?? ""}
                                     onChange={(e) => handleDescuentoSaludChange(vendedor, e.target.value)}
                                     className="h-7 text-xs font-mono w-24"
                                   />
                                 </div>
                                 <div className="flex items-center gap-2">
                                   <Label className="text-xs text-slate-500 whitespace-nowrap">Desc. Vendedor:</Label>
                                   <Input
                                     type="text"
                                     inputMode="numeric"
                                     placeholder="$0"
                                     value={descuentoVendedorInput[vendedor] ?? ""}
                                     onChange={(e) => handleDescuentoVendedorChange(vendedor, e.target.value)}
                                     className="h-7 text-xs font-mono w-24"
                                   />
                                 </div>
                                 {(() => {
                                   const descSalud = getDescuentoSalud(vendedor)
                                   const descVendedor = getDescuentoVendedor(vendedor)
                                   if (descSalud > 0 || descVendedor > 0) {
                                     return (
                                       <>
                                         <span className="text-slate-300">|</span>
                                         <span className="text-xs text-slate-500">
                                           Comisión Neta: <strong className="text-emerald-600">{formatCurrency(totalComision - descSalud - descVendedor)}</strong>
                                         </span>
                                       </>
                                     )
                                   }
                                   return null
                                 })()}
                               </div>
                             </div>
                          </CardContent>
                          )}
                        </Card>
                      )
                    })}

                      {/* ── Totales generales ── */}
                        <Card className="bg-gradient-to-r from-emerald-50 to-blue-50 dark:from-emerald-950/10 dark:to-blue-950/10">
                          <CardContent className="p-4">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                              <div>
                                <span className="text-xs text-slate-500">Total Ventas</span>
                                <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(comisionRows.reduce((s, r) => s + r.totalVenta, 0))}</p>
                              </div>
                              <div>
                                <span className="text-xs text-slate-500">Total Costos</span>
                                <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(comisionRows.reduce((s, r) => s + r.totalCosto, 0))}</p>
                              </div>
                              <div>
                                <span className="text-xs text-slate-500">Total Comisiones</span>
                                <p className="text-lg font-bold text-amber-600 tabular-nums">{formatCurrency(comisionRows.reduce((s, r) => s + r.comision, 0))}</p>
                              </div>
                              <div>
                                <span className="text-xs text-slate-500">Total Utilidad</span>
                                <p className="text-lg font-bold text-emerald-600 tabular-nums">{formatCurrency(comisionRows.reduce((s, r) => s + r.utilidad, 0))}</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                  </div>
                )
              })()
            )}

           </div>
         )}
 
         {/* ── Preview Factura ── */}
            <Dialog open={!!previewFactura} onOpenChange={(open) => { if (!open) { setPreviewFactura(null); if (previewFacturaUrl) { URL.revokeObjectURL(previewFacturaUrl); setPreviewFacturaUrl("") } } }}>
              <DialogContent className="max-w-6xl max-h-[90vh] h-[90vh] flex flex-col">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-base">
                    <FileText className="h-4 w-4 text-blue-600" />
                    Factura {previewFactura?.noFactura}
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-auto h-7 text-xs gap-1"
                      onClick={() => previewFacturaUrl && window.open(previewFacturaUrl, "_blank")}
                      disabled={!previewFacturaUrl}
                    >
                      <Eye className="h-3 w-3" />
                      Abrir en nueva pestaña
                    </Button>
                  </DialogTitle>
                </DialogHeader>
                <div className="flex-1 min-h-0 rounded-lg overflow-hidden bg-muted/20">
                  {previewFacturaLoading ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="flex flex-col items-center gap-3">
                        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        <span className="text-sm text-slate-500">Generando vista previa...</span>
                      </div>
                    </div>
                  ) : previewFacturaUrl ? (
                    <embed
                      src={previewFacturaUrl + "#toolbar=1&navpanes=0&scrollbar=1&zoom=page-fit"}
                      type="application/pdf"
                      className="h-full w-full"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full text-sm text-slate-400">
                      No se pudo generar la vista previa.
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
      </div>
    </ProtectedRoute>
  )
}
