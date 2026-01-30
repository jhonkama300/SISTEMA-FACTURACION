"use client"

import React from "react"
import { useState, useCallback } from "react"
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
  DropdownMenuSeparator,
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
  Truck,
  FolderTree,
  Building2,
  Phone,
  Mail,
  CheckCircle2,
  Clock,
  Eye,
  Package,
  MapPin,
  Users,
  Store,
  FileText,
  Hash,
} from "lucide-react"

// Types
interface Categoria {
  id: number
  nombre: string
  descripcion: string
  color: string
  productosCount: number
  estado: "activo" | "inactivo"
}

interface Proveedor {
  id: number
  codigo: string
  nombre: string
  contacto: string
  telefono: string
  email: string
  direccion: string
  categoriaId: number
  estado: "activo" | "pendiente" | "inactivo"
  pedidos: number
  deuda: number
}

interface Cliente {
  id: number
  codigo: string
  poblacion: string
  nombre: string
  negocio: string
  direccion: string
  telefono: string
  nit: string
  vendedor: string
  estado: "activo" | "inactivo"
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

const vendedoresDisponibles = [
  "María García",
  "Juan Pérez",
  "Ana López",
  "Carlos Ruiz",
  "Laura Sánchez",
  "Pedro Martínez",
]

const categoriasIniciales: Categoria[] = [
  { id: 1, nombre: "Productos de Limpieza", descripcion: "Detergentes, desinfectantes y productos de aseo", color: "blue", productosCount: 45, estado: "activo" },
  { id: 2, nombre: "Papelería", descripcion: "Artículos de oficina y papelería", color: "green", productosCount: 32, estado: "activo" },
  { id: 3, nombre: "Desechables", descripcion: "Vasos, platos y cubiertos desechables", color: "orange", productosCount: 28, estado: "activo" },
  { id: 4, nombre: "Higiene Personal", descripcion: "Jabones, shampoo y productos de higiene", color: "pink", productosCount: 19, estado: "activo" },
  { id: 5, nombre: "Equipos de Aseo", descripcion: "Escobas, traperos y equipos de limpieza", color: "cyan", productosCount: 15, estado: "inactivo" },
]

const proveedoresIniciales: Proveedor[] = [
  { id: 1, codigo: "PROV-001", nombre: "Distribuidora Nacional", contacto: "Roberto Martínez", telefono: "+57 311 234 5678", email: "contacto@distnacional.com", direccion: "Cra 45 #23-15, Bogotá", categoriaId: 1, estado: "activo", pedidos: 145, deuda: 0 },
  { id: 2, codigo: "PROV-002", nombre: "Suministros del Valle", contacto: "María González", telefono: "+57 315 876 5432", email: "ventas@sumivalley.com", direccion: "Cll 12 #8-45, Cali", categoriaId: 2, estado: "activo", pedidos: 89, deuda: 1250000 },
  { id: 3, codigo: "PROV-003", nombre: "Importadora Pacífico", contacto: "Carlos Ruiz", telefono: "+57 300 123 4567", email: "info@impacifico.com", direccion: "Av. Libertador #56-78, Medellín", categoriaId: 3, estado: "activo", pedidos: 62, deuda: 0 },
  { id: 4, codigo: "PROV-004", nombre: "Comercial Andina", contacto: "Ana López", telefono: "+57 318 765 4321", email: "soporte@comandina.com", direccion: "Cra 7 #45-12, Barranquilla", categoriaId: 1, estado: "activo", pedidos: 38, deuda: 3450000 },
  { id: 5, codigo: "PROV-005", nombre: "Productos del Caribe", contacto: "Juan Pérez", telefono: "+57 312 987 6543", email: "ventas@prodcaribe.com", direccion: "Cll 50 #32-10, Cartagena", categoriaId: 4, estado: "pendiente", pedidos: 12, deuda: 0 },
]

const clientesIniciales: Cliente[] = [
  { id: 1, codigo: "CLI-001", poblacion: "Bogotá", nombre: "Juan Carlos Rodríguez", negocio: "Supermercado El Ahorro", direccion: "Cra 15 #45-23, Chapinero", telefono: "+57 311 234 5678", nit: "900.123.456-7", vendedor: "María García", estado: "activo" },
  { id: 2, codigo: "CLI-002", poblacion: "Medellín", nombre: "Patricia Gómez", negocio: "Tienda La Economía", direccion: "Cll 50 #32-10, El Poblado", telefono: "+57 315 876 5432", nit: "800.234.567-8", vendedor: "Juan Pérez", estado: "activo" },
  { id: 3, codigo: "CLI-003", poblacion: "Cali", nombre: "Roberto Sánchez", negocio: "Minimercado Don Robe", direccion: "Av. 6N #25-45, Granada", telefono: "+57 300 123 4567", nit: "901.345.678-9", vendedor: "Ana López", estado: "activo" },
  { id: 4, codigo: "CLI-004", poblacion: "Barranquilla", nombre: "Carmen López", negocio: "Droguería Salud Plus", direccion: "Cra 43 #78-12, Alto Prado", telefono: "+57 318 765 4321", nit: "802.456.789-0", vendedor: "María García", estado: "activo" },
  { id: 5, codigo: "CLI-005", poblacion: "Cartagena", nombre: "Luis Martínez", negocio: "Ferretería El Constructor", direccion: "Cll 30 #15-67, Manga", telefono: "+57 312 987 6543", nit: "903.567.890-1", vendedor: "Carlos Ruiz", estado: "inactivo" },
  { id: 6, codigo: "CLI-006", poblacion: "Bucaramanga", nombre: "Sandra Ramírez", negocio: "Papelería Escolar", direccion: "Cra 27 #36-45, Cabecera", telefono: "+57 305 654 3210", nit: "804.678.901-2", vendedor: "Laura Sánchez", estado: "activo" },
]

const getColorClass = (color: string) => {
  const colorObj = coloresCategoria.find(c => c.value === color)
  return colorObj?.class || "bg-gray-500"
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0 }).format(value)
}

