"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/auth-context"
import { db } from "@/lib/firebase"
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy, Timestamp, onSnapshot } from "firebase/firestore"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Search,
  Plus,
  MoreHorizontal,
  MoreVertical,
  Edit,
  Trash2,
  FolderTree,
  Building2,
  Package,
  Phone,
  Mail,
  CheckCircle2,
  Clock,
  Truck,
  FolderPlus,
  Loader2
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"

// Types
interface Categoria {
  id: string
  nombre: string
  descripcion: string
  color: string
  productosCount: number
  estado: "activo" | "inactivo"
  createdAt: any
}

interface Proveedor {
  id: string
  codigo: string
  nombre: string
  empresa: string
  nit: string
  contacto: string
  telefono: string
  email: string
  direccion: string
  categoriaId: string
  categoria: string
  estado: "activo" | "pendiente" | "inactivo"
  pedidos: number
  deuda: number
  createdAt: any
}

const coloresCategoria = [
  { value: "blue", label: "Azul", class: "bg-blue-500" },
  { value: "green", label: "Verde", class: "bg-emerald-500" },
  { value: "orange", label: "Naranja", class: "bg-orange-500" },
  { value: "red", label: "Rojo", class: "bg-red-500" },
  { value: "purple", label: "Morado", class: "bg-purple-500" },
  { value: "pink", label: "Rosa", class: "bg-pink-500" },
  { value: "yellow", label: "Amarillo", class: "bg-yellow-500" },
  { value: "cyan", label: "Cian", class: "bg-cyan-500" },
]

const getColorClass = (color: string) => {
  const colorObj = coloresCategoria.find(c => c.value === color)
  return colorObj?.class || "bg-gray-500"
}

