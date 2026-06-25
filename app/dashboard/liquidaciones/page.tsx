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
  ChevronDown,
  ChevronRight,
  FileDown,
  FileSpreadsheet,
  ChevronLeft,
} from "lucide-react"
import { getInsforge, nowISO } from "@/lib/insforge"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import * as XLSX from "xlsx"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"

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

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value)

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
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [abonosEdit, setAbonosEdit] = useState<Record<string, string>>({})
  const debounceAbono = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const [currentPage, setCurrentPage] = useState(1)
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null)

  // ── Persistencia de Gastos Viaje y Desc. Salud ──
  const gastosViajeRef = useRef(gastosViajeInput)
  gastosViajeRef.current = gastosViajeInput
  const descuentoSaludRef = useRef(descuentoSaludInput)
  descuentoSaludRef.current = descuentoSaludInput
  const debounceSave = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const saveGastosConfig = useCallback(async (vendedor: string, fecha: string, gastosViaje: number, descuentoSalud: number) => {
    try {
      const insforge = getInsforge()
      const { error } = await insforge.database.rpc("upsert_liquidaciones_gastos", {
        p_vendedor: vendedor,
        p_fecha: fecha,
        p_gastos_viaje: gastosViaje,
        p_descuento_salud: descuentoSalud,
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
        const insforge = getInsforge()
        await insforge.database.from("facturas").update({ abono: Number(cleaned || "0") }).eq("id", facturaId)
      } catch (err) {
        toast({ title: "Error al guardar abono", description: "No se pudo guardar el abono", variant: "destructive" })
      }
    }, 600)
  }

  const getAbonoValue = (factura: Factura) => Number(abonosEdit[factura.id] ?? (factura.abono ?? 0))

  const scheduleSave = useCallback((key: string) => {
    if (debounceSave.current[key]) clearTimeout(debounceSave.current[key])
    debounceSave.current[key] = setTimeout(async () => {
      if (!key) return
      const gastosViaje = Number(gastosViajeRef.current[key] || "0")
      const descuentoSalud = Number(descuentoSaludRef.current[key] || "0")
      await saveGastosConfig(key, "general", gastosViaje, descuentoSalud)
    }, 600)
  }, [saveGastosConfig])

  // Cargar valores existentes al montar
  useEffect(() => {
    ;(async () => {
      const insforge = getInsforge()
      const { data } = await insforge.database.from("liquidaciones_gastos").select()
      if (data) {
        const gastos: Record<string, string> = {}
        const salud: Record<string, string> = {}
        const seenVendedor = new Set<string>()
        // Tomar el registro más reciente de cada vendedor
        const rows = (data as Array<Record<string, unknown>>).sort(
          (a, b) => String(b.fecha || "").localeCompare(String(a.fecha || ""))
        )
        for (const row of rows) {
          const vendedor = (row.vendedor as string) || ""
          if (!vendedor || seenVendedor.has(vendedor)) continue
          seenVendedor.add(vendedor)
          if (row.gastos_viaje) gastos[vendedor] = String(row.gastos_viaje)
          if (row.descuento_salud) salud[vendedor] = String(row.descuento_salud)
        }
        setGastosViajeInput(gastos)
        setDescuentoSaludInput(salud)
      }
    })()
  }, [])

  const loadLiquidacionesData = useCallback(async () => {
    const insforge = getInsforge()

    const { data: facturasData } = await insforge.database
      .from("facturas")
      .select()
      .eq("anulada", false)

    const mappedFacturas: Factura[] = (facturasData || []).map((row: Record<string, unknown>) => ({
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
    }))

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
      grupo.totalVrFactura += f.vrFactura || 0
      grupo.totalDevoluciones += f.vrDevolucion || 0
      grupo.totalAbonos += f.condicionPago === "Credito" ? (f.abono || 0) : 0
      grupo.totalNeto += (f.vrFactura || 0) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? (f.abono || 0) : 0)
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
      const totalVrFactura = facturasFiltradas.reduce((s, f) => s + (f.vrFactura || 0), 0)
      const totalDevoluciones = facturasFiltradas.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
      const totalAbonos = facturasFiltradas.reduce((s, f) => s + (f.condicionPago === "Credito" ? getAbonoValue(f) : 0), 0)
      const totalNeto = facturasFiltradas.reduce((s, f) => s + (f.vrFactura || 0) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? getAbonoValue(f) : 0), 0)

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

  const getGastosViaje = (key: string) => Number(gastosViajeInput[key] || "0")
  const getDescuentoSalud = (key: string) => Number(descuentoSaludInput[key] || "0")

  const getTotalARecibir = (grupo: GrupoLiquidacion) => {
    const key = grupo.vendedor
    return grupo.totalNeto - getGastosViaje(key) - getDescuentoSalud(key)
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
    if (factura.devolucionEstado === "Aprobada" && factura.vrDevolucion >= factura.vrFactura) {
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
      if (searchText) filterParts.push(`Buscar: ${searchText}`)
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
        doc.setFont(undefined, "bold")
        const diasLabel = dias.length > 1
          ? `${formatColombiaDate(dias[0][0])} – ${formatColombiaDate(dias[dias.length - 1][0])}`
          : formatColombiaDate(dias[0][0])
        doc.text(`${grupo.vendedor} (${diasLabel})`, 14, yOffset)
        yOffset += 6

        doc.setFont(undefined, "normal")
        doc.setFontSize(7)

        const tableHead = ["No. Factura", "Población", "Cliente", "Estado", "Vr. Factura", "Vr. Devolución", "Abono", "Neto"]

        for (const [fechaKey, facturasDelDia] of dias) {
          if (yOffset > pageH - 45) {
            doc.addPage()
            yOffset = 15
          }

          // Day sub-header
          doc.setFontSize(8)
          doc.setFont(undefined, "bold")
          doc.setTextColor(59, 130, 246)
          doc.text(formatColombiaDate(fechaKey), 14, yOffset)
          yOffset += 4
          doc.setFont(undefined, "normal")
          doc.setFontSize(7)
          doc.setTextColor(0)

          const tableBody = facturasDelDia.map((f) => [
            f.noFactura || "—",
            f.poblacion || "—",
            f.nombreCliente || "—",
            f.devolucionEstado === "Aprobada" && f.vrDevolucion >= f.vrFactura
              ? "DEVOLUCION"
              : f.condicionPago === "Credito"
              ? "PENDIENTE"
              : "CONTADO",
            formatCurrency(f.vrFactura || 0),
            f.vrDevolucion ? formatCurrency(f.vrDevolucion) : "—",
            formatCurrency(getAbonoValue(f)),
            formatCurrency((f.vrFactura || 0) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? getAbonoValue(f) : 0)),
          ])

          // Day totals row
          const totalVrDia = facturasDelDia.reduce((s, f) => s + (f.vrFactura || 0), 0)
          const totalDevDia = facturasDelDia.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
          const totalAbonoDia = facturasDelDia.reduce((s, f) => s + (f.condicionPago === "Credito" ? getAbonoValue(f) : 0), 0)
          const totalNetoDia = totalVrDia - totalDevDia - totalAbonoDia
          tableBody.push([
            { content: "Subtotal día", colSpan: 4, styles: { fontStyle: "bold", fillColor: [240, 240, 240], fontSize: 6 } } as any,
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
              1: { cellWidth: 20 },
              2: { cellWidth: 35 },
              3: { cellWidth: 18, halign: "center" },
              4: { cellWidth: 28, halign: "right" },
              5: { cellWidth: 28, halign: "right" },
              6: { cellWidth: 28, halign: "right" },
              7: { cellWidth: 28, halign: "right" },
            },
            margin: { left: 14, right: 14 },
          })

          yOffset = (doc as any).lastAutoTable.finalY + 5
        }

        // Grand total for seller
        if (yOffset > pageH - 20) {
          doc.addPage()
          yOffset = 15
        }
        doc.setFontSize(8)
        doc.setFont(undefined, "bold")
        doc.text(`Total ${grupo.vendedor}: Neto ${formatCurrency(grupo.totalNeto)}`, 14, yOffset)
        yOffset += 8
        doc.setFont(undefined, "normal")
        doc.setFontSize(7)
      }

      doc.save(`liquidaciones_${new Date().toISOString().slice(0, 10)}.pdf`)
      toast({ title: "PDF exportado", description: "Liquidaciones exportadas correctamente" })
    } catch (err) {
      toast({ title: "Error al exportar PDF", description: "Intenta de nuevo", variant: "destructive" })
    } finally {
      setExporting(null)
    }
  }, [gruposFiltrados, filterVendedor, filterDesde, filterHasta, searchText, toast])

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
          rows.push(["No. Factura", "Población", "Cliente", "Razón Social", "Estado", "Vr. Factura", "Vr. Devolución", "Abono", "Neto"])

          for (const f of facturasDelDia) {
            rows.push([
              f.noFactura || "—",
              f.poblacion || "—",
              f.nombreCliente || "—",
              f.razonSocial || "—",
              f.devolucionEstado === "Aprobada" && f.vrDevolucion >= f.vrFactura
                ? "DEVOLUCION"
                : f.condicionPago === "Credito"
                ? "PENDIENTE"
                : "CONTADO",
              f.vrFactura || 0,
              f.vrDevolucion || 0,
              getAbonoValue(f),
              (f.vrFactura || 0) - (f.vrDevolucion || 0) - (f.condicionPago === "Credito" ? getAbonoValue(f) : 0),
            ])
          }

          const totalVrDia = facturasDelDia.reduce((s, f) => s + (f.vrFactura || 0), 0)
          const totalDevDia = facturasDelDia.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
          const totalAbonoDia = facturasDelDia.reduce((s, f) => s + (f.condicionPago === "Credito" ? getAbonoValue(f) : 0), 0)
          const totalNetoDia = totalVrDia - totalDevDia - totalAbonoDia
          rows.push([
            "Subtotal día", "", "", "", "",
            totalVrDia, totalDevDia, totalAbonoDia, totalNetoDia,
          ])
          rows.push([])
        }

        rows.push([
          `Total ${grupo.vendedor}`, "", "", "", "",
          grupo.totalVrFactura,
          grupo.totalDevoluciones,
          grupo.totalAbonos,
          grupo.totalNeto,
        ])
        rows.push([])
      }

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.aoa_to_sheet(rows)
      ws["!cols"] = [
        { wch: 14 }, { wch: 16 }, { wch: 24 }, { wch: 24 },
        { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
      ]
      XLSX.utils.book_append_sheet(wb, ws, "Liquidaciones")
      XLSX.writeFile(wb, `liquidaciones_${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast({ title: "Excel exportado", description: "Liquidaciones exportadas correctamente" })
    } catch (err) {
      toast({ title: "Error al exportar Excel", description: "Intenta de nuevo", variant: "destructive" })
    } finally {
      setExporting(null)
    }
  }, [gruposFiltrados, filterVendedor, filterDesde, filterHasta, toast])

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
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px ${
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <Label className="text-xs text-transparent select-none mb-1 block"> </Label>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        placeholder="Buscar vendedor..."
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        className="pl-8 h-9 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <Label className="text-xs text-transparent select-none mb-1 block"> </Label>
                    <Select value={filterVendedor} onValueChange={setFilterVendedor}>
                      <SelectTrigger className="h-9 text-sm">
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
                      className="h-9 text-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Hasta</Label>
                    <Input
                      type="date"
                      value={filterHasta}
                      onChange={(e) => setFilterHasta(e.target.value)}
                      className="h-9 text-sm"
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
                        setSearchText("")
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
                              const totalVrDia = facturasDelDia.reduce((s, f) => s + (f.vrFactura || 0), 0)
                              const totalDevDia = facturasDelDia.reduce((s, f) => s + (f.vrDevolucion || 0), 0)
                              const totalAbonoDia = facturasDelDia.reduce((s, f) => s + getAbonoValue(f), 0)
                              const totalNetoDia = totalVrDia - totalDevDia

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
                                            <TableCell className="py-2 px-3 text-xs font-mono text-blue-600 font-medium">
                                              {factura.noFactura || "—"}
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
                                              {formatCurrency(factura.vrFactura || 0)}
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
                                              {formatCurrency((factura.vrFactura || 0) - (factura.vrDevolucion || 0) - (factura.condicionPago === "Credito" ? getAbonoValue(factura) : 0))}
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
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4">
                                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
                                    Total Vr. Factura
                                  </p>
                                  <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                                    {formatCurrency(grupo.totalVrFactura)}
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

                              {/* ── Gastos Viaje + Desc. Salud (general por vendedor) ── */}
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
                                  .reduce((s, f) => s + (f.vrFactura || 0), 0)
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
                                          Por Cobrar: <strong className="text-blue-600">{formatCurrency(creditos - creditosDevueltos)}</strong>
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
      </div>
    </ProtectedRoute>
  )
}
