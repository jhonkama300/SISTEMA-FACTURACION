"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { useState, useEffect, useCallback, useMemo } from "react"
import { getInsforge, selectAll } from "@/lib/insforge"
import { isSuperUser } from "@/lib/super-user"
import { useToast } from "@/hooks/use-toast"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { Button } from "@/components/ui/button"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Package,
  FileText,
  Users,
  Search,
  Loader2,
  ClipboardList,
  TrendingDown,
  DollarSign,
  X,
  FileSpreadsheet,
  FileDown,
} from "lucide-react"
import { DateTimePicker } from "@/components/ui/datetime-picker"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

interface Producto {
  codigo?: string
  referencia?: string
  nombre?: string
  descripcion?: string
  cantidad: number
  precioUnitario?: number
  precio?: number
  vrVenta?: number
  descuentoPorcentaje?: number
  descuentoBruto?: number
  subtotal?: number
  total?: number
}

interface Factura {
  id: string
  noFactura: string
  fecha: string
  nombreCliente: string
  razonSocial: string
  vendedor: string
  productos: Producto[]
  total: number
  vrFactura: number
  anulada: boolean
}

interface ProductoConsolidado {
  codigo: string
  nombre: string
  cantidadTotal: number
  precioUnit: number
  descuentoTotal: number
  subtotalTotal: number
  facturas: string[]
}

function formatCurrency(v: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v)
}

function formatDate(dateStr: string) {
  if (!dateStr) return "—"
  const d = new Date(dateStr)
  return d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" })
}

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

