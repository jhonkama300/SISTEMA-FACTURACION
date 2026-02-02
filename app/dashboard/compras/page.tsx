"use client"

import { Textarea } from "@/components/ui/textarea"

import React, { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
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
import { ShoppingBag, Plus, Search, Package, DollarSign, Calendar, Building2, Loader2, Receipt, CheckCircle2, Eye, XCircle } from "lucide-react"
import { 
  collection, 
  addDoc, 
  query,
  orderBy,
  Timestamp,
  onSnapshot,
  getDocs,
  doc,
  updateDoc,
  increment
} from "firebase/firestore"
import { db, getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { ProtectedRoute } from "@/components/protected-route"

interface Proveedor {
  id: string
  nombre: string
  empresa: string
  nit: string
}

interface Producto {
  id: string
  codigo: string
  nombre: string
  precioCompra: number
}

interface CompraItem {
  productoId: string
  productoNombre: string
  productoCodigo: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

interface Compra {
  id: string
  numeroCompra: string
  proveedorId: string
  proveedorNombre: string
  proveedorEmpresa: string
  items: CompraItem[]
  subtotal: number
  iva: number
  total: number
  incluirIVA: boolean
  fecha: Date
  estado: "Pendiente" | "Aprobada" | "Recibida" | "Cancelada" | "Rechazada"
  createdBy: string
  createdAt: Date
  aprobadaPor?: string
  aprobadaFecha?: Date
  rechazadaPor?: string
  rechazadaFecha?: Date
  motivoRechazo?: string
}

export default function ComprasPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [compras, setCompras] = useState<Compra[]>([])
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  
  // Form state
  const [selectedProveedor, setSelectedProveedor] = useState("")
  const [incluirIVA, setIncluirIVA] = useState(false)
  const [items, setItems] = useState<CompraItem[]>([{ 
    productoId: "", 
    productoNombre: "", 
    productoCodigo: "",
    cantidad: 1, 
    precioUnitario: 0, 
    subtotal: 0 
  }])
  
  // Detail and action dialogs
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)
  const [selectedCompra, setSelectedCompra] = useState<Compra | null>(null)
  const [motivoRechazo, setMotivoRechazo] = useState("")
  const [showRejectDialog, setShowRejectDialog] = useState(false)
  
  // Detectar compraId en URL y abrir detalle
  useEffect(() => {
    if (typeof window === "undefined") return
    
    const searchParams = new URLSearchParams(window.location.search)
    const compraId = searchParams.get('compraId')
    
    if (compraId && compras.length > 0) {
      const compra = compras.find(c => c.id === compraId)
      if (compra) {
        setSelectedCompra(compra)
        setDetailDialogOpen(true)
        // Limpiar el parámetro de la URL
        window.history.replaceState({}, '', window.location.pathname)
      }
    }
  }, [compras])
  
  // Real-time data listeners
  useEffect(() => {
    if (typeof window === "undefined" || !db) return

    setLoading(true)

    // Real-time listener for proveedores
    const proveedoresRef = collection(db, "proveedores")
    const unsubscribeProveedores = onSnapshot(proveedoresRef, (snapshot) => {
      const proveedoresData: Proveedor[] = []
      snapshot.forEach((doc) => {
        const data = doc.data()
        proveedoresData.push({
          id: doc.id,
          nombre: data.nombre || "",
          empresa: data.empresa || "",
          nit: data.nit || ""
        })
      })
      setProveedores(proveedoresData)
    }, (error) => {
      console.error("Error loading proveedores:", error)
    })

    // Real-time listener for productos
    const productosRef = collection(db, "productos")
    const unsubscribeProductos = onSnapshot(productosRef, (snapshot) => {
      const productosData: Producto[] = []
      snapshot.forEach((doc) => {
        const data = doc.data()
        productosData.push({
          id: doc.id,
          codigo: data.codigo || "",
          nombre: data.nombre || "",
          precioCompra: data.precioCompra || 0
        })
      })
      setProductos(productosData)
    }, (error) => {
      console.error("Error loading productos:", error)
    })

    // Real-time listener for compras
    const comprasRef = collection(db, "compras")
    const q = query(comprasRef, orderBy("createdAt", "desc"))
    const unsubscribeCompras = onSnapshot(q, (snapshot) => {
      const comprasData: Compra[] = []
      snapshot.forEach((doc) => {
        const data = doc.data()
        comprasData.push({
          id: doc.id,
          numeroCompra: data.numeroCompra || "",
          proveedorId: data.proveedorId || "",
          proveedorNombre: data.proveedorNombre || "",
          proveedorEmpresa: data.proveedorEmpresa || "",
          items: data.items || [],
          subtotal: data.subtotal || 0,
          iva: data.iva || 0,
          total: data.total || 0,
          incluirIVA: data.incluirIVA ?? true,
          fecha: data.fecha?.toDate() || new Date(),
          estado: data.estado || "Pendiente",
          createdBy: data.createdBy || "",
          createdAt: data.createdAt?.toDate() || new Date()
        })
      })
      setCompras(comprasData)
      setLoading(false)
    }, (error) => {
      console.error("Error loading compras:", error)
      toast({
        title: "Error",
        description: "Error al cargar las compras",
        variant: "destructive"
      })
      setLoading(false)
    })

    // Cleanup subscriptions on unmount
    return () => {
      unsubscribeProveedores()
      unsubscribeProductos()
      unsubscribeCompras()
    }
  }, [toast])

  const calculateItemSubtotal = (cantidad: number, precioUnitario: number) => {
    return cantidad * precioUnitario
  }

  const handleItemChange = (index: number, field: keyof CompraItem, value: string | number) => {
    const newItems = [...items]
    
    // If changing product, update all product-related fields
    if (field === "productoId") {
      const producto = productos.find(p => p.id === value)
      if (producto) {
        newItems[index] = {
          ...newItems[index],
          productoId: producto.id,
          productoNombre: producto.nombre,
          productoCodigo: producto.codigo,
          precioUnitario: producto.precioCompra
        }
        newItems[index].subtotal = calculateItemSubtotal(
          newItems[index].cantidad,
          newItems[index].precioUnitario
        )
      }
    } else {
      newItems[index] = { ...newItems[index], [field]: value }
      
      if (field === "cantidad" || field === "precioUnitario") {
        newItems[index].subtotal = calculateItemSubtotal(
          newItems[index].cantidad,
          newItems[index].precioUnitario
        )
      }
    }
    
    setItems(newItems)
  }

  const addItem = () => {
    setItems([...items, { 
      productoId: "", 
      productoNombre: "", 
      productoCodigo: "",
      cantidad: 1, 
      precioUnitario: 0, 
      subtotal: 0 
    }])
  }

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const calculateTotals = () => {
    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0)
    const iva = incluirIVA ? subtotal * 0.19 : 0
    const total = subtotal + iva
    return { subtotal, iva, total }
  }

  const resetForm = () => {
    setSelectedProveedor("")
    setIncluirIVA(false)
    setItems([{ 
      productoId: "", 
      productoNombre: "", 
      productoCodigo: "",
      cantidad: 1, 
      precioUnitario: 0, 
      subtotal: 0 
    }])
  }

  const handleCreate = async () => {
    try {
      if (!selectedProveedor || items.some(i => !i.productoId || i.cantidad <= 0 || i.precioUnitario <= 0)) {
        toast({
          title: "Error",
          description: "Complete todos los campos requeridos",
          variant: "destructive"
        })
        return
      }
      
      if (!db) {
        toast({
          title: "Error",
          description: "Error de conexión con la base de datos",
          variant: "destructive"
        })
        return
      }

      const proveedor = proveedores.find(p => p.id === selectedProveedor)
      if (!proveedor) return

      const { subtotal, iva, total } = calculateTotals()
      const numeroCompra = `COM-${Date.now().toString().slice(-8)}`

      await addDoc(collection(db, "compras"), {
        numeroCompra,
        proveedorId: proveedor.id,
        proveedorNombre: proveedor.nombre,
        proveedorEmpresa: proveedor.empresa,
        items,
        subtotal,
        iva,
        total,
        incluirIVA,
        fecha: Timestamp.now(),
        estado: "Pendiente",
        createdBy: user?.id || "unknown",
        createdAt: Timestamp.now()
      })

      // Actualizar contador de pedidos (items) y deuda del proveedor
      const proveedorRef = doc(getDb(), "proveedores", proveedor.id)
      const totalItems = items.reduce((sum, item) => sum + item.cantidad, 0)
      await updateDoc(proveedorRef, {
        pedidos: increment(totalItems),
        deuda: increment(total)
      })

      toast({
        title: "Compra creada",
        description: `Compra ${numeroCompra} registrada exitosamente`
      })

      setIsCreateOpen(false)
      resetForm()
    } catch (error) {
      console.error("Error creating compra:", error)
      toast({
        title: "Error",
        description: "Error al crear la compra",
        variant: "destructive"
      })
    }
  }

  const handleAprobarCompra = async (compra: Compra) => {
    if (!db) {
      toast({
        title: "Error",
        description: "Error de conexión con la base de datos",
        variant: "destructive"
      })
      return
    }

    try {
      await updateDoc(doc(getDb(), "compras", compra.id), {
        estado: "Aprobada",
        aprobadaPor: user?.id || "unknown",
        aprobadaFecha: Timestamp.now()
      })

      toast({
        title: "Compra aprobada",
        description: "La compra ha sido aprobada y está lista para recibirse"
      })
    } catch (error) {
      console.error("Error approving compra:", error)
      toast({
        title: "Error",
        description: "Error al aprobar la compra",
        variant: "destructive"
      })
    }
  }

  const handleRechazarCompra = async () => {
    if (!selectedCompra || !motivoRechazo.trim()) {
      toast({
        title: "Error",
        description: "Debe proporcionar un motivo de rechazo",
        variant: "destructive"
      })
      return
    }

    if (!db) {
      toast({
        title: "Error",
        description: "Error de conexión con la base de datos",
        variant: "destructive"
      })
      return
    }

    try {
      await updateDoc(doc(getDb(), "compras", selectedCompra.id), {
        estado: "Rechazada",
        rechazadaPor: user?.id || "unknown",
        rechazadaFecha: Timestamp.now(),
        motivoRechazo: motivoRechazo
      })

      // Decrementar contador de pedidos (items) y deuda del proveedor
      const proveedorRef = doc(getDb(), "proveedores", selectedCompra.proveedorId)
      const totalItems = selectedCompra.items.reduce((sum, item) => sum + item.cantidad, 0)
      await updateDoc(proveedorRef, {
        pedidos: increment(-totalItems),
        deuda: increment(-selectedCompra.total)
      })

      toast({
        title: "Compra rechazada",
        description: "La compra ha sido rechazada y los contadores han sido actualizados"
      })

      setShowRejectDialog(false)
      setMotivoRechazo("")
      setSelectedCompra(null)
    } catch (error) {
      console.error("Error rejecting compra:", error)
      toast({
        title: "Error",
        description: "Error al rechazar la compra",
        variant: "destructive"
      })
    }
  }

  const handleReceiveCompra = async (compra: Compra) => {
    if (!db) {
      toast({
        title: "Error",
        description: "Error de conexión con la base de datos",
        variant: "destructive"
      })
      return
    }

    if (compra.estado !== "Aprobada") {
      toast({
        title: "Error",
        description: "Solo se pueden recibir compras que estén aprobadas",
        variant: "destructive"
      })
      return
    }

    try {
      // Update compra status
      await updateDoc(doc(getDb(), "compras", compra.id), {
        estado: "Recibida"
      })

      // Update inventory for each item
      for (const item of compra.items) {
        const productoRef = doc(getDb(), "productos", item.productoId)
        await updateDoc(productoRef, {
          stock: increment(item.cantidad),
          precioCompra: item.precioUnitario // Update purchase price
        })
      }

      toast({
        title: "Compra recibida",
        description: `El inventario ha sido actualizado con ${compra.items.length} productos`
      })
    } catch (error) {
      console.error("Error receiving compra:", error)
      toast({
        title: "Error",
        description: "Error al recibir la compra",
        variant: "destructive"
      })
    }
  }

  const filteredCompras = compras.filter(compra =>
    compra.numeroCompra.toLowerCase().includes(searchTerm.toLowerCase()) ||
    compra.proveedorNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    compra.proveedorEmpresa.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const totalCompras = compras.length
  const totalMonto = compras.reduce((sum, c) => sum + c.total, 0)
  const comprasPendientes = compras.filter(c => c.estado === "Pendiente").length
  const comprasAprobadas = compras.filter(c => c.estado === "Aprobada").length

  const { subtotal, iva, total } = calculateTotals()

  return (
    <ProtectedRoute allowedRoles={["Administrador", "Vendedor"]}>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Gestión de Compras</h1>
            <p className="text-muted-foreground text-pretty">Administra las órdenes de compra a proveedores</p>
          </div>
          <Button 
            className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover-lift"
            onClick={() => setIsCreateOpen(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Nueva Orden de Compra
          </Button>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-card border-border shadow-sm card-hover animate-slide-up">
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Total Compras</CardTitle>
              <ShoppingBag className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent className="pb-2">
              <div className="space-y-1">
                <div className="text-xl font-bold text-foreground">{totalCompras}</div>
                <p className="text-xs text-muted-foreground">Órdenes registradas</p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-100">
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Monto Total</CardTitle>
              <DollarSign className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent className="pb-2">
              <div className="space-y-1">
                <div className="text-xl font-bold text-emerald-600">${totalMonto.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">En compras</p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-200">
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Pendientes</CardTitle>
              <Package className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent className="pb-2">
              <div className="space-y-1">
                <div className="text-xl font-bold text-foreground">{comprasPendientes}</div>
                <p className="text-xs text-muted-foreground">Esperando aprobación</p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-300">
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Aprobadas</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent className="pb-2">
              <div className="space-y-1">
                <div className="text-xl font-bold text-foreground">{comprasAprobadas}</div>
                <p className="text-xs text-muted-foreground">Listas para recibir</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Buscar por número, proveedor o empresa..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>
          </CardContent>
        </Card>

        {/* Table Card */}
        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="border-b bg-muted/30">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Órdenes de Compra</CardTitle>
                <CardDescription className="mt-1">
                  {filteredCompras.length} {filteredCompras.length === 1 ? 'orden' : 'órdenes'} encontradas
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 md:p-6">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="h-10 w-10 text-primary animate-spin" />
                  <p className="text-muted-foreground">Cargando compras...</p>
                </div>
              </div>
            ) : (
              <>
                {/* Vista móvil: Cards */}
                <div className="lg:hidden space-y-3 p-4">
                  {filteredCompras.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      No se encontraron compras
                    </div>
                  ) : (
                    filteredCompras.map((compra) => (
                      <div 
                        key={compra.id} 
                        className="border rounded-lg p-4 space-y-3 cursor-pointer hover:bg-muted/30 transition-colors"
                        onClick={() => {
                          setSelectedCompra(compra)
                          setDetailDialogOpen(true)
                        }}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold">{compra.proveedorNombre}</p>
                            <p className="text-xs text-muted-foreground">{compra.proveedorEmpresa}</p>
                          </div>
                          {compra.estado === "Recibida" && (
                            <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                              Recibida
                            </Badge>
                          )}
                          {compra.estado === "Aprobada" && (
                            <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                              Aprobada
                            </Badge>
                          )}
                          {compra.estado === "Pendiente" && (
                            <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                              Pendiente
                            </Badge>
                          )}
                          {compra.estado === "Rechazada" && (
                            <Badge className="bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200">
                              Rechazada
                            </Badge>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm">
                          <span className="font-mono text-muted-foreground">{compra.numeroCompra}</span>
                          <span className="text-muted-foreground">
                            {compra.fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between pt-3 border-t">
                          <div className="text-sm text-muted-foreground">
                            {compra.items.length} items | {compra.items.reduce((sum, item) => sum + item.cantidad, 0)} unidades
                          </div>
                          <p className="font-bold">${compra.total.toLocaleString()}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                
                {/* Vista desktop: Tabla */}
                <div className="hidden lg:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="font-semibold">Número</TableHead>
                        <TableHead className="font-semibold">Proveedor</TableHead>
                        <TableHead className="font-semibold">Fecha</TableHead>
                        <TableHead className="font-semibold">Items</TableHead>
                        <TableHead className="font-semibold">Total</TableHead>
                        <TableHead className="font-semibold">Estado</TableHead>
                        <TableHead className="font-semibold text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCompras.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                            No se encontraron compras
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredCompras.map((compra) => (
                          <TableRow key={compra.id} className="hover:bg-muted/30 transition-colors">
                            <TableCell className="font-mono text-sm font-medium">{compra.numeroCompra}</TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="font-medium text-sm">{compra.proveedorNombre}</span>
                                <span className="text-xs text-muted-foreground">{compra.proveedorEmpresa}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {compra.fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-0.5">
                                <Badge variant="outline" className="font-normal w-fit">{compra.items.length} items</Badge>
                                <span className="text-xs text-muted-foreground">
                                  {compra.items.reduce((sum, item) => sum + item.cantidad, 0)} unidades
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="font-semibold">${compra.total.toLocaleString()}</TableCell>
                            <TableCell>
                              {compra.estado === "Recibida" && (
                                <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800">
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                  Recibida
                                </Badge>
                              )}
                              {compra.estado === "Aprobada" && (
                                <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200 border-blue-200 dark:border-blue-800">
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                  Aprobada
                                </Badge>
                              )}
                              {compra.estado === "Pendiente" && (
                                <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 border-amber-200 dark:border-amber-800">
                                  <Package className="h-3 w-3 mr-1" />
                                  Pendiente
                                </Badge>
                              )}
                              {compra.estado === "Rechazada" && (
                                <Badge className="bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200 border-red-200 dark:border-red-800">
                                  <XCircle className="h-3 w-3 mr-1" />
                                  Rechazada
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setSelectedCompra(compra)
                                    setDetailDialogOpen(true)
                                  }}
                                  className="h-8 gap-1"
                                >
                                  <Eye className="h-4 w-4" />
                                  <span className="hidden sm:inline">Ver</span>
                                </Button>
                            
                            {compra.estado === "Pendiente" && user?.rol === "Administrador" && (
                              <>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleAprobarCompra(compra)}
                                  className="h-8 gap-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                                >
                                  <CheckCircle2 className="h-4 w-4" />
                                  <span className="hidden sm:inline">Aprobar</span>
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setSelectedCompra(compra)
                                    setShowRejectDialog(true)
                                  }}
                                  className="h-8 gap-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
                                >
                                  <XCircle className="h-4 w-4" />
                                  <span className="hidden sm:inline">Rechazar</span>
                                </Button>
                              </>
                            )}
                            
                            {compra.estado === "Aprobada" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleReceiveCompra(compra)}
                                className="h-8 gap-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950"
                              >
                                <Package className="h-4 w-4" />
                                <span className="hidden sm:inline">Recibir</span>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Create Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-primary" />
                Nueva Compra
              </DialogTitle>
              <DialogDescription>
                Registra una nueva compra a proveedor
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Proveedor */}
              <div>
                <Label>Proveedor *</Label>
                <Select value={selectedProveedor} onValueChange={setSelectedProveedor}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccione un proveedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {proveedores.map((prov) => (
                      <SelectItem key={prov.id} value={prov.id}>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4" />
                          <span>{prov.nombre} - {prov.empresa}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Items */}
              <div>
                <Label>Items de Compra</Label>
                <div className="space-y-2 mt-2">
                  {items.map((item, index) => (
                    <Card key={index} className="p-3">
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-5">
                          <Select 
                            value={item.productoId} 
                            onValueChange={(value) => handleItemChange(index, "productoId", value)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Seleccione producto" />
                            </SelectTrigger>
                            <SelectContent>
                              {productos.map((prod) => (
                                <SelectItem key={prod.id} value={prod.id}>
                                  {prod.codigo} - {prod.nombre}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            placeholder="Cant."
                            value={item.cantidad}
                            onChange={(e) => handleItemChange(index, "cantidad", Number.parseInt(e.target.value) || 0)}
                          />
                        </div>
                        <div className="col-span-3">
                          <Input
                            type="number"
                            placeholder="Precio"
                            value={item.precioUnitario}
                            onChange={(e) => handleItemChange(index, "precioUnitario", Number.parseFloat(e.target.value) || 0)}
                          />
                        </div>
                        <div className="col-span-2 flex items-center gap-2">
                          <span className="text-sm font-medium">${item.subtotal.toLocaleString()}</span>
                          {items.length > 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItem(index)}
                              className="h-8 w-8 p-0 hover:bg-destructive hover:text-destructive-foreground"
                            >
                              ×
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                  <Button variant="outline" onClick={addItem} className="w-full gap-2 bg-transparent">
                    <Plus className="h-4 w-4" />
                    Agregar Item
                  </Button>
                </div>
              </div>

              {/* Totals */}
              <Card className="bg-muted/50">
                <CardContent className="pt-6">
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span className="font-medium">${subtotal.toLocaleString()}</span>
                    </div>
                    
                    <div className="flex items-center justify-between border-y py-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="incluirIVA"
                          checked={incluirIVA}
                          onChange={(e) => setIncluirIVA(e.target.checked)}
                          className="h-4 w-4 rounded border-gray-300"
                        />
                        <label htmlFor="incluirIVA" className="text-sm cursor-pointer">
                          Incluir IVA (19%)
                        </label>
                      </div>
                      <span className="font-medium">${iva.toLocaleString()}</span>
                    </div>
                    
                    <div className="flex justify-between text-lg font-bold">
                      <span>Total:</span>
                      <span>${total.toLocaleString()}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateOpen(false); resetForm() }}>
                Cancelar
              </Button>
              <Button onClick={handleCreate} className="transition-transform hover:scale-105">
                Registrar Compra
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Detail Dialog */}
        <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold">Detalle de Compra</DialogTitle>
              <DialogDescription>
                Información completa de la orden de compra
              </DialogDescription>
            </DialogHeader>
            {selectedCompra && (
              <div className="space-y-6">
                {/* Header Info */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Número de Compra</Label>
                    <p className="text-lg font-mono font-bold mt-1">{selectedCompra.numeroCompra}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Estado</Label>
                    <div className="mt-1">
                      <Badge variant={
                        selectedCompra.estado === "Recibida" ? "default" : 
                        selectedCompra.estado === "Aprobada" ? "default" : 
                        selectedCompra.estado === "Pendiente" ? "secondary" : 
                        "destructive"
                      }>
                        {selectedCompra.estado}
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Proveedor</Label>
                    <p className="text-base font-semibold mt-1">{selectedCompra.proveedorNombre}</p>
                    <p className="text-sm text-muted-foreground">{selectedCompra.proveedorEmpresa}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Fecha</Label>
                    <p className="text-base mt-1">{selectedCompra.fecha.toLocaleDateString()}</p>
                  </div>
                </div>

                {/* Items Table */}
                <div>
                  <Label className="text-sm font-semibold text-muted-foreground">Productos</Label>
                  <div className="border rounded-lg mt-2 overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Código</TableHead>
                          <TableHead>Producto</TableHead>
                          <TableHead className="text-right">Cantidad</TableHead>
                          <TableHead className="text-right">Precio Unit.</TableHead>
                          <TableHead className="text-right">Subtotal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedCompra.items.map((item, idx) => (
                          <TableRow key={idx}>
                            <TableCell className="font-mono text-sm">{item.productoCodigo}</TableCell>
                            <TableCell>{item.productoNombre}</TableCell>
                            <TableCell className="text-right">{item.cantidad}</TableCell>
                            <TableCell className="text-right">${item.precioUnitario.toLocaleString()}</TableCell>
                            <TableCell className="text-right font-semibold">${item.subtotal.toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Totals */}
                <Card className="bg-muted/50">
                  <CardContent className="pt-6">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span className="font-medium">${selectedCompra.subtotal.toLocaleString()}</span>
                      </div>
                      {selectedCompra.incluirIVA && (
                        <div className="flex justify-between">
                          <span>IVA (19%):</span>
                          <span className="font-medium">${selectedCompra.iva.toLocaleString()}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-lg font-bold border-t pt-2">
                        <span>Total:</span>
                        <span>${selectedCompra.total.toLocaleString()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Status History */}
                {(selectedCompra.aprobadaPor || selectedCompra.rechazadaPor) && (
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-muted-foreground">Historial</Label>
                    {selectedCompra.aprobadaPor && (
                      <div className="text-sm border-l-2 border-emerald-500 pl-3 py-1">
                        <p className="font-medium">Aprobada</p>
                        <p className="text-muted-foreground">
                          {selectedCompra.aprobadaFecha?.toLocaleDateString()}
                        </p>
                      </div>
                    )}
                    {selectedCompra.rechazadaPor && (
                      <div className="text-sm border-l-2 border-red-500 pl-3 py-1">
                        <p className="font-medium">Rechazada</p>
                        <p className="text-muted-foreground">
                          {selectedCompra.rechazadaFecha?.toLocaleDateString()}
                        </p>
                        {selectedCompra.motivoRechazo && (
                          <p className="text-sm mt-1">Motivo: {selectedCompra.motivoRechazo}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDetailDialogOpen(false)} className="bg-transparent">
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reject Dialog */}
        <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Rechazar Compra</DialogTitle>
              <DialogDescription>
                Proporcione un motivo para el rechazo de esta compra
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="motivoRechazo">Motivo de Rechazo</Label>
                <Textarea
                  id="motivoRechazo"
                  value={motivoRechazo}
                  onChange={(e) => setMotivoRechazo(e.target.value)}
                  placeholder="Explique el motivo del rechazo..."
                  rows={4}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setShowRejectDialog(false)
                setMotivoRechazo("")
              }} className="bg-transparent">
                Cancelar
              </Button>
              <Button variant="destructive" onClick={handleRechazarCompra}>
                Rechazar Compra
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  )
}
