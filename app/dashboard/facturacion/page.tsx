"use client"

// Force module refresh

import { ProtectedRoute } from "@/components/protected-route"
import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  addDoc,
  Timestamp,
  getDoc,
  where,
  getDocs,
} from "firebase/firestore"
import { getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { FacturaTicket } from "@/components/factura-ticket"
import html2canvas from "html2canvas-pro"
import jsPDF from "jspdf"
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
import {
  FileText,
  Search,
  TrendingUp,
  DollarSign,
  Package,
  MapPin,
  Ban,
  User,
  Calendar,
  Hash,
  ShoppingCart,
  Loader2,
  AlertTriangle,
  Building2,
  Printer,
  Download,
  Truck,
} from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface ProductoFactura {
  nombre?: string
  descripcion?: string
  codigo?: string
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
  ventaId?: string
  noFactura: string
  fecha: string
  nombreCliente: string
  razonSocial: string
  poblacion: string
  direccion?: string
  vrFactura: number
  total: number
  vendedor: string
  noAfectaInventario?: boolean
  anulada?: boolean
  motivoAnulacion?: string
  fechaAnulacion?: any
  anuladaPor?: string
  clienteId?: string
  telefono?: string
  distribuidorId?: string
  productos?: ProductoFactura[]
  descuentoGlobal?: number
  subtotal?: number
  descuentoTotal?: number
  iva?: number
  ivaAplicable?: boolean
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

  // Ticket dialog
  const [ticketOpen, setTicketOpen] = useState(false)
  const [selectedFacturaTicket, setSelectedFacturaTicket] = useState<Factura | null>(null)

  // Anulación dialog
  const [anulacionOpen, setAnulacionOpen] = useState(false)
  const [facturaToAnular, setFacturaToAnular] = useState<Factura | null>(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState("")
  const [anulando, setAnulando] = useState(false)

  // Factura PDF dialog
  const [facturaOpen, setFacturaOpen] = useState(false)
  const [selectedFacturaDescarga, setSelectedFacturaDescarga] = useState<Factura | null>(null)
  const [descargandoPdf, setDescargandoPdf] = useState(false)
  const [companyData, setCompanyData] = useState<any>(null)
  const facturaPdfRef = useRef<HTMLDivElement | null>(null)

  // Asignar distribuidor dialog
  const [asignarDistribuidorOpen, setAsignarDistribuidorOpen] = useState(false)
  const [facturaParaEntrega, setFacturaParaEntrega] = useState<Factura | null>(null)
  const [distribuidores, setDistribuidores] = useState<{ id: string; nombre: string }[]>([])
  const [distribuidorSeleccionado, setDistribuidorSeleccionado] = useState("")
  const [creandoEntrega, setCreandoEntrega] = useState(false)
  // Set of ventaIds that already have an entrega
  const [ventasConEntrega, setVentasConEntrega] = useState<Set<string>>(new Set())

  useEffect(() => {
    const db = getDb()
    if (!db) {
      setLoading(false)
      return
    }

    const q = query(collection(db, "facturas"), orderBy("createdAt", "desc"))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((docSnap) => {
          const d = docSnap.data()
          return {
            id: docSnap.id,
            ventaId: d.ventaId || "",
            noFactura: d.noFactura || "",
            fecha: d.fecha || "",
            nombreCliente: d.nombreCliente || "",
            razonSocial: d.razonSocial || "",
            poblacion: d.poblacion || "",
            direccion: d.direccion || "",
            vrFactura: d.vrFactura || 0,
            total: d.total || 0,
            vendedor: d.vendedor || "",
            noAfectaInventario: d.noAfectaInventario || false,
            anulada: d.anulada || false,
            motivoAnulacion: d.motivoAnulacion || "",
            fechaAnulacion: d.fechaAnulacion || null,
            anuladaPor: d.anuladaPor || "",
            clienteId: d.clienteId || "",
            telefono: d.telefono || "",
            distribuidorId: d.distribuidorId || "",
            productos: d.productos || [],
            descuentoGlobal: d.descuentoGlobal || 0,
            subtotal: d.subtotal || 0,
            descuentoTotal: d.descuentoTotal || 0,
            iva: d.iva || 0,
            ivaAplicable: d.ivaAplicable || false,
            createdAt: d.createdAt || null,
          } as Factura
        })

        setFacturas(data)
        setLoading(false)
      },
      (error) => {
        console.error("Error loading facturas:", error)
        toast({
          title: "Error",
          description: "No se pudieron cargar las facturas",
          variant: "destructive",
        })
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [toast])

  // Track which ventaIds already have an entrega
  useEffect(() => {
    const db = getDb()
    if (!db) return
    const unsub = onSnapshot(collection(db, "entregas"), (snap) => {
      const ids = new Set<string>()
      snap.docs.forEach((d) => {
        const v = d.data().ventaId
        if (v) ids.add(v)
      })
      setVentasConEntrega(ids)
    })
    return () => unsub()
  }, [])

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

  const handleOpenDetail = async (factura: Factura) => {
    setSelectedFactura(factura)
    setDetailOpen(true)

    try {
      const db = getDb()
      if (!db) return

      const docRef = doc(db, "configuracion", "empresa")
      const docSnap = await getDoc(docRef)
      if (docSnap.exists()) {
        setCompanyData(docSnap.data())
      }
    } catch (error) {
      console.error("Error loading company data:", error)
    }
  }

  const handleOpenTicket = (factura: Factura) => {
    setSelectedFacturaTicket(factura)
    setTicketOpen(true)
  }

  const handleOpenAnulacion = (factura: Factura) => {
    setFacturaToAnular(factura)
    setMotivoAnulacion("")
    setAnulacionOpen(true)
  }

  const handleOpenFactura = async (factura: Factura) => {
    setSelectedFacturaDescarga(factura)
    setFacturaOpen(true)

    try {
      const db = getDb()
      if (!db) return

      const docRef = doc(db, "configuracion", "empresa")
      const docSnap = await getDoc(docRef)
      if (docSnap.exists()) {
        setCompanyData(docSnap.data())
      }
    } catch (error) {
      console.error("Error loading company data:", error)
    }
  }

  const handleAnular = async () => {
    if (!facturaToAnular) return

    if (!motivoAnulacion.trim()) {
      toast({
        title: "Campo requerido",
        description: "Debes ingresar el motivo de la anulación",
        variant: "destructive",
      })
      return
    }

    setAnulando(true)

    try {
      const db = getDb()
      if (!db) throw new Error("No DB")

      // Anular la factura
      await updateDoc(doc(db, "facturas", facturaToAnular.id), {
        anulada: true,
        motivoAnulacion: motivoAnulacion.trim(),
        fechaAnulacion: Timestamp.now(),
        anuladaPor: user?.email || "Sistema",
      })

      // Cancelar la entrega asociada si existe
      if (facturaToAnular.ventaId) {
        const entregasRef = collection(db, "entregas")
        const entregasQuery = query(entregasRef, where("ventaId", "==", facturaToAnular.ventaId))
        const entregasSnapshot = await getDocs(entregasQuery)

        for (const entregaDoc of entregasSnapshot.docs) {
          await updateDoc(entregaDoc.ref, {
            estado: "Cancelada",
            fechaCancelacion: Timestamp.now(),
            motivoCancelacion: `Factura anulada: ${motivoAnulacion.trim()}`,
          })
        }
      }

      setFacturas((prev) =>
        prev.map((f) =>
          f.id === facturaToAnular.id
            ? {
              ...f,
              anulada: true,
              motivoAnulacion: motivoAnulacion.trim(),
            }
            : f
        )
      )

      toast({
        title: "Factura anulada",
        description: `La factura ${facturaToAnular.noFactura} fue anulada correctamente${facturaToAnular.ventaId ? " y su entrega fue cancelada." : "."}`,
      })

      setAnulacionOpen(false)
      setFacturaToAnular(null)
      setMotivoAnulacion("")
    } catch (error) {
      console.error("Error anulando factura:", error)
      toast({
        title: "Error",
        description: "No se pudo anular la factura",
        variant: "destructive",
      })
    } finally {
      setAnulando(false)
    }
  }

  // Load distributors when assign dialog opens
  const handleOpenAsignarDistribuidor = async (factura: Factura) => {
    setFacturaParaEntrega(factura)
    setDistribuidorSeleccionado("")
    if (distribuidores.length === 0) {
      try {
        const db = getDb()
        const q = query(collection(db, "usuarios"), where("rol", "==", "Distribuidor"))
        const snap = await getDocs(q)
        setDistribuidores(snap.docs.map((d) => ({ id: d.id, nombre: (d.data().nombre as string) || "" })))
      } catch {}
    }
    setAsignarDistribuidorOpen(true)
  }

  const handleCrearEntrega = async () => {
    if (!facturaParaEntrega || !distribuidorSeleccionado) return
    setCreandoEntrega(true)
    try {
      const db = getDb()
      const dist = distribuidores.find((d) => d.id === distribuidorSeleccionado)

      // Fetch phone from clientes collection if clienteId exists
      let telefono = facturaParaEntrega.telefono || ""
      if (facturaParaEntrega.clienteId) {
        const clienteSnap = await getDoc(doc(db, "clientes", facturaParaEntrega.clienteId))
        if (clienteSnap.exists()) {
          telefono = clienteSnap.data().telefono || clienteSnap.data().celular || telefono
        }
      }

      // Get next consecutivo
      const entregasSnap = await getDocs(collection(db, "entregas"))
      const nums = entregasSnap.docs
        .map((d) => {
          const match = (d.data().consecutivo || "").match(/ENT-(\d+)/)
          return match ? parseInt(match[1]) : 0
        })
        .sort((a, b) => b - a)
      const consecutivo = `ENT-${String((nums[0] || 0) + 1).padStart(3, "0")}`

      await addDoc(collection(db, "entregas"), {
        consecutivo,
        ventaId: facturaParaEntrega.ventaId || "",
        clienteId: facturaParaEntrega.clienteId || "",
        clienteNombre: facturaParaEntrega.nombreCliente || "Cliente Mostrador",
        clientePoblacion: facturaParaEntrega.poblacion || "",
        clienteDireccion: facturaParaEntrega.direccion || "",
        clienteTelefono: telefono,
        clienteNegocio: facturaParaEntrega.razonSocial || "",
        productos: (facturaParaEntrega.productos || []).map((p) => ({
          nombre: p.nombre || p.descripcion || "",
          // codigo: p.codigo || p.referencia || "",
          codigo: p.codigo || "",
          cantidad: p.cantidad || 1,
          precioUnitario: p.vrVenta || p.precio || 0,
          subtotal: p.total || 0,
        })),
        total: facturaParaEntrega.vrFactura || facturaParaEntrega.total || 0,
        estado: "Pendiente",
        fechaCreacion: Timestamp.now(),
        distribuidorId: distribuidorSeleccionado,
        distribuidorNombre: dist?.nombre || "No asignado",
        noFactura: facturaParaEntrega.noFactura,
      })

      toast({
        title: "Entrega creada",
        description: `Entrega ${consecutivo} asignada a ${dist?.nombre}`,
      })
      setAsignarDistribuidorOpen(false)
      setFacturaParaEntrega(null)
      setDistribuidorSeleccionado("")
    } catch (error) {
      console.error(error)
      toast({ title: "Error", description: "No se pudo crear la entrega", variant: "destructive" })
    } finally {
      setCreandoEntrega(false)
    }
  }

  const handleDescargarFacturaPDF = async () => {
    if (!facturaPdfRef.current || !selectedFacturaDescarga) return

    try {
      setDescargandoPdf(true)

      const canvas = await html2canvas(facturaPdfRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      })

      const imgData = canvas.toDataURL("image/png")

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "letter",
      })

      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()

      const margin = 8
      const usableWidth = pageWidth - margin * 2
      const usableHeight = pageHeight - margin * 2
      const imgHeight = (canvas.height * usableWidth) / canvas.width

      let heightLeft = imgHeight
      let position = margin

      pdf.addImage(imgData, "PNG", margin, position, usableWidth, imgHeight)
      heightLeft -= usableHeight

      while (heightLeft > 0) {
        position = margin - (imgHeight - heightLeft)
        pdf.addPage()
        pdf.addImage(imgData, "PNG", margin, position, usableWidth, imgHeight)
        heightLeft -= usableHeight
      }

      pdf.save(`Factura_${selectedFacturaDescarga!.noFactura}.pdf`)

      toast({
        title: "PDF generado",
        description: `La factura ${selectedFacturaDescarga!.noFactura} se descargó correctamente.`,
      })
    } catch (error) {
      console.error("Error descargando PDF:", error)
      toast({
        title: "Error",
        description: "No se pudo descargar la factura",
        variant: "destructive",
      })
    } finally {
      setDescargandoPdf(false)
    }
  }

  return (
    <ProtectedRoute requiredRole="Administrador">
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
            Facturas de Ventas
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Gestiona, consulta y anula las facturas de ventas
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border-0 shadow-lg bg-linear-to-br from-blue-600 to-blue-700 text-white hover:shadow-xl transition-shadow">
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

          <Card className="border-0 shadow-lg bg-linear-to-br from-emerald-600 to-emerald-700 text-white hover:shadow-xl transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-emerald-100 flex items-center gap-2">
                <Package className="h-5 w-5 text-emerald-200" />
                Afectan Inventario
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{facturasConAfecto}</div>
              <p className="text-emerald-100 text-xs mt-2">
                {formatCurrency(
                  facturasActivas
                    .filter((f) => !f.noAfectaInventario)
                    .reduce((s, f) => s + (f.vrFactura || 0), 0)
                )}
              </p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-linear-to-br from-orange-600 to-orange-700 text-white hover:shadow-xl transition-shadow">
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
                {formatCurrency(
                  facturasActivas
                    .filter((f) => f.noAfectaInventario)
                    .reduce((s, f) => s + (f.vrFactura || 0), 0)
                )}
              </p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-linear-to-br from-red-600 to-red-700 text-white hover:shadow-xl transition-shadow">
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

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por cliente, empresa, factura, vendedor o población..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="pl-10 py-3 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-white placeholder:text-slate-400 rounded-lg shadow-sm"
          />
        </div>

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
                      <TableHead className="font-bold text-slate-900 dark:text-white py-4 px-6">
                        No. Factura
                      </TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white px-6">
                        Cliente
                      </TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white px-6 hidden lg:table-cell">
                        Empresa
                      </TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white px-6 hidden xl:table-cell">
                        Población
                      </TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white px-6 hidden md:table-cell">
                        Vendedor
                      </TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white px-6">
                        Fecha
                      </TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-right px-6">
                        Total
                      </TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-center px-6">
                        Estado
                      </TableHead>
                      <TableHead className="font-bold text-slate-900 dark:text-white text-center px-6">
                        Acciones
                      </TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {filtradas.map((factura) => (
                      <TableRow
                        key={factura.id}
                        className={`border-b border-slate-200 dark:border-slate-700 transition-colors animate-fade-in ${factura.anulada
                            ? "bg-red-50/40 dark:bg-red-950/20 hover:bg-red-50 dark:hover:bg-red-950/30"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                          }`}
                      >
                        <TableCell className="py-4 px-6">
                          <span
                            className={`font-mono font-bold text-sm ${factura.anulada
                                ? "line-through text-slate-400 dark:text-slate-600"
                                : "text-blue-600 dark:text-blue-400"
                              }`}
                          >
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

                        <TableCell
                          className={`font-bold text-right px-6 py-4 text-lg ${factura.anulada ? "text-slate-400 line-through" : "text-slate-900 dark:text-white"
                            }`}
                        >
                          {formatCurrency(factura.vrFactura || factura.total || 0)}
                        </TableCell>

                        <TableCell className="text-center px-6 py-4">
                          {factura.anulada ? (
                            <Badge className="bg-red-600 hover:bg-red-700 text-white border-0">
                              Anulada
                            </Badge>
                          ) : factura.noAfectaInventario ? (
                            <Badge className="bg-orange-600 hover:bg-orange-700 text-white border-0">
                              Fuera
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white border-0">
                              Afecta
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="text-center px-6 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenTicket(factura)}
                              className="h-8 w-8 p-0 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                              title="Ver ticket"
                            >
                              <Printer className="h-4 w-4" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenFactura(factura)}
                              className="h-8 w-8 p-0 text-green-600 hover:bg-green-50 dark:hover:bg-green-950"
                              title="Descargar factura"
                            >
                              <FileText className="h-4 w-4" />
                            </Button>

                            {!factura.anulada && factura.ventaId && !ventasConEntrega.has(factura.ventaId) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenAsignarDistribuidor(factura)}
                                className="h-8 w-8 p-0 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
                                title="Asignar distribuidor / crear entrega"
                              >
                                <Truck className="h-4 w-4" />
                              </Button>
                            )}

                            {!factura.anulada && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenAnulacion(factura)}
                                className="h-8 w-8 p-0 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                                title="Anular factura"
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
                {selectedFactura.anulada && (
                  <div className="flex items-start gap-3 p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                    <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-800 dark:text-red-400">Factura Anulada</p>
                      <p className="text-sm text-red-700 dark:text-red-500 mt-1">
                        {selectedFactura.motivoAnulacion}
                      </p>
                      {selectedFactura.anuladaPor && (
                        <p className="text-xs text-red-600 dark:text-red-600 mt-1">
                          Por: {selectedFactura.anuladaPor}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase flex items-center gap-1">
                      <Hash className="h-3 w-3" /> No. Factura
                    </p>
                    <p className="font-mono font-bold text-blue-600 dark:text-blue-400 mt-1 text-lg">
                      {selectedFactura.noFactura}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> Fecha
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-1">
                      {selectedFactura.fecha
                        ? new Date(selectedFactura.fecha).toLocaleDateString("es-CO")
                        : "—"}
                    </p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-slate-600" /> Información
                  </h4>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-3 p-4 rounded-lg bg-linear-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border border-slate-200 dark:border-slate-700">
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white text-sm uppercase tracking-wide">
                          Empresa
                        </h3>
                      </div>

                      {companyData?.logo && (
                        <div className="h-16 w-24 bg-white rounded border border-slate-200 p-1 flex items-center justify-center">
                          <img
                            src={companyData.logo}
                            alt="Logo Empresa"
                            className="max-h-14 max-w-20 object-contain"
                          />
                        </div>
                      )}

                      <div className="space-y-2 text-sm">
                        <div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                            Razón Social
                          </p>
                          <p className="text-slate-900 dark:text-white font-medium">
                            {companyData?.razonSocial || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                            NIT
                          </p>
                          <p className="text-slate-900 dark:text-white font-medium">
                            {companyData?.nit || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                            Dirección
                          </p>
                          <p className="text-slate-900 dark:text-white font-medium">
                            {companyData?.direccion || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                            Teléfono
                          </p>
                          <p className="text-slate-900 dark:text-white font-medium">
                            {companyData?.telefono || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                            Email
                          </p>
                          <p className="text-slate-900 dark:text-white font-medium break-all">
                            {companyData?.email || "—"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 p-4 rounded-lg bg-linear-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 border border-blue-200 dark:border-blue-700">
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white text-sm uppercase tracking-wide">
                          Cliente
                        </h3>
                      </div>

                      <div className="space-y-2 text-sm">
                        <div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                            Nombre
                          </p>
                          <p className="text-slate-900 dark:text-white font-medium">
                            {selectedFactura.nombreCliente}
                          </p>
                        </div>
                        {selectedFactura.razonSocial && (
                          <div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                              Razón Social
                            </p>
                            <p className="text-slate-900 dark:text-white font-medium">
                              {selectedFactura.razonSocial}
                            </p>
                          </div>
                        )}
                        {selectedFactura.poblacion && (
                          <div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                              Población
                            </p>
                            <p className="text-slate-900 dark:text-white font-medium">
                              {selectedFactura.poblacion}
                            </p>
                          </div>
                        )}
                        {selectedFactura.direccion && (
                          <div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                              Dirección
                            </p>
                            <p className="text-slate-900 dark:text-white font-medium">
                              {selectedFactura.direccion}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShoppingCart className="h-4 w-4 text-emerald-600" /> Productos (
                    {selectedFactura.productos?.length || 0})
                  </h4>

                  {selectedFactura.productos && selectedFactura.productos.length > 0 ? (
                    <div className="space-y-3">
                      {selectedFactura.productos.map((producto: any, idx) => {
                        const productName =
                          producto.nombre || producto.descripcion || `Producto ${idx + 1}`
                        const cantidad = producto.cantidad || 0
                        const precio =
                          producto.precioUnitario || producto.precio || producto.vrVenta || 0
                        const subtotal =
                          producto.subtotal || producto.total || cantidad * precio
                        const descuento = producto.descuentoPorcentaje || 0

                        return (
                          <div
                            key={idx}
                            className="flex justify-between items-baseline gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">
                                {productName}
                              </p>
                              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                                {cantidad} × {formatCurrency(precio)}
                                {descuento > 0 && (
                                  <span className="ml-2 text-orange-600 dark:text-orange-400">
                                    (-{descuento}%)
                                  </span>
                                )}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {formatCurrency(subtotal)}
                              </p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600 dark:text-slate-400">Sin productos</p>
                  )}
                </div>

                <Separator />

                <div
                  className="flex items-center justify-between px-4 py-3 rounded-lg border-2"
                  style={{
                    borderColor: selectedFacturaDescarga!.ivaAplicable ? "#059669" : "#dc2626",
                    background: selectedFacturaDescarga!.ivaAplicable
                      ? "linear-gradient(to right, rgba(5, 150, 105, 0.1), rgba(5, 150, 105, 0.05))"
                      : "linear-gradient(to right, rgba(220, 38, 38, 0.1), rgba(220, 38, 38, 0.05))",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <DollarSign
                      className={`h-5 w-5 ${selectedFacturaDescarga!.ivaAplicable ? "text-emerald-600" : "text-red-600"
                        }`}
                    />
                    <span
                      className={`font-bold ${selectedFacturaDescarga!.ivaAplicable ? "text-emerald-700" : "text-red-700"
                        }`}
                    >
                      {selectedFacturaDescarga!.ivaAplicable ? "Factura CON IVA" : "Factura SIN IVA"}
                    </span>
                  </div>
                  <Badge
                    className={
                      selectedFacturaDescarga!.ivaAplicable
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-red-100 text-red-700"
                    }
                  >
                    {selectedFacturaDescarga!.ivaAplicable && selectedFacturaDescarga!.iva
                      ? `IVA: ${formatCurrency(selectedFacturaDescarga!.iva)}`
                      : "Sin IVA"}
                  </Badge>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between p-2 rounded bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-700 dark:text-slate-300">Subtotal:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(selectedFacturaDescarga!.subtotal || 0)}
                    </span>
                  </div>

                  {(selectedFacturaDescarga!.descuentoTotal ?? 0) > 0 && (
                    <div className="flex justify-between p-2 rounded bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800">
                      <span className="text-orange-700 dark:text-orange-400">
                        Descuento Productos:
                      </span>
                      <span className="font-semibold text-orange-700 dark:text-orange-400">
                        -{formatCurrency(selectedFacturaDescarga!.descuentoTotal ?? 0)}
                      </span>
                    </div>
                  )}

                  {(selectedFacturaDescarga!.descuentoGlobal ?? 0) > 0 && (
                    <div className="flex justify-between p-2 rounded bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800">
                      <span className="text-orange-700 dark:text-orange-400">
                        Descuento Global:
                      </span>
                      <span className="font-semibold text-orange-700 dark:text-orange-400">
                        -{formatCurrency(selectedFacturaDescarga!.descuentoGlobal ?? 0)}
                      </span>
                    </div>
                  )}

                  {selectedFacturaDescarga!.ivaAplicable &&
                    selectedFacturaDescarga!.iva &&
                    selectedFacturaDescarga!.iva > 0 && (
                      <div className="flex justify-between p-2 rounded bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800">
                        <span className="text-purple-700 dark:text-purple-400">IVA:</span>
                        <span className="font-semibold text-purple-700 dark:text-purple-400">
                          {formatCurrency(selectedFacturaDescarga!.iva)}
                        </span>
                      </div>
                    )}

                  <div className="flex justify-between p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
                    <span className="font-bold text-blue-900 dark:text-blue-200">
                      Total Factura:
                    </span>
                    <span className="font-bold text-blue-900 dark:text-blue-200 text-lg">
                      {formatCurrency(selectedFacturaDescarga!.vrFactura || selectedFacturaDescarga!.total || 0)}
                    </span>
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-slate-600 dark:text-slate-400">Vendedor:</p>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {selectedFactura.vendedor}
                    </p>
                  </div>
                  {selectedFactura.poblacion && (
                    <div>
                      <p className="text-slate-600 dark:text-slate-400">Población:</p>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {selectedFactura.poblacion}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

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
                        <span className="font-bold text-blue-600 dark:text-blue-400">
                          {facturaToAnular.noFactura}
                        </span>{" "}
                        de{" "}
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {facturaToAnular.nombreCliente}
                        </span>{" "}
                        por un valor de{" "}
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(facturaToAnular.vrFactura || facturaToAnular.total || 0)}
                        </span>
                        .
                      </p>
                    </div>
                  )}

                  <div className="bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg border border-amber-200 dark:border-amber-800 flex gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-800 dark:text-amber-400 font-medium">
                      Esta acción no se puede deshacer. La factura quedará marcada como anulada
                      permanentemente.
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
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {motivoAnulacion.length}/200 caracteres
                    </p>
                  </div>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={anulando} className="bg-transparent">
                Cancelar
              </AlertDialogCancel>

              <Button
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
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {selectedFacturaTicket && (
          <FacturaTicket
            visible={ticketOpen}
            onClose={() => {
              setTicketOpen(false)
              setSelectedFacturaTicket(null)
            }}
            noFactura={selectedFacturaTicket.noFactura}
            fecha={selectedFacturaTicket.fecha}
            nombreCliente={selectedFacturaTicket.nombreCliente}
            razonSocial={selectedFacturaTicket.razonSocial}
            poblacion={selectedFacturaTicket.poblacion}
            productos={selectedFacturaTicket.productos || []}
            subtotal={selectedFacturaTicket.subtotal || 0}
            descuentoTotal={selectedFacturaTicket.descuentoTotal || 0}
            descuentoGlobal={selectedFacturaTicket.descuentoGlobal || 0}
            iva={selectedFacturaTicket.iva || 0}
            ivaAplicable={selectedFacturaTicket.ivaAplicable || false}
            total={selectedFacturaTicket.vrFactura || selectedFacturaTicket.total || 0}
            vendedor={selectedFacturaTicket.vendedor}
            metodoPago="Efectivo"
          />
        )}

        <Dialog open={facturaOpen && !!selectedFacturaDescarga} onOpenChange={setFacturaOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            {selectedFacturaDescarga && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-blue-600" />
                    Detalle de Factura
                  </DialogTitle>
                  <DialogDescription>
                    Factura Nº {selectedFacturaDescarga!.noFactura}
                  </DialogDescription>
                </DialogHeader>

                <div ref={facturaPdfRef} className="space-y-4">
                {/* Header con número y fecha */}
                <div className="flex justify-between items-start p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase">
                      Factura Nº
                    </p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">
                      {selectedFacturaDescarga!.noFactura}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase">
                      Fecha
                    </p>
                    <p className="text-lg font-semibold text-slate-900 dark:text-white">
                      {selectedFacturaDescarga!.fecha
                        ? new Date(selectedFacturaDescarga!.fecha).toLocaleDateString("es-CO")
                        : "-"}
                    </p>
                  </div>
                </div>

                {/* Información de Empresa y Cliente */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Empresa */}
                  <div className="space-y-3 p-4 rounded-lg bg-linear-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border border-slate-200 dark:border-slate-700">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white text-sm uppercase tracking-wide">
                        Empresa
                      </h3>
                    </div>
                    {companyData?.logo && (
                      <div className="h-16 w-24 bg-white rounded border border-slate-200 p-1 flex items-center justify-center">
                        <img
                          src={companyData.logo}
                          alt="Logo"
                          className="max-h-14 max-w-20 object-contain"
                        />
                      </div>
                    )}
                    <div className="space-y-2 text-sm">
                      <div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                          Razón Social
                        </p>
                        <p className="text-slate-900 dark:text-white font-medium">
                          {companyData?.razonSocial || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                          NIT
                        </p>
                        <p className="text-slate-900 dark:text-white font-medium">
                          {companyData?.nit || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                          Dirección
                        </p>
                        <p className="text-slate-900 dark:text-white font-medium">
                          {companyData?.direccion || "—"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Cliente */}
                  <div className="space-y-3 p-4 rounded-lg bg-linear-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 border border-blue-200 dark:border-blue-700">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white text-sm uppercase tracking-wide">
                        Cliente
                      </h3>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                          Nombre
                        </p>
                        <p className="text-slate-900 dark:text-white font-medium">
                          {selectedFacturaDescarga!.nombreCliente}
                        </p>
                      </div>
                      {selectedFacturaDescarga!.razonSocial && (
                        <div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                            Razón Social
                          </p>
                          <p className="text-slate-900 dark:text-white font-medium">
                            {selectedFacturaDescarga!.razonSocial}
                          </p>
                        </div>
                      )}
                      {selectedFacturaDescarga!.poblacion && (
                        <div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
                            Población
                          </p>
                          <p className="text-slate-900 dark:text-white font-medium">
                            {selectedFacturaDescarga!.poblacion}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Productos */}
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                    <ShoppingCart className="h-4 w-4 text-emerald-600" /> Productos (
                    {selectedFacturaDescarga!.productos?.length || 0})
                  </h4>

                  {selectedFacturaDescarga!.productos && selectedFacturaDescarga!.productos.length > 0 ? (
                    <div className="space-y-3">
                      {selectedFacturaDescarga!.productos.map((producto: any, idx) => {
                        const productName =
                          producto.nombre || producto.descripcion || `Producto ${idx + 1}`
                        const cantidad = producto.cantidad || 0
                        const precio =
                          producto.precioUnitario || producto.precio || producto.vrVenta || 0
                        const subtotal =
                          producto.subtotal || producto.total || cantidad * precio
                        const descuento = producto.descuentoPorcentaje || 0

                        return (
                          <div
                            key={idx}
                            className="flex justify-between items-baseline gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">
                                {productName}
                              </p>
                              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                                {cantidad} × {formatCurrency(precio)}
                                {descuento > 0 && (
                                  <span className="ml-2 text-orange-600 dark:text-orange-400">
                                    (-{descuento}%)
                                  </span>
                                )}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {formatCurrency(subtotal)}
                              </p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600 dark:text-slate-400">Sin productos</p>
                  )}
                </div>

                <Separator />

                {/* Indicador IVA */}
                <div
                  className="flex items-center justify-between px-4 py-3 rounded-lg border-2"
                  style={{
                    borderColor: selectedFacturaDescarga!.ivaAplicable ? "#059669" : "#dc2626",
                    background: selectedFacturaDescarga!.ivaAplicable
                      ? "linear-gradient(to right, rgba(5, 150, 105, 0.1), rgba(5, 150, 105, 0.05))"
                      : "linear-gradient(to right, rgba(220, 38, 38, 0.1), rgba(220, 38, 38, 0.05))",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <DollarSign
                      className={`h-5 w-5 ${selectedFacturaDescarga!.ivaAplicable ? "text-emerald-600" : "text-red-600"
                        }`}
                    />
                    <span
                      className={`font-bold ${selectedFacturaDescarga!.ivaAplicable ? "text-emerald-700" : "text-red-700"
                        }`}
                    >
                      {selectedFacturaDescarga!.ivaAplicable ? "Factura CON IVA" : "Factura SIN IVA"}
                    </span>
                  </div>
                  <Badge
                    className={
                      selectedFacturaDescarga!.ivaAplicable
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-red-100 text-red-700"
                    }
                  >
                    {selectedFacturaDescarga!.ivaAplicable && selectedFacturaDescarga!.iva
                      ? `IVA: ${formatCurrency(selectedFacturaDescarga!.iva)}`
                      : "Sin IVA"}
                  </Badge>
                </div>

                <Separator />

                {/* Totales */}
                <div className="space-y-2">
                  <div className="flex justify-between p-2 rounded bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-700 dark:text-slate-300">Subtotal:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(selectedFacturaDescarga!.subtotal || 0)}
                    </span>
                  </div>

                  {(selectedFacturaDescarga!.descuentoTotal ?? 0) > 0 && (
                    <div className="flex justify-between p-2 rounded bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800">
                      <span className="text-orange-700 dark:text-orange-400">
                        Descuento Productos:
                      </span>
                      <span className="font-semibold text-orange-700 dark:text-orange-400">
                        -{formatCurrency(selectedFacturaDescarga!.descuentoTotal ?? 0)}
                      </span>
                    </div>
                  )}

                  {(selectedFacturaDescarga!.descuentoGlobal ?? 0) > 0 && (
                    <div className="flex justify-between p-2 rounded bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800">
                      <span className="text-orange-700 dark:text-orange-400">
                        Descuento Global:
                      </span>
                      <span className="font-semibold text-orange-700 dark:text-orange-400">
                        -{formatCurrency(selectedFacturaDescarga!.descuentoGlobal ?? 0)}
                      </span>
                    </div>
                  )}

                  {selectedFacturaDescarga!.ivaAplicable &&
                    selectedFacturaDescarga!.iva &&
                    selectedFacturaDescarga!.iva > 0 && (
                      <div className="flex justify-between p-2 rounded bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800">
                        <span className="text-purple-700 dark:text-purple-400">IVA:</span>
                        <span className="font-semibold text-purple-700 dark:text-purple-400">
                          {formatCurrency(selectedFacturaDescarga!.iva)}
                        </span>
                      </div>
                    )}

                  <div className="flex justify-between p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
                    <span className="font-bold text-blue-900 dark:text-blue-200">
                      Total Factura:
                    </span>
                    <span className="font-bold text-blue-900 dark:text-blue-200 text-lg">
                      {formatCurrency(selectedFacturaDescarga!.vrFactura || selectedFacturaDescarga!.total || 0)}
                    </span>
                  </div>
                </div>

                <Separator />

                {/* Información adicional */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-slate-600 dark:text-slate-400">Vendedor:</p>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {selectedFacturaDescarga!.vendedor}
                    </p>
                  </div>
                  {selectedFacturaDescarga!.poblacion && (
                    <div>
                      <p className="text-slate-600 dark:text-slate-400">Población:</p>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {selectedFacturaDescarga!.poblacion}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter className="mt-6">
                <Button variant="outline" onClick={() => setFacturaOpen(false)}>
                  Cerrar
                </Button>
                <Button
                  onClick={handleDescargarFacturaPDF}
                  disabled={descargandoPdf}
                  className="gap-2"
                >
                  {descargandoPdf ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Descargando...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      Descargar PDF
                    </>
                  )}
                </Button>
              </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Dialog Asignar Distribuidor */}
        <Dialog open={asignarDistribuidorOpen} onOpenChange={setAsignarDistribuidorOpen}>
          <DialogContent className="sm:max-w-[440px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-blue-600" />
                Crear entrega y asignar distribuidor
              </DialogTitle>
              <DialogDescription>
                Se creará una nueva entrega para la factura{" "}
                <span className="font-semibold">{facturaParaEntrega?.noFactura}</span> de{" "}
                <span className="font-semibold">{facturaParaEntrega?.nombreCliente}</span>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Distribuidor *</Label>
                <Select value={distribuidorSeleccionado} onValueChange={setDistribuidorSeleccionado}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Selecciona un distribuidor..." />
                  </SelectTrigger>
                  <SelectContent>
                    {distribuidores.length === 0 ? (
                      <SelectItem value="none" disabled>No hay distribuidores registrados</SelectItem>
                    ) : (
                      distribuidores.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.nombre}</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setAsignarDistribuidorOpen(false)} disabled={creandoEntrega}>
                Cancelar
              </Button>
              <Button
                onClick={handleCrearEntrega}
                disabled={creandoEntrega || !distribuidorSeleccionado}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {creandoEntrega ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Creando...</>
                ) : (
                  <><Truck className="h-4 w-4 mr-2" /> Crear entrega</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

      </div>
    </ProtectedRoute>
  )
}
