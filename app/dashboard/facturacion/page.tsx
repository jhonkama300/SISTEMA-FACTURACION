"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { collection, query, orderBy, onSnapshot, doc, updateDoc, Timestamp } from "firebase/firestore"
import { getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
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
import {
  FileText,
  Search,
  TrendingUp,
  DollarSign,
  Package,
  MapPin,
  Eye,
  Ban,
  User,
  Building2,
  Calendar,
  Hash,
  ShoppingCart,
  Loader2,
  AlertTriangle,
} from "lucide-react"

interface ProductoFactura {
  nombre: string
  codigo: string
  cantidad: number
  precioUnitario: number
  descuentoPorcentaje?: number
  descuentoBruto?: number
  subtotal: number
}

interface Factura {
  id: string
  noFactura: string
  fecha: string
  nombreCliente: string
  razonSocial: string
  poblacion: string
  vrFactura: number
  total: number
  vendedor: string
  noAfectaInventario?: boolean
  anulada?: boolean
  motivoAnulacion?: string
  fechaAnulacion?: any
  anuladaPor?: string
  clienteId?: string
  productos?: ProductoFactura[]
  descuentoGlobal?: number
  subtotal?: number
  descuentoTotal?: number
  createdAt?: any
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value)

export default function FacturacionPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [facturas, setFacturas] = useState<Factura[]>([])
  const [loading, setLoading] = useState(true)
  const [searchText, setSearchText] = useState("")

  // Detail dialog
  const [selectedFactura, setSelectedFactura] = useState<Factura | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  // Anulacion dialog
  const [anulacionOpen, setAnulacionOpen] = useState(false)
  const [facturaToAnular, setFacturaToAnular] = useState<Factura | null>(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState("")
  const [anulando, setAnulando] = useState(false)

  useEffect(() => {
    const db = getDb()
    if (!db) return

    const q = query(collection(db, "facturas"), orderBy("createdAt", "desc"))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((docSnap) => {
          const d = docSnap.data()
          return {
            id: docSnap.id,
            noFactura: d.noFactura || "",
            fecha: d.fecha || "",
            nombreCliente: d.nombreCliente || "",
            razonSocial: d.razonSocial || "",
            poblacion: d.poblacion || "",
            vrFactura: d.vrFactura || 0,
            total: d.total || d.vrFactura || 0,
            vendedor: d.vendedor || "",
            noAfectaInventario: d.noAfectaInventario || false,
            anulada: d.anulada || false,
            motivoAnulacion: d.motivoAnulacion || "",
            fechaAnulacion: d.fechaAnulacion || null,
            anuladaPor: d.anuladaPor || "",
            clienteId: d.clienteId || "",
            productos: d.productos || [],
            descuentoGlobal: d.descuentoGlobal || 0,
            subtotal: d.subtotal || 0,
            descuentoTotal: d.descuentoTotal || 0,
            createdAt: d.createdAt || null,
          } as Factura
        })
        setFacturas(data)
        setLoading(false)
      },
      (error) => {
        console.error("Error loading facturas:", error)
        toast({ title: "Error", description: "No se pudieron cargar las facturas", variant: "destructive" })
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [toast])

  const facturasActivas = facturas.filter((f) => !f.anulada)
  const facturasAnuladas = facturas.filter((f) => f.anulada)
  const totalFacturado = facturasActivas.reduce((s, f) => s + (f.vrFactura || f.total || 0), 0)
  const facturasConAfecto = facturasActivas.filter((f) => !f.noAfectaInventario).length

  const filtradas = facturas.filter(
    (f) =>
      f.nombreCliente.toLowerCase().includes(searchText.toLowerCase()) ||
      f.razonSocial.toLowerCase().includes(searchText.toLowerCase()) ||
      f.noFactura.toLowerCase().includes(searchText.toLowerCase()) ||
      f.vendedor.toLowerCase().includes(searchText.toLowerCase()) ||
      (f.poblacion || "").toLowerCase().includes(searchText.toLowerCase())
  )

  const handleOpenDetail = (factura: Factura) => {
    setSelectedFactura(factura)
    setDetailOpen(true)
  }

  const handleOpenAnulacion = (factura: Factura) => {
    setFacturaToAnular(factura)
    setMotivoAnulacion("")
    setAnulacionOpen(true)
  }

  const handleAnular = async () => {
    if (!facturaToAnular) return
    if (!motivoAnulacion.trim()) {
      toast({ title: "Campo requerido", description: "Debes ingresar el motivo de la anulación", variant: "destructive" })
      return
    }

    setAnulando(true)
    try {
      const db = getDb()
      if (!db) throw new Error("No DB")

      await updateDoc(doc(db, "facturas", facturaToAnular.id), {
        anulada: true,
        motivoAnulacion: motivoAnulacion.trim(),
        fechaAnulacion: Timestamp.now(),
        anuladaPor: user?.email || "Sistema",
      })

      setFacturas((prev) =>
        prev.map((f) =>
          f.id === facturaToAnular.id
            ? { ...f, anulada: true, motivoAnulacion: motivoAnulacion.trim() }
            : f
        )
      )

      toast({ title: "Factura anulada", description: `La factura ${facturaToAnular.noFactura} fue anulada correctamente.` })
      setAnulacionOpen(false)
      setFacturaToAnular(null)
    } catch (error) {
      console.error("Error anulando factura:", error)
      toast({ title: "Error", description: "No se pudo anular la factura", variant: "destructive" })
    } finally {
      setAnulando(false)
    }
  }

  const totalProductos = (factura: Factura) =>
    (factura.productos || []).reduce((s, p) => s + p.cantidad, 0)

  return (
    <ProtectedRoute requiredRole="Administrador">
      <div className="space-y-8">

      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">Facturas de Ventas</h1>
        <p className="text-slate-600 dark:text-slate-400">Gestiona, consulta y anula las facturas de ventas</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-0 shadow-lg bg-gradient-to-br from-blue-600 to-blue-700 text-white hover:shadow-xl transition-shadow">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-blue-100 flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-blue-200" />
              Total Facturado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{formatCurrency(totalFacturado)}</div>
            <p className="text-blue-100 text-xs mt-2">{facturasActivas.length} facturas activas</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg bg-gradient-to-br from-emerald-600 to-emerald-700 text-white hover:shadow-xl transition-shadow">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-emerald-100 flex items-center gap-2">
              <Package className="h-5 w-5 text-emerald-200" />
              Afectan Inventario
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{facturasConAfecto}</div>
            <p className="text-emerald-100 text-xs mt-2">
              {formatCurrency(facturasActivas.filter((f) => !f.noAfectaInventario).reduce((s, f) => s + (f.vrFactura || 0), 0))}
            </p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg bg-gradient-to-br from-orange-600 to-orange-700 text-white hover:shadow-xl transition-shadow">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-orange-100 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-orange-200" />
              Fuera de Inventario
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">
              {facturasActivas.filter((f) => f.noAfectaInventario).length}
            </div>
            <p className="text-orange-100 text-xs mt-2">
              {formatCurrency(facturasActivas.filter((f) => f.noAfectaInventario).reduce((s, f) => s + (f.vrFactura || 0), 0))}
            </p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg bg-gradient-to-br from-red-600 to-red-700 text-white hover:shadow-xl transition-shadow">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-red-100 flex items-center gap-2">
              <Ban className="h-5 w-5 text-red-200" />
              Anuladas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{facturasAnuladas.length}</div>
            <p className="text-red-100 text-xs mt-2">
              {formatCurrency(facturasAnuladas.reduce((s, f) => s + (f.vrFactura || 0), 0))}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Buscar por cliente, empresa, factura, vendedor o población..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="pl-10 py-3 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-white placeholder:text-slate-400 rounded-lg shadow-sm"
        />
      </div>

      {/* Table */}
      <Card className="border-0 shadow-lg rounded-lg overflow-hidden">
        <CardHeader className="bg-white dark:bg-slate-900 pb-4 border-b border-slate-200 dark:border-slate-700">
          <CardTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
            <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            Listado de Facturas
          </CardTitle>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
            {filtradas.length} facturas encontradas
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-8 w-8 animate-spin" />
              <span>Cargando facturas...</span>
            </div>
          ) : filtradas.length === 0 ? (
            <div className="p-12 text-center text-slate-500 dark:text-slate-400">
              No hay facturas para mostrar
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <TableHead className="font-bold text-slate-900 dark:text-white py-4 px-6">No. Factura</TableHead>
                    <TableHead className="font-bold text-slate-900 dark:text-white px-6">Cliente</TableHead>
                    <TableHead className="font-bold text-slate-900 dark:text-white px-6 hidden lg:table-cell">Empresa</TableHead>
                    <TableHead className="font-bold text-slate-900 dark:text-white px-6 hidden xl:table-cell">Población</TableHead>
                    <TableHead className="font-bold text-slate-900 dark:text-white px-6 hidden md:table-cell">Vendedor</TableHead>
                    <TableHead className="font-bold text-slate-900 dark:text-white px-6">Fecha</TableHead>
                    <TableHead className="font-bold text-slate-900 dark:text-white text-right px-6">Total</TableHead>
                    <TableHead className="font-bold text-slate-900 dark:text-white text-center px-6">Estado</TableHead>
                    <TableHead className="font-bold text-slate-900 dark:text-white text-center px-6">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtradas.map((factura) => (
                    <TableRow
                      key={factura.id}
                      className={`border-b border-slate-200 dark:border-slate-700 transition-colors animate-fade-in ${
                        factura.anulada
                          ? "bg-red-50/40 dark:bg-red-950/20 hover:bg-red-50 dark:hover:bg-red-950/30"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <TableCell className="py-4 px-6">
                        <span className={`font-mono font-bold text-sm ${factura.anulada ? "line-through text-slate-400 dark:text-slate-600" : "text-blue-600 dark:text-blue-400"}`}>
                          {factura.noFactura}
                        </span>
                      </TableCell>
                      <TableCell className="font-semibold text-slate-900 dark:text-white px-6 py-4">
                        {factura.nombreCliente}
                      </TableCell>
                      <TableCell className="text-slate-700 dark:text-slate-300 px-6 py-4 hidden lg:table-cell text-sm">
                        {factura.razonSocial}
                      </TableCell>
                      <TableCell className="px-6 py-4 hidden xl:table-cell">
                        <span className="flex items-center gap-1 text-sm text-slate-700 dark:text-slate-300">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {factura.poblacion}
                        </span>
                      </TableCell>
                      <TableCell className="text-slate-700 dark:text-slate-300 px-6 py-4 hidden md:table-cell text-sm">
                        {factura.vendedor}
                      </TableCell>
                      <TableCell className="text-slate-600 dark:text-slate-400 px-6 py-4 text-sm">
                        {factura.fecha ? new Date(factura.fecha).toLocaleDateString("es-CO") : "—"}
                      </TableCell>
                      <TableCell className={`font-bold text-right px-6 py-4 text-lg ${factura.anulada ? "text-slate-400 line-through" : "text-slate-900 dark:text-white"}`}>
                        {formatCurrency(factura.vrFactura || factura.total || 0)}
                      </TableCell>
                      <TableCell className="text-center px-6 py-4">
                        {factura.anulada ? (
                          <Badge className="bg-red-600 hover:bg-red-700 text-white border-0">Anulada</Badge>
                        ) : factura.noAfectaInventario ? (
                          <Badge className="bg-orange-600 hover:bg-orange-700 text-white border-0">Fuera</Badge>
                        ) : (
                          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white border-0">Afecta</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center px-6 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDetail(factura)}
                            className="h-8 w-8 p-0 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {!factura.anulada && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenAnulacion(factura)}
                              className="h-8 w-8 p-0 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                            >
                              <Ban className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── Dialog: Detalle de Factura ─── */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
              <FileText className="h-5 w-5 text-blue-600" />
              Detalle de Factura
            </DialogTitle>
            <DialogDescription className="text-slate-500 dark:text-slate-400">
              Información completa de la factura seleccionada
            </DialogDescription>
          </DialogHeader>

          {selectedFactura && (
            <div className="space-y-5 mt-2">

              {/* Alerta si está anulada */}
              {selectedFactura.anulada && (
                <div className="flex items-start gap-3 p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                  <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-red-800 dark:text-red-400">Factura Anulada</p>
                    <p className="text-sm text-red-700 dark:text-red-500 mt-1">{selectedFactura.motivoAnulacion}</p>
                    {selectedFactura.anuladaPor && (
                      <p className="text-xs text-red-600 dark:text-red-600 mt-1">Por: {selectedFactura.anuladaPor}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Encabezado factura */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase flex items-center gap-1">
                    <Hash className="h-3 w-3" /> No. Factura
                  </p>
                  <p className="font-mono font-bold text-blue-600 dark:text-blue-400 mt-1 text-lg">{selectedFactura.noFactura}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> Fecha
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-1">
                    {selectedFactura.fecha ? new Date(selectedFactura.fecha).toLocaleDateString("es-CO", { year: "numeric", month: "long", day: "numeric" }) : "—"}
                  </p>
                </div>
              </div>

              <Separator />

              {/* Datos del cliente */}
              <div>
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase mb-3 flex items-center gap-2">
                  <User className="h-4 w-4 text-blue-600" /> Información del Cliente
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Nombre</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-1">{selectedFactura.nombreCliente}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase flex items-center gap-1">
                      <Building2 className="h-3 w-3" /> Empresa
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-1">{selectedFactura.razonSocial}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> Población
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-1">{selectedFactura.poblacion || "—"}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Vendedor</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-1">{selectedFactura.vendedor}</p>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Productos */}
              {selectedFactura.productos && selectedFactura.productos.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase mb-3 flex items-center gap-2">
                    <ShoppingCart className="h-4 w-4 text-emerald-600" /> Productos ({totalProductos(selectedFactura)} unidades)
                  </h3>
                  <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                          <TableHead className="font-bold text-slate-900 dark:text-white py-3 px-4 text-xs">Producto</TableHead>
                          <TableHead className="font-bold text-slate-900 dark:text-white px-4 text-xs text-center">Cant.</TableHead>
                          <TableHead className="font-bold text-slate-900 dark:text-white px-4 text-xs text-right">P. Unit.</TableHead>
                          <TableHead className="font-bold text-slate-900 dark:text-white px-4 text-xs text-right">Subtotal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedFactura.productos.map((prod, i) => (
                          <TableRow key={i} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <TableCell className="py-3 px-4">
                              <p className="font-semibold text-slate-900 dark:text-white text-sm">{prod.nombre}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">{prod.codigo}</p>
                            </TableCell>
                            <TableCell className="text-center px-4 font-semibold text-slate-900 dark:text-white">{prod.cantidad}</TableCell>
                            <TableCell className="text-right px-4 text-slate-700 dark:text-slate-300 text-sm">{formatCurrency(prod.precioUnitario)}</TableCell>
                            <TableCell className="text-right px-4 font-bold text-slate-900 dark:text-white">{formatCurrency(prod.subtotal)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              <Separator />

              {/* Totales */}
              <div className="space-y-2 pt-1">
                {(selectedFactura.descuentoTotal ?? 0) > 0 && (
                  <div className="flex justify-between text-sm text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30 p-2 rounded-lg">
                    <span className="font-medium">Descuentos aplicados</span>
                    <span className="font-bold">-{formatCurrency(selectedFactura.descuentoTotal ?? 0)}</span>
                  </div>
                )}
                {(selectedFactura.descuentoGlobal ?? 0) > 0 && (
                  <div className="flex justify-between text-sm text-orange-700 dark:text-orange-400 px-2">
                    <span>Descuento global ({selectedFactura.descuentoGlobal}%)</span>
                    <span className="font-semibold">aplicado</span>
                  </div>
                )}
                <div className="flex justify-between items-center bg-gradient-to-r from-blue-50 to-slate-50 dark:from-blue-950/30 dark:to-slate-800/30 p-4 rounded-lg border-2 border-blue-200 dark:border-blue-800">
                  <span className="text-slate-700 dark:text-slate-300 font-bold text-lg">TOTAL FACTURA</span>
                  <span className="text-blue-600 dark:text-blue-400 font-black text-3xl">
                    {formatCurrency(selectedFactura.vrFactura || selectedFactura.total || 0)}
                  </span>
                </div>
                <div className="flex justify-between text-xs px-1 text-slate-500 dark:text-slate-400">
                  <span>Inventario:</span>
                  <span className={selectedFactura.noAfectaInventario ? "text-orange-600 font-semibold" : "text-emerald-600 font-semibold"}>
                    {selectedFactura.noAfectaInventario ? "Fuera de inventario" : "Afecta inventario"}
                  </span>
                </div>
              </div>

            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── AlertDialog: Anular Factura ─── */}
      <AlertDialog open={anulacionOpen} onOpenChange={setAnulacionOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-700 dark:text-red-400">
              <Ban className="h-5 w-5" />
              Anular Factura
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4">
                {facturaToAnular && (
                  <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      Estás por anular la factura{" "}
                      <span className="font-bold text-blue-600 dark:text-blue-400">{facturaToAnular.noFactura}</span>{" "}
                      de <span className="font-semibold text-slate-900 dark:text-white">{facturaToAnular.nombreCliente}</span>{" "}
                      por un valor de{" "}
                      <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(facturaToAnular.vrFactura || facturaToAnular.total || 0)}</span>.
                    </p>
                  </div>
                )}
                <div className="bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg border border-amber-200 dark:border-amber-800 flex gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-800 dark:text-amber-400 font-medium">
                    Esta acción no se puede deshacer. La factura quedará marcada como anulada permanentemente.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Motivo de anulación <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    value={motivoAnulacion}
                    onChange={(e) => setMotivoAnulacion(e.target.value)}
                    placeholder="Ingresa la razón por la cual se anula esta factura..."
                    rows={3}
                    className="resize-none border-slate-300 dark:border-slate-600"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">{motivoAnulacion.length}/200 caracteres</p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={anulando} className="bg-transparent">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleAnular}
              disabled={anulando || !motivoAnulacion.trim()}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {anulando ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Anulando...
                </>
              ) : (
                <>
                  <Ban className="h-4 w-4 mr-2" />
                  Anular Factura
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
