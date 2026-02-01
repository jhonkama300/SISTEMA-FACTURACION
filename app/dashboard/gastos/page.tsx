"use client"

import React, { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PageHeader } from "@/components/ui/page-header"
import { 
  Receipt, 
  Plus, 
  Search, 
  Calendar, 
  DollarSign, 
  Tag, 
  Building2, 
  Loader2,
  FileText,
  Edit,
  Trash2,
  Eye,
  Upload,
  X,
  CheckCircle2,
  Clock,
  AlertCircle,
  Users,
  ImageIcon
} from "lucide-react"
import { 
  collection, 
  addDoc, 
  query,
  orderBy,
  Timestamp,
  onSnapshot,
  deleteDoc,
  doc,
  updateDoc,
  getDocs
} from "firebase/firestore"
import { db, getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { ProtectedRoute } from "@/components/protected-route"

interface HistorialPago {
  fecha: Date
  monto: number
  usuario: string
  nota?: string
  soportes?: string[]
}

interface Gasto {
  id: string
  nombre: string
  descripcion: string
  categoria: string
  fecha: Date
  valor: number
  proveedor: string
  estadoPago: "Pendiente" | "Parcial" | "Pagado"
  montoPagado: number
  saldoPendiente: number
  soportes: string[]
  historialPagos: HistorialPago[]
  createdBy: string
  createdAt: Date
}

const CATEGORIAS_GASTOS = [
  "Servicios",
  "Operativos",
  "Transporte",
  "Nómina",
  "Arriendo",
  "Mantenimiento",
  "Publicidad",
  "Impuestos",
  "Otros"
]

export default function GastosPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [gastos, setGastos] = useState<Gasto[]>([])
  const [proveedores, setProveedores] = useState<{id: string, nombre: string}[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [filtroEstado, setFiltroEstado] = useState("todos")
  const [filtroCategoria, setFiltroCategoria] = useState("todos")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isViewOpen, setIsViewOpen] = useState(false)
  const [isAbonoOpen, setIsAbonoOpen] = useState(false)
  const [selectedGasto, setSelectedGasto] = useState<Gasto | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [soportesPreviews, setSoportesPreviews] = useState<string[]>([])
  const [abonoData, setAbonoData] = useState({
    monto: 0,
    nota: "",
    soportes: [] as string[]
  })
  const [abonoFileInputRef] = useState(useRef<HTMLInputElement>(null))
  const [formData, setFormData] = useState({
    nombre: "",
    descripcion: "",
    categoria: "",
    fecha: new Date().toISOString().split('T')[0],
    valor: 0,
    proveedor: "",
    estadoPago: "Pendiente" as const,
    montoPagado: 0,
  })

  // Load gastos from Firebase
  useEffect(() => {
    if (!user) return

    const db = getDb()
    
    // Load proveedores
    const loadProveedores = async () => {
      try {
        const proveedoresSnapshot = await getDocs(collection(db, "proveedores"))
        const proveedoresData = proveedoresSnapshot.docs.map(doc => ({
          id: doc.id,
          nombre: doc.data().nombre
        }))
        setProveedores(proveedoresData)
      } catch (error) {
        console.error("Error loading proveedores:", error)
      }
    }
    
    loadProveedores()

    const unsubscribe = onSnapshot(
      query(collection(db, "gastos"), orderBy("createdAt", "desc")),
      (snapshot) => {
        const gastosData = snapshot.docs.map(doc => {
          const data = doc.data()
          return {
            id: doc.id,
            ...data,
            fecha: data.fecha?.toDate() || new Date(),
            createdAt: data.createdAt?.toDate() || new Date(),
            historialPagos: data.historialPagos?.map((pago: any) => ({
              ...pago,
              fecha: pago.fecha?.toDate() || new Date()
            })) || []
          } as Gasto
        })
        setGastos(gastosData)
        setLoading(false)
      }, (error) => {
        console.error("Error loading gastos:", error)
        toast({
          title: "Error",
          description: "No se pudieron cargar los gastos",
          variant: "destructive",
        })
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [user, toast])

  const handleCreateGasto = async () => {
    if (!user || !formData.nombre || !formData.categoria || formData.valor <= 0) {
      toast({
        title: "Error",
        description: "Por favor completa todos los campos requeridos",
        variant: "destructive",
      })
      return
    }

    // Validate monto pagado doesn't exceed total
    if (formData.montoPagado > formData.valor) {
      toast({
        title: "Error",
        description: "El monto pagado no puede exceder el valor total del gasto",
        variant: "destructive",
      })
      return
    }

    try {
      setSaving(true)
      const db = getDb()

      const saldoPendiente = formData.valor - formData.montoPagado
      
      // Create initial payment history if there's a payment
      const historialPagos = formData.montoPagado > 0 ? [{
        fecha: Timestamp.now(),
        monto: formData.montoPagado,
        usuario: user.nombre,
        nota: "Pago inicial"
      }] : []

      await addDoc(collection(db, "gastos"), {
        nombre: formData.nombre,
        descripcion: formData.descripcion,
        categoria: formData.categoria,
        fecha: Timestamp.fromDate(new Date(formData.fecha)),
        valor: formData.valor,
        proveedor: formData.proveedor || "Sin proveedor",
        estadoPago: formData.estadoPago,
        montoPagado: formData.montoPagado,
        saldoPendiente: saldoPendiente,
        soportes: soportesPreviews,
        historialPagos: historialPagos,
        createdBy: user.nombre,
        createdAt: Timestamp.now(),
      })

      toast({
        title: "Éxito",
        description: "Gasto registrado correctamente",
      })

      setIsCreateOpen(false)
      resetForm()
    } catch (error) {
      console.error("Error creating gasto:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el gasto",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateGasto = async () => {
    if (!selectedGasto || !user) return

    try {
      setSaving(true)
      const db = getDb()

      // Only allow editing certain fields, not money fields
      await updateDoc(doc(db, "gastos", selectedGasto.id), {
        nombre: formData.nombre,
        descripcion: formData.descripcion,
        categoria: formData.categoria,
        fecha: Timestamp.fromDate(new Date(formData.fecha)),
        proveedor: formData.proveedor || "Sin proveedor",
        soportes: soportesPreviews,
      })

      toast({
        title: "Éxito",
        description: "Gasto actualizado correctamente",
      })

      setIsEditOpen(false)
      resetForm()
    } catch (error) {
      console.error("Error updating gasto:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el gasto",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleAbonoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || !selectedGasto) return

    const newSoportes: string[] = []
    
    for (const file of Array.from(files)) {
      try {
        const timestamp = Date.now()
        const randomId = Math.random().toString(36).substring(7)
        const extension = file.name.split('.').pop()
        const filename = `abono_${timestamp}_${randomId}.${extension}`
        
        // Store path relative to gasto folder
        const relativePath = `/gastos/${selectedGasto.id}/${filename}`
        newSoportes.push(relativePath)
      } catch (error) {
        console.error("Error uploading abono file:", error)
        toast({
          title: "Error",
          description: "No se pudo cargar el archivo",
          variant: "destructive",
        })
      }
    }
    
    setAbonoData({ ...abonoData, soportes: [...abonoData.soportes, ...newSoportes] })
  }

  const handleRemoveAbonoSoporte = (index: number) => {
    const newSoportes = [...abonoData.soportes]
    newSoportes.splice(index, 1)
    setAbonoData({ ...abonoData, soportes: newSoportes })
  }

  const handleAbono = async () => {
    if (!selectedGasto || !user) return
    
    // Validate abono amount
    if (abonoData.monto <= 0) {
      toast({
        title: "Error",
        description: "El monto del abono debe ser mayor a 0",
        variant: "destructive",
      })
      return
    }
    
    const nuevoMontoPagado = selectedGasto.montoPagado + abonoData.monto
    
    if (nuevoMontoPagado > selectedGasto.valor) {
      toast({
        title: "Error",
        description: "El abono excede el saldo pendiente",
        variant: "destructive",
      })
      return
    }
    
    try {
      setSaving(true)
      const db = getDb()
      
      const nuevoSaldo = selectedGasto.valor - nuevoMontoPagado
      const nuevoEstado: "Pendiente" | "Parcial" | "Pagado" = 
        nuevoSaldo === 0 ? "Pagado" : (nuevoMontoPagado > 0 ? "Parcial" : "Pendiente")
      
      const nuevoPago = {
        fecha: Timestamp.now(),
        monto: abonoData.monto,
        usuario: user.nombre,
        nota: abonoData.nota || "",
        soportes: abonoData.soportes || []
      }
      
      await updateDoc(doc(db, "gastos", selectedGasto.id), {
        montoPagado: nuevoMontoPagado,
        saldoPendiente: nuevoSaldo,
        estadoPago: nuevoEstado,
        historialPagos: [...(selectedGasto.historialPagos || []).map(p => ({
          ...p,
          fecha: p.fecha instanceof Date ? Timestamp.fromDate(p.fecha) : p.fecha
        })), nuevoPago]
      })
      
      toast({
        title: "Éxito",
        description: `Abono de ${formatCurrency(abonoData.monto)} registrado correctamente`,
      })
      
      setIsAbonoOpen(false)
      setAbonoData({ monto: 0, nota: "", soportes: [] })
      setSelectedGasto(null)
    } catch (error) {
      console.error("Error adding abono:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el abono",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteGasto = async (gasto: Gasto) => {
    if (!confirm(`¿Estás seguro de eliminar el gasto "${gasto.nombre}"?`)) return

    try {
      const db = getDb()
      await deleteDoc(doc(db, "gastos", gasto.id))

      toast({
        title: "Éxito",
        description: "Gasto eliminado correctamente",
      })
    } catch (error) {
      console.error("Error deleting gasto:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar el gasto",
        variant: "destructive",
      })
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    const newPreviews: string[] = []
    
    for (const file of Array.from(files)) {
      try {
        // Generate unique filename
        const timestamp = Date.now()
        const randomId = Math.random().toString(36).substring(7)
        const extension = file.name.split('.').pop()
        const filename = `gasto_${timestamp}_${randomId}.${extension}`
        
        // Convert file to base64 for preview
        const reader = new FileReader()
        reader.onloadend = () => {
          if (reader.result) {
            // For preview, use the base64 data
            const previewUrl = reader.result as string
            newPreviews.push(`/gastos/${filename}`)
            
            // Save file to public/gastos/ folder
            // Note: In a real implementation, you would upload to a server
            // For now, we'll store the path that would be used
            if (newPreviews.length === files.length) {
              setSoportesPreviews([...soportesPreviews, ...newPreviews])
            }
          }
        }
        reader.readAsDataURL(file)
      } catch (error) {
        console.error("Error uploading file:", error)
        toast({
          title: "Error",
          description: "No se pudo cargar el archivo",
          variant: "destructive",
        })
      }
    }
  }

  const removeSoporte = (index: number) => {
    setSoportesPreviews(soportesPreviews.filter((_, i) => i !== index))
  }

  const resetForm = () => {
    setFormData({
      nombre: "",
      descripcion: "",
      categoria: "",
      fecha: new Date().toISOString().split('T')[0],
      valor: 0,
      proveedor: "",
      estadoPago: "Pendiente",
      montoPagado: 0,
    })
    setSoportesPreviews([])
    setSelectedGasto(null)
  }

  const openEditDialog = (gasto: Gasto) => {
    setSelectedGasto(gasto)
    setFormData({
      nombre: gasto.nombre,
      descripcion: gasto.descripcion,
      categoria: gasto.categoria,
      fecha: gasto.fecha.toISOString().split('T')[0],
      valor: gasto.valor,
      proveedor: gasto.proveedor,
      estadoPago: gasto.estadoPago,
      montoPagado: gasto.montoPagado,
    })
    setSoportesPreviews(gasto.soportes || [])
    setIsEditOpen(true)
  }

  const openViewDialog = (gasto: Gasto) => {
    setSelectedGasto(gasto)
    setIsViewOpen(true)
  }

  const gastosFiltrados = gastos.filter(gasto => {
    const matchBusqueda = 
      gasto.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      gasto.categoria.toLowerCase().includes(busqueda.toLowerCase()) ||
      gasto.proveedor.toLowerCase().includes(busqueda.toLowerCase())

    const matchEstado = filtroEstado === "todos" || gasto.estadoPago === filtroEstado
    const matchCategoria = filtroCategoria === "todos" || gasto.categoria === filtroCategoria

    return matchBusqueda && matchEstado && matchCategoria
  })

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value)
  }

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "Pagado":
        return <Badge className="bg-green-600"><CheckCircle2 className="h-3 w-3 mr-1" />Pagado</Badge>
      case "Parcial":
        return <Badge className="bg-yellow-600"><Clock className="h-3 w-3 mr-1" />Parcial</Badge>
      case "Pendiente":
        return <Badge variant="destructive"><AlertCircle className="h-3 w-3 mr-1" />Pendiente</Badge>
      default:
        return <Badge>{estado}</Badge>
    }
  }

  // Stats
  const totalGastos = gastos.reduce((sum, g) => sum + g.valor, 0)
  const totalPagado = gastos.reduce((sum, g) => sum + g.montoPagado, 0)
  const totalPendiente = gastos.reduce((sum, g) => sum + g.saldoPendiente, 0)
  const gastosPendientes = gastos.filter(g => g.estadoPago === "Pendiente").length

  return (
    <ProtectedRoute>
      <div className="flex-1 flex flex-col">
        <PageHeader
          title="Gastos"
          description="Gestiona y controla los gastos de tu negocio"
          icon={Receipt}
        />

        <div className="flex-1 overflow-auto px-6 py-6">
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02] border-l-4 border-l-primary">
                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                  <CardTitle className="text-sm font-medium">Total Gastos</CardTitle>
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Receipt className="h-5 w-5 text-primary" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold bg-gradient-to-br from-primary to-primary/60 bg-clip-text text-transparent">
                    {formatCurrency(totalGastos)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {gastos.length} registro{gastos.length !== 1 ? "s" : ""}
                  </p>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02] border-l-4 border-l-green-500">
                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                  <CardTitle className="text-sm font-medium">Total Pagado</CardTitle>
                  <div className="h-10 w-10 rounded-full bg-green-500/10 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">{formatCurrency(totalPagado)}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {((totalPagado / totalGastos) * 100 || 0).toFixed(1)}% del total
                  </p>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02] border-l-4 border-l-destructive">
                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                  <CardTitle className="text-sm font-medium">Total Pendiente</CardTitle>
                  <div className="h-10 w-10 rounded-full bg-destructive/10 flex items-center justify-center">
                    <AlertCircle className="h-5 w-5 text-destructive" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">{formatCurrency(totalPendiente)}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {gastosPendientes} gasto{gastosPendientes !== 1 ? "s" : ""} pendiente{gastosPendientes !== 1 ? "s" : ""}
                  </p>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02] border-l-4 border-l-blue-500">
                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                  <CardTitle className="text-sm font-medium">Este Mes</CardTitle>
                  <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center">
                    <Calendar className="h-5 w-5 text-blue-600" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {formatCurrency(
                      gastos
                        .filter(g => {
                          const gastoMonth = g.fecha.getMonth()
                          const gastoYear = g.fecha.getFullYear()
                          const now = new Date()
                          return gastoMonth === now.getMonth() && gastoYear === now.getFullYear()
                        })
                        .reduce((sum, g) => sum + g.valor, 0)
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Gastos del mes actual</p>
                </CardContent>
              </Card>
            </div>

            {/* Filters and Actions */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex-1 max-w-sm">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar gastos..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                <Select value={filtroEstado} onValueChange={setFiltroEstado}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="Pendiente">Pendiente</SelectItem>
                    <SelectItem value="Parcial">Parcial</SelectItem>
                    <SelectItem value="Pagado">Pagado</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
                  <SelectTrigger className="w-[160px]">
                    <SelectValue placeholder="Categoría" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todas</SelectItem>
                    {CATEGORIAS_GASTOS.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button onClick={() => setIsCreateOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo Gasto
                </Button>
              </div>
            </div>

            {/* Gastos Table */}
            <Card>
              <CardHeader>
                <CardTitle>Gastos Registrados</CardTitle>
                <CardDescription>
                  {gastosFiltrados.length} gasto{gastosFiltrados.length !== 1 ? "s" : ""}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-64">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : gastosFiltrados.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 gap-2">
                    <Receipt className="h-12 w-12 text-muted-foreground/50" />
                    <p className="text-muted-foreground">No hay gastos registrados</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nombre</TableHead>
                          <TableHead>Categoría</TableHead>
                          <TableHead>Proveedor</TableHead>
                          <TableHead>Fecha</TableHead>
                          <TableHead className="text-right">Valor</TableHead>
                          <TableHead className="text-right">Pagado</TableHead>
                          <TableHead className="text-right">Pendiente</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {gastosFiltrados.map((gasto) => (
                          <TableRow key={gasto.id} className="animate-fade-in">
                            <TableCell>
                              <div className="font-medium">{gasto.nombre}</div>
                              {gasto.descripcion && (
                                <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                                  {gasto.descripcion}
                                </div>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{gasto.categoria}</Badge>
                            </TableCell>
                            <TableCell>{gasto.proveedor || "-"}</TableCell>
                            <TableCell className="text-sm">
                              {gasto.fecha.toLocaleDateString('es-CO')}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {formatCurrency(gasto.valor)}
                            </TableCell>
                            <TableCell className="text-right text-green-600">
                              {formatCurrency(gasto.montoPagado)}
                            </TableCell>
                            <TableCell className="text-right text-destructive">
                              {formatCurrency(gasto.saldoPendiente)}
                            </TableCell>
                            <TableCell>{getEstadoBadge(gasto.estadoPago)}</TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openViewDialog(gasto)}
                                  title="Ver detalles"
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {gasto.saldoPendiente > 0 && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                      setSelectedGasto(gasto)
                                      setIsAbonoOpen(true)
                                    }}
                                    className="text-green-600 hover:text-green-700"
                                    title="Abonar"
                                  >
                                    <DollarSign className="h-4 w-4" />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openEditDialog(gasto)}
                                  title="Editar"
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeleteGasto(gasto)}
                                  className="text-destructive hover:text-destructive"
                                  title="Eliminar"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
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
          </div>
        </div>

        {/* Create Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Registrar Nuevo Gasto</DialogTitle>
              <DialogDescription>
                Completa los datos del gasto a registrar
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre del Gasto *</Label>
                  <Input
                    id="nombre"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    placeholder="Ej: Arriendo enero"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="categoria">Categoría *</Label>
                  <Select
                    value={formData.categoria}
                    onValueChange={(value) => setFormData({ ...formData, categoria: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIAS_GASTOS.map(cat => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="descripcion">Descripción</Label>
                <Textarea
                  id="descripcion"
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  placeholder="Descripción opcional del gasto"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fecha">Fecha *</Label>
                  <Input
                    id="fecha"
                    type="date"
                    value={formData.fecha}
                    onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="valor">Valor Total *</Label>
                  <Input
                    id="valor"
                    type="number"
                    min={0}
                    value={formData.valor}
                    onChange={(e) => setFormData({ ...formData, valor: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="proveedor">Proveedor</Label>
                  <Select
                    value={formData.proveedor}
                    onValueChange={(value) => setFormData({ ...formData, proveedor: value })}
                  >
                    <SelectTrigger className="bg-transparent">
                      <SelectValue placeholder="Seleccionar proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Sin proveedor">Sin proveedor</SelectItem>
                      {proveedores.map((proveedor) => (
                        <SelectItem key={proveedor.id} value={proveedor.nombre}>
                          {proveedor.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="estadoPago">Estado de Pago *</Label>
                  <Select
                    value={formData.estadoPago}
                    onValueChange={(value: any) => setFormData({ ...formData, estadoPago: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Pendiente">Pendiente</SelectItem>
                      <SelectItem value="Parcial">Parcial</SelectItem>
                      <SelectItem value="Pagado">Pagado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="montoPagado">Monto Pagado</Label>
                <Input
                  id="montoPagado"
                  type="number"
                  min={0}
                  max={formData.valor}
                  value={formData.montoPagado}
                  onChange={(e) => setFormData({ ...formData, montoPagado: parseFloat(e.target.value) || 0 })}
                  placeholder="0"
                />
                <p className="text-xs text-muted-foreground">
                  Saldo pendiente: {formatCurrency(formData.valor - formData.montoPagado)}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Soportes (PDF, imágenes)</Label>
                <div className="flex gap-2">
                  <Input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/*,.pdf"
                    multiple
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Subir Archivos
                  </Button>
                </div>

                {soportesPreviews.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {soportesPreviews.map((preview, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={preview || "/placeholder.svg"}
                          alt={`Soporte ${index + 1}`}
                          className="w-full h-24 object-cover rounded border"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => removeSoporte(index)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateOpen(false); resetForm(); }}>
                Cancelar
              </Button>
              <Button onClick={handleCreateGasto} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Registrar Gasto
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Editar Gasto</DialogTitle>
              <DialogDescription>
                Modifica los datos del gasto
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-nombre">Nombre del Gasto *</Label>
                  <Input
                    id="edit-nombre"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-categoria">Categoría *</Label>
                  <Select
                    value={formData.categoria}
                    onValueChange={(value) => setFormData({ ...formData, categoria: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIAS_GASTOS.map(cat => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-descripcion">Descripción</Label>
                <Textarea
                  id="edit-descripcion"
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-fecha">Fecha *</Label>
                <Input
                  id="edit-fecha"
                  type="date"
                  value={formData.fecha}
                  onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-proveedor">Proveedor</Label>
                <Select
                  value={formData.proveedor}
                  onValueChange={(value) => setFormData({ ...formData, proveedor: value })}
                >
                  <SelectTrigger className="bg-transparent">
                    <SelectValue placeholder="Seleccionar proveedor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sin proveedor">Sin proveedor</SelectItem>
                    {proveedores.map((proveedor) => (
                      <SelectItem key={proveedor.id} value={proveedor.nombre}>
                        {proveedor.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="bg-muted/50 p-4 rounded-md space-y-2">
                <p className="text-sm font-medium text-muted-foreground">Campos no editables (usar "Abonar" para pagos)</p>
                <div className="grid grid-cols-2 gap-4 opacity-60">
                  <div>
                    <Label className="text-xs">Valor Total</Label>
                    <p className="text-sm font-semibold">{formatCurrency(selectedGasto?.valor || 0)}</p>
                  </div>
                  <div>
                    <Label className="text-xs">Estado de Pago</Label>
                    <p className="text-sm font-semibold">{selectedGasto?.estadoPago}</p>
                  </div>
                  <div>
                    <Label className="text-xs">Monto Pagado</Label>
                    <p className="text-sm font-semibold">{formatCurrency(selectedGasto?.montoPagado || 0)}</p>
                  </div>
                  <div>
                    <Label className="text-xs">Saldo Pendiente</Label>
                    <p className="text-sm font-semibold">{formatCurrency(selectedGasto?.saldoPendiente || 0)}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Soportes (PDF, imágenes)</Label>
                <div className="flex gap-2">
                  <Input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/*,.pdf"
                    multiple
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Subir Archivos
                  </Button>
                </div>

                {soportesPreviews.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {soportesPreviews.map((preview, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={preview || "/placeholder.svg"}
                          alt={`Soporte ${index + 1}`}
                          className="w-full h-24 object-cover rounded border"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => removeSoporte(index)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsEditOpen(false); resetForm(); }}>
                Cancelar
              </Button>
              <Button onClick={handleUpdateGasto} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Actualizar Gasto
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* View Dialog */}
        <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Detalles del Gasto</DialogTitle>
              <DialogDescription>
                Información completa del gasto
              </DialogDescription>
            </DialogHeader>

            {selectedGasto && (
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Nombre</Label>
                    <p className="font-medium">{selectedGasto.nombre}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Categoría</Label>
                    <p><Badge variant="outline">{selectedGasto.categoria}</Badge></p>
                  </div>
                </div>

                {selectedGasto.descripcion && (
                  <div>
                    <Label className="text-muted-foreground">Descripción</Label>
                    <p className="text-sm">{selectedGasto.descripcion}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Fecha</Label>
                    <p>{selectedGasto.fecha.toLocaleDateString('es-CO')}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Proveedor</Label>
                    <p>{selectedGasto.proveedor || "-"}</p>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-muted-foreground">Valor Total</Label>
                      <p className="text-xl font-bold">{formatCurrency(selectedGasto.valor)}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Estado de Pago</Label>
                      <p>{getEstadoBadge(selectedGasto.estadoPago)}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Monto Pagado</Label>
                    <p className="text-lg font-semibold text-green-600">
                      {formatCurrency(selectedGasto.montoPagado)}
                    </p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Saldo Pendiente</Label>
                    <p className="text-lg font-semibold text-destructive">
                      {formatCurrency(selectedGasto.saldoPendiente)}
                    </p>
                  </div>
                </div>

                {selectedGasto.soportes && selectedGasto.soportes.length > 0 && (
                  <div>
                    <Label className="text-muted-foreground">Soportes</Label>
                    <div className="grid grid-cols-3 gap-2 mt-2">
                      {selectedGasto.soportes.map((soporte, index) => (
                        <img
                          key={index}
                          src={soporte || "/placeholder.svg"}
                          alt={`Soporte ${index + 1}`}
                          className="w-full h-24 object-cover rounded border cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => window.open(soporte, '_blank')}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {selectedGasto.historialPagos && selectedGasto.historialPagos.length > 0 && (
                  <div className="border-t pt-4">
                    <Label className="text-muted-foreground mb-3 block">Historial de Pagos</Label>
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {selectedGasto.historialPagos.map((pago, index) => (
                        <div key={index} className="bg-muted/50 p-4 rounded-lg border border-border/50">
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <DollarSign className="h-4 w-4 text-green-600" />
                                <p className="font-bold text-green-600 text-lg">{formatCurrency(pago.monto)}</p>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">
                                <Calendar className="h-3 w-3 inline mr-1" />
                                {pago.fecha.toLocaleString('es-CO')}
                              </p>
                              <p className="text-xs mt-1">
                                {pago.usuario}
                              </p>
                              {pago.nota && (
                                <p className="text-xs italic mt-2 bg-background/50 p-2 rounded">
                                  {pago.nota}
                                </p>
                              )}
                            </div>
                          </div>
                          {pago.soportes && pago.soportes.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-border/30">
                              <Label className="text-xs text-muted-foreground mb-2 block">Soportes adjuntos:</Label>
                              <div className="grid grid-cols-3 gap-2">
                                {pago.soportes.map((soporte, idx) => (
                                  <div
                                    key={idx}
                                    className="relative group cursor-pointer"
                                    onClick={() => window.open(soporte, '_blank')}
                                  >
                                    {soporte.endsWith('.pdf') ? (
                                      <div className="bg-red-50 border border-red-200 rounded p-2 flex items-center justify-center h-20 hover:bg-red-100 transition-colors">
                                        <FileText className="h-8 w-8 text-red-500" />
                                      </div>
                                    ) : (
                                      <img
                                        src={soporte || "/placeholder.svg"}
                                        alt={`Soporte ${idx + 1}`}
                                        className="w-full h-20 object-cover rounded border border-border hover:opacity-80 transition-opacity"
                                      />
                                    )}
                                    <p className="text-xs text-center mt-1 truncate">{soporte.split('/').pop()}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t pt-4 text-xs text-muted-foreground">
                  <p>Registrado por: {selectedGasto.createdBy}</p>
                  <p>Fecha de registro: {selectedGasto.createdAt.toLocaleString('es-CO')}</p>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsViewOpen(false)}>
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Abono Dialog */}
        <Dialog open={isAbonoOpen} onOpenChange={setIsAbonoOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Abonar a Gasto</DialogTitle>
              <DialogDescription>
                Registra un pago parcial o total del gasto
              </DialogDescription>
            </DialogHeader>

            {selectedGasto && (
              <div className="space-y-4 py-4">
                <div className="bg-muted/50 p-3 rounded-md space-y-1">
                  <p className="text-sm font-medium">{selectedGasto.nombre}</p>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Valor total:</span>
                    <span className="font-semibold">{formatCurrency(selectedGasto.valor)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Pagado:</span>
                    <span className="font-semibold text-green-600">{formatCurrency(selectedGasto.montoPagado)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Saldo pendiente:</span>
                    <span className="font-semibold text-destructive">{formatCurrency(selectedGasto.saldoPendiente)}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="abono-monto">Monto del Abono *</Label>
                  <Input
                    id="abono-monto"
                    type="number"
                    min={0}
                    max={selectedGasto.saldoPendiente}
                    value={abonoData.monto}
                    onChange={(e) => setAbonoData({ ...abonoData, monto: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                  />
                  <p className="text-xs text-muted-foreground">
                    Máximo: {formatCurrency(selectedGasto.saldoPendiente)}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="abono-nota">Nota (opcional)</Label>
                  <Textarea
                    id="abono-nota"
                    value={abonoData.nota}
                    onChange={(e) => setAbonoData({ ...abonoData, nota: e.target.value })}
                    placeholder="Ej: Pago mensual, abono inicial..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Soportes del Abono (opcional)</Label>
                  <div className="flex gap-2">
                    <input
                      ref={abonoFileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      multiple
                      onChange={handleAbonoFileUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => abonoFileInputRef.current?.click()}
                      className="w-full bg-transparent"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Adjuntar Archivo
                    </Button>
                  </div>
                  {abonoData.soportes.length > 0 && (
                    <div className="space-y-2">
                      {abonoData.soportes.map((soporte, index) => (
                        <div key={index} className="flex items-center justify-between bg-muted/50 p-2 rounded-md">
                          <div className="flex items-center gap-2">
                            {soporte.endsWith('.pdf') ? (
                              <FileText className="h-4 w-4 text-red-500" />
                            ) : (
                              <ImageIcon className="h-4 w-4 text-blue-500" />
                            )}
                            <span className="text-sm truncate max-w-[200px]">{soporte.split('/').pop()}</span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemoveAbonoSoporte(index)}
                            className="h-7 w-7 bg-transparent"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsAbonoOpen(false); setAbonoData({ monto: 0, nota: "", soportes: [] }); }} className="bg-transparent">
                Cancelar
              </Button>
              <Button onClick={handleAbono} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Registrar Abono
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  )
}
