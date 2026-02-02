"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { collection, getDocs, query, orderBy, onSnapshot } from "firebase/firestore"
import { getDb } from "@/lib/firebase"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { 
  FileText, 
  Plus, 
  Search, 
  Download, 
  Eye, 
  Edit,
  Trash2,
  DollarSign, 
  Clock, 
  CheckCircle2, 
  XCircle,
  Printer,
  X,
  Package,
  MoreHorizontal,
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  Calendar,
  Filter,
} from "lucide-react"

interface ProductoFactura {
  referencia: string
  cantidad: number
  descripcion: string
  vrVenta: number
  total: number
}

interface Factura {
  id: number
  no: string
  fecha: string
  poblacion: string
  nombreCliente: string
  razonSocial: string
  noFactura: string
  vrFactura: number
  estado: "Pagada" | "Pendiente" | "Vencida" | "Anulada"
  vrDevolucion: number
  abono: number
  total: number
  nit: string
  telefono: string
  direccion: string
  vendedor: string
  productos: ProductoFactura[]
  tipo: "factura" | "venta"
}

export default function FacturacionPage() {
  const { toast } = useToast()
  const [facturas, setFacturas] = useState<Factura[]>([])
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState("")
  const [filtroEstado, setFiltroEstado] = useState("todos")
  const [filtroTipo, setFiltroTipo] = useState("todos")
  const [activeTab, setActiveTab] = useState("todas")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedFactura, setSelectedFactura] = useState<Factura | null>(null)
  const printRef = useRef<HTMLDivElement>(null)

  const [formData, setFormData] = useState<Omit<Factura, 'id'>>({
    no: "",
    fecha: new Date().toISOString().split('T')[0],
    poblacion: "",
    nombreCliente: "",
    razonSocial: "",
    noFactura: "",
    vrFactura: 0,
    estado: "Pendiente",
    vrDevolucion: 0,
    abono: 0,
    total: 0,
    nit: "",
    telefono: "",
    direccion: "",
    vendedor: "",
    productos: [],
    tipo: "factura"
  })

  const [nuevoProducto, setNuevoProducto] = useState<ProductoFactura>({
    referencia: "",
    cantidad: 1,
    descripcion: "",
    vrVenta: 0,
    total: 0
  })

  // Load facturas from Firebase
  useEffect(() => {
    const db = getDb()
    if (!db) return

    const facturasRef = collection(db, "facturas")
    const q = query(facturasRef, orderBy("createdAt", "desc"))
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const facturasData = snapshot.docs.map((doc, index) => {
        const data = doc.data()
        return {
          id: data.id || index + 1,
          no: String(index + 1).padStart(3, '0'),
          fecha: data.fecha?.split('T')[0] || data.createdAt?.toDate().toISOString().split('T')[0] || new Date().toISOString().split('T')[0],
          poblacion: data.poblacion || "",
          nombreCliente: data.nombreCliente || "",
          razonSocial: data.razonSocial || "",
          noFactura: data.noFactura || "",
          vrFactura: data.vrFactura || 0,
          estado: data.estado || "Pendiente",
          vrDevolucion: data.vrDevolucion || 0,
          abono: data.abono || 0,
          total: data.total || 0,
          nit: data.nit || "",
          telefono: data.telefono || "",
          direccion: data.direccion || "",
          vendedor: data.vendedor || "",
          productos: data.productos || [],
          tipo: data.tipo || "venta"
        } as Factura
      })
      
      setFacturas(facturasData)
      setLoading(false)
    }, (error) => {
      console.error("Error loading facturas:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar las facturas",
        variant: "destructive"
      })
      setLoading(false)
    })

    return () => unsubscribe()
  }, [toast])

  // Stats
  const totalFacturado = facturas.reduce((sum, f) => sum + f.vrFactura, 0)
  const facturasPagadas = facturas.filter(f => f.estado === "Pagada").length
  const facturasPendientes = facturas.filter(f => f.estado === "Pendiente").length
  const facturasVencidas = facturas.filter(f => f.estado === "Vencida").length
  const porCobrar = facturas.filter(f => f.estado !== "Pagada" && f.estado !== "Anulada").reduce((sum, f) => sum + f.total, 0)
  const totalVentas = facturas.filter(f => f.tipo === "venta").length
  const totalFacturas = facturas.filter(f => f.tipo === "factura").length

  const facturasFiltradas = facturas.filter(factura => {
    const matchBusqueda = 
      factura.nombreCliente.toLowerCase().includes(busqueda.toLowerCase()) ||
      factura.razonSocial.toLowerCase().includes(busqueda.toLowerCase()) ||
      factura.noFactura.toLowerCase().includes(busqueda.toLowerCase()) ||
      factura.poblacion.toLowerCase().includes(busqueda.toLowerCase()) ||
      factura.vendedor.toLowerCase().includes(busqueda.toLowerCase())
    const matchEstado = filtroEstado === "todos" || factura.estado === filtroEstado
    const matchTipo = filtroTipo === "todos" || factura.tipo === filtroTipo
    const matchTab = activeTab === "todas" || 
      (activeTab === "ventas" && factura.tipo === "venta") ||
      (activeTab === "facturas" && factura.tipo === "factura")
    return matchBusqueda && matchEstado && matchTipo && matchTab
  })

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(value)
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "Pagada":
        return <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800"><CheckCircle2 className="w-3 h-3 mr-1" />Pagada</Badge>
      case "Pendiente":
        return <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800"><Clock className="w-3 h-3 mr-1" />Pendiente</Badge>
      case "Vencida":
        return <Badge className="bg-red-50 text-red-700 border-red-200 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800"><XCircle className="w-3 h-3 mr-1" />Vencida</Badge>
      case "Anulada":
        return <Badge className="bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 dark:bg-gray-900/30 dark:text-gray-400 dark:border-gray-700"><XCircle className="w-3 h-3 mr-1" />Anulada</Badge>
      default:
        return <Badge variant="outline">{estado}</Badge>
    }
  }

  const getTipoBadge = (tipo: string) => {
    if (tipo === "venta") {
      return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800"><ShoppingCart className="w-3 h-3 mr-1" />Venta</Badge>
    }
    return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800"><FileText className="w-3 h-3 mr-1" />Factura</Badge>
  }

  const resetForm = () => {
    setFormData({
      no: String(facturas.length + 1).padStart(3, '0'),
      fecha: new Date().toISOString().split('T')[0],
      poblacion: "",
      nombreCliente: "",
      razonSocial: "",
      noFactura: "",
      vrFactura: 0,
      estado: "Pendiente",
      vrDevolucion: 0,
      abono: 0,
      total: 0,
      nit: "",
      telefono: "",
      direccion: "",
      vendedor: "",
      productos: [],
      tipo: "factura"
    })
    setNuevoProducto({ referencia: "", cantidad: 1, descripcion: "", vrVenta: 0, total: 0 })
  }

  const agregarProducto = () => {
    if (nuevoProducto.descripcion && nuevoProducto.cantidad > 0) {
      const productoConTotal = {
        ...nuevoProducto,
        total: nuevoProducto.cantidad * nuevoProducto.vrVenta
      }
      const nuevosProductos = [...formData.productos, productoConTotal]
      const nuevoVrFactura = nuevosProductos.reduce((sum, p) => sum + p.total, 0)
      setFormData({
        ...formData,
        productos: nuevosProductos,
        vrFactura: nuevoVrFactura,
        total: nuevoVrFactura - formData.vrDevolucion - formData.abono
      })
      setNuevoProducto({ referencia: "", cantidad: 1, descripcion: "", vrVenta: 0, total: 0 })
    }
  }

  const eliminarProducto = (index: number) => {
    const nuevosProductos = formData.productos.filter((_, i) => i !== index)
    const nuevoVrFactura = nuevosProductos.reduce((sum, p) => sum + p.total, 0)
    setFormData({
      ...formData,
      productos: nuevosProductos,
      vrFactura: nuevoVrFactura,
      total: nuevoVrFactura - formData.vrDevolucion - formData.abono
    })
  }

  const handleCreate = () => {
    const nuevaFactura: Factura = {
      id: Math.max(...facturas.map(f => f.id)) + 1,
      ...formData,
      total: formData.vrFactura - formData.vrDevolucion - formData.abono
    }
    setFacturas([nuevaFactura, ...facturas])
    setIsCreateOpen(false)
    resetForm()
  }

  const handleEdit = () => {
    if (selectedFactura) {
      setFacturas(facturas.map(f => 
        f.id === selectedFactura.id 
          ? { ...f, ...formData, total: formData.vrFactura - formData.vrDevolucion - formData.abono }
          : f
      ))
      setIsEditOpen(false)
      setSelectedFactura(null)
      resetForm()
    }
  }

  const handleDelete = () => {
    if (selectedFactura) {
      setFacturas(facturas.filter(f => f.id !== selectedFactura.id))
      setIsDeleteOpen(false)
      setSelectedFactura(null)
    }
  }

  const openEdit = (factura: Factura) => {
    setSelectedFactura(factura)
    setFormData({
      no: factura.no,
      fecha: factura.fecha,
      poblacion: factura.poblacion,
      nombreCliente: factura.nombreCliente,
      razonSocial: factura.razonSocial,
      noFactura: factura.noFactura,
      vrFactura: factura.vrFactura,
      estado: factura.estado,
      vrDevolucion: factura.vrDevolucion,
      abono: factura.abono,
      total: factura.total,
      nit: factura.nit,
      telefono: factura.telefono,
      direccion: factura.direccion,
      vendedor: factura.vendedor,
      productos: factura.productos,
      tipo: factura.tipo
    })
    setIsEditOpen(true)
  }

  const openDetail = (factura: Factura) => {
    setSelectedFactura(factura)
    setIsDetailOpen(true)
  }

  const openDelete = (factura: Factura) => {
    setSelectedFactura(factura)
    setIsDeleteOpen(true)
  }

  const handlePrint = () => {
    const printContent = printRef.current
    if (!printContent) return

    const printWindow = window.open('', '', 'width=800,height=600')
    if (!printWindow) return

    printWindow.document.write(`
      <html>
        <head>
          <title>Factura ${selectedFactura?.noFactura}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; background: #fff; }
            .invoice { max-width: 800px; margin: 0 auto; border: 2px solid #d97706; }
            .header { background: linear-gradient(135deg, #fef3c7, #fde68a); padding: 15px 20px; border-bottom: 3px solid #d97706; }
            .header-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
            .logo-section { display: flex; align-items: center; gap: 10px; }
            .logo-placeholder { width: 50px; height: 50px; background: #22c55e; border-radius: 8px; }
            .company-name { font-size: 22px; font-weight: bold; color: #92400e; }
            .company-subtitle { font-size: 11px; color: #a16207; }
            .remision-box { text-align: right; }
            .remision-label { font-size: 12px; color: #78350f; }
            .remision-number { font-size: 24px; font-weight: bold; color: #dc2626; }
            .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; padding: 15px 20px; background: #fffbeb; }
            .info-row { display: flex; gap: 8px; }
            .info-label { font-weight: bold; color: #78350f; font-size: 11px; min-width: 80px; }
            .info-value { color: #1f2937; font-size: 11px; }
            .products-section { padding: 0 20px 20px; background: #fffbeb; }
            table { width: 100%; border-collapse: collapse; }
            th { background: #fef3c7; color: #78350f; padding: 8px; text-align: left; border: 1px solid #fcd34d; font-size: 11px; }
            td { padding: 6px 8px; border: 1px solid #fcd34d; font-size: 11px; background: #fff; }
            .empty-row { height: 20px; }
            .total-section { background: #fef3c7; }
            .total-label { font-weight: bold; text-align: right; padding-right: 20px; }
            .total-value { font-weight: bold; font-size: 14px; color: #dc2626; }
            .footer { padding: 10px 20px; background: #fef3c7; border-top: 2px solid #d97706; }
            .note { color: #dc2626; font-size: 10px; font-weight: bold; text-align: center; margin-bottom: 8px; }
            .vendor-info { display: flex; justify-content: space-between; font-size: 11px; }
            .contact-info { font-size: 9px; color: #78350f; text-align: center; margin-top: 8px; padding-top: 8px; border-top: 1px solid #d97706; }
            @media print { 
              body { margin: 0; } 
              .invoice { border: none; }
            }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
    printWindow.close()
  }

  const FacturaForm = () => (
    <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="space-y-2">
          <Label>No.</Label>
          <Input value={formData.no} onChange={(e) => setFormData({...formData, no: e.target.value})} />
        </div>
        <div className="space-y-2">
          <Label>Fecha</Label>
          <Input type="date" value={formData.fecha} onChange={(e) => setFormData({...formData, fecha: e.target.value})} />
        </div>
        <div className="space-y-2">
          <Label>No. Factura</Label>
          <Input value={formData.noFactura} onChange={(e) => setFormData({...formData, noFactura: e.target.value})} />
        </div>
        <div className="space-y-2">
          <Label>Tipo</Label>
          <Select value={formData.tipo} onValueChange={(v) => setFormData({...formData, tipo: v as "factura" | "venta"})}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="factura">Factura</SelectItem>
              <SelectItem value="venta">Venta</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Nombre Cliente</Label>
          <Input value={formData.nombreCliente} onChange={(e) => setFormData({...formData, nombreCliente: e.target.value})} />
        </div>
        <div className="space-y-2">
          <Label>Razón Social</Label>
          <Input value={formData.razonSocial} onChange={(e) => setFormData({...formData, razonSocial: e.target.value})} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>NIT</Label>
          <Input value={formData.nit} onChange={(e) => setFormData({...formData, nit: e.target.value})} />
        </div>
        <div className="space-y-2">
          <Label>Teléfono</Label>
          <Input value={formData.telefono} onChange={(e) => setFormData({...formData, telefono: e.target.value})} />
        </div>
        <div className="space-y-2">
          <Label>Población</Label>
          <Input value={formData.poblacion} onChange={(e) => setFormData({...formData, poblacion: e.target.value})} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Dirección</Label>
          <Input value={formData.direccion} onChange={(e) => setFormData({...formData, direccion: e.target.value})} />
        </div>
        <div className="space-y-2">
          <Label>Vendedor</Label>
          <Input value={formData.vendedor} onChange={(e) => setFormData({...formData, vendedor: e.target.value})} />
        </div>
      </div>

      {/* Products Section */}
      <div className="space-y-4 border-t pt-4">
        <h4 className="font-semibold flex items-center gap-2"><Package className="w-4 h-4" /> Productos</h4>
        
        <div className="grid grid-cols-5 gap-2 items-end">
          <Input placeholder="Ref." value={nuevoProducto.referencia} onChange={(e) => setNuevoProducto({...nuevoProducto, referencia: e.target.value})} />
          <Input type="number" placeholder="Cant." min={1} value={nuevoProducto.cantidad} onChange={(e) => setNuevoProducto({...nuevoProducto, cantidad: Number(e.target.value)})} />
          <Input placeholder="Descripción" value={nuevoProducto.descripcion} onChange={(e) => setNuevoProducto({...nuevoProducto, descripcion: e.target.value})} className="col-span-2" />
          <Input type="number" placeholder="Vr. Venta" value={nuevoProducto.vrVenta || ''} onChange={(e) => setNuevoProducto({...nuevoProducto, vrVenta: Number(e.target.value)})} />
        </div>
        <Button type="button" variant="outline" size="sm" onClick={agregarProducto} className="bg-transparent">
          <Plus className="w-4 h-4 mr-1" /> Agregar Producto
        </Button>

        {formData.productos.length > 0 && (
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Ref.</TableHead>
                  <TableHead>Cant.</TableHead>
                  <TableHead>Descripción</TableHead>
                  <TableHead className="text-right">Vr. Venta</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {formData.productos.map((prod, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{prod.referencia}</TableCell>
                    <TableCell>{prod.cantidad}</TableCell>
                    <TableCell>{prod.descripcion}</TableCell>
                    <TableCell className="text-right">{formatCurrency(prod.vrVenta)}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(prod.total)}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => eliminarProducto(idx)} className="h-6 w-6 text-destructive hover:bg-destructive/10">
                        <X className="w-3 h-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-t pt-4">
        <div className="space-y-2">
          <Label>Estado</Label>
          <Select value={formData.estado} onValueChange={(v) => setFormData({...formData, estado: v as Factura['estado']})}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Pendiente">Pendiente</SelectItem>
              <SelectItem value="Pagada">Pagada</SelectItem>
              <SelectItem value="Vencida">Vencida</SelectItem>
              <SelectItem value="Anulada">Anulada</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Vr. Devolución</Label>
          <Input type="number" value={formData.vrDevolucion} onChange={(e) => {
            const v = Number(e.target.value)
            setFormData({...formData, vrDevolucion: v, total: formData.vrFactura - v - formData.abono})
          }} />
        </div>
        <div className="space-y-2">
          <Label>Abono</Label>
          <Input type="number" value={formData.abono} onChange={(e) => {
            const v = Number(e.target.value)
            setFormData({...formData, abono: v, total: formData.vrFactura - formData.vrDevolucion - v})
          }} />
        </div>
        <div className="space-y-2">
          <Label>Total</Label>
          <Input value={formatCurrency(formData.vrFactura - formData.vrDevolucion - formData.abono)} readOnly className="font-bold bg-muted/50" />
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Facturación</h1>
          <p className="text-muted-foreground text-pretty">Gestiona todas tus facturas y ventas en un solo lugar.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="bg-transparent" onClick={() => window.location.href = '/dashboard/ventas'}>
            <ShoppingCart className="w-4 h-4 mr-2" />
            Nueva Venta
          </Button>
          <Button onClick={() => { resetForm(); setIsCreateOpen(true); }} className="btn-press">
            <Plus className="w-4 h-4 mr-2" />
            Nueva Factura
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        <Card className="card-hover animate-slide-up">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Facturado</CardTitle>
            <div className="p-2 rounded-lg bg-primary/10">
              <DollarSign className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl md:text-2xl font-bold text-foreground">{formatCurrency(totalFacturado)}</div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-emerald-500" />
              {facturas.length} documentos
            </p>
          </CardContent>
        </Card>

        <Card className="card-hover animate-slide-up delay-75">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Por Cobrar</CardTitle>
            <div className="p-2 rounded-lg bg-amber-500/10">
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl md:text-2xl font-bold text-amber-600">{formatCurrency(porCobrar)}</div>
            <p className="text-xs text-muted-foreground mt-1">{facturasPendientes + facturasVencidas} pendientes</p>
          </CardContent>
        </Card>

        <Card className="card-hover animate-slide-up delay-100">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pagadas</CardTitle>
            <div className="p-2 rounded-lg bg-emerald-500/10">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl md:text-2xl font-bold text-emerald-600">{facturasPagadas}</div>
            <p className="text-xs text-muted-foreground mt-1">{Math.round((facturasPagadas / facturas.length) * 100)}% del total</p>
          </CardContent>
        </Card>

        <Card className="card-hover animate-slide-up delay-150">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ventas</CardTitle>
            <div className="p-2 rounded-lg bg-blue-500/10">
              <ShoppingCart className="h-4 w-4 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl md:text-2xl font-bold text-blue-600">{totalVentas}</div>
            <p className="text-xs text-muted-foreground mt-1">Desde ventas</p>
          </CardContent>
        </Card>

        <Card className="card-hover animate-slide-up delay-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Vencidas</CardTitle>
            <div className="p-2 rounded-lg bg-red-500/10">
              <XCircle className="h-4 w-4 text-red-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl md:text-2xl font-bold text-red-600">{facturasVencidas}</div>
            <p className="text-xs text-muted-foreground mt-1">Requieren atención</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs and Table */}
      <Card className="animate-slide-up delay-200">
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
              <TabsList>
                <TabsTrigger value="todas" className="gap-2">
                  <FileText className="h-4 w-4" />
                  Todas
                  <Badge variant="secondary" className="ml-1">{facturas.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="ventas" className="gap-2">
                  <ShoppingCart className="h-4 w-4" />
                  Ventas
                  <Badge variant="secondary" className="ml-1">{totalVentas}</Badge>
                </TabsTrigger>
                <TabsTrigger value="facturas" className="gap-2">
                  <FileText className="h-4 w-4" />
                  Facturas
                  <Badge variant="secondary" className="ml-1">{totalFacturas}</Badge>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por cliente, factura, población, vendedor..." 
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filtroEstado} onValueChange={setFiltroEstado}>
              <SelectTrigger className="w-full md:w-40">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="Pagada">Pagadas</SelectItem>
                <SelectItem value="Pendiente">Pendientes</SelectItem>
                <SelectItem value="Vencida">Vencidas</SelectItem>
                <SelectItem value="Anulada">Anuladas</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Vista móvil: Cards */}
          <div className="lg:hidden space-y-4">
            {facturasFiltradas.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No se encontraron documentos</p>
                <p className="text-sm">Intenta con otros filtros de búsqueda</p>
              </div>
            ) : (
              facturasFiltradas.map((factura) => (
                <div 
                  key={factura.id} 
                  className="border rounded-lg p-4 space-y-3 cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => openDetail(factura)}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold">{factura.nombreCliente}</p>
                      <p className="text-xs text-muted-foreground">{factura.razonSocial}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {getEstadoBadge(factura.estado)}
                      <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openDetail(factura)}>
                              <Eye className="h-4 w-4 mr-2" />
                              Ver Detalle
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEdit(factura)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => openDelete(factura)} className="text-destructive">
                              <Trash2 className="h-4 w-4 mr-2" />
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 text-sm">
                    <span className="font-mono text-muted-foreground">{factura.noFactura}</span>
                    <span className="text-muted-foreground">{formatDate(factura.fecha)}</span>
                    {getTipoBadge(factura.tipo)}
                  </div>
                  
                  <div className="flex items-center justify-between pt-3 border-t">
                    <div className="text-sm text-muted-foreground">
                      {factura.poblacion}
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-lg">{formatCurrency(factura.total)}</p>
                      {factura.abono > 0 && (
                        <p className="text-xs text-emerald-600">Abono: {formatCurrency(factura.abono)}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Vista desktop: Tabla */}
          <div className="hidden lg:block border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-16">No</TableHead>
                    <TableHead className="w-24">Fecha</TableHead>
                    <TableHead>Población</TableHead>
                    <TableHead>Nombre Cliente</TableHead>
                    <TableHead>Razón Social</TableHead>
                    <TableHead className="w-24">No Factura</TableHead>
                    <TableHead className="text-right">Vr. Factura</TableHead>
                    <TableHead className="w-28">Estado</TableHead>
                    <TableHead className="text-right">Vr. Devolución</TableHead>
                    <TableHead className="text-right">Abono</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-20">Tipo</TableHead>
                    <TableHead className="w-16"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {facturasFiltradas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={13} className="text-center py-12 text-muted-foreground">
                        <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No se encontraron documentos</p>
                        <p className="text-sm">Intenta con otros filtros de búsqueda</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    facturasFiltradas.map((factura, index) => (
                      <TableRow 
                        key={factura.id} 
                        className="hover:bg-muted/50 cursor-pointer transition-colors animate-fade-in"
                        style={{ animationDelay: `${index * 50}ms` }}
                        onClick={() => openDetail(factura)}
                      >
                        <TableCell className="font-mono">{factura.no}</TableCell>
                        <TableCell className="text-muted-foreground">{formatDate(factura.fecha)}</TableCell>
                        <TableCell>{factura.poblacion}</TableCell>
                        <TableCell className="font-medium">{factura.nombreCliente}</TableCell>
                        <TableCell className="text-muted-foreground">{factura.razonSocial}</TableCell>
                        <TableCell className="font-mono">{factura.noFactura}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(factura.vrFactura)}</TableCell>
                        <TableCell>{getEstadoBadge(factura.estado)}</TableCell>
                        <TableCell className="text-right text-red-600 dark:text-red-400">{factura.vrDevolucion > 0 ? `-${formatCurrency(factura.vrDevolucion)}` : '-'}</TableCell>
                        <TableCell className="text-right text-emerald-600 dark:text-emerald-400">{factura.abono > 0 ? formatCurrency(factura.abono) : '-'}</TableCell>
                        <TableCell className="text-right font-bold">{formatCurrency(factura.total)}</TableCell>
                        <TableCell>{getTipoBadge(factura.tipo)}</TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openDetail(factura)}>
                                <Eye className="h-4 w-4 mr-2" />
                                Ver Detalle
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openEdit(factura)}>
                                <Edit className="h-4 w-4 mr-2" />
                                Editar
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => openDelete(factura)} className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Eliminar
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Pagination Info */}
          <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
            <p>Mostrando {facturasFiltradas.length} de {facturas.length} documentos</p>
          </div>
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Nueva Factura</DialogTitle>
            <DialogDescription>Completa los datos para crear una nueva factura.</DialogDescription>
          </DialogHeader>
          <FacturaForm />
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} className="bg-transparent">Cancelar</Button>
            <Button onClick={handleCreate}>Crear Factura</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Editar Factura</DialogTitle>
            <DialogDescription>Modifica los datos de la factura.</DialogDescription>
          </DialogHeader>
          <FacturaForm />
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} className="bg-transparent">Cancelar</Button>
            <Button onClick={handleEdit}>Guardar Cambios</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Documento</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar la factura <strong>{selectedFactura?.noFactura}</strong>? 
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Detail Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Detalle de {selectedFactura?.tipo === "venta" ? "Venta" : "Factura"}
            </DialogTitle>
            <DialogDescription>
              {selectedFactura?.tipo === "venta" ? "Venta" : "Factura"} #{selectedFactura?.noFactura} - {selectedFactura?.nombreCliente}
            </DialogDescription>
          </DialogHeader>
          
          {selectedFactura && (
            <>
              {/* Printable Invoice */}
              <div ref={printRef} className="invoice">
                {/* Header */}
                <div className="header" style={{ background: 'linear-gradient(135deg, #fef3c7, #fde68a)', padding: '15px 20px', borderBottom: '3px solid #d97706' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                      <div style={{ width: '50px', height: '50px', background: '#22c55e', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ color: 'white', fontWeight: 'bold', fontSize: '20px' }}>A</span>
                      </div>
                      <div>
                        <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#92400e' }}>PRODUCTOS DE LIMPIEZA</div>
                        <div style={{ fontSize: '11px', color: '#a16207' }}>ASEO COLOMBIA - DISTRIBUCIONES Y SUMINISTRO</div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '11px', color: '#78350f' }}>REMISIÓN No.</div>
                      <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#dc2626' }}>{selectedFactura.noFactura}</div>
                    </div>
                  </div>
                </div>

                {/* Client Info */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', padding: '15px 20px', background: '#fffbeb' }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{ fontWeight: 'bold', color: '#78350f', fontSize: '11px', minWidth: '85px' }}>Nit. No:</span>
                    <span style={{ fontSize: '11px' }}>{selectedFactura.nit}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{ fontWeight: 'bold', color: '#78350f', fontSize: '11px', minWidth: '100px' }}>FECHA INICIAL:</span>
                    <span style={{ fontSize: '11px' }}>{new Date(selectedFactura.fecha).toLocaleDateString('es-CO')}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{ fontWeight: 'bold', color: '#78350f', fontSize: '11px', minWidth: '85px' }}>Nombre Cliente:</span>
                    <span style={{ fontSize: '11px' }}>{selectedFactura.nombreCliente}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{ fontWeight: 'bold', color: '#78350f', fontSize: '11px', minWidth: '100px' }}>FECHA DE VITO:</span>
                    <span style={{ fontSize: '11px' }}>{new Date(selectedFactura.fecha).toLocaleDateString('es-CO')}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{ fontWeight: 'bold', color: '#78350f', fontSize: '11px', minWidth: '85px' }}>Razón Social:</span>
                    <span style={{ fontSize: '11px' }}>{selectedFactura.razonSocial}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{ fontWeight: 'bold', color: '#78350f', fontSize: '11px', minWidth: '100px' }}>POBLACIÓN:</span>
                    <span style={{ fontSize: '11px' }}>{selectedFactura.poblacion}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{ fontWeight: 'bold', color: '#78350f', fontSize: '11px', minWidth: '85px' }}>Teléfono:</span>
                    <span style={{ fontSize: '11px' }}>{selectedFactura.telefono}</span>
                  </div>
                  <div></div>
                  <div style={{ display: 'flex', gap: '8px', gridColumn: 'span 2' }}>
                    <span style={{ fontWeight: 'bold', color: '#78350f', fontSize: '11px', minWidth: '85px' }}>Dirección:</span>
                    <span style={{ fontSize: '11px' }}>{selectedFactura.direccion}</span>
                  </div>
                </div>

                {/* Products Table */}
                <div style={{ padding: '0 20px 20px', background: '#fffbeb' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={{ background: '#fef3c7', color: '#78350f', padding: '8px', textAlign: 'left', border: '1px solid #fcd34d', fontSize: '11px' }}>Referencia</th>
                        <th style={{ background: '#fef3c7', color: '#78350f', padding: '8px', textAlign: 'center', border: '1px solid #fcd34d', fontSize: '11px' }}>Cantidad</th>
                        <th style={{ background: '#fef3c7', color: '#78350f', padding: '8px', textAlign: 'left', border: '1px solid #fcd34d', fontSize: '11px' }}>Descripción del Producto</th>
                        <th style={{ background: '#fef3c7', color: '#78350f', padding: '8px', textAlign: 'right', border: '1px solid #fcd34d', fontSize: '11px' }}>Vr. Venta</th>
                        <th style={{ background: '#fef3c7', color: '#78350f', padding: '8px', textAlign: 'right', border: '1px solid #fcd34d', fontSize: '11px' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedFactura.productos.map((prod, idx) => (
                        <tr key={idx}>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', fontSize: '11px', background: '#fff' }}>{prod.referencia}</td>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', fontSize: '11px', textAlign: 'center', background: '#fff' }}>{prod.cantidad}</td>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', fontSize: '11px', background: '#fff' }}>{prod.descripcion}</td>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', fontSize: '11px', textAlign: 'right', background: '#fff' }}>{formatCurrency(prod.vrVenta)}</td>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', fontSize: '11px', textAlign: 'right', background: '#fff' }}>{formatCurrency(prod.total)}</td>
                        </tr>
                      ))}
                      {/* Empty rows for padding */}
                      {Array.from({ length: Math.max(0, 5 - selectedFactura.productos.length) }).map((_, idx) => (
                        <tr key={`empty-${idx}`}>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', height: '24px', background: '#fff' }}></td>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', background: '#fff' }}></td>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', background: '#fff' }}></td>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', background: '#fff' }}></td>
                          <td style={{ padding: '6px 8px', border: '1px solid #fcd34d', background: '#fff' }}></td>
                        </tr>
                      ))}
                      {/* Total Row */}
                      <tr>
                        <td colSpan={3} style={{ background: '#fef3c7', border: '1px solid #fcd34d' }}></td>
                        <td style={{ background: '#fef3c7', padding: '8px', fontWeight: 'bold', textAlign: 'right', border: '1px solid #fcd34d', fontSize: '12px' }}>TOTAL</td>
                        <td style={{ background: '#fef3c7', padding: '8px', fontWeight: 'bold', textAlign: 'right', border: '1px solid #fcd34d', fontSize: '14px', color: '#dc2626' }}>$ {selectedFactura.vrFactura.toLocaleString('es-CO')}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Footer */}
                <div style={{ padding: '10px 20px', background: '#fef3c7', borderTop: '2px solid #d97706' }}>
                  <div style={{ color: '#dc2626', fontSize: '10px', fontWeight: 'bold', textAlign: 'center', marginBottom: '8px' }}>
                    NOTA: No se aceptan devoluciones y/o reclamos después de recibido el pedido
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                    <span>Recibí Conforme: _____________________</span>
                    <span><strong>VENDEDOR:</strong> {selectedFactura.vendedor}</span>
                  </div>
                  <div style={{ fontSize: '9px', color: '#78350f', textAlign: 'center', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #d97706' }}>
                    CELULAR: 3043761709 WHATSAPP: 311 2567282 Email: aseocolombia2022@gmail.com<br />
                    CUENTA CORRIENTE BANCOLOMBIA No 52300004017 | CUENTA CORRIENTE BANCO DE OCCIDENTE No 899809834
                  </div>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-3 gap-4 mt-4">
                <div className="bg-muted/50 rounded-lg p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Valor Factura</p>
                  <p className="text-lg font-bold">{formatCurrency(selectedFactura.vrFactura)}</p>
                </div>
                <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Devolución</p>
                  <p className="text-lg font-bold text-red-600 dark:text-red-400">-{formatCurrency(selectedFactura.vrDevolucion)}</p>
                </div>
                <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Abono</p>
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(selectedFactura.abono)}</p>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-primary/5 rounded-lg">
                <span className="font-semibold">Total a Pagar:</span>
                <span className="text-2xl font-bold text-primary">{formatCurrency(selectedFactura.total)}</span>
              </div>
            </>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDetailOpen(false)} className="bg-transparent">
              Cerrar
            </Button>
            <Button variant="outline" onClick={handlePrint} className="bg-transparent">
              <Printer className="w-4 h-4 mr-2" />
              Imprimir
            </Button>
            <Button onClick={handlePrint}>
              <Download className="w-4 h-4 mr-2" />
              Exportar PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