export default function CarguePage() {
  const { toast } = useToast()
  const [vendedores, setVendedores] = useState<string[]>([])
  const [vendedorSeleccionado, setVendedorSeleccionado] = useState<string>("todos")
  const [expandidas, setExpandidas] = useState<Set<string>>(new Set())
  const [searchFactura, setSearchFactura] = useState("")
  const [mostrarConsolidado, setMostrarConsolidado] = useState(false)
  const [filterDesde, setFilterDesde] = useState<Date | null>(null)
  const [filterHasta, setFilterHasta] = useState<Date | null>(null)
  const [paginaActual, setPaginaActual] = useState(1)
  const ITEMS_POR_PAGINA = 20

  // Cargar vendedores
  useEffect(() => {
    const insforge = getInsforge()
    insforge.database.from("usuarios")
      .select("identificacion,nombre,rol")
      .eq("rol", "Vendedor")
      .then(({ data }) => {
        const nombres = ((data || []) as any[])
          .filter((u) => !isSuperUser(u.identificacion))
          .map((u) => u.nombre)
          .filter(Boolean)
          .sort()
        setVendedores(nombres)
      })
  }, [])

  const loadFacturas = useCallback(async (): Promise<Factura[]> => {
    const data = await selectAll<any>("facturas")
    return (data || [])
      .map((row) => ({
        id: row.id as string,
        noFactura: (row.no_factura as string) || "",
        fecha: (row.fecha as string) || "",
        nombreCliente: (row.nombre_cliente as string) || "",
        razonSocial: (row.razon_social as string) || "",
        vendedor: (row.vendedor as string) || "",
        productos: (row.productos as Producto[]) || [],
        total: Number(row.total || 0),
        vrFactura: Number(row.vr_factura || 0),
        anulada: Boolean(row.anulada || false),
      }))
      .filter((f: Factura) => !f.anulada)
      .sort((a: Factura, b: Factura) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
  }, [])

  const { data: facturasData, loading } = useRealtimeData(loadFacturas, ["facturas"])

  const toggleFactura = (id: string) => {
    setExpandidas((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const expandirTodas = () => setExpandidas(new Set(facturasFiltradas.map((f) => f.id)))
  const colapsarTodas = () => setExpandidas(new Set())

  const facturasFiltradas = useMemo(() => {
    return (facturasData || []).filter((f) => {
      if (vendedorSeleccionado !== "todos" && f.vendedor !== vendedorSeleccionado) return false
      if (searchFactura) {
        const s = searchFactura.toLowerCase()
        const matchSearch =
          f.noFactura.toLowerCase().includes(s) ||
          f.nombreCliente.toLowerCase().includes(s) ||
          f.razonSocial.toLowerCase().includes(s)
        if (!matchSearch) return false
      }
      if (filterDesde || filterHasta) {
        const d = f.fecha ? toColombiaDate(f.fecha) : ""
        if (!d) return false
        if (filterDesde) {
          const strDesde = filterDesde.toISOString().slice(0, 10)
          if (d < strDesde) return false
        }
        if (filterHasta) {
          const strHasta = filterHasta.toISOString().slice(0, 10)
          if (d > strHasta) return false
        }
      }
      return true
    })
  }, [facturasData, vendedorSeleccionado, searchFactura, filterDesde, filterHasta])

  // Reset page when filters change
  useEffect(() => {
    setPaginaActual(1)
  }, [facturasData, vendedorSeleccionado, searchFactura, filterDesde, filterHasta])

  const paginatedFacturas = useMemo(() => {
    const start = (paginaActual - 1) * ITEMS_POR_PAGINA
    return facturasFiltradas.slice(start, start + ITEMS_POR_PAGINA)
  }, [facturasFiltradas, paginaActual])

  const totalPaginas = Math.max(1, Math.ceil(facturasFiltradas.length / ITEMS_POR_PAGINA))

  // Consolidado de productos
  const consolidado = useMemo((): ProductoConsolidado[] => {
    const map = new Map<string, ProductoConsolidado>()
    facturasFiltradas.forEach((f) => {
      ;(f.productos || []).forEach((p) => {
        const key = p.codigo || p.referencia || p.nombre || "sin-codigo"
        const qty = Number(p.cantidad || 0)
        const precio = Number(p.precioUnitario || p.precio || p.vrVenta || 0)
        const bruto = qty * precio
        const pct = Number(p.descuentoPorcentaje || 0)
        const desc = p.descuentoBruto != null ? Number(p.descuentoBruto) : bruto * (pct / 100)
        const subtotal = Number(p.subtotal || p.total || bruto - desc)

        if (map.has(key)) {
          const existing = map.get(key)!
          existing.cantidadTotal += qty
          existing.descuentoTotal += desc
          existing.subtotalTotal += subtotal
          if (!existing.facturas.includes(f.noFactura)) existing.facturas.push(f.noFactura)
        } else {
          map.set(key, {
            codigo: key,
            nombre: p.nombre || p.descripcion || key,
            cantidadTotal: qty,
            precioUnit: precio,
            descuentoTotal: desc,
            subtotalTotal: subtotal,
            facturas: [f.noFactura],
          })
        }
      })
    })
    return Array.from(map.values()).sort((a, b) => b.cantidadTotal - a.cantidadTotal)
  }, [facturasFiltradas])

  const totalGeneral = facturasFiltradas.reduce((s, f) => s + (f.vrFactura || f.total || 0), 0)
  const totalProductos = consolidado.reduce((s, p) => s + p.cantidadTotal, 0)
  const totalDescuentos = consolidado.reduce((s, p) => s + p.descuentoTotal, 0)
  const totalSubtotal = consolidado.reduce((s, p) => s + p.subtotalTotal, 0)

  const vendedorLabel = vendedorSeleccionado === "todos" ? "Todos los vendedores" : vendedorSeleccionado
  const rangoLabel = filterDesde || filterHasta
    ? `${filterDesde ? filterDesde.toLocaleDateString("es-CO") : "..."} - ${filterHasta ? filterHasta.toLocaleDateString("es-CO") : "..."}`
    : "Sin filtro de fecha"

  function exportarExcel() {
    const wb = XLSX.utils.book_new()
    const rows: (string | number)[][] = [
      [`Consolidado de Cargue — ${vendedorLabel}`],
      [`Rango: ${rangoLabel}`],
      [`Facturas: ${facturasFiltradas.length} | Unidades: ${totalProductos}`],
      [],
      ["Código", "Producto", "Unidades", "Precio Unit.", "Desc. Total", "Subtotal", "Facturas"],
      ...consolidado.map((p) => [
        p.codigo,
        p.nombre,
        p.cantidadTotal,
        p.precioUnit,
        p.descuentoTotal,
        p.subtotalTotal,
        p.facturas.join(", "),
      ]),
      [],
      ["", "", "", "", "Total descuentos:", totalDescuentos, ""],
      ["", "", "", "", "Total general:", totalSubtotal, ""],
    ]
    const ws = XLSX.utils.aoa_to_sheet(rows)
    ws["!cols"] = [{ wch: 14 }, { wch: 36 }, { wch: 10 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 40 }]
    XLSX.utils.book_append_sheet(wb, ws, "Consolidado")
    const archivo = `cargue_consolidado_${vendedorSeleccionado}_${new Date().toISOString().slice(0, 10)}.xlsx`
    XLSX.writeFile(wb, archivo)
  }

  function exportarPDF() {
    const doc = new jsPDF({ orientation: "landscape" })
    doc.setFontSize(14)
    doc.text(`Consolidado de Cargue — ${vendedorLabel}`, 14, 15)
    doc.setFontSize(9)
    doc.setTextColor(120)
    doc.text(`Rango: ${rangoLabel}  |  Facturas: ${facturasFiltradas.length}  |  Unidades: ${totalProductos}`, 14, 22)
    doc.setTextColor(0)
    autoTable(doc, {
      startY: 27,
      head: [["Código", "Producto", "Unidades", "Precio Unit.", "Desc. Total", "Subtotal", "Facturas"]],
      body: [
        ...consolidado.map((p) => [
          p.codigo,
          p.nombre,
          p.cantidadTotal,
          formatCurrency(p.precioUnit),
          p.descuentoTotal > 0 ? `-${formatCurrency(p.descuentoTotal)}` : "—",
          formatCurrency(p.subtotalTotal),
          p.facturas.join(", "),
        ]),
        [
          { content: "", colSpan: 4 },
          { content: "Total descuentos:", styles: { fontStyle: "bold" } },
          { content: `-${formatCurrency(totalDescuentos)}`, styles: { fontStyle: "bold", textColor: [180, 100, 0] } },
          "",
        ],
        [
          { content: "", colSpan: 4 },
          { content: "Total general:", styles: { fontStyle: "bold" } },
          { content: formatCurrency(totalSubtotal), styles: { fontStyle: "bold" } },
          "",
        ],
      ],
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [109, 40, 217], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 22 },
        2: { halign: "center", cellWidth: 18 },
        3: { halign: "right", cellWidth: 28 },
        4: { halign: "right", cellWidth: 28 },
        5: { halign: "right", cellWidth: 28 },
      },
      alternateRowStyles: { fillColor: [248, 246, 255] },
    })
    const archivo = `cargue_consolidado_${vendedorSeleccionado}_${new Date().toISOString().slice(0, 10)}.pdf`
    doc.save(archivo)
  }

  return (
    <ProtectedRoute>
      <div className="space-y-5">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-blue-600" />
            Cargue por Vendedor
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Consulta y consolida las facturas de cada vendedor por productos.
          </p>
        </div>

        {/* Controles */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-500" />
            <Select value={vendedorSeleccionado} onValueChange={setVendedorSeleccionado}>
              <SelectTrigger className="w-56 bg-white dark:bg-slate-900">
                <SelectValue placeholder="Seleccionar vendedor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los vendedores</SelectItem>
                {vendedores.map((v) => (
                  <SelectItem key={v} value={v}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Buscar factura o cliente..."
              value={searchFactura}
              onChange={(e) => setSearchFactura(e.target.value)}
              className="pl-9 h-9 bg-white dark:bg-slate-900"
            />
          </div>

          <DateTimePicker
            value={filterDesde}
            onChange={setFilterDesde}
            placeholder="Desde"
            className="h-9 text-xs w-44 bg-white dark:bg-slate-900"
          />
          <DateTimePicker
            value={filterHasta}
            onChange={setFilterHasta}
            placeholder="Hasta"
            className="h-9 text-xs w-44 bg-white dark:bg-slate-900"
          />
          {(filterDesde || filterHasta) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9 text-xs text-slate-500 hover:text-slate-700 gap-1 px-2"
              onClick={() => { setFilterDesde(null); setFilterHasta(null) }}
            >
              <X className="h-3 w-3" />
              Limpiar fechas
            </Button>
          )}

          <div className="flex gap-2 ml-auto">
            <Button variant="outline" size="sm" onClick={expandirTodas} disabled={facturasFiltradas.length === 0}>
              Expandir todo
            </Button>
            <Button variant="outline" size="sm" onClick={colapsarTodas} disabled={expandidas.size === 0}>
              Colapsar todo
            </Button>
            <Button
              size="sm"
              variant={mostrarConsolidado ? "default" : "outline"}
              onClick={() => setMostrarConsolidado(!mostrarConsolidado)}
              className="gap-1.5"
              disabled={consolidado.length === 0}
            >
              <Package className="h-3.5 w-3.5" />
              {mostrarConsolidado ? "Ver facturas" : "Ver consolidado"}
            </Button>
          </div>
        </div>

        {/* Resumen */}
        {facturasFiltradas.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg px-4 py-3 bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow flex items-center gap-3">
              <FileText className="h-7 w-7 text-blue-200 shrink-0" />
              <div>
                <p className="text-xs text-blue-100">Facturas</p>
                <p className="text-xl font-bold">{facturasFiltradas.length}</p>
              </div>
            </div>
            <div className="rounded-lg px-4 py-3 bg-gradient-to-br from-emerald-600 to-emerald-700 text-white shadow flex items-center gap-3">
              <Package className="h-7 w-7 text-emerald-200 shrink-0" />
              <div>
                <p className="text-xs text-emerald-100">Unidades totales</p>
                <p className="text-xl font-bold">{totalProductos}</p>
              </div>
            </div>
            <div className="rounded-lg px-4 py-3 bg-gradient-to-br from-violet-600 to-violet-700 text-white shadow flex items-center gap-3">
              <DollarSign className="h-7 w-7 text-violet-200 shrink-0" />
              <div>
                <p className="text-xs text-violet-100">Total facturado</p>
                <p className="text-lg font-bold truncate">{formatCurrency(totalGeneral)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-16 gap-3 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Cargando facturas...</span>
          </div>
        )}

        {/* Sin resultados */}
        {!loading && facturasFiltradas.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-2">
            <ClipboardList className="h-10 w-10 opacity-30" />
            <p className="text-sm">
              {vendedorSeleccionado === "todos"
                ? "No hay facturas registradas."
                : `No hay facturas para ${vendedorSeleccionado}.`}
            </p>
          </div>
        )}

        {/* Vista: Facturas en acordeón */}
        {!loading && !mostrarConsolidado && facturasFiltradas.length > 0 && (
          <div className="space-y-2">
            {paginatedFacturas.map((factura) => {
              const isOpen = expandidas.has(factura.id)
              const totalFact = factura.vrFactura || factura.total || 0
              const unidades = (factura.productos || []).reduce((s, p) => s + Number(p.cantidad || 0), 0)
              return (
                <div key={factura.id} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                  {/* Cabecera factura */}
                  <button
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
                    onClick={() => toggleFactura(factura.id)}
                  >
                    <div className="text-slate-400">
                      {isOpen
                        ? <ChevronDown className="h-4 w-4" />
                        : <ChevronRight className="h-4 w-4" />}
                    </div>
                    <FileText className="h-4 w-4 text-blue-500 shrink-0" />
                    <span className="font-bold text-blue-600 text-sm w-28 shrink-0">{factura.noFactura}</span>
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200 flex-1 truncate">
                      {factura.nombreCliente || factura.razonSocial}
                    </span>
                    {vendedorSeleccionado === "todos" && (
                      <Badge variant="outline" className="text-xs shrink-0 hidden sm:flex">{factura.vendedor}</Badge>
                    )}
                    <span className="text-xs text-slate-400 shrink-0 hidden md:block">{formatDate(factura.fecha)}</span>
                    <Badge variant="secondary" className="text-xs shrink-0">{unidades} uds.</Badge>
                    <span className="text-sm font-bold text-slate-900 dark:text-white shrink-0 w-32 text-right">
                      {formatCurrency(totalFact)}
                    </span>
                  </button>

                  {/* Productos */}
                  {isOpen && (
                    <div className="border-t border-slate-100 dark:border-slate-700/50">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-50">
                            <TableHead className="text-xs pl-10">Cód.</TableHead>
                            <TableHead className="text-xs">Producto</TableHead>
                            <TableHead className="text-xs text-center w-16">Cant.</TableHead>
                            <TableHead className="text-xs text-right w-28">Precio Unit.</TableHead>
                            <TableHead className="text-xs text-right w-24">Desc.</TableHead>
                            <TableHead className="text-xs text-right w-28">Subtotal</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(factura.productos || []).length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={6} className="text-center text-xs text-slate-400 py-4">
                                Sin productos registrados
                              </TableCell>
                            </TableRow>
                          ) : (
                            (factura.productos || []).map((p, i) => {
                              const qty = Number(p.cantidad || 0)
                              const precio = Number(p.precioUnitario || p.precio || p.vrVenta || 0)
                              const bruto = qty * precio
                              const pct = Number(p.descuentoPorcentaje || 0)
                              const desc = p.descuentoBruto != null ? Number(p.descuentoBruto) : bruto * (pct / 100)
                              const sub = Number(p.subtotal || p.total || bruto - desc)
                              return (
                                <TableRow key={i} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                                  <TableCell className="text-xs text-slate-400 pl-10">{p.codigo || p.referencia || "—"}</TableCell>
                                  <TableCell className="text-xs font-medium">{p.nombre || p.descripcion || "—"}</TableCell>
                                  <TableCell className="text-xs text-center font-bold">{qty}</TableCell>
                                  <TableCell className="text-xs text-right">{formatCurrency(precio)}</TableCell>
                                  <TableCell className="text-xs text-right text-amber-600">
                                    {desc > 0 ? `-${formatCurrency(desc)}` : "—"}
                                  </TableCell>
                                  <TableCell className="text-xs text-right font-semibold">{formatCurrency(sub)}</TableCell>
                                </TableRow>
                              )
                            })
                          )}
                        </TableBody>
                      </Table>
                      {/* Subtotal de factura */}
                      <div className="flex justify-end px-4 py-2 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-700/50">
                        <span className="text-xs text-slate-500 mr-4">Total factura:</span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{formatCurrency(factura.vrFactura || factura.total || 0)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        {!loading && !mostrarConsolidado && facturasFiltradas.length > 0 && (
          <PaginationControls
            currentPage={paginaActual}
            totalPages={totalPaginas}
            totalItems={facturasFiltradas.length}
            pageSize={ITEMS_POR_PAGINA}
            onPageChange={setPaginaActual}
          />
        )}

        {/* Vista: Consolidado de productos */}
        {!loading && mostrarConsolidado && consolidado.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            <div className="px-4 py-3 bg-gradient-to-r from-violet-50 to-slate-50 dark:from-violet-950/30 dark:to-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-violet-600" />
                <span className="font-semibold text-sm text-slate-800 dark:text-white">
                  Consolidado de productos
                  {vendedorSeleccionado !== "todos" && <span className="text-violet-600 ml-1">— {vendedorSeleccionado}</span>}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{consolidado.length} referencias · {totalProductos} unidades</span>
                <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs" onClick={exportarExcel}>
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  Excel
                </Button>
                <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs" onClick={exportarPDF}>
                  <FileDown className="h-3.5 w-3.5 text-red-500" />
                  PDF
                </Button>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-50">
                  <TableHead className="text-xs">Cód.</TableHead>
                  <TableHead className="text-xs">Producto</TableHead>
                  <TableHead className="text-xs text-center w-20">Unidades</TableHead>
                  <TableHead className="text-xs text-right w-28">P. Unit.</TableHead>
                  <TableHead className="text-xs text-right w-28">Desc. Total</TableHead>
                  <TableHead className="text-xs text-right w-32">Subtotal</TableHead>
                  <TableHead className="text-xs text-center">Facturas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {consolidado.map((p, i) => (
                  <TableRow key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/20">
                    <TableCell className="text-xs text-slate-400">{p.codigo}</TableCell>
                    <TableCell className="text-xs font-medium">{p.nombre}</TableCell>
                    <TableCell className="text-center">
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300 border-0 font-bold">
                        {p.cantidadTotal}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-right">{formatCurrency(p.precioUnit)}</TableCell>
                    <TableCell className="text-xs text-right text-amber-600">
                      {p.descuentoTotal > 0 ? `-${formatCurrency(p.descuentoTotal)}` : "—"}
                    </TableCell>
                    <TableCell className="text-xs text-right font-semibold">{formatCurrency(p.subtotalTotal)}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex flex-wrap gap-1 justify-center">
                        {p.facturas.map((fac) => (
                          <span key={fac} className="text-xs bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300 rounded px-1.5 py-0.5">{fac}</span>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {/* Total consolidado */}
            <div className="flex justify-end gap-8 px-6 py-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-700">
              <div className="text-right">
                <p className="text-xs text-slate-500">Total descuentos</p>
                <p className="text-sm font-bold text-amber-600">-{formatCurrency(consolidado.reduce((s, p) => s + p.descuentoTotal, 0))}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Total general</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{formatCurrency(consolidado.reduce((s, p) => s + p.subtotalTotal, 0))}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  )
}