export default function CategoriasProveedoresClientesPage() {
  const [categorias, setCategorias] = useState<Categoria[]>(categoriasIniciales)
  const [proveedores, setProveedores] = useState<Proveedor[]>(proveedoresIniciales)
  const [clientes, setClientes] = useState<Cliente[]>(clientesIniciales)
  const [activeTab, setActiveTab] = useState("clientes")
  const [searchTerm, setSearchTerm] = useState("")
  const [filterCategoria, setFilterCategoria] = useState<string>("todas")
  const [filterVendedor, setFilterVendedor] = useState<string>("todos")
  
  // Dialogs - Categorias
  const [addCategoriaOpen, setAddCategoriaOpen] = useState(false)
  const [editCategoriaOpen, setEditCategoriaOpen] = useState(false)
  const [deleteCategoriaOpen, setDeleteCategoriaOpen] = useState(false)
  const [viewCategoriaOpen, setViewCategoriaOpen] = useState(false)
  
  // Dialogs - Proveedores
  const [addProveedorOpen, setAddProveedorOpen] = useState(false)
  const [editProveedorOpen, setEditProveedorOpen] = useState(false)
  const [deleteProveedorOpen, setDeleteProveedorOpen] = useState(false)
  const [viewProveedorOpen, setViewProveedorOpen] = useState(false)
  
  // Dialogs - Clientes
  const [addClienteOpen, setAddClienteOpen] = useState(false)
  const [editClienteOpen, setEditClienteOpen] = useState(false)
  const [deleteClienteOpen, setDeleteClienteOpen] = useState(false)
  const [viewClienteOpen, setViewClienteOpen] = useState(false)
  
  const [selectedCategoria, setSelectedCategoria] = useState<Categoria | null>(null)
  const [selectedProveedor, setSelectedProveedor] = useState<Proveedor | null>(null)
  const [selectedCliente, setSelectedCliente] = useState<Cliente | null>(null)
  
  // Form state for Categoria
  const [catNombre, setCatNombre] = useState("")
  const [catDescripcion, setCatDescripcion] = useState("")
  const [catColor, setCatColor] = useState("blue")
  
  // Form state for Proveedor
  const [provNombre, setProvNombre] = useState("")
  const [provContacto, setProvContacto] = useState("")
  const [provTelefono, setProvTelefono] = useState("")
  const [provEmail, setProvEmail] = useState("")
  const [provDireccion, setProvDireccion] = useState("")
  const [provCategoriaId, setProvCategoriaId] = useState<string>("")
  
  // Form state for Cliente
  const [cliCodigo, setCliCodigo] = useState("")
  const [cliPoblacion, setCliPoblacion] = useState("")
  const [cliNombre, setCliNombre] = useState("")
  const [cliNegocio, setCliNegocio] = useState("")
  const [cliDireccion, setCliDireccion] = useState("")
  const [cliTelefono, setCliTelefono] = useState("")
  const [cliNit, setCliNit] = useState("")
  const [cliVendedor, setCliVendedor] = useState("")
  
  // Stats
  const totalCategorias = categorias.length
  const categoriasActivas = categorias.filter(c => c.estado === "activo").length
  const totalProveedores = proveedores.length
  const proveedoresActivos = proveedores.filter(p => p.estado === "activo").length
  const totalClientes = clientes.length
  const clientesActivos = clientes.filter(c => c.estado === "activo").length
  const deudaTotal = proveedores.reduce((acc, p) => acc + p.deuda, 0)
  
  // Filtered data
  const filteredProveedores = proveedores.filter(p => {
    const matchesSearch = p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.contacto.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.codigo.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategoria = filterCategoria === "todas" || p.categoriaId.toString() === filterCategoria
    return matchesSearch && matchesCategoria
  })
  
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
    const matchesVendedor = filterVendedor === "todos" || c.vendedor === filterVendedor
    return matchesSearch && matchesVendedor
  })
  
  const getCategoriaName = (categoriaId: number) => {
    return categorias.find(c => c.id === categoriaId)?.nombre || "Sin categoría"
  }
  
  // Category handlers
  const resetCatForm = useCallback(() => {
    setCatNombre("")
    setCatDescripcion("")
    setCatColor("blue")
  }, [])
  
  const handleAddCategoria = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!catNombre) return
    const newCat: Categoria = {
      id: Math.max(...categorias.map(c => c.id), 0) + 1,
      nombre: catNombre,
      descripcion: catDescripcion,
      color: catColor,
      productosCount: 0,
      estado: "activo",
    }
    setCategorias(prev => [...prev, newCat])
    setAddCategoriaOpen(false)
    resetCatForm()
  }, [catNombre, catDescripcion, catColor, categorias, resetCatForm])
  
  const openEditCategoria = useCallback((cat: Categoria) => {
    setSelectedCategoria(cat)
    setCatNombre(cat.nombre)
    setCatDescripcion(cat.descripcion)
    setCatColor(cat.color)
    setEditCategoriaOpen(true)
  }, [])
  
  const handleEditCategoria = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCategoria || !catNombre) return
    setCategorias(prev => prev.map(c => 
      c.id === selectedCategoria.id 
        ? { ...c, nombre: catNombre, descripcion: catDescripcion, color: catColor }
        : c
    ))
    setEditCategoriaOpen(false)
    setSelectedCategoria(null)
    resetCatForm()
  }, [selectedCategoria, catNombre, catDescripcion, catColor, resetCatForm])
  
  const handleDeleteCategoria = useCallback(() => {
    if (!selectedCategoria) return
    setCategorias(prev => prev.filter(c => c.id !== selectedCategoria.id))
    setDeleteCategoriaOpen(false)
    setSelectedCategoria(null)
  }, [selectedCategoria])
  
  // Provider handlers
  const resetProvForm = useCallback(() => {
    setProvNombre("")
    setProvContacto("")
    setProvTelefono("")
    setProvEmail("")
    setProvDireccion("")
    setProvCategoriaId("")
  }, [])
  
  const handleAddProveedor = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!provNombre || !provCategoriaId) return
    const newProv: Proveedor = {
      id: Math.max(...proveedores.map(p => p.id), 0) + 1,
      codigo: `PROV-${String(proveedores.length + 1).padStart(3, "0")}`,
      nombre: provNombre,
      contacto: provContacto,
      telefono: provTelefono,
      email: provEmail,
      direccion: provDireccion,
      categoriaId: parseInt(provCategoriaId),
      estado: "activo",
      pedidos: 0,
      deuda: 0,
    }
    setProveedores(prev => [...prev, newProv])
    setAddProveedorOpen(false)
    resetProvForm()
  }, [provNombre, provContacto, provTelefono, provEmail, provDireccion, provCategoriaId, proveedores, resetProvForm])
  
  const openEditProveedor = useCallback((prov: Proveedor) => {
    setSelectedProveedor(prov)
    setProvNombre(prov.nombre)
    setProvContacto(prov.contacto)
    setProvTelefono(prov.telefono)
    setProvEmail(prov.email)
    setProvDireccion(prov.direccion)
    setProvCategoriaId(prov.categoriaId.toString())
    setEditProveedorOpen(true)
  }, [])
  
  const handleEditProveedor = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProveedor || !provNombre) return
    setProveedores(prev => prev.map(p => 
      p.id === selectedProveedor.id 
        ? { ...p, nombre: provNombre, contacto: provContacto, telefono: provTelefono, email: provEmail, direccion: provDireccion, categoriaId: parseInt(provCategoriaId) }
        : p
    ))
    setEditProveedorOpen(false)
    setSelectedProveedor(null)
    resetProvForm()
  }, [selectedProveedor, provNombre, provContacto, provTelefono, provEmail, provDireccion, provCategoriaId, resetProvForm])
  
  const handleDeleteProveedor = useCallback(() => {
    if (!selectedProveedor) return
    setProveedores(prev => prev.filter(p => p.id !== selectedProveedor.id))
    setDeleteProveedorOpen(false)
    setSelectedProveedor(null)
  }, [selectedProveedor])
  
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
  
  const handleAddCliente = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!cliNombre || !cliNegocio) return
    const newCli: Cliente = {
      id: Math.max(...clientes.map(c => c.id), 0) + 1,
      codigo: cliCodigo || `CLI-${String(clientes.length + 1).padStart(3, "0")}`,
      poblacion: cliPoblacion,
      nombre: cliNombre,
      negocio: cliNegocio,
      direccion: cliDireccion,
      telefono: cliTelefono,
      nit: cliNit,
      vendedor: cliVendedor,
      estado: "activo",
    }
    setClientes(prev => [...prev, newCli])
    setAddClienteOpen(false)
    resetCliForm()
  }, [cliCodigo, cliPoblacion, cliNombre, cliNegocio, cliDireccion, cliTelefono, cliNit, cliVendedor, clientes, resetCliForm])
  
  const openEditCliente = useCallback((cli: Cliente) => {
    setSelectedCliente(cli)
    setCliCodigo(cli.codigo)
    setCliPoblacion(cli.poblacion)
    setCliNombre(cli.nombre)
    setCliNegocio(cli.negocio)
    setCliDireccion(cli.direccion)
    setCliTelefono(cli.telefono)
    setCliNit(cli.nit)
    setCliVendedor(cli.vendedor)
    setEditClienteOpen(true)
  }, [])
  
  const handleEditCliente = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCliente || !cliNombre) return
    setClientes(prev => prev.map(c => 
      c.id === selectedCliente.id 
        ? { ...c, codigo: cliCodigo, poblacion: cliPoblacion, nombre: cliNombre, negocio: cliNegocio, direccion: cliDireccion, telefono: cliTelefono, nit: cliNit, vendedor: cliVendedor }
        : c
    ))
    setEditClienteOpen(false)
    setSelectedCliente(null)
    resetCliForm()
  }, [selectedCliente, cliCodigo, cliPoblacion, cliNombre, cliNegocio, cliDireccion, cliTelefono, cliNit, cliVendedor, resetCliForm])
  
  const handleDeleteCliente = useCallback(() => {
    if (!selectedCliente) return
    setClientes(prev => prev.filter(c => c.id !== selectedCliente.id))
    setDeleteClienteOpen(false)
    setSelectedCliente(null)
  }, [selectedCliente])
  
  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "activo":
        return <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"><CheckCircle2 className="h-3 w-3 mr-1" />Activo</Badge>
      case "pendiente":
        return <Badge className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800"><Clock className="h-3 w-3 mr-1" />Pendiente</Badge>
      case "inactivo":
        return <Badge className="bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700">Inactivo</Badge>
      default:
        return <Badge>{estado}</Badge>
    }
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
            <CardTitle className="text-sm font-medium text-muted-foreground">Proveedores</CardTitle>
            <div className="p-2 rounded-lg bg-emerald-500/10">
              <Building2 className="h-4 w-4 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{totalProveedores}</div>
            <p className="text-xs text-muted-foreground mt-1">{proveedoresActivos} activos</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Categorías</CardTitle>
            <div className="p-2 rounded-lg bg-blue-500/10">
              <FolderTree className="h-4 w-4 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{totalCategorias}</div>
            <p className="text-xs text-muted-foreground mt-1">{categoriasActivas} activas</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Deuda Proveedores</CardTitle>
            <div className="p-2 rounded-lg bg-orange-500/10">
              <Clock className="h-4 w-4 text-orange-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{formatCurrency(deudaTotal)}</div>
            <p className="text-xs text-muted-foreground mt-1">{proveedores.filter(p => p.deuda > 0).length} con saldo</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <TabsList className="grid w-full md:w-auto grid-cols-3 h-12">
            <TabsTrigger value="clientes" className="gap-2 px-4">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Clientes</span>
            </TabsTrigger>
            <TabsTrigger value="proveedores" className="gap-2 px-4">
              <Truck className="h-4 w-4" />
              <span className="hidden sm:inline">Proveedores</span>
            </TabsTrigger>
            <TabsTrigger value="categorias" className="gap-2 px-4">
              <FolderTree className="h-4 w-4" />
              <span className="hidden sm:inline">Categorías</span>
            </TabsTrigger>
          </TabsList>
          
          <Button 
            className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg"
            onClick={() => {
              if (activeTab === "clientes") setAddClienteOpen(true)
              else if (activeTab === "proveedores") setAddProveedorOpen(true)
              else setAddCategoriaOpen(true)
            }}
          >
            <Plus className="h-4 w-4 mr-2" />
            {activeTab === "clientes" ? "Nuevo Cliente" : activeTab === "proveedores" ? "Nuevo Proveedor" : "Nueva Categoría"}
          </Button>
        </div>

        {/* Search and Filters */}
        <Card className="border-border">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={
                    activeTab === "clientes" 
                      ? "Buscar por nombre, negocio, código, NIT o población..." 
                      : activeTab === "proveedores" 
                        ? "Buscar por nombre, contacto o código..." 
                        : "Buscar categoría..."
                  }
                  className="pl-10 bg-background border-input"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              {activeTab === "proveedores" && (
                <Select value={filterCategoria} onValueChange={setFilterCategoria}>
                  <SelectTrigger className="w-full md:w-56 bg-background border-input">
                    <SelectValue placeholder="Filtrar por categoría" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas las categorías</SelectItem>
                    {categorias.map(cat => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${getColorClass(cat.color)}`} />
                          {cat.nombre}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {activeTab === "clientes" && (
                <Select value={filterVendedor} onValueChange={setFilterVendedor}>
                  <SelectTrigger className="w-full md:w-56 bg-background border-input">
                    <SelectValue placeholder="Filtrar por vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos los vendedores</SelectItem>
                    {vendedoresDisponibles.map(v => (
                      <SelectItem key={v} value={v}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Clientes Tab */}
        <TabsContent value="clientes" className="space-y-4">
          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle className="text-xl font-semibold flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Lista de Clientes
              </CardTitle>
              <CardDescription>
                {filteredClientes.length} cliente{filteredClientes.length !== 1 ? "s" : ""} encontrado{filteredClientes.length !== 1 ? "s" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="font-semibold">Código</TableHead>
                      <TableHead className="font-semibold">Cliente / Negocio</TableHead>
                      <TableHead className="font-semibold hidden md:table-cell">Población</TableHead>
                      <TableHead className="font-semibold hidden lg:table-cell">Contacto</TableHead>
                      <TableHead className="font-semibold hidden xl:table-cell">NIT</TableHead>
                      <TableHead className="font-semibold hidden lg:table-cell">Vendedor</TableHead>
                      <TableHead className="font-semibold">Estado</TableHead>
                      <TableHead className="font-semibold text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredClientes.map((cliente) => (
                      <TableRow key={cliente.id} className="hover:bg-muted/30 transition-colors">
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">
                            {cliente.codigo}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-teal-500/10">
                              <Store className="h-4 w-4 text-teal-600" />
                            </div>
                            <div>
                              <p className="font-medium text-foreground">{cliente.nombre}</p>
                              <p className="text-sm text-muted-foreground">{cliente.negocio}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5" />
                            {cliente.poblacion}
                          </div>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Phone className="h-3.5 w-3.5" />
                            {cliente.telefono}
                          </div>
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          <span className="font-mono text-sm">{cliente.nit}</span>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <Badge variant="secondary" className="font-normal">
                            {cliente.vendedor}
                          </Badge>
                        </TableCell>
                        <TableCell>{getEstadoBadge(cliente.estado)}</TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onClick={() => { setSelectedCliente(cliente); setViewClienteOpen(true) }}>
                                <Eye className="h-4 w-4 mr-2" />Ver detalles
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openEditCliente(cliente)}>
                                <Edit className="h-4 w-4 mr-2" />Editar
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                className="text-destructive focus:text-destructive"
                                onClick={() => { setSelectedCliente(cliente); setDeleteClienteOpen(true) }}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />Eliminar
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Proveedores Tab */}
        <TabsContent value="proveedores" className="space-y-4">
          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle className="text-xl font-semibold flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                Lista de Proveedores
              </CardTitle>
              <CardDescription>
                {filteredProveedores.length} proveedor{filteredProveedores.length !== 1 ? "es" : ""} encontrado{filteredProveedores.length !== 1 ? "s" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="font-semibold">Código</TableHead>
                      <TableHead className="font-semibold">Empresa</TableHead>
                      <TableHead className="font-semibold hidden md:table-cell">Contacto</TableHead>
                      <TableHead className="font-semibold hidden lg:table-cell">Categoría</TableHead>
                      <TableHead className="font-semibold">Estado</TableHead>
                      <TableHead className="font-semibold hidden lg:table-cell">Deuda</TableHead>
                      <TableHead className="font-semibold text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProveedores.map((proveedor) => (
                      <TableRow key={proveedor.id} className="hover:bg-muted/30 transition-colors">
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">
                            {proveedor.codigo}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-emerald-500/10">
                              <Building2 className="h-4 w-4 text-emerald-600" />
                            </div>
                            <div>
                              <p className="font-medium text-foreground">{proveedor.nombre}</p>
                              <p className="text-sm text-muted-foreground hidden sm:block">{proveedor.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="space-y-1">
                            <p className="text-sm font-medium">{proveedor.contacto}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              {proveedor.telefono}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <Badge variant="secondary" className="gap-1.5">
                            <div className={`w-2 h-2 rounded-full ${getColorClass(categorias.find(c => c.id === proveedor.categoriaId)?.color || "gray")}`} />
                            {getCategoriaName(proveedor.categoriaId)}
                          </Badge>
                        </TableCell>
                        <TableCell>{getEstadoBadge(proveedor.estado)}</TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <span className={`font-medium ${proveedor.deuda > 0 ? "text-orange-600" : "text-muted-foreground"}`}>
                            {formatCurrency(proveedor.deuda)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onClick={() => { setSelectedProveedor(proveedor); setViewProveedorOpen(true) }}>
                                <Eye className="h-4 w-4 mr-2" />Ver detalles
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openEditProveedor(proveedor)}>
                                <Edit className="h-4 w-4 mr-2" />Editar
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                className="text-destructive focus:text-destructive"
                                onClick={() => { setSelectedProveedor(proveedor); setDeleteProveedorOpen(true) }}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />Eliminar
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Categorias Tab */}
        <TabsContent value="categorias" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredCategorias.map((categoria) => (
              <Card key={categoria.id} className="border-border shadow-sm hover:shadow-md transition-all group">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-4 h-4 rounded-full ${getColorClass(categoria.color)}`} />
                      <div>
                        <CardTitle className="text-lg">{categoria.nombre}</CardTitle>
                        {getEstadoBadge(categoria.estado)}
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => { setSelectedCategoria(categoria); setViewCategoriaOpen(true) }}>
                          <Eye className="h-4 w-4 mr-2" />Ver detalles
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openEditCategoria(categoria)}>
                          <Edit className="h-4 w-4 mr-2" />Editar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          className="text-destructive focus:text-destructive"
                          onClick={() => { setSelectedCategoria(categoria); setDeleteCategoriaOpen(true) }}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">{categoria.descripcion}</p>
                  <div className="flex items-center gap-2 text-sm">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{categoria.productosCount}</span>
                    <span className="text-muted-foreground">productos</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* ============ DIALOGS ============ */}

      {/* Add Cliente Dialog */}
      <Dialog open={addClienteOpen} onOpenChange={setAddClienteOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Registrar Nuevo Cliente
            </DialogTitle>
            <DialogDescription>Complete los datos del cliente para registrarlo en el sistema.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCliente} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cli-codigo">Código</Label>
                <Input 
                  id="cli-codigo" 
                  value={cliCodigo} 
                  onChange={(e) => setCliCodigo(e.target.value)} 
                  placeholder="CLI-001 (automático si vacío)"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-poblacion">Población</Label>
                <Input 
                  id="cli-poblacion" 
                  value={cliPoblacion} 
                  onChange={(e) => setCliPoblacion(e.target.value)} 
                  placeholder="Ciudad o municipio"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-nombre">Nombre del Cliente *</Label>
                <Input 
                  id="cli-nombre" 
                  value={cliNombre} 
                  onChange={(e) => setCliNombre(e.target.value)} 
                  placeholder="Nombre completo"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-negocio">Nombre del Negocio *</Label>
                <Input 
                  id="cli-negocio" 
                  value={cliNegocio} 
                  onChange={(e) => setCliNegocio(e.target.value)} 
                  placeholder="Nombre comercial"
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="cli-direccion">Dirección</Label>
                <Input 
                  id="cli-direccion" 
                  value={cliDireccion} 
                  onChange={(e) => setCliDireccion(e.target.value)} 
                  placeholder="Dirección completa"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-telefono">Teléfono</Label>
                <Input 
                  id="cli-telefono" 
                  value={cliTelefono} 
                  onChange={(e) => setCliTelefono(e.target.value)} 
                  placeholder="+57 300 123 4567"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-nit">NIT</Label>
                <Input 
                  id="cli-nit" 
                  value={cliNit} 
                  onChange={(e) => setCliNit(e.target.value)} 
                  placeholder="900.123.456-7"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="cli-vendedor">Vendedor Asignado</Label>
                <Select value={cliVendedor} onValueChange={setCliVendedor}>
                  <SelectTrigger id="cli-vendedor">
                    <SelectValue placeholder="Seleccionar vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {vendedoresDisponibles.map(v => (
                      <SelectItem key={v} value={v}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddClienteOpen(false)}>Cancelar</Button>
              <Button type="submit">Registrar Cliente</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Cliente Dialog */}
      <Dialog open={editClienteOpen} onOpenChange={setEditClienteOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-primary" />
              Editar Cliente
            </DialogTitle>
            <DialogDescription>Modifique los datos del cliente.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditCliente} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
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
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-cli-nombre">Nombre del Cliente *</Label>
                <Input 
                  id="edit-cli-nombre" 
                  value={cliNombre} 
                  onChange={(e) => setCliNombre(e.target.value)} 
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-cli-negocio">Nombre del Negocio *</Label>
                <Input 
                  id="edit-cli-negocio" 
                  value={cliNegocio} 
                  onChange={(e) => setCliNegocio(e.target.value)} 
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="edit-cli-direccion">Dirección</Label>
                <Input 
                  id="edit-cli-direccion" 
                  value={cliDireccion} 
                  onChange={(e) => setCliDireccion(e.target.value)} 
                />
              </div>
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
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="edit-cli-vendedor">Vendedor Asignado</Label>
                <Select value={cliVendedor} onValueChange={setCliVendedor}>
                  <SelectTrigger id="edit-cli-vendedor">
                    <SelectValue placeholder="Seleccionar vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {vendedoresDisponibles.map(v => (
                      <SelectItem key={v} value={v}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditClienteOpen(false)}>Cancelar</Button>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Cliente Dialog */}
      <Dialog open={viewClienteOpen} onOpenChange={setViewClienteOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Detalles del Cliente
            </DialogTitle>
          </DialogHeader>
          {selectedCliente && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/50">
                <div className="p-3 rounded-lg bg-teal-500/10">
                  <Store className="h-6 w-6 text-teal-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">{selectedCliente.nombre}</h3>
                  <p className="text-muted-foreground">{selectedCliente.negocio}</p>
                </div>
              </div>
              <div className="grid gap-3">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <Hash className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Código</p>
                    <p className="font-medium">{selectedCliente.codigo}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Población</p>
                    <p className="font-medium">{selectedCliente.poblacion}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Dirección</p>
                    <p className="font-medium">{selectedCliente.direccion || "No especificada"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Teléfono</p>
                    <p className="font-medium">{selectedCliente.telefono || "No especificado"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">NIT</p>
                    <p className="font-medium">{selectedCliente.nit || "No especificado"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Vendedor Asignado</p>
                    <p className="font-medium">{selectedCliente.vendedor || "Sin asignar"}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewClienteOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Cliente Dialog */}
      <AlertDialog open={deleteClienteOpen} onOpenChange={setDeleteClienteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Cliente</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Está seguro de que desea eliminar al cliente <strong>{selectedCliente?.nombre}</strong> ({selectedCliente?.negocio})? Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCliente} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Proveedor Dialog */}
      <Dialog open={addProveedorOpen} onOpenChange={setAddProveedorOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              Registrar Nuevo Proveedor
            </DialogTitle>
            <DialogDescription>Complete la información del proveedor.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddProveedor} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prov-nombre">Nombre de la Empresa *</Label>
              <Input id="prov-nombre" value={provNombre} onChange={(e) => setProvNombre(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-contacto">Persona de Contacto</Label>
              <Input id="prov-contacto" value={provContacto} onChange={(e) => setProvContacto(e.target.value)} />
            </div>
            <div className="grid gap-4 grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="prov-telefono">Teléfono</Label>
                <Input id="prov-telefono" value={provTelefono} onChange={(e) => setProvTelefono(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prov-email">Email</Label>
                <Input id="prov-email" type="email" value={provEmail} onChange={(e) => setProvEmail(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-direccion">Dirección</Label>
              <Textarea id="prov-direccion" value={provDireccion} onChange={(e) => setProvDireccion(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-categoria">Categoría *</Label>
              <Select value={provCategoriaId} onValueChange={setProvCategoriaId} required>
                <SelectTrigger id="prov-categoria">
                  <SelectValue placeholder="Seleccionar categoría" />
                </SelectTrigger>
                <SelectContent>
                  {categorias.map(cat => (
                    <SelectItem key={cat.id} value={cat.id.toString()}>
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${getColorClass(cat.color)}`} />
                        {cat.nombre}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddProveedorOpen(false)}>Cancelar</Button>
              <Button type="submit">Registrar Proveedor</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Proveedor Dialog */}
      <Dialog open={editProveedorOpen} onOpenChange={setEditProveedorOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-primary" />
              Editar Proveedor
            </DialogTitle>
            <DialogDescription>Modifique la información del proveedor.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditProveedor} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-prov-nombre">Nombre de la Empresa *</Label>
              <Input id="edit-prov-nombre" value={provNombre} onChange={(e) => setProvNombre(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-prov-contacto">Persona de Contacto</Label>
              <Input id="edit-prov-contacto" value={provContacto} onChange={(e) => setProvContacto(e.target.value)} />
            </div>
            <div className="grid gap-4 grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-prov-telefono">Teléfono</Label>
                <Input id="edit-prov-telefono" value={provTelefono} onChange={(e) => setProvTelefono(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-prov-email">Email</Label>
                <Input id="edit-prov-email" type="email" value={provEmail} onChange={(e) => setProvEmail(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-prov-direccion">Dirección</Label>
              <Textarea id="edit-prov-direccion" value={provDireccion} onChange={(e) => setProvDireccion(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-prov-categoria">Categoría *</Label>
              <Select value={provCategoriaId} onValueChange={setProvCategoriaId} required>
                <SelectTrigger id="edit-prov-categoria">
                  <SelectValue placeholder="Seleccionar categoría" />
                </SelectTrigger>
                <SelectContent>
                  {categorias.map(cat => (
                    <SelectItem key={cat.id} value={cat.id.toString()}>
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${getColorClass(cat.color)}`} />
                        {cat.nombre}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditProveedorOpen(false)}>Cancelar</Button>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Proveedor Dialog */}
      <Dialog open={viewProveedorOpen} onOpenChange={setViewProveedorOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              Detalles del Proveedor
            </DialogTitle>
          </DialogHeader>
          {selectedProveedor && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/50">
                <div className="p-3 rounded-lg bg-emerald-500/10">
                  <Building2 className="h-6 w-6 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">{selectedProveedor.nombre}</h3>
                  <Badge variant="outline" className="mt-1">{selectedProveedor.codigo}</Badge>
                </div>
              </div>
              <div className="grid gap-3">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Contacto</p>
                    <p className="font-medium">{selectedProveedor.contacto}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Teléfono</p>
                    <p className="font-medium">{selectedProveedor.telefono}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Email</p>
                    <p className="font-medium">{selectedProveedor.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Dirección</p>
                    <p className="font-medium">{selectedProveedor.direccion}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-muted/30">
                    <p className="text-xs text-muted-foreground">Pedidos</p>
                    <p className="font-semibold text-lg">{selectedProveedor.pedidos}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/30">
                    <p className="text-xs text-muted-foreground">Deuda</p>
                    <p className={`font-semibold text-lg ${selectedProveedor.deuda > 0 ? "text-orange-600" : ""}`}>
                      {formatCurrency(selectedProveedor.deuda)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewProveedorOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Proveedor Dialog */}
      <AlertDialog open={deleteProveedorOpen} onOpenChange={setDeleteProveedorOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Proveedor</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Está seguro de que desea eliminar al proveedor <strong>{selectedProveedor?.nombre}</strong>? Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteProveedor} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Categoria Dialog */}
      <Dialog open={addCategoriaOpen} onOpenChange={setAddCategoriaOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderTree className="h-5 w-5 text-primary" />
              Nueva Categoría
            </DialogTitle>
            <DialogDescription>Cree una nueva categoría de productos.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCategoria} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cat-nombre">Nombre *</Label>
              <Input id="cat-nombre" value={catNombre} onChange={(e) => setCatNombre(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cat-descripcion">Descripción</Label>
              <Textarea id="cat-descripcion" value={catDescripcion} onChange={(e) => setCatDescripcion(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {coloresCategoria.map(color => (
                  <button
                    key={color.value}
                    type="button"
                    className={`w-8 h-8 rounded-full ${color.class} transition-all ${catColor === color.value ? "ring-2 ring-offset-2 ring-primary" : "hover:scale-110"}`}
                    onClick={() => setCatColor(color.value)}
                    title={color.label}
                  />
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddCategoriaOpen(false)}>Cancelar</Button>
              <Button type="submit">Crear Categoría</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Categoria Dialog */}
      <Dialog open={editCategoriaOpen} onOpenChange={setEditCategoriaOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-primary" />
              Editar Categoría
            </DialogTitle>
            <DialogDescription>Modifique los datos de la categoría.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditCategoria} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-cat-nombre">Nombre *</Label>
              <Input id="edit-cat-nombre" value={catNombre} onChange={(e) => setCatNombre(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-cat-descripcion">Descripción</Label>
              <Textarea id="edit-cat-descripcion" value={catDescripcion} onChange={(e) => setCatDescripcion(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {coloresCategoria.map(color => (
                  <button
                    key={color.value}
                    type="button"
                    className={`w-8 h-8 rounded-full ${color.class} transition-all ${catColor === color.value ? "ring-2 ring-offset-2 ring-primary" : "hover:scale-110"}`}
                    onClick={() => setCatColor(color.value)}
                    title={color.label}
                  />
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditCategoriaOpen(false)}>Cancelar</Button>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Categoria Dialog */}
      <Dialog open={viewCategoriaOpen} onOpenChange={setViewCategoriaOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderTree className="h-5 w-5 text-primary" />
              Detalles de la Categoría
            </DialogTitle>
          </DialogHeader>
          {selectedCategoria && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/50">
                <div className={`w-6 h-6 rounded-full ${getColorClass(selectedCategoria.color)}`} />
                <div>
                  <h3 className="font-semibold text-lg">{selectedCategoria.nombre}</h3>
                  {getEstadoBadge(selectedCategoria.estado)}
                </div>
              </div>
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-muted/30">
                  <p className="text-xs text-muted-foreground">Descripción</p>
                  <p className="font-medium">{selectedCategoria.descripcion || "Sin descripción"}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/30">
                  <p className="text-xs text-muted-foreground">Productos Asociados</p>
                  <p className="font-semibold text-lg">{selectedCategoria.productosCount}</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewCategoriaOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Categoria Dialog */}
      <AlertDialog open={deleteCategoriaOpen} onOpenChange={setDeleteCategoriaOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Categoría</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Está seguro de que desea eliminar la categoría <strong>{selectedCategoria?.nombre}</strong>? Esta acción no se puede deshacer y afectará a {selectedCategoria?.productosCount} productos asociados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCategoria} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
