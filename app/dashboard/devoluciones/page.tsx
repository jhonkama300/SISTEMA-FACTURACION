"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { useState, useCallback, useEffect, useMemo } from "react"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { PaginationControls } from "@/components/ui/pagination-controls"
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"


import {
  Search,
  Loader2,
  FileText,
  Package,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Eye,
  Truck,


} from "lucide-react"
import { getInsforge, nowISO } from "@/lib/insforge"
import { notif } from "@/lib/notifications"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { useRealtime } from "@/contexts/realtime-provider"

interface DevolucionProducto {
  productoId: string
  nombre: string
  codigo: string
  cantidadOriginal: number
  cantidadDevuelta: number
  precioUnitario: number
  subtotal: number
  motivo: string
}

interface Devolucion {
  id: string
  consecutivo: string
  facturaId: string
  noFactura: string
  entregaId?: string
  entregaConsecutivo?: string
  distribuidor?: string
  clienteId: string
  clienteNombre: string
  vendedor: string
  productos: DevolucionProducto[]
  total: number
  motivo: string
  estado: "Pendiente" | "Aprobada" | "Rechazada" | "Completada"
  creadaPor: string
  fechaCreacion: string
  stockRestaurado: boolean
  fechaAprobacion?: string
  aprobadaPor?: string
  motivoRechazo?: string
}

const formatCurrency = (v: number) =>
  `$${Number(v || 0).toLocaleString("es-CO", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`

const formatDate = (v: any) => {
  if (!v) return "-"
  const d = new Date(v)
  return isNaN(d.getTime()) ? "-" : d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })
}

const formatDateTime = (v: any) => {
  if (!v) return "-"
  const d = new Date(v)
  if (isNaN(d.getTime())) return "-"
  const fecha = d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })
  const hora = d.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true })
  return `${fecha} · ${hora}`
}

const estadoColors: Record<string, string> = {
  Pendiente: "bg-amber-600 hover:bg-amber-700",
  Aprobada: "bg-emerald-600 hover:bg-emerald-700",
  Rechazada: "bg-red-600 hover:bg-red-700",
  Completada: "bg-blue-600 hover:bg-blue-700",
}

const estadoIcons: Record<string, typeof Clock> = {
  Pendiente: Clock,
  Aprobada: CheckCircle2,
  Rechazada: XCircle,
  Completada: Truck,
}

