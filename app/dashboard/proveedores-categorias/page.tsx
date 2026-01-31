"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/auth-context"
import { db } from "@/lib/firebase"
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy, Timestamp } from "firebase/firestore"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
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
import { Textarea } from "@/components/ui/textarea"
import {
  Search,
  Plus,
  MoreHorizontal,
  Edit,
  Trash2,
  FolderTree,
  Building2,
  Package,
  MapPin,
  Phone,
  Mail,
  Hash,
  CheckCircle2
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
  categoria: string
  nit: string
  telefono: string
  direccion: string
  email: string
  estado: "activo" | "inactivo"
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
  const [provCategoria, setProvCategoria] = useState("")
  const [provNit, setProvNit] = useState("")
  const [provTelefono, setProvTelefono] = useState("")
  const [provDireccion, setProvDireccion] = useState("")
  const [provEmail, setProvEmail] = useState("")

  // Check roles
  const isAdmin = user?.rol === "Administrador"

  // Load data
  useEffect(() => {
    if (typeof window !== "undefined" && db) {
      loadData()
    }
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      
      // Load categorias
      const categoriasRef = collection(db, "categorias")
      const categoriasQuery = query(categoriasRef, orderBy("createdAt", "desc"))
      const categoriasSnapshot = await getDocs(categoriasQuery)
      const categoriasData = categoriasSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Categoria))
      setCategorias(categoriasData)
      
      // Load proveedores
      const proveedoresRef = collection(db, "proveedores")
      const proveedoresQuery = query(proveedoresRef, orderBy("createdAt", "desc"))
      const proveedoresSnapshot = await getDocs(proveedoresQuery)
      const proveedoresData = proveedoresSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Proveedor))
      setProveedores(proveedoresData)
      
    } catch (error) {
      console.error("Error loading data:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar los datos",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  // Stats
  const totalCategorias = categorias.length
  const categoriasActivas = categorias.filter(c => c.estado === "activo").length
  const totalProveedores = proveedores.length
  const proveedoresActivos = proveedores.filter(p => p.estado === "activo").length
  
  // Filtered data
  const filteredCategorias = categorias.filter(c => 
    c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.descripcion.toLowerCase().includes(searchTerm.toLowerCase())
  )
  
  const filteredProveedores = proveedores.filter(p =>
    p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.empresa.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.codigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.nit.toLowerCase().includes(searchTerm.toLowerCase())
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
      loadData()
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
      loadData()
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
      loadData()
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
    setProvCategoria("")
    setProvNit("")
    setProvTelefono("")
    setProvDireccion("")
    setProvEmail("")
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
    
    if (!provNombre || !provEmpresa) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    try {
      const codigo = provCodigo || `PROV-${String(proveedores.length + 1).padStart(3, "0")}`
      
      await addDoc(collection(db, "proveedores"), {
        codigo,
        nombre: provNombre,
        empresa: provEmpresa,
        categoria: provCategoria,
        nit: provNit,
        telefono: provTelefono,
        direccion: provDireccion,
        email: provEmail,
        estado: "activo",
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Proveedor registrado correctamente"
      })
      
      setAddProveedorOpen(false)
      resetProveedorForm()
      loadData()
    } catch (error) {
      console.error("Error adding proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el proveedor",
        variant: "destructive"
      })
    }
  }, [isAdmin, provNombre, provEmpresa, provCodigo, provCategoria, provNit, provTelefono, provDireccion, provEmail, proveedores.length, user, resetProveedorForm, toast])

  const handleEditProveedor = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedProveedor || !provNombre) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    try {
      await updateDoc(doc(db, "proveedores", selectedProveedor.id), {
        codigo: provCodigo,
        nombre: provNombre,
        empresa: provEmpresa,
        categoria: provCategoria,
        nit: provNit,
        telefono: provTelefono,
        direccion: provDireccion,
        email: provEmail,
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
      loadData()
    } catch (error) {
      console.error("Error updating proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el proveedor",
        variant: "destructive"
      })
    }
  }, [selectedProveedor, provNombre, provCodigo, provEmpresa, provCategoria, provNit, provTelefono, provDireccion, provEmail, user, resetProveedorForm, toast])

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
      loadData()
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
    setSelectedProveedor(proveedor)
    setProvCodigo(proveedor.codigo)
    setProvNombre(proveedor.nombre)
    setProvEmpresa(proveedor.empresa)
    setProvCategoria(proveedor.categoria)
    setProvNit(proveedor.nit)
    setProvTelefono(proveedor.telefono)
    setProvDireccion(proveedor.direccion)
    setProvEmail(proveedor.email)
    setEditProveedorOpen(true)
  }, [])

  const openDeleteProveedor = useCallback((proveedor: Proveedor) => {
    setSelectedProveedor(proveedor)
    setDeleteProveedorOpen(true)
  }, [])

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
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Proveedores</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalProveedores}</div>
            <p className="text-xs text-muted-foreground">Registrados</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Proveedores Activos</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{proveedoresActivos}</div>
            <p className="text-xs text-muted-foreground">En operación</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Categorías</CardTitle>
            <FolderTree className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCategorias}</div>
            <p className="text-xs text-muted-foreground">Registradas</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Categorías Activas</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{categoriasActivas}</div>
            <p className="text-xs text-muted-foreground">En uso</p>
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
                    <Building2 className="h-5 w-5 text-primary" />
                    Proveedores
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
                      <TableHead>Nombre</TableHead>
                      <TableHead>Empresa</TableHead>
                      <TableHead>Categoría</TableHead>
                      <TableHead>NIT</TableHead>
                      <TableHead>Teléfono</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                          Cargando proveedores...
                        </TableCell>
                      </TableRow>
                    ) : filteredProveedores.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                          No se encontraron proveedores
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredProveedores.map((proveedor) => (
                        <TableRow key={proveedor.id}>
                          <TableCell className="font-medium">{proveedor.codigo}</TableCell>
                          <TableCell>{proveedor.nombre}</TableCell>
                          <TableCell>{proveedor.empresa}</TableCell>
                          <TableCell>{proveedor.categoria || "-"}</TableCell>
                          <TableCell>{proveedor.nit || "-"}</TableCell>
                          <TableCell>{proveedor.telefono || "-"}</TableCell>
                          <TableCell>{proveedor.email || "-"}</TableCell>
                          <TableCell>
                            <Badge variant={proveedor.estado === "activo" ? "default" : "secondary"}>
                              {proveedor.estado}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {isAdmin && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => openEditProveedor(proveedor)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Editar
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    onClick={() => openDeleteProveedor(proveedor)}
                                    className="text-destructive"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Eliminar
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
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
                {loading ? (
                  <div className="col-span-full text-center text-muted-foreground py-8">
                    Cargando categorías...
                  </div>
                ) : filteredCategorias.length === 0 ? (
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
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nuevo Proveedor</DialogTitle>
            <DialogDescription>
              Complete los datos del nuevo proveedor
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddProveedor} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="prov-codigo">Código</Label>
                <Input
                  id="prov-codigo"
                  value={provCodigo}
                  onChange={(e) => setProvCodigo(e.target.value)}
                  placeholder="Generado automáticamente"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prov-nit">NIT</Label>
                <Input
                  id="prov-nit"
                  value={provNit}
                  onChange={(e) => setProvNit(e.target.value)}
                  placeholder="NIT del proveedor"
                />
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="prov-nombre">Nombre *</Label>
                <Input
                  id="prov-nombre"
                  value={provNombre}
                  onChange={(e) => setProvNombre(e.target.value)}
                  placeholder="Nombre del proveedor"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prov-empresa">Empresa *</Label>
                <Input
                  id="prov-empresa"
                  value={provEmpresa}
                  onChange={(e) => setProvEmpresa(e.target.value)}
                  placeholder="Nombre de la empresa"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-categoria">Categoría</Label>
              <Input
                id="prov-categoria"
                value={provCategoria}
                onChange={(e) => setProvCategoria(e.target.value)}
                placeholder="Categoría de productos"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-direccion">Dirección</Label>
              <Input
                id="prov-direccion"
                value={provDireccion}
                onChange={(e) => setProvDireccion(e.target.value)}
                placeholder="Dirección completa"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="prov-telefono">Teléfono</Label>
                <Input
                  id="prov-telefono"
                  value={provTelefono}
                  onChange={(e) => setProvTelefono(e.target.value)}
                  placeholder="Número de teléfono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prov-email">Email</Label>
                <Input
                  id="prov-email"
                  type="email"
                  value={provEmail}
                  onChange={(e) => setProvEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddProveedorOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Guardar Proveedor</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Proveedor Dialog */}
      <Dialog open={editProveedorOpen} onOpenChange={setEditProveedorOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Proveedor</DialogTitle>
            <DialogDescription>
              Modifique los datos del proveedor
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditProveedor} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-prov-codigo">Código</Label>
                <Input
                  id="edit-prov-codigo"
                  value={provCodigo}
                  onChange={(e) => setProvCodigo(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-prov-nit">NIT</Label>
                <Input
                  id="edit-prov-nit"
                  value={provNit}
                  onChange={(e) => setProvNit(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-prov-nombre">Nombre *</Label>
                <Input
                  id="edit-prov-nombre"
                  value={provNombre}
                  onChange={(e) => setProvNombre(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-prov-empresa">Empresa *</Label>
                <Input
                  id="edit-prov-empresa"
                  value={provEmpresa}
                  onChange={(e) => setProvEmpresa(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-prov-categoria">Categoría</Label>
              <Input
                id="edit-prov-categoria"
                value={provCategoria}
                onChange={(e) => setProvCategoria(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-prov-direccion">Dirección</Label>
              <Input
                id="edit-prov-direccion"
                value={provDireccion}
                onChange={(e) => setProvDireccion(e.target.value)}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-prov-telefono">Teléfono</Label>
                <Input
                  id="edit-prov-telefono"
                  value={provTelefono}
                  onChange={(e) => setProvTelefono(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-prov-email">Email</Label>
                <Input
                  id="edit-prov-email"
                  type="email"
                  value={provEmail}
                  onChange={(e) => setProvEmail(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditProveedorOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Proveedor Dialog */}
      <AlertDialog open={deleteProveedorOpen} onOpenChange={setDeleteProveedorOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar proveedor?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente el proveedor{" "}
              <span className="font-semibold">{selectedProveedor?.nombre}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteProveedor} className="bg-destructive text-destructive-foreground">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