export default function ProveedoresCategoriasPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("proveedores")
  const [searchTerm, setSearchTerm] = useState("")
  
  // Dialogs - Categorias
  const [addCategoriaOpen, setAddCategoriaOpen] = useState(false)
  const [editCategoriaOpen, setEditCategoriaOpen] = useState(false)
  const [deleteCategoriaOpen, setDeleteCategoriaOpen] = useState(false)
  const [selectedCategoria, setSelectedCategoria] = useState<Categoria | null>(null)
  
  // Dialogs - Proveedores
  const [addProveedorOpen, setAddProveedorOpen] = useState(false)
  const [editProveedorOpen, setEditProveedorOpen] = useState(false)
  const [deleteProveedorOpen, setDeleteProveedorOpen] = useState(false)
  const [selectedProveedor, setSelectedProveedor] = useState<Proveedor | null>(null)
  
  // Form state for Categoria
  const [catNombre, setCatNombre] = useState("")
  const [catDescripcion, setCatDescripcion] = useState("")
  const [catColor, setCatColor] = useState("blue")
  
  // Form state for Proveedor
  const [provCodigo, setProvCodigo] = useState("")
  const [provNombre, setProvNombre] = useState("")
  const [provEmpresa, setProvEmpresa] = useState("")
  const [provNit, setProvNit] = useState("")
  const [provContacto, setProvContacto] = useState("")
  const [provTelefono, setProvTelefono] = useState("")
  const [provEmail, setProvEmail] = useState("")
  const [provDireccion, setProvDireccion] = useState("")
  const [provCategoriaId, setProvCategoriaId] = useState("")
  const [provEstado, setProvEstado] = useState<"activo" | "pendiente" | "inactivo">("activo")

  // New Category Dialog state
  const [addCategoriaFromProvOpen, setAddCategoriaFromProvOpen] = useState(false)
  const [nuevaCatNombre, setNuevaCatNombre] = useState("")
  const [savingCategoria, setSavingCategoria] = useState(false)

  // Check roles
  const isAdmin = user?.rol === "Administrador"

  // Real-time data listeners
  useEffect(() => {
    if (typeof window === "undefined" || !db) return

    setLoading(true)

    // Real-time listener for categorias
    const categoriasRef = collection(db, "categorias")
    const categoriasQuery = query(categoriasRef, orderBy("createdAt", "desc"))
    const unsubscribeCategorias = onSnapshot(categoriasQuery, (snapshot) => {
      const categoriasData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Categoria))
      setCategorias(categoriasData)
      setLoading(false)
    }, (error) => {
      console.error("Error loading categorias:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar las categorías",
        variant: "destructive"
      })
      setLoading(false)
    })

    // Real-time listener for proveedores
    const proveedoresRef = collection(db, "proveedores")
    const proveedoresQuery = query(proveedoresRef, orderBy("createdAt", "desc"))
    const unsubscribeProveedores = onSnapshot(proveedoresQuery, (snapshot) => {
      const proveedoresData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Proveedor))
      setProveedores(proveedoresData)
    }, (error) => {
      console.error("Error loading proveedores:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar los proveedores",
        variant: "destructive"
      })
    })

    // Cleanup subscriptions on unmount
    return () => {
      unsubscribeCategorias()
      unsubscribeProveedores()
    }
  }, [toast])

  // Stats
  const totalCategorias = categorias.length
  const categoriasActivas = categorias.filter(c => c.estado === "activo").length
  const totalProveedores = proveedores.length
  const proveedoresActivos = proveedores.filter(p => p.estado === "activo").length
  const deudaTotal = proveedores.reduce((acc, p) => acc + p.deuda, 0)
  const pedidosTotal = proveedores.reduce((acc, p) => acc + p.pedidos, 0)
  
  // Filtered data
  const filteredCategorias = categorias.filter(c => 
    c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.descripcion.toLowerCase().includes(searchTerm.toLowerCase())
  )
  
  const filteredProveedores = proveedores.filter(p =>
    p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.contacto.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.codigo.toLowerCase().includes(searchTerm.toLowerCase())
  )
  
  // Category handlers
  const resetCatForm = useCallback(() => {
    setCatNombre("")
    setCatDescripcion("")
    setCatColor("blue")
  }, [])
  
  const handleAddCategoria = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden registrar categorías",
        variant: "destructive"
      })
      return
    }
    
    if (!catNombre) {
      toast({
        title: "Error",
        description: "El nombre es requerido",
        variant: "destructive"
      })
      return
    }
    
    try {
      await addDoc(collection(db, "categorias"), {
        nombre: catNombre,
        descripcion: catDescripcion,
        color: catColor,
        productosCount: 0,
        estado: "activo",
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Categoría registrada correctamente"
      })
      
      setAddCategoriaOpen(false)
      resetCatForm()
    } catch (error) {
      console.error("Error adding categoria:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar la categoría",
        variant: "destructive"
      })
    }
  }, [isAdmin, catNombre, catDescripcion, catColor, user, resetCatForm, toast])

  const handleEditCategoria = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedCategoria || !catNombre) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    try {
      await updateDoc(doc(db, "categorias", selectedCategoria.id), {
        nombre: catNombre,
        descripcion: catDescripcion,
        color: catColor,
        updatedAt: Timestamp.now(),
        updatedBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Categoría actualizada correctamente"
      })
      
      setEditCategoriaOpen(false)
      setSelectedCategoria(null)
      resetCatForm()
    } catch (error) {
      console.error("Error updating categoria:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar la categoría",
        variant: "destructive"
      })
    }
  }, [selectedCategoria, catNombre, catDescripcion, catColor, user, resetCatForm, toast])

  const handleDeleteCategoria = useCallback(async () => {
    if (!selectedCategoria) return
    
    try {
      await deleteDoc(doc(db, "categorias", selectedCategoria.id))
      
      toast({
        title: "Éxito",
        description: "Categoría eliminada correctamente"
      })
      
      setDeleteCategoriaOpen(false)
      setSelectedCategoria(null)
    } catch (error) {
      console.error("Error deleting categoria:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar la categoría",
        variant: "destructive"
      })
    }
  }, [selectedCategoria, toast])

  const openEditCategoria = useCallback((categoria: Categoria) => {
    setSelectedCategoria(categoria)
    setCatNombre(categoria.nombre)
    setCatDescripcion(categoria.descripcion)
    setCatColor(categoria.color)
    setEditCategoriaOpen(true)
  }, [])

  const openDeleteCategoria = useCallback((categoria: Categoria) => {
    setSelectedCategoria(categoria)
    setDeleteCategoriaOpen(true)
  }, [])

  // Proveedor handlers
  const resetProveedorForm = useCallback(() => {
    setProvCodigo("")
    setProvNombre("")
    setProvEmpresa("")
    setProvNit("")
    setProvContacto("")
    setProvTelefono("")
    setProvEmail("")
    setProvDireccion("")
    setProvCategoriaId("")
    setProvEstado("activo")
  }, [])

  const handleAddProveedor = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden registrar proveedores",
        variant: "destructive"
      })
      return
    }
    
    if (!provCodigo || !provNombre || !provEmpresa || !provCategoriaId) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    try {
      const categoria = categorias.find(c => c.id === provCategoriaId)?.nombre || ""
      
      await addDoc(collection(db, "proveedores"), {
        codigo: provCodigo,
        nombre: provNombre,
        empresa: provEmpresa,
        nit: provNit,
        contacto: provContacto,
        telefono: provTelefono,
        email: provEmail,
        direccion: provDireccion,
        categoriaId: provCategoriaId,
        categoria: categoria,
        estado: provEstado,
        pedidos: 0,
        deuda: 0,
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Proveedor registrado correctamente"
      })
      
      setAddProveedorOpen(false)
      resetProveedorForm()
    } catch (error) {
      console.error("Error adding proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el proveedor",
        variant: "destructive"
      })
    }
  }, [isAdmin, provCodigo, provNombre, provEmpresa, provNit, provContacto, provTelefono, provEmail, provDireccion, provCategoriaId, provEstado, categorias, user, resetProveedorForm, toast])

  const handleEditProveedor = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedProveedor || !provCodigo || !provNombre || !provEmpresa || !provCategoriaId) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    try {
      const categoria = categorias.find(c => c.id === provCategoriaId)?.nombre || ""
      
      await updateDoc(doc(db, "proveedores", selectedProveedor.id), {
        codigo: provCodigo,
        nombre: provNombre,
        empresa: provEmpresa,
        nit: provNit,
        contacto: provContacto,
        telefono: provTelefono,
        email: provEmail,
        direccion: provDireccion,
        categoriaId: provCategoriaId,
        categoria: categoria,
        estado: provEstado,
        updatedAt: Timestamp.now(),
        updatedBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Proveedor actualizado correctamente"
      })
      
      setEditProveedorOpen(false)
      setSelectedProveedor(null)
      resetProveedorForm()
    } catch (error) {
      console.error("Error updating proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el proveedor",
        variant: "destructive"
      })
    }
  }, [selectedProveedor, provCodigo, provNombre, provEmpresa, provNit, provContacto, provTelefono, provEmail, provDireccion, provCategoriaId, provEstado, categorias, user, resetProveedorForm, toast])

  const handleDeleteProveedor = useCallback(async () => {
    if (!selectedProveedor) return
    
    try {
      await deleteDoc(doc(db, "proveedores", selectedProveedor.id))
      
      toast({
        title: "Éxito",
        description: "Proveedor eliminado correctamente"
      })
      
      setDeleteProveedorOpen(false)
      setSelectedProveedor(null)
    } catch (error) {
      console.error("Error deleting proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar el proveedor",
        variant: "destructive"
      })
    }
  }, [selectedProveedor, toast])

  const openEditProveedor = useCallback((proveedor: Proveedor) => {
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden editar proveedores",
        variant: "destructive"
      })
      return
    }
    
    setSelectedProveedor(proveedor)
    setProvCodigo(proveedor.codigo)
    setProvNombre(proveedor.nombre)
    setProvEmpresa(proveedor.empresa || "")
    setProvNit(proveedor.nit || "")
    setProvContacto(proveedor.contacto)
    setProvTelefono(proveedor.telefono)
    setProvEmail(proveedor.email)
    setProvDireccion(proveedor.direccion)
    setProvCategoriaId(proveedor.categoriaId)
    setProvEstado(proveedor.estado)
    setEditProveedorOpen(true)
  }, [isAdmin, toast])

  const openDeleteProveedor = useCallback((proveedor: Proveedor) => {
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden eliminar proveedores",
        variant: "destructive"
      })
      return
    }
    
    setSelectedProveedor(proveedor)
    setDeleteProveedorOpen(true)
  }, [isAdmin, toast])

  const getCategoriaName = (id: string) => {
    return categorias.find(c => c.id === id)?.nombre || "Sin categoría"
  }

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "activo":
        return <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Activo</Badge>
      case "pendiente":
        return <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100">Pendiente</Badge>
      case "inactivo":
        return <Badge className="bg-gray-100 text-gray-700 hover:bg-gray-100">Inactivo</Badge>
      default:
        return <Badge>{estado}</Badge>
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0 }).format(value)
  }

  // Handler to add new category from proveedor form
  const handleAddCategoriaFromProv = async () => {
    if (!nuevaCatNombre.trim()) {
      toast({
        title: "Error",
        description: "El nombre de la categoría es requerido",
        variant: "destructive"
      })
      return
    }

    setSavingCategoria(true)
    try {
      const newCatRef = await addDoc(collection(db, "categorias"), {
        nombre: nuevaCatNombre.trim(),
        descripcion: "",
        color: "blue",
        productosCount: 0,
        estado: "activo",
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })
      
      // Auto-select the new category
      setProvCategoriaId(newCatRef.id)
      
      toast({
        title: "Éxito",
        description: "Categoría creada correctamente"
      })
      
      setAddCategoriaFromProvOpen(false)
      setNuevaCatNombre("")
    } catch (error) {
      console.error("Error adding categoria:", error)
      toast({
        title: "Error",
        description: "No se pudo crear la categoría",
        variant: "destructive"
      })
    } finally {
      setSavingCategoria(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-muted-foreground">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1 text-balance">
          Proveedores y Categorías
        </h1>
        <p className="text-muted-foreground text-pretty">
          Administra los proveedores y categorías del sistema
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Proveedores
            </CardTitle>
            <div className="p-2 rounded-lg bg-blue-50">
              <Building2 className="h-4 w-4 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{totalProveedores}</div>
            <p className="text-xs text-muted-foreground mt-1">En el sistema</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Proveedores Activos
            </CardTitle>
            <div className="p-2 rounded-lg bg-green-50">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{proveedoresActivos}</div>
            <p className="text-xs text-muted-foreground mt-1">{totalProveedores > 0 ? ((proveedoresActivos / totalProveedores) * 100).toFixed(1) : 0}% del total</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Categorías
            </CardTitle>
            <div className="p-2 rounded-lg bg-purple-50">
              <FolderTree className="h-4 w-4 text-purple-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{totalCategorias}</div>
            <p className="text-xs text-muted-foreground mt-1">{categoriasActivas} activas</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Deuda Total
            </CardTitle>
            <div className="p-2 rounded-lg bg-orange-50">
              <Clock className="h-4 w-4 text-orange-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{formatCurrency(deudaTotal)}</div>
            <p className="text-xs text-muted-foreground mt-1">{proveedores.filter(p => p.deuda > 0).length} proveedores</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="proveedores" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            <span>Proveedores</span>
          </TabsTrigger>
          <TabsTrigger value="categorias" className="flex items-center gap-2">
            <FolderTree className="h-4 w-4" />
            <span>Categorías</span>
          </TabsTrigger>
        </TabsList>

        {/* Proveedores Tab */}
        <TabsContent value="proveedores" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Truck className="h-5 w-5 text-primary" />
                    Lista de Proveedores
                  </CardTitle>
                  <CardDescription>
                    Todos los proveedores registrados en el sistema
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Buscar proveedores..."
                      className="pl-9 w-full md:w-64"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  {isAdmin && (
                    <Button onClick={() => setAddProveedorOpen(true)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Nuevo
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Código</TableHead>
                      <TableHead>Empresa</TableHead>
                      <TableHead>NIT</TableHead>
                      <TableHead>Contacto</TableHead>
                      <TableHead>Teléfono</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Categoría</TableHead>
                      <TableHead>Pedidos</TableHead>
                      <TableHead>Deuda</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProveedores.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center text-muted-foreground py-8">
                          No se encontraron proveedores
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredProveedores.map((proveedor) => (
                        <TableRow key={proveedor.id}>
                          <TableCell className="font-medium">{proveedor.codigo}</TableCell>
                          <TableCell>
                            <div className="space-y-0.5">
                              <div className="font-medium">{proveedor.empresa || proveedor.nombre}</div>
                              <div className="text-xs text-muted-foreground">{proveedor.nombre}</div>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{proveedor.nit || "-"}</TableCell>
                          <TableCell className="text-sm">{proveedor.contacto || "-"}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              {proveedor.telefono || "-"}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Mail className="h-3 w-3" />
                              {proveedor.email || "-"}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{getCategoriaName(proveedor.categoriaId)}</Badge>
                          </TableCell>
                          <TableCell className="text-center">{proveedor.pedidos}</TableCell>
                          <TableCell>
                            <span className={`font-semibold ${
                              proveedor.deuda !== 0 ? "text-orange-600" : "text-green-600"
                            }`}>
                              {formatCurrency(proveedor.deuda)}
                            </span>
                          </TableCell>
                          <TableCell>{getEstadoBadge(proveedor.estado)}</TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => openEditProveedor(proveedor)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  className="text-red-600"
                                  onClick={() => openDeleteProveedor(proveedor)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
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
            </CardContent>
          </Card>
        </TabsContent>

        {/* Categorías Tab */}
        <TabsContent value="categorias" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <FolderTree className="h-5 w-5 text-primary" />
                    Categorías de Productos
                  </CardTitle>
                  <CardDescription>
                    Organiza tus productos por categorías
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Buscar categorías..."
                      className="pl-9 w-full md:w-64"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  {isAdmin && (
                    <Button onClick={() => setAddCategoriaOpen(true)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Nueva
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredCategorias.length === 0 ? (
                  <div className="col-span-full text-center text-muted-foreground py-8">
                    No se encontraron categorías
                  </div>
                ) : (
                  filteredCategorias.map((categoria) => (
                    <Card key={categoria.id} className="hover:shadow-md transition-shadow">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${getColorClass(categoria.color)}`} />
                            <div>
                              <CardTitle className="text-base">{categoria.nombre}</CardTitle>
                              <CardDescription className="text-sm mt-1">
                                {categoria.descripcion}
                              </CardDescription>
                            </div>
                          </div>
                          {isAdmin && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => openEditCategoria(categoria)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  className="text-destructive"
                                  onClick={() => openDeleteCategoria(categoria)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Eliminar
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm text-muted-foreground">
                              {categoria.productosCount} productos
                            </span>
                          </div>
                          <Badge variant={categoria.estado === "activo" ? "default" : "secondary"}>
                            {categoria.estado}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Categoria Dialog */}
      <Dialog open={addCategoriaOpen} onOpenChange={setAddCategoriaOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nueva Categoría</DialogTitle>
            <DialogDescription>
              Complete los datos de la nueva categoría
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCategoria} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cat-nombre">Nombre *</Label>
              <Input
                id="cat-nombre"
                value={catNombre}
                onChange={(e) => setCatNombre(e.target.value)}
                placeholder="Nombre de la categoría"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cat-descripcion">Descripción</Label>
              <Textarea
                id="cat-descripcion"
                value={catDescripcion}
                onChange={(e) => setCatDescripcion(e.target.value)}
                placeholder="Descripción breve de la categoría"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cat-color">Color</Label>
              <Select value={catColor} onValueChange={setCatColor}>
                <SelectTrigger id="cat-color">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {coloresCategoria.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${c.class}`} />
                        {c.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddCategoriaOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Guardar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Categoria Dialog */}
      <Dialog open={editCategoriaOpen} onOpenChange={setEditCategoriaOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar Categoría</DialogTitle>
            <DialogDescription>
              Modifique los datos de la categoría
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditCategoria} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-cat-nombre">Nombre *</Label>
              <Input
                id="edit-cat-nombre"
                value={catNombre}
                onChange={(e) => setCatNombre(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-cat-descripcion">Descripción</Label>
              <Textarea
                id="edit-cat-descripcion"
                value={catDescripcion}
                onChange={(e) => setCatDescripcion(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-cat-color">Color</Label>
              <Select value={catColor} onValueChange={setCatColor}>
                <SelectTrigger id="edit-cat-color">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {coloresCategoria.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${c.class}`} />
                        {c.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditCategoriaOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Categoria Dialog */}
      <AlertDialog open={deleteCategoriaOpen} onOpenChange={setDeleteCategoriaOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar categoría?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente la categoría{" "}
              <span className="font-semibold">{selectedCategoria?.nombre}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCategoria} className="bg-destructive text-destructive-foreground">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Proveedor Dialog */}
      <Dialog open={addProveedorOpen} onOpenChange={setAddProveedorOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nuevo Proveedor</DialogTitle>
            <DialogDescription>
              Ingrese la información del nuevo proveedor
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddProveedor}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="codigo">Código *</Label>
                <Input
                  id="codigo"
                  value={provCodigo}
                  onChange={(e) => setProvCodigo(e.target.value)}
                  placeholder="Ej: PROV-001"
                  required
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre del Contacto *</Label>
                  <Input
                    id="nombre"
                    value={provNombre}
                    onChange={(e) => setProvNombre(e.target.value)}
                    placeholder="Ej: Juan Pérez"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="empresa">Empresa *</Label>
                  <Input
                    id="empresa"
                    value={provEmpresa}
                    onChange={(e) => setProvEmpresa(e.target.value)}
                    placeholder="Ej: ACME S.A.S"
                    required
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nit">NIT</Label>
                  <Input
                    id="nit"
                    value={provNit}
                    onChange={(e) => setProvNit(e.target.value)}
                    placeholder="Ej: 123456789-0"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contacto">Contacto Directo</Label>
                  <Input
                    id="contacto"
                    value={provContacto}
                    onChange={(e) => setProvContacto(e.target.value)}
                    placeholder="Ej: Gerente de ventas"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="telefono">Teléfono</Label>
                  <Input
                    id="telefono"
                    value={provTelefono}
                    onChange={(e) => setProvTelefono(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={provEmail}
                    onChange={(e) => setProvEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="direccion">Dirección</Label>
                <Textarea
                  id="direccion"
                  value={provDireccion}
                  onChange={(e) => setProvDireccion(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="categoria">Categoría *</Label>
                  <div className="flex gap-2">
                    <Select value={provCategoriaId} onValueChange={setProvCategoriaId}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Seleccione una categoría" />
                      </SelectTrigger>
                      <SelectContent>
                        {categorias.length === 0 ? (
                          <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                            No hay categorías registradas
                          </div>
                        ) : (
                          categorias.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              {cat.nombre}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="icon"
                      onClick={() => setAddCategoriaFromProvOpen(true)}
                      title="Nueva categoría"
                    >
                      <FolderPlus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="estado">Estado</Label>
                  <Select value={provEstado} onValueChange={(v: any) => setProvEstado(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="activo">Activo</SelectItem>
                      <SelectItem value="pendiente">Pendiente</SelectItem>
                      <SelectItem value="inactivo">Inactivo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setAddProveedorOpen(false)
                resetProveedorForm()
              }}>
                Cancelar
              </Button>
              <Button type="submit">Guardar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Category Dialog from Proveedor */}
      <Dialog open={addCategoriaFromProvOpen} onOpenChange={setAddCategoriaFromProvOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderPlus className="h-5 w-5 text-primary" />
              Nueva Categoría
            </DialogTitle>
            <DialogDescription>
              Crea una nueva categoría para los proveedores
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nueva-cat-nombre">Nombre de la Categoría *</Label>
              <Input
                id="nueva-cat-nombre"
                value={nuevaCatNombre}
                onChange={(e) => setNuevaCatNombre(e.target.value)}
                placeholder="Ej: Suministros de limpieza"
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => {
                setAddCategoriaFromProvOpen(false)
                setNuevaCatNombre("")
              }}
              disabled={savingCategoria}
            >
              Cancelar
            </Button>
            <Button 
              onClick={handleAddCategoriaFromProv} 
              disabled={savingCategoria || !nuevaCatNombre.trim()}
            >
              {savingCategoria && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crear Categoría
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Proveedor Dialog */}
      <Dialog open={editProveedorOpen} onOpenChange={setEditProveedorOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar Proveedor</DialogTitle>
            <DialogDescription>
              Modifique la información del proveedor
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditProveedor}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-codigo">Código *</Label>
                <Input
                  id="edit-codigo"
                  value={provCodigo}
                  onChange={(e) => setProvCodigo(e.target.value)}
                  placeholder="Ej: PROV-001"
                  required
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-nombre">Nombre del Contacto *</Label>
                  <Input
                    id="edit-nombre"
                    value={provNombre}
                    onChange={(e) => setProvNombre(e.target.value)}
                    placeholder="Ej: Juan Pérez"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-empresa">Empresa *</Label>
                  <Input
                    id="edit-empresa"
                    value={provEmpresa}
                    onChange={(e) => setProvEmpresa(e.target.value)}
                    placeholder="Ej: ACME S.A.S"
                    required
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-nit">NIT</Label>
                  <Input
                    id="edit-nit"
                    value={provNit}
                    onChange={(e) => setProvNit(e.target.value)}
                    placeholder="Ej: 123456789-0"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-contacto">Contacto Directo</Label>
                  <Input
                    id="edit-contacto"
                    value={provContacto}
                    onChange={(e) => setProvContacto(e.target.value)}
                    placeholder="Ej: Gerente de ventas"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-telefono">Teléfono</Label>
                  <Input
                    id="edit-telefono"
                    value={provTelefono}
                    onChange={(e) => setProvTelefono(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-email">Email</Label>
                  <Input
                    id="edit-email"
                    type="email"
                    value={provEmail}
                    onChange={(e) => setProvEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-direccion">Dirección</Label>
                <Textarea
                  id="edit-direccion"
                  value={provDireccion}
                  onChange={(e) => setProvDireccion(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-categoria">Categoría *</Label>
                  <div className="flex gap-2">
                    <Select value={provCategoriaId} onValueChange={setProvCategoriaId}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Seleccione una categoría" />
                      </SelectTrigger>
                      <SelectContent>
                        {categorias.length === 0 ? (
                          <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                            No hay categorías registradas
                          </div>
                        ) : (
                          categorias.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              {cat.nombre}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="icon"
                      onClick={() => setAddCategoriaFromProvOpen(true)}
                      title="Nueva categoría"
                    >
                      <FolderPlus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-estado">Estado</Label>
                  <Select value={provEstado} onValueChange={(v: any) => setProvEstado(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="activo">Activo</SelectItem>
                      <SelectItem value="pendiente">Pendiente</SelectItem>
                      <SelectItem value="inactivo">Inactivo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setEditProveedorOpen(false)
                setSelectedProveedor(null)
                resetProveedorForm()
              }}>
                Cancelar
              </Button>
              <Button type="submit">Actualizar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Proveedor Dialog */}
      <AlertDialog open={deleteProveedorOpen} onOpenChange={setDeleteProveedorOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente el proveedor{" "}
              <strong>{selectedProveedor?.nombre}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteProveedorOpen(false)
              setSelectedProveedor(null)
            }}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteProveedor} className="bg-red-600 hover:bg-red-700">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
