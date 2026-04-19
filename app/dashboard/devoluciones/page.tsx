"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { useState, useCallback, useEffect, useRef } from "react"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { Checkbox } from "@/components/ui/checkbox"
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
  AlertTriangle,
  ArrowLeft,
  Truck,
  Wifi,
  WifiOff,
  PackageX,
  RefreshCcw,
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

  // Detail dialog
  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedDevolucion, setSelectedDevolucion] = useState<Devolucion | null>(null)

  // Approve/Reject dialogs
  const [approveOpen, setApproveOpen] = useState(false)
  const [devolucionToApprove, setDevolucionToApprove] = useState<Devolucion | null>(null)
  const [procesando, setProcesando] = useState(false)
  const procesandoRef = useRef(false)
  const [restaurarStock, setRestaurarStock] = useState(true)

  const loadDevolucionesData = useCallback(async () => {
    const insforge = getInsforge()
    const { data } = await insforge.database.from("devoluciones").select()

    const mapped = (data || []).map((row: any) => ({
      id: row.id,
      consecutivo: row.consecutivo || "",
      facturaId: row.factura_id || "",
      noFactura: row.no_factura || "",
      entregaId: row.entrega_id || undefined,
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
    return matchSearch && matchEstado
  })

  const stats = {
    total: devoluciones.length,
    pendientes: devoluciones.filter((d) => d.estado === "Pendiente").length,
    aprobadas: devoluciones.filter((d) => d.estado === "Aprobada" || d.estado === "Completada").length,
    rechazadas: devoluciones.filter((d) => d.estado === "Rechazada").length,
    totalValor: devoluciones.filter((d) => d.estado !== "Rechazada").reduce((s, d) => s + d.total, 0),
  }

  const handleOpenDetail = (dev: Devolucion) => {
    setSelectedDevolucion(dev)
    setDetailOpen(true)
  }

  const handleOpenApprove = (dev: Devolucion) => {
    setDevolucionToApprove(dev)
    setRestaurarStock(true)
    setApproveOpen(true)
  }

  const handleAprobarDevolucion = async () => {
    if (!devolucionToApprove || procesandoRef.current) return
    procesandoRef.current = true
    setProcesando(true)
    try {
      const insforge = getInsforge()

      // 1. Update devolucion status
      await insforge.database.from("devoluciones").update({
        estado: "Aprobada",
        fecha_aprobacion: nowISO(),
        aprobada_por: user?.email || "Sistema",
        stock_restaurado: restaurarStock,
        updated_at: nowISO(),
      }).eq("id", devolucionToApprove.id)

      // 2. Restore stock only if chosen
      if (restaurarStock) {
        for (const prod of devolucionToApprove.productos) {
          if (prod.cantidadDevuelta <= 0) continue
          const { data: productoData } = await insforge.database
            .from("productos")
            .select("id,stock,codigo,nombre")
            .or(`codigo.eq.${prod.codigo},nombre.eq.${prod.nombre}`)
            .limit(1)
          if (productoData && productoData.length > 0) {
            const producto = productoData[0] as any
            const newStock = (Number(producto.stock) || 0) + prod.cantidadDevuelta
            await insforge.database.from("productos").update({ stock: newStock, updated_at: nowISO() }).eq("id", producto.id)
          }
        }
      }

      // 3. Update original factura, detect full return
      let facturaFullyReturned = false
      if (devolucionToApprove.facturaId) {
        const { data: facturaData, error: facturaError } = await insforge.database
          .from("facturas")
          .select("id,productos,descuento_global,iva_aplicable,subtotal,descuento_total,iva,vr_factura,total,vr_devolucion,total_devuelto,devolucion_estado")
          .eq("id", devolucionToApprove.facturaId)
          .single()

        if (facturaError || !facturaData) throw facturaError || new Error("Factura original no encontrada")

        const originalProducts = (facturaData.productos || []) as any[]
        const updatedProducts = originalProducts.map((line: any) => {
          const matched = devolucionToApprove.productos.find(
            (prod) => prod.productoId === line.id || prod.productoId === line.productoId || prod.codigo === line.codigo
          )
          const originalQuantity = Number(line.cantidad || 0)
          const returnedQuantity = matched ? Number(matched.cantidadDevuelta || 0) : 0
          const newQuantity = Math.max(0, originalQuantity - returnedQuantity)
          if (newQuantity === 0) return null
          const unitPrice = Number(line.precioUnitario || line.precio || 0)
          const discountPct = Number(line.descuentoPorcentaje ?? 0)
          const effectivePct = discountPct > 0 ? discountPct
            : originalQuantity > 0 && unitPrice > 0 ? (Number(line.descuentoBruto || 0) / (originalQuantity * unitPrice)) * 100 : 0
          const grossLine = newQuantity * unitPrice
          const discountAmount = Math.round(grossLine * (effectivePct / 100))
          const lineSubtotal = grossLine - discountAmount
          return { ...line, cantidad: newQuantity, precioUnitario: unitPrice, descuentoPorcentaje: Number(effectivePct.toFixed(2)), descuentoBruto: discountAmount, subtotal: lineSubtotal, total: lineSubtotal }
        }).filter(Boolean)

        facturaFullyReturned = updatedProducts.length === 0

        const nuevoSubtotal = updatedProducts.reduce((sum, line: any) => sum + Number(line.subtotal || 0), 0)
        const nuevoDescuentoTotal = updatedProducts.reduce((sum, line: any) => sum + Number(line.descuentoBruto || 0), 0)
        const descuentoGlobal = Number(facturaData.descuento_global || 0)
        const nuevoIva = facturaData.iva_aplicable ? Math.round((nuevoSubtotal - descuentoGlobal) * 0.19) : 0
        const nuevoTotal = facturaFullyReturned ? 0 : nuevoSubtotal - descuentoGlobal + nuevoIva

        const { data: approvedDevs } = await insforge.database
          .from("devoluciones").select("total").eq("factura_id", devolucionToApprove.facturaId).in("estado", ["Aprobada", "Completada"])
        const totalDevueltoFinal = (approvedDevs || []).reduce((s: number, d: any) => s + Number(d.total || 0), 0)

        await insforge.database.from("facturas").update({
          productos: updatedProducts,
          subtotal: nuevoSubtotal,
          descuento_total: nuevoDescuentoTotal,
          iva: nuevoIva,
          vr_factura: nuevoTotal,
          total: nuevoTotal,
          devolucion_estado: facturaFullyReturned ? "Completada" : "Aprobada",
          nota_credito_aplicada: true,
          fecha_nota_credito: nowISO(),
          vr_devolucion: totalDevueltoFinal,
          total_devuelto: totalDevueltoFinal,
          updated_at: nowISO(),
        }).eq("id", devolucionToApprove.facturaId)
      }

      // 4. Feature 1: if 100% returned → mark entrega as "Devuelta"
      if (facturaFullyReturned && devolucionToApprove.entregaId) {
        await insforge.database.from("entregas").update({
          estado: "Devuelta",
          updated_at: nowISO(),
        }).eq("id", devolucionToApprove.entregaId)
        try {
          await insforge.realtime.publish("entregas", "UPDATE_entregas", { table: "entregas" })
        } catch { /* best-effort */ }
      }

      // 5. Update local state
      setDevoluciones((prev) =>
        prev.map((d) =>
          d.id === devolucionToApprove.id
            ? { ...d, estado: "Aprobada", stockRestaurado: restaurarStock }
            : d
        )
      )

      try {
        await insforge.realtime.publish("devoluciones", "UPDATE_devoluciones", { table: "devoluciones" })
      } catch { /* best-effort */ }

      await notif.devolucionAprobada(devolucionToApprove.consecutivo)

      toast({
        title: "Devolución aprobada",
        description: restaurarStock
          ? `${devolucionToApprove.consecutivo} aprobada y stock restaurado.${facturaFullyReturned ? " Entrega marcada como Devuelta." : ""}`
          : `${devolucionToApprove.consecutivo} aprobada sin restaurar stock. Los productos pasan a "Productos Devueltos".`,
      })

      setApproveOpen(false)
      setDevolucionToApprove(null)
    } catch (error) {
      console.error("Error aprobando devolucion:", error)
      toast({ title: "Error", description: "No se pudo aprobar la devolucion", variant: "destructive" })
    } finally {
      procesandoRef.current = false
      setProcesando(false)
    }
  }

  const handleRechazarDevolucion = async () => {
    if (!devolucionToApprove || procesandoRef.current) return
    procesandoRef.current = true
    setProcesando(true)
    try {
      const insforge = getInsforge()

      await insforge.database.from("devoluciones").update({
        estado: "Rechazada",
        motivo_rechazo: "Devolucion rechazada por el administrador",
        updated_at: nowISO(),
      }).eq("id", devolucionToApprove.id)

      setDevoluciones((prev) =>
        prev.map((d) =>
          d.id === devolucionToApprove.id ? { ...d, estado: "Rechazada" } : d
        )
      )

      await notif.devolucionRechazada(devolucionToApprove.consecutivo)

      toast({
        title: "Devolucion rechazada",
        description: `La devolucion ${devolucionToApprove.consecutivo} fue rechazada.`,
      })

      setApproveOpen(false)
      setDevolucionToApprove(null)
    } catch (error) {
      console.error("Error rechazando devolucion:", error)
      toast({
        title: "Error",
        description: "No se pudo rechazar la devolucion",
        variant: "destructive",
      })
    } finally {
      procesandoRef.current = false
      setProcesando(false)
    }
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
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border-0 shadow-lg bg-gradient-to-br from-blue-600 to-blue-700 text-white hover:shadow-xl transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-blue-100 flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-200" />
                Total Devoluciones
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{stats.total}</div>
              <p className="text-blue-100 text-xs mt-2">Registradas</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-gradient-to-br from-amber-600 to-amber-700 text-white hover:shadow-xl transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-amber-100 flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-200" />
                Pendientes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{stats.pendientes}</div>
              <p className="text-amber-100 text-xs mt-2">Por revisar</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-gradient-to-br from-emerald-600 to-emerald-700 text-white hover:shadow-xl transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-emerald-100 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-200" />
                Aprobadas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{stats.aprobadas}</div>
              <p className="text-emerald-100 text-xs mt-2">{formatCurrency(stats.totalValor)}</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-gradient-to-br from-red-600 to-red-700 text-white hover:shadow-xl transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-red-100 flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-200" />
                Rechazadas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{stats.rechazadas}</div>
              <p className="text-red-100 text-xs mt-2">No procedieron</p>
            </CardContent>
          </Card>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Buscar por consecutivo, factura o cliente..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="pl-10 py-3 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="flex gap-2">
            {["all", "Pendiente", "Aprobada", "Rechazada", "Completada"].map((estado) => (
              <Button
                key={estado}
                variant={filterEstado === estado ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterEstado(estado)}
                className="text-xs"
              >
                {estado === "all" ? "Todas" : estado}
              </Button>
            ))}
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
                      <TableHead className="font-bold text-slate-900 dark:text-white">Factura</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white">Cliente</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white hidden md:table-cell">Fecha y Hora</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white hidden lg:table-cell">Solicitado por</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-right">Total</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-center">Estado</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-center">Stock</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-center">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {filtradas.map((dev) => {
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
                            {dev.noFactura}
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

                              {dev.estado === "Pendiente" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleOpenApprove(dev)}
                                  className="h-8 w-8 p-0 text-emerald-600 hover:bg-emerald-50"
                                  title="Aprobar / Rechazar"
                                >
                                  <CheckCircle2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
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

        {/* Approve/Reject Dialog */}
        <AlertDialog open={approveOpen} onOpenChange={setApproveOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
                Procesar Devolucion
              </AlertDialogTitle>

              <AlertDialogDescription asChild>
                <div className="space-y-4">
                  {devolucionToApprove && (
                    <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                      <p className="text-sm text-slate-700 dark:text-slate-300">
                        Devolucion{" "}
                        <span className="font-bold text-amber-600">{devolucionToApprove.consecutivo}</span>{" "}
                        para la factura{" "}
                        <span className="font-bold text-blue-600">{devolucionToApprove.noFactura}</span>{" "}
                        de{" "}
                        <span className="font-semibold text-slate-900 dark:text-white">{devolucionToApprove.clienteNombre}</span>
                      </p>
                      <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">
                        Total:{" "}
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(devolucionToApprove.total)}
                        </span>{" "}
                        — {devolucionToApprove.productos.length} producto(s)
                      </p>
                    </div>
                  )}

                  <div className={`p-3 rounded-lg border flex gap-3 items-start cursor-pointer transition-colors ${restaurarStock ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800" : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800"}`}
                    onClick={() => setRestaurarStock(!restaurarStock)}
                  >
                    <Checkbox
                      id="restaurar-stock"
                      checked={restaurarStock}
                      onCheckedChange={(v) => setRestaurarStock(Boolean(v))}
                      className="mt-0.5"
                    />
                    <div>
                      <label htmlFor="restaurar-stock" className={`text-sm font-semibold cursor-pointer ${restaurarStock ? "text-emerald-800 dark:text-emerald-400" : "text-amber-800 dark:text-amber-400"}`}>
                        ¿Restaurar stock al inventario?
                      </label>
                      <p className="text-xs mt-0.5 text-slate-500 dark:text-slate-400">
                        {restaurarStock
                          ? "Los productos vuelven al inventario disponible."
                          : "El stock NO se restaura. Los productos pasan a la sección \"Productos Devueltos\"."}
                      </p>
                    </div>
                  </div>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={procesando}>Cancelar</AlertDialogCancel>
              <Button
                onClick={handleRechazarDevolucion}
                disabled={procesando}
                variant="outline"
                className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                {procesando ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Procesando...</>
                ) : (
                  <><XCircle className="h-4 w-4 mr-2" />Rechazar</>
                )}
              </Button>
              <Button
                onClick={handleAprobarDevolucion}
                disabled={procesando}
                className={restaurarStock ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-amber-600 hover:bg-amber-700 text-white"}
              >
                {procesando ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Procesando...</>
                ) : restaurarStock ? (
                  <><CheckCircle2 className="h-4 w-4 mr-2" />Aprobar y Restaurar Stock</>
                ) : (
                  <><PackageX className="h-4 w-4 mr-2" />Aprobar sin Restaurar Stock</>
                )}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ── Sección: Productos Devueltos (sin restaurar stock) ── */}
        {(() => {
          const productosDevueltos = devoluciones.filter(d => d.estado === "Aprobada" && !d.stockRestaurado)
          if (productosDevueltos.length === 0) return null
          return (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                  <PackageX className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">Productos Devueltos</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Devoluciones aprobadas sin restaurar stock al inventario</p>
                </div>
                <Badge className="ml-auto bg-amber-600 text-white">{productosDevueltos.length}</Badge>
              </div>

              <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800">
                      <TableHead className="font-bold text-slate-900 dark:text-white">Referencia</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white">Factura</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white">Cliente</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white hidden md:table-cell">Solicitado por</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white hidden lg:table-cell">Motivo</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white">Productos devueltos</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-right">Total</TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white hidden md:table-cell">Fecha</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {productosDevueltos.map((dev) => (
                      <TableRow key={dev.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <TableCell>
                          <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400">{dev.consecutivo}</span>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900 dark:text-white">{dev.noFactura}</TableCell>
                        <TableCell className="text-slate-700 dark:text-slate-300">{dev.clienteNombre}</TableCell>
                        <TableCell className="text-slate-600 dark:text-slate-400 hidden md:table-cell text-sm">{dev.creadaPor || "-"}</TableCell>
                        <TableCell className="text-slate-600 dark:text-slate-400 hidden lg:table-cell text-sm max-w-[180px] truncate" title={dev.motivo}>{dev.motivo || "-"}</TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {dev.productos.filter(p => p.cantidadDevuelta > 0).map((p, i) => (
                              <div key={i} className="flex items-center gap-1.5 text-xs">
                                <RefreshCcw className="h-3 w-3 text-amber-500 shrink-0" />
                                <span className="font-mono text-slate-500 dark:text-slate-400">{p.codigo}</span>
                                <span className="text-slate-700 dark:text-slate-300 truncate max-w-[120px]">{p.nombre}</span>
                                <Badge variant="outline" className="text-xs px-1 py-0 border-amber-300 text-amber-700 dark:text-amber-400 shrink-0">×{p.cantidadDevuelta}</Badge>
                              </div>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="font-bold text-right text-slate-900 dark:text-white">{formatCurrency(dev.total)}</TableCell>
                        <TableCell className="text-slate-600 dark:text-slate-400 hidden md:table-cell text-sm">{formatDateTime(dev.fechaCreacion)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )
        })()}
      </div>
    </ProtectedRoute>
  )
}
