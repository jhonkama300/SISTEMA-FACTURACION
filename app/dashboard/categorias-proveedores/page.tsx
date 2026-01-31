"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/auth-context"
import { db } from "@/lib/firebase"
import { collection, addDoc, updateDoc, deleteDoc, doc, query, orderBy, Timestamp, getDocs, onSnapshot } from "firebase/firestore"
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
  Users,
  Package,
  MapPin,
  Phone,
  Mail,
  Hash,
  Store,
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

interface Cliente {
  id: string
  codigo: string
  poblacion: string
  nombre: string
  negocio: string
  direccion: string
  telefono: string
  nit: string
  vendedor: string
  vendedorId: string
  estado: "activo" | "inactivo"
  createdAt: any
}

interface Vendedor {
  id: string
  nombre: string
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

export default function CategoriasProveedoresClientesPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [vendedores, setVendedores] = useState<Vendedor[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("clientes")
  const [searchTerm, setSearchTerm] = useState("")
  const [filterVendedor, setFilterVendedor] = useState<string>("todos")
  
  // Dialogs - Categorias
  const [addCategoriaOpen, setAddCategoriaOpen] = useState(false)
  const [editCategoriaOpen, setEditCategoriaOpen] = useState(false)
  const [deleteCategoriaOpen, setDeleteCategoriaOpen] = useState(false)
  const [selectedCategoria, setSelectedCategoria] = useState<Categoria | null>(null)
  
  // Dialogs - Clientes
  const [addClienteOpen, setAddClienteOpen] = useState(false)
  const [editClienteOpen, setEditClienteOpen] = useState(false)
  const [deleteClienteOpen, setDeleteClienteOpen] = useState(false)
  const [selectedCliente, setSelectedCliente] = useState<Cliente | null>(null)
  
  // Form state for Categoria
  const [catNombre, setCatNombre] = useState("")
  const [catDescripcion, setCatDescripcion] = useState("")
  const [catColor, setCatColor] = useState("blue")
  
  // Form state for Cliente
  const [cliCodigo, setCliCodigo] = useState("")
  const [cliPoblacion, setCliPoblacion] = useState("")
  const [cliNombre, setCliNombre] = useState("")
  const [cliNegocio, setCliNegocio] = useState("")
  const [cliDireccion, setCliDireccion] = useState("")
  const [cliTelefono, setCliTelefono] = useState("")
  const [cliNit, setCliNit] = useState("")
  const [cliVendedor, setCliVendedor] = useState("")

  // Check roles
  const isAdmin = user?.rol === "Administrador"
  const isVendedor = user?.rol === "Vendedor"
  const canRegisterClients = isAdmin || isVendedor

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

    // Real-time listener for clientes
    const clientesRef = collection(db, "clientes")
    const clientesQuery = query(clientesRef, orderBy("createdAt", "desc"))
    const unsubscribeClientes = onSnapshot(clientesQuery, (snapshot) => {
      const clientesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Cliente))
      setClientes(clientesData)
    }, (error) => {
      console.error("Error loading clientes:", error)
    })

    // Real-time listener for vendedores (usuarios)
    const usuariosRef = collection(db, "usuarios")
    const unsubscribeUsuarios = onSnapshot(usuariosRef, (snapshot) => {
      const vendedoresData = snapshot.docs
        .filter(doc => doc.data().rol === "Vendedor")
        .map(doc => ({
          id: doc.id,
          nombre: doc.data().nombre
        } as Vendedor))
      setVendedores(vendedoresData)
    }, (error) => {
      console.error("Error loading vendedores:", error)
    })

    // Cleanup subscriptions on unmount
    return () => {
      unsubscribeCategorias()
      unsubscribeClientes()
      unsubscribeUsuarios()
    }
  }, [toast])

  // Stats
  const totalCategorias = categorias.length
  const categoriasActivas = categorias.filter(c => c.estado === "activo").length
  const totalClientes = clientes.length
  const clientesActivos = clientes.filter(c => c.estado === "activo").length
  
  // Filtered data
  const filteredCategorias = categorias.filter(c => 
    c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.descripcion.toLowerCase().includes(searchTerm.toLowerCase())
  )
  
  const filteredClientes = clientes.filter(c => {
    const matchesSearch = c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.negocio.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.codigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.poblacion.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.nit.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesVendedor = filterVendedor === "todos" || c.vendedorId === filterVendedor
    
    // Si el usuario es vendedor, solo mostrar sus clientes
    if (isVendedor && !isAdmin) {
      return matchesSearch && matchesVendedor && c.vendedorId === user?.id
    }
    
    return matchesSearch && matchesVendedor
  })
  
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
  }, [catNombre, catDescripcion, catColor, isAdmin, user?.id, toast, resetCatForm])
  
  const openEditCategoria = useCallback((cat: Categoria) => {
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden editar categorías",
        variant: "destructive"
      })
      return
    }
    
    setSelectedCategoria(cat)
    setCatNombre(cat.nombre)
    setCatDescripcion(cat.descripcion)
    setCatColor(cat.color)
    setEditCategoriaOpen(true)
  }, [isAdmin, toast])
  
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
      const categoriaRef = doc(db, "categorias", selectedCategoria.id)
      await updateDoc(categoriaRef, {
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
  }, [selectedCategoria, catNombre, catDescripcion, catColor, user?.id, toast, resetCatForm])
  
  const openDeleteCategoria = useCallback((cat: Categoria) => {
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden eliminar categorías",
        variant: "destructive"
      })
      return
    }
    
    setSelectedCategoria(cat)
    setDeleteCategoriaOpen(true)
  }, [isAdmin, toast])
  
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
  
  // Client handlers
  const resetCliForm = useCallback(() => {
    setCliCodigo("")
    setCliPoblacion("")
    setCliNombre("")
    setCliNegocio("")
    setCliDireccion("")
    setCliTelefono("")
    setCliNit("")
    setCliVendedor("")
  }, [])
  
  const handleAddCliente = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!canRegisterClients) {
      toast({
        title: "Acceso denegado",
        description: "No tiene permisos para registrar clientes",
        variant: "destructive"
      })
      return
    }
    
    if (!cliNombre || !cliNegocio) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    // Validate duplicate NIT if provided
    if (cliNit && cliNit.trim()) {
      const existingClient = clientes.find(c => c.nit === cliNit.trim())
      if (existingClient) {
        toast({
          title: "Cliente duplicado",
          description: `Ya existe un cliente con el NIT ${cliNit}`,
          variant: "destructive"
        })
        return
      }
    }
    
    try {
      const codigo = cliCodigo || `CLI-${String(clientes.length + 1).padStart(3, "0")}`
      
      // Si el usuario es vendedor, asignar automáticamente a él mismo
      let vendedorId = cliVendedor
      let vendedorNombre = vendedores.find(v => v.id === cliVendedor)?.nombre || ""
      
      if (isVendedor && !isAdmin) {
        vendedorId = user?.id || ""
        vendedorNombre = user?.nombre || ""
      }
      
      await addDoc(collection(db, "clientes"), {
        codigo,
        poblacion: cliPoblacion,
        nombre: cliNombre,
        negocio: cliNegocio,
        direccion: cliDireccion,
        telefono: cliTelefono,
        nit: cliNit,
        vendedor: vendedorNombre,
        vendedorId,
        estado: "activo",
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Cliente registrado correctamente"
      })
      
      setAddClienteOpen(false)
      resetCliForm()
    } catch (error) {
      console.error("Error adding cliente:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el cliente",
        variant: "destructive"
      })
    }
  }, [cliCodigo, cliPoblacion, cliNombre, cliNegocio, cliDireccion, cliTelefono, cliNit, cliVendedor, clientes.length, isVendedor, isAdmin, user?.id, user?.nombre, vendedores, canRegisterClients, toast, resetCliForm])
  
  const openEditCliente = useCallback((cli: Cliente) => {
    // Los vendedores solo pueden editar sus propios clientes
    if (isVendedor && !isAdmin && cli.vendedorId !== user?.id) {
      toast({
        title: "Acceso denegado",
        description: "Solo puede editar sus propios clientes",
        variant: "destructive"
      })
      return
    }
    
    setSelectedCliente(cli)
    setCliCodigo(cli.codigo)
    setCliPoblacion(cli.poblacion)
    setCliNombre(cli.nombre)
    setCliNegocio(cli.negocio)
    setCliDireccion(cli.direccion)
    setCliTelefono(cli.telefono)
    setCliNit(cli.nit)
    setCliVendedor(cli.vendedorId)
    setEditClienteOpen(true)
  }, [isVendedor, isAdmin, user?.id, toast])
  
  const handleEditCliente = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedCliente || !cliNombre) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    // Validate duplicate NIT if provided and changed
    if (cliNit && cliNit.trim() && cliNit.trim() !== selectedCliente.nit) {
      const existingClient = clientes.find(c => c.id !== selectedCliente.id && c.nit === cliNit.trim())
      if (existingClient) {
        toast({
          title: "Cliente duplicado",
          description: `Ya existe un cliente con el NIT ${cliNit}`,
          variant: "destructive"
        })
        return
      }
    }
    
    try {
      const vendedorNombre = vendedores.find(v => v.id === cliVendedor)?.nombre || selectedCliente.vendedor
      
      const clienteRef = doc(db, "clientes", selectedCliente.id)
      await updateDoc(clienteRef, {
        codigo: cliCodigo,
        poblacion: cliPoblacion,
        nombre: cliNombre,
        negocio: cliNegocio,
        direccion: cliDireccion,
        telefono: cliTelefono,
        nit: cliNit,
        vendedor: vendedorNombre,
        vendedorId: cliVendedor,
        updatedAt: Timestamp.now(),
        updatedBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Cliente actualizado correctamente"
      })
      
      setEditClienteOpen(false)
      setSelectedCliente(null)
      resetCliForm()
    } catch (error) {
      console.error("Error updating cliente:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el cliente",
        variant: "destructive"
      })
    }
  }, [selectedCliente, cliCodigo, cliPoblacion, cliNombre, cliNegocio, cliDireccion, cliTelefono, cliNit, cliVendedor, vendedores, user?.id, toast, resetCliForm])
  
  const openDeleteCliente = useCallback((cli: Cliente) => {
    // Los vendedores solo pueden eliminar sus propios clientes si son administradores
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden eliminar clientes",
        variant: "destructive"
      })
      return
    }
    
    setSelectedCliente(cli)
    setDeleteClienteOpen(true)
  }, [isAdmin, toast])
  
  const handleDeleteCliente = useCallback(async () => {
    if (!selectedCliente) return
    
    try {
      await deleteDoc(doc(db, "clientes", selectedCliente.id))
      
      toast({
        title: "Éxito",
        description: "Cliente eliminado correctamente"
      })
      
      setDeleteClienteOpen(false)
      setSelectedCliente(null)
    } catch (error) {
      console.error("Error deleting cliente:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar el cliente",
        variant: "destructive"
      })
    }
  }, [selectedCliente, toast])
  
  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "activo":
        return <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"><CheckCircle2 className="h-3 w-3 mr-1" />Activo</Badge>
      case "inactivo":
        return <Badge className="bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700">Inactivo</Badge>
      default:
        return <Badge>{estado}</Badge>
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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Gestión Comercial</h1>
          <p className="text-muted-foreground text-pretty">Administra clientes, proveedores y categorías de productos.</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Clientes</CardTitle>
            <div className="p-2 rounded-lg bg-teal-500/10">
              <Users className="h-4 w-4 text-teal-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{totalClientes}</div>
            <p className="text-xs text-muted-foreground mt-1">{clientesActivos} activos</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Categorías</CardTitle>
            <div className="p-2 rounded-lg bg-purple-500/10">
              <FolderTree className="h-4 w-4 text-purple-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{totalCategorias}</div>
            <p className="text-xs text-muted-foreground mt-1">{categoriasActivas} activas</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Vendedores</CardTitle>
            <div className="p-2 rounded-lg bg-blue-500/10">
              <Building2 className="h-4 w-4 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{vendedores.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Activos en el sistema</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Productos</CardTitle>
            <div className="p-2 rounded-lg bg-orange-500/10">
              <Package className="h-4 w-4 text-orange-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">
              {categorias.reduce((acc, c) => acc + c.productosCount, 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">En inventario</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="clientes" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span>Clientes</span>
          </TabsTrigger>
          <TabsTrigger value="categorias" className="flex items-center gap-2">
            <FolderTree className="h-4 w-4" />
            <span>Categorías</span>
          </TabsTrigger>
        </TabsList>

        {/* Clientes Tab */}
        <TabsContent value="clientes" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    Clientes
                  </CardTitle>
                  <CardDescription>
                    {isVendedor && !isAdmin 
                      ? "Tus clientes asignados" 
                      : "Todos los clientes registrados en el sistema"
                    }
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {isAdmin && (
                    <Select value={filterVendedor} onValueChange={setFilterVendedor}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Filtrar por vendedor" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos los vendedores</SelectItem>
                        {vendedores.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Buscar clientes..."
                      className="pl-9 w-full md:w-64"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  {canRegisterClients && (
                    <Button onClick={() => setAddClienteOpen(true)}>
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
                      <TableHead>Negocio</TableHead>
                      <TableHead>Población</TableHead>
                      <TableHead>Teléfono</TableHead>
                      <TableHead>NIT</TableHead>
                      <TableHead>Vendedor</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredClientes.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                          No se encontraron clientes
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredClientes.map((cliente) => (
                        <TableRow key={cliente.id}>
                          <TableCell className="font-medium">{cliente.codigo}</TableCell>
                          <TableCell className="font-medium">{cliente.nombre}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm">
                              <Store className="h-3 w-3 text-muted-foreground" />
                              {cliente.negocio}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <MapPin className="h-3 w-3" />
                              {cliente.poblacion}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              {cliente.telefono}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Hash className="h-3 w-3" />
                              {cliente.nit}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{cliente.vendedor}</Badge>
                          </TableCell>
                          <TableCell>{getEstadoBadge(cliente.estado)}</TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => openEditCliente(cliente)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Editar
                                </DropdownMenuItem>
                                {isAdmin && (
                                  <DropdownMenuItem 
                                    className="text-red-600"
                                    onClick={() => openDeleteCliente(cliente)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Eliminar
                                  </DropdownMenuItem>
                                )}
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
                                  className="text-red-600"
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
                          {getEstadoBadge(categoria.estado)}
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

      {/* Add Cliente Dialog */}
      <Dialog open={addClienteOpen} onOpenChange={setAddClienteOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nuevo Cliente</DialogTitle>
            <DialogDescription>
              Ingrese la información del nuevo cliente
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCliente}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cli-codigo">Código</Label>
                  <Input
                    id="cli-codigo"
                    value={cliCodigo}
                    onChange={(e) => setCliCodigo(e.target.value)}
                    placeholder="Auto-generado si se deja vacío"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cli-poblacion">Población</Label>
                  <Input
                    id="cli-poblacion"
                    value={cliPoblacion}
                    onChange={(e) => setCliPoblacion(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cli-nombre">Nombre *</Label>
                  <Input
                    id="cli-nombre"
                    value={cliNombre}
                    onChange={(e) => setCliNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cli-negocio">Negocio *</Label>
                  <Input
                    id="cli-negocio"
                    value={cliNegocio}
                    onChange={(e) => setCliNegocio(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cli-direccion">Dirección</Label>
                <Textarea
                  id="cli-direccion"
                  value={cliDireccion}
                  onChange={(e) => setCliDireccion(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cli-telefono">Teléfono</Label>
                  <Input
                    id="cli-telefono"
                    value={cliTelefono}
                    onChange={(e) => setCliTelefono(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cli-nit">NIT</Label>
                  <Input
                    id="cli-nit"
                    value={cliNit}
                    onChange={(e) => setCliNit(e.target.value)}
                  />
                </div>
              </div>

              {isAdmin && (
                <div className="space-y-2">
                  <Label htmlFor="cli-vendedor">Vendedor</Label>
                  <Select value={cliVendedor} onValueChange={setCliVendedor}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione un vendedor" />
                    </SelectTrigger>
                    <SelectContent>
                      {vendedores.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {isVendedor && !isAdmin && (
                <p className="text-sm text-muted-foreground">
                  Este cliente será asignado automáticamente a usted
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setAddClienteOpen(false)
                resetCliForm()
              }}>
                Cancelar
              </Button>
              <Button type="submit">Guardar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Cliente Dialog */}
      <Dialog open={editClienteOpen} onOpenChange={setEditClienteOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar Cliente</DialogTitle>
            <DialogDescription>
              Modifique la información del cliente
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditCliente}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-cli-codigo">Código</Label>
                  <Input
                    id="edit-cli-codigo"
                    value={cliCodigo}
                    onChange={(e) => setCliCodigo(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-cli-poblacion">Población</Label>
                  <Input
                    id="edit-cli-poblacion"
                    value={cliPoblacion}
                    onChange={(e) => setCliPoblacion(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-cli-nombre">Nombre *</Label>
                  <Input
                    id="edit-cli-nombre"
                    value={cliNombre}
                    onChange={(e) => setCliNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-cli-negocio">Negocio *</Label>
                  <Input
                    id="edit-cli-negocio"
                    value={cliNegocio}
                    onChange={(e) => setCliNegocio(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-cli-direccion">Dirección</Label>
                <Textarea
                  id="edit-cli-direccion"
                  value={cliDireccion}
                  onChange={(e) => setCliDireccion(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-cli-telefono">Teléfono</Label>
                  <Input
                    id="edit-cli-telefono"
                    value={cliTelefono}
                    onChange={(e) => setCliTelefono(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-cli-nit">NIT</Label>
                  <Input
                    id="edit-cli-nit"
                    value={cliNit}
                    onChange={(e) => setCliNit(e.target.value)}
                  />
                </div>
              </div>

              {isAdmin && (
                <div className="space-y-2">
                  <Label htmlFor="edit-cli-vendedor">Vendedor</Label>
                  <Select value={cliVendedor} onValueChange={setCliVendedor}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {vendedores.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setEditClienteOpen(false)
                setSelectedCliente(null)
                resetCliForm()
              }}>
                Cancelar
              </Button>
              <Button type="submit">Actualizar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Cliente Dialog */}
      <AlertDialog open={deleteClienteOpen} onOpenChange={setDeleteClienteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente el cliente{" "}
              <strong>{selectedCliente?.nombre}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteClienteOpen(false)
              setSelectedCliente(null)
            }}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCliente} className="bg-red-600 hover:bg-red-700">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Categoria Dialog */}
      <Dialog open={addCategoriaOpen} onOpenChange={setAddCategoriaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nueva Categoría</DialogTitle>
            <DialogDescription>
              Cree una nueva categoría de productos
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCategoria}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="cat-nombre">Nombre *</Label>
                <Input
                  id="cat-nombre"
                  value={catNombre}
                  onChange={(e) => setCatNombre(e.target.value)}
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="cat-descripcion">Descripción</Label>
                <Textarea
                  id="cat-descripcion"
                  value={catDescripcion}
                  onChange={(e) => setCatDescripcion(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cat-color">Color</Label>
                <Select value={catColor} onValueChange={setCatColor}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {coloresCategoria.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${c.class}`} />
                          <span>{c.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setAddCategoriaOpen(false)
                resetCatForm()
              }}>
                Cancelar
              </Button>
              <Button type="submit">Guardar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Categoria Dialog */}
      <Dialog open={editCategoriaOpen} onOpenChange={setEditCategoriaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Categoría</DialogTitle>
            <DialogDescription>
              Modifique la información de la categoría
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditCategoria}>
            <div className="grid gap-4 py-4">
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
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-cat-color">Color</Label>
                <Select value={catColor} onValueChange={setCatColor}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {coloresCategoria.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${c.class}`} />
                          <span>{c.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setEditCategoriaOpen(false)
                setSelectedCategoria(null)
                resetCatForm()
              }}>
                Cancelar
              </Button>
              <Button type="submit">Actualizar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Categoria Dialog */}
      <AlertDialog open={deleteCategoriaOpen} onOpenChange={setDeleteCategoriaOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente la categoría{" "}
              <strong>{selectedCategoria?.nombre}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteCategoriaOpen(false)
              setSelectedCategoria(null)
            }}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCategoria} className="bg-red-600 hover:bg-red-700">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