export default function DevolucionesPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const { isConnected } = useRealtime()

  const [devoluciones, setDevoluciones] = useState<Devolucion[]>([])
  const [searchText, setSearchText] = useState("")
  const [filterEstado, setFilterEstado] = useState("all")
  const [filterDistribuidor, setFilterDistribuidor] = useState("todos")
  const [filterVendedor, setFilterVendedor] = useState("todos")
  const [filterDesde, setFilterDesde] = useState("")
  const [filterHasta, setFilterHasta] = useState("")
  const [paginaActual, setPaginaActual] = useState(1)
  const ITEMS_POR_PAGINA = 20

  // Detail dialog
  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedDevolucion, setSelectedDevolucion] = useState<Devolucion | null>(null)

  const loadDevolucionesData = useCallback(async () => {
    const insforge = getInsforge()
    const { data } = await insforge.database.from("devoluciones").select().limit(10000000)

    // Fetch facturas to resolve factura_id -> no_factura for old records
    const { data: facturasData } = await insforge.database
      .from("facturas")
      .select("id,no_factura")
    const facturaMap = new Map<string, string>()
    for (const f of (facturasData || []) as any[]) {
      facturaMap.set(f.id as string, f.no_factura as string)
    }

    // Fetch entregas to show distribuidor and consecutivo
    const { data: entregasData } = await insforge.database
      .from("entregas")
      .select("id,consecutivo,distribuidor_nombre")
    const entregaMap = new Map<string, string>()
    const entregasDistribuidor = new Map<string, string>()
    for (const e of (entregasData || []) as any[]) {
      entregaMap.set(e.id as string, e.consecutivo as string)
      entregasDistribuidor.set(e.id as string, (e.distribuidor_nombre as string) || "")
    }

    const mapped = (data || []).map((row: any) => ({
      id: row.id,
      consecutivo: row.consecutivo || "",
      facturaId: row.factura_id || "",
      noFactura: facturaMap.get(row.factura_id as string) || row.no_factura || "",
      entregaId: row.entrega_id || undefined,
      entregaConsecutivo: row.entrega_id ? (entregaMap.get(row.entrega_id as string) || undefined) : undefined,
      distribuidor: row.entrega_id ? (entregasDistribuidor.get(row.entrega_id as string) || undefined) : undefined,
      clienteId: row.cliente_id || "",
      clienteNombre: row.cliente_nombre || "",
      vendedor: row.vendedor || "",
      productos: (row.productos as DevolucionProducto[]) || [],
      total: Number(row.total) || 0,
      motivo: row.motivo || "",
      estado: row.estado || "Pendiente",
      creadaPor: row.creada_por || "",
      fechaCreacion: row.fecha_creacion || "",
      stockRestaurado: Boolean(row.stock_restaurado || false),
      fechaAprobacion: row.fecha_aprobacion || null,
      aprobadaPor: row.aprobada_por || null,
      motivoRechazo: row.motivo_rechazo || null,
    })) as Devolucion[]

    return mapped.sort((a, b) => {
      const aDate = new Date(a.fechaCreacion).getTime()
      const bDate = new Date(b.fechaCreacion).getTime()
      return bDate - aDate
    })
  }, [])

  const { data: realtimeData, loading, lastUpdate } = useRealtimeData(
    loadDevolucionesData,
    ["devoluciones"]
  )

  useEffect(() => {
    if (realtimeData) {
      const prevCount = devoluciones.length
      const newCount = realtimeData.length

      // Notify if there's a new devolucion
      if (prevCount > 0 && newCount > prevCount) {
        const newDevolucion = realtimeData.find(
          (newDev) => !devoluciones.some((prev) => prev.id === newDev.id)
        )
        if (newDevolucion) {
          toast({
            title: "Nueva devolucion recibida",
            description: `${newDevolucion.consecutivo} - ${newDevolucion.clienteNombre}`,
          })
        }
      }

      // Notify if a devolucion status changed
      if (prevCount > 0 && newCount === prevCount) {
        realtimeData.forEach((newDev) => {
          const prevDev = devoluciones.find((d) => d.id === newDev.id)
          if (prevDev && prevDev.estado !== newDev.estado) {
            toast({
              title: `Devolucion ${newDev.estado.toLowerCase()}`,
              description: `${newDev.consecutivo} cambio a "${newDev.estado}"`,
            })
          }
        })
      }

      setDevoluciones(realtimeData)
      console.log(`[Devoluciones] Realtime sync: ${newCount} records`)
    }
  }, [realtimeData]) // eslint-disable-line react-hooks/exhaustive-deps

  const filtradas = devoluciones.filter((d) => {
    const matchSearch =
      d.consecutivo.toLowerCase().includes(searchText.toLowerCase()) ||
      d.noFactura.toLowerCase().includes(searchText.toLowerCase()) ||
      d.clienteNombre.toLowerCase().includes(searchText.toLowerCase())
    const matchEstado = filterEstado === "all" || d.estado === filterEstado
    const matchDistribuidor = filterDistribuidor === "todos" || (d.distribuidor || "") === filterDistribuidor
    const matchVendedor = filterVendedor === "todos" || (d.vendedor || "") === filterVendedor
    let matchFecha = true
    if (filterDesde) {
      const fecha = new Date(d.fechaCreacion)
      const [y, m, day] = filterDesde.split("-").map(Number)
      const desde = new Date(y, m - 1, day)
      if (fecha < desde) matchFecha = false
    }
    if (filterHasta) {
      const fecha = new Date(d.fechaCreacion)
      const [y, m, day] = filterHasta.split("-").map(Number)
      const hasta = new Date(y, m - 1, day, 23, 59, 59)
      if (fecha > hasta) matchFecha = false
    }
    return matchSearch && matchEstado && matchDistribuidor && matchVendedor && matchFecha
  })

  // Reset page when filters change
  useEffect(() => {
    setPaginaActual(1)
  }, [searchText, filterEstado, filterDistribuidor, filterVendedor, filterDesde, filterHasta, devoluciones])

  const paginatedDevoluciones = useMemo(() => {
    const start = (paginaActual - 1) * ITEMS_POR_PAGINA
    return filtradas.slice(start, start + ITEMS_POR_PAGINA)
  }, [filtradas, paginaActual])

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / ITEMS_POR_PAGINA))

  const totalValor = devoluciones.filter((d) => d.estado !== "Rechazada").reduce((s, d) => s + d.total, 0)

  const handleOpenDetail = (dev: Devolucion) => {
    setSelectedDevolucion(dev)
    setDetailOpen(true)
  }

  return (
    <ProtectedRoute>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
              Devoluciones
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Gestiona las devoluciones de productos facturados
            </p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="border-0 shadow-lg bg-gradient-to-br from-blue-600 to-blue-700 text-white hover:shadow-xl transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-blue-100 flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-200" />
                Total Devoluciones
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{devoluciones.length}</div>
              <p className="text-blue-100 text-xs mt-2">Registradas</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-gradient-to-br from-emerald-600 to-emerald-700 text-white hover:shadow-xl transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-emerald-100 flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-emerald-200" />
                Valor Total
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{formatCurrency(totalValor)}</div>
              <p className="text-emerald-100 text-xs mt-2">En devoluciones</p>
            </CardContent>
          </Card>
        </div>

        {/* Search & Filter */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Buscar por consecutivo, factura o cliente..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="pl-10 py-3 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Desde</Label>
              <Input
                type="date"
                value={filterDesde}
                onChange={(e) => setFilterDesde(e.target.value)}
                className="h-9 text-sm cursor-pointer w-36"
              />
            </div>
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Hasta</Label>
              <Input
                type="date"
                value={filterHasta}
                onChange={(e) => setFilterHasta(e.target.value)}
                className="h-9 text-sm cursor-pointer w-36"
              />
            </div>
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Estado</Label>
              <select
                value={filterEstado}
                onChange={(e) => setFilterEstado(e.target.value)}
                className="w-full px-3 py-[7px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="all">Todas</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Aprobada">Aprobada</option>
                <option value="Rechazada">Rechazada</option>
                <option value="Completada">Completada</option>
              </select>
            </div>
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Vendedor</Label>
              <select
                value={filterVendedor}
                onChange={(e) => setFilterVendedor(e.target.value)}
                className="w-full px-3 py-[7px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm min-w-44"
              >
                <option value="todos">Todos</option>
                {Array.from(new Set(devoluciones.map((d) => d.vendedor).filter(Boolean))).sort().map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Distribuidor</Label>
              <select
                value={filterDistribuidor}
                onChange={(e) => setFilterDistribuidor(e.target.value)}
                className="w-full px-3 py-[7px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm min-w-44"
              >
                <option value="todos">Todos</option>
                {Array.from(new Set(devoluciones.map((d) => d.distribuidor).filter(Boolean))).sort().map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <Card className="border-0 shadow-lg rounded-lg overflow-hidden">
          <CardHeader className="bg-white dark:bg-slate-900 pb-4 border-b border-slate-200 dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
              <RotateCcw className="h-5 w-5 text-amber-600" />
              Listado de Devoluciones
            </CardTitle>
            <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
              {filtradas.length} devoluciones encontradas
            </p>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <div className="p-12 flex flex-col items-center gap-3 text-slate-500">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span>Cargando devoluciones...</span>
              </div>
            ) : filtradas.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                No hay devoluciones para mostrar
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800">
                      <TableHead className="font-bold text-slate-900 dark:text-white">Consecutivo</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white">Factura / Entrega</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white">Cliente</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white hidden md:table-cell">Fecha y Hora</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white hidden lg:table-cell">Solicitado por</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white hidden xl:table-cell">Distribuidor</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-right">Total</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-center">Estado</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-center">Stock</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-center">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {paginatedDevoluciones.map((dev) => {
                      const EstadoIcon = estadoIcons[dev.estado] || Clock
                      return (
                        <TableRow
                          key={dev.id}
                          className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <TableCell className="py-4">
                            <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400">
                              {dev.consecutivo}
                            </span>
                          </TableCell>

                          <TableCell className="font-semibold text-slate-900 dark:text-white">
                            <span className="text-blue-600 dark:text-blue-400">{dev.noFactura}</span>
                            {dev.entregaConsecutivo && (
                              <span className="ml-1.5 text-[10px] text-amber-600 dark:text-amber-400 font-mono">
                                ({dev.entregaConsecutivo})
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="text-slate-700 dark:text-slate-300">
                            {dev.clienteNombre}
                          </TableCell>

                          <TableCell className="text-slate-600 dark:text-slate-400 hidden md:table-cell">
                            <span className="text-sm">{formatDateTime(dev.fechaCreacion)}</span>
                          </TableCell>

                          <TableCell className="text-slate-600 dark:text-slate-400 hidden lg:table-cell">
                            <span className="text-sm">{dev.creadaPor || "-"}</span>
                          </TableCell>

                          <TableCell className="text-slate-600 dark:text-slate-400 hidden xl:table-cell">
                            <span className="text-sm">{dev.distribuidor || "-"}</span>
                          </TableCell>

                          <TableCell className="font-bold text-right text-slate-900 dark:text-white">
                            {formatCurrency(dev.total)}
                          </TableCell>

                          <TableCell className="text-center">
                            <Badge className={`${estadoColors[dev.estado]} text-white`}>
                              <EstadoIcon className="h-3 w-3 mr-1" />
                              {dev.estado}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-center">
                            {dev.stockRestaurado ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-500 mx-auto" />
                            ) : (
                              <XCircle className="h-5 w-5 text-slate-300 mx-auto" />
                            )}
                          </TableCell>

                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenDetail(dev)}
                                className="h-8 w-8 p-0 text-blue-600 hover:bg-blue-50"
                                title="Ver detalle"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
            {!loading && filtradas.length > 0 && (
              <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-700">
                <PaginationControls
                  currentPage={paginaActual}
                  totalPages={totalPaginas}
                  totalItems={filtradas.length}
                  pageSize={ITEMS_POR_PAGINA}
                  onPageChange={setPaginaActual}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Detail Dialog */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
                <RotateCcw className="h-5 w-5 text-amber-600" />
                Detalle de Devolucion
              </DialogTitle>
              <DialogDescription>
                {selectedDevolucion?.consecutivo} — Factura {selectedDevolucion?.noFactura}
              </DialogDescription>
            </DialogHeader>

            {selectedDevolucion && (
              <div className="space-y-5 mt-2">
                {/* Estado */}
                <div className="flex items-center gap-3 p-4 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {(() => {
                    const EstadoIcon = estadoIcons[selectedDevolucion.estado] || Clock
                    return <EstadoIcon className="h-6 w-6 text-amber-600" />
                  })()}
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Estado: {selectedDevolucion.estado}</p>
                    <p className="text-sm text-slate-500">Creada el {formatDateTime(selectedDevolucion.fechaCreacion)}</p>
                    {selectedDevolucion.creadaPor && (
                      <p className="text-sm text-slate-500">Solicitado por: <span className="font-medium text-slate-700 dark:text-slate-300">{selectedDevolucion.creadaPor}</span></p>
                    )}
                  </div>
                  <Badge className={`ml-auto ${estadoColors[selectedDevolucion.estado]} text-white`}>
                    {selectedDevolucion.estado}
                  </Badge>
                </div>

                {/* Info general */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <p className="text-xs text-slate-500 font-semibold">Cliente</p>
                    <p className="font-medium text-slate-900 dark:text-white">{selectedDevolucion.clienteNombre}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <p className="text-xs text-slate-500 font-semibold">Vendedor</p>
                    <p className="font-medium text-slate-900 dark:text-white">{selectedDevolucion.vendedor}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <p className="text-xs text-slate-500 font-semibold">Factura Original</p>
                    <p className="font-mono font-bold text-blue-600">{selectedDevolucion.noFactura}</p>
                    {selectedDevolucion.entregaConsecutivo && (
                      <p className="text-[10px] text-amber-600 dark:text-amber-400 font-mono mt-1">
                        Entrega: {selectedDevolucion.entregaConsecutivo}
                      </p>
                    )}
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <p className="text-xs text-slate-500 font-semibold">Total Devolucion</p>
                    <p className="font-bold text-lg text-slate-900 dark:text-white">{formatCurrency(selectedDevolucion.total)}</p>
                  </div>
                </div>

                {selectedDevolucion.motivo && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="font-semibold text-slate-900 dark:text-white mb-2">Motivo General</h4>
                      <p className="text-sm text-slate-700 dark:text-slate-300 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                        {selectedDevolucion.motivo}
                      </p>
                    </div>
                  </>
                )}

                <Separator />

                {/* Productos */}
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                    <Package className="h-4 w-4 text-emerald-600" />
                    Productos Devueltos ({selectedDevolucion.productos.length})
                  </h4>
                  <div className="space-y-2">
                    {selectedDevolucion.productos.map((prod, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <p className="font-semibold text-slate-900 dark:text-white">{prod.nombre}</p>
                            {prod.codigo && <p className="text-xs text-slate-500">Codigo: {prod.codigo}</p>}
                            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                              {prod.cantidadDevuelta} de {prod.cantidadOriginal} unidades × {formatCurrency(prod.precioUnitario)}
                            </p>
                            {prod.motivo && (
                              <p className="text-xs text-amber-600 mt-1">Motivo: {prod.motivo}</p>
                            )}
                          </div>
                          <p className="font-bold text-slate-900 dark:text-white ml-3">
                            {formatCurrency(prod.subtotal)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedDevolucion.stockRestaurado && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <p className="text-sm font-medium text-emerald-800 dark:text-emerald-400">
                      Stock restaurado automaticamente al inventario
                    </p>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

      </div>
    </ProtectedRoute>
  )
}
