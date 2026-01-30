"use client"

import React from "react"

import { useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  Package,
  Search,
  Edit,
  Trash2,
  MoreHorizontal,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Upload,
  X,
  ImageIcon,
  DollarSign,
  Eye,
  XCircle,
  Tag,
  Truck,
} from "lucide-react"

interface Producto {
  id: string
  nombre: string
  categoria: string
  stock: number
  precio: number
  estado: "disponible" | "bajo" | "agotado"
  proveedor: string
  imagen: string
  descripcion: string
}

interface Categoria {
  id: string
  nombre: string
  descripcion: string
  color: string
}

interface Proveedor {
  id: string
  nombre: string
  contacto: string
  telefono: string
}

const productosIniciales: Producto[] = [
  {
    id: "PRD-001",
    nombre: "Laptop HP ProBook 450",
    categoria: "Electrónica",
    stock: 45,
    precio: 850.0,
    estado: "disponible",
    proveedor: "Tech Supplies Inc.",
    imagen: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=400&h=400&fit=crop",
    descripcion: "Laptop profesional con procesador Intel Core i5, 8GB RAM, 256GB SSD",
  },
  {
    id: "PRD-002",
    nombre: "Mouse Logitech MX Master",
    categoria: "Accesorios",
    stock: 8,
    precio: 99.99,
    estado: "bajo",
    proveedor: "Office Depot",
    imagen: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=400&h=400&fit=crop",
    descripcion: "Mouse ergonómico inalámbrico con múltiples botones programables",
  },
  {
    id: "PRD-003",
    nombre: "Monitor Dell 27 Pulgadas",
    categoria: "Electrónica",
    stock: 23,
    precio: 320.0,
    estado: "disponible",
    proveedor: "Tech Supplies Inc.",
    imagen: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=400&h=400&fit=crop",
    descripcion: "Monitor IPS Full HD con alta fidelidad de color",
  },
  {
    id: "PRD-004",
    nombre: "Teclado Mecánico RGB",
    categoria: "Accesorios",
    stock: 0,
    precio: 120.0,
    estado: "agotado",
    proveedor: "Gaming World",
    imagen: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=400&h=400&fit=crop",
    descripcion: "Teclado mecánico con switches Cherry MX e iluminación RGB",
  },
  {
    id: "PRD-005",
    nombre: "Webcam Logitech C920",
    categoria: "Accesorios",
    stock: 67,
    precio: 79.99,
    estado: "disponible",
    proveedor: "Office Depot",
    imagen: "https://images.unsplash.com/photo-1589739900243-c64c6b8d5c86?w=400&h=400&fit=crop",
    descripcion: "Webcam Full HD 1080p con micrófono integrado",
  },
  {
    id: "PRD-006",
    nombre: "Disco SSD Samsung 1TB",
    categoria: "Almacenamiento",
    stock: 5,
    precio: 110.0,
    estado: "bajo",
    proveedor: "Tech Supplies Inc.",
    imagen: "https://images.unsplash.com/photo-1531492746076-161ca9bcad58?w=400&h=400&fit=crop",
    descripcion: "SSD NVMe con velocidades de lectura hasta 3500MB/s",
  },
]

const categoriasIniciales: Categoria[] = [
  { id: "CAT-001", nombre: "Electrónica", descripcion: "Dispositivos electrónicos", color: "bg-blue-500" },
  { id: "CAT-002", nombre: "Accesorios", descripcion: "Accesorios de computación", color: "bg-green-500" },
  { id: "CAT-003", nombre: "Almacenamiento", descripcion: "Discos y memorias", color: "bg-purple-500" },
  { id: "CAT-004", nombre: "Redes", descripcion: "Equipos de red", color: "bg-orange-500" },
]

const proveedoresIniciales: Proveedor[] = [
  { id: "PROV-001", nombre: "Tech Supplies Inc.", contacto: "Juan García", telefono: "+1 555-0123" },
  { id: "PROV-002", nombre: "Office Depot", contacto: "María López", telefono: "+1 555-0456" },
  { id: "PROV-003", nombre: "Gaming World", contacto: "Carlos Ruiz", telefono: "+1 555-0789" },
  { id: "PROV-004", nombre: "Network Solutions", contacto: "Ana Martínez", telefono: "+1 555-0321" },
]

function TrendLine({ color, trend }: { color: string; trend: "up" | "down" | "stable" }) {
  const paths = {
    up: "M0,20 Q10,18 20,15 T40,12 T60,8 T80,5",
    down: "M0,5 Q10,8 20,10 T40,14 T60,17 T80,20",
    stable: "M0,12 Q20,10 40,14 Q60,10 80,12",
  }

  return (
    <svg width="80" height="24" viewBox="0 0 80 24" className="ml-2">
      <path d={paths[trend]} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function getEstadoBadge(estado: string, stock: number) {
  if (estado === "agotado" || stock === 0) {
    return (
      <Badge className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-500/20 font-medium">
        Agotado
      </Badge>
    )
  }
  if (estado === "bajo" || stock < 10) {
    return (
      <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800 hover:bg-amber-500/20 font-medium">
        Stock Bajo
      </Badge>
    )
  }
  return (
    <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-500/20 font-medium">
      Disponible
    </Badge>
  )
}

export default function InventarioPage() {
  const [productos, setProductos] = useState<Producto[]>(productosIniciales)
  const [categorias, setCategorias] = useState<Categoria[]>(categoriasIniciales)
  const [proveedores, setProveedores] = useState<Proveedor[]>(proveedoresIniciales)
  const [searchTerm, setSearchTerm] = useState("")
  
  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [imageModalOpen, setImageModalOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [addCategoryDialogOpen, setAddCategoryDialogOpen] = useState(false)
  const [addProviderDialogOpen, setAddProviderDialogOpen] = useState(false)
  
  const [selectedProduct, setSelectedProduct] = useState<Producto | null>(null)
  const [images, setImages] = useState<string[]>([])
  
  // Form fields as individual states to prevent focus loss
  const [formNombre, setFormNombre] = useState("")
  const [formCategoria, setFormCategoria] = useState("")
  const [formDescripcion, setFormDescripcion] = useState("")
  const [formStock, setFormStock] = useState("")
  const [formPrecio, setFormPrecio] = useState("")
  const [formProveedor, setFormProveedor] = useState("")
  
  // Category form
  const [catNombre, setCatNombre] = useState("")
  const [catDescripcion, setCatDescripcion] = useState("")
  const [catColor, setCatColor] = useState("bg-blue-500")
  
  // Provider form
  const [provNombre, setProvNombre] = useState("")
  const [provContacto, setProvContacto] = useState("")
  const [provTelefono, setProvTelefono] = useState("")

  const totalValue = productos.reduce((sum, p) => sum + p.precio * p.stock, 0)
  const disponibles = productos.filter((p) => p.stock > 10).length
  const stockBajo = productos.filter((p) => p.stock > 0 && p.stock <= 10).length
  const agotados = productos.filter((p) => p.stock === 0).length

  const filteredProducts = productos.filter(
    (p) =>
      p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.categoria.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files) {
      Array.from(files).forEach((file) => {
        const reader = new FileReader()
        reader.onloadend = () => {
          setImages((prev) => [...prev, reader.result as string])
        }
        reader.readAsDataURL(file)
      })
    }
  }, [])

  const removeImage = useCallback((index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const generateId = useCallback((prefix: string, items: { id: string }[]) => {
    const lastId = items.length > 0 ? items[items.length - 1].id : `${prefix}-000`
    const num = Number.parseInt(lastId.split("-")[1]) + 1
    return `${prefix}-${num.toString().padStart(3, "0")}`
  }, [])

  const resetProductForm = useCallback(() => {
    setFormNombre("")
    setFormCategoria("")
    setFormDescripcion("")
    setFormStock("")
    setFormPrecio("")
    setFormProveedor("")
    setImages([])
  }, [])

  const resetCategoryForm = useCallback(() => {
    setCatNombre("")
    setCatDescripcion("")
    setCatColor("bg-blue-500")
  }, [])

  const resetProviderForm = useCallback(() => {
    setProvNombre("")
    setProvContacto("")
    setProvTelefono("")
  }, [])

  const handleAddProduct = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    const stock = Number.parseInt(formStock)
    const newProduct: Producto = {
      id: generateId("PRD", productos),
      nombre: formNombre,
      categoria: formCategoria,
      stock: stock,
      precio: Number.parseFloat(formPrecio),
      estado: stock === 0 ? "agotado" : stock < 10 ? "bajo" : "disponible",
      proveedor: formProveedor,
      imagen: images[0] || "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop",
      descripcion: formDescripcion,
    }
    setProductos((prev) => [...prev, newProduct])
    setAddDialogOpen(false)
    resetProductForm()
  }, [formNombre, formCategoria, formStock, formPrecio, formProveedor, formDescripcion, images, productos, generateId, resetProductForm])

  const handleEditProduct = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct) return
    const stock = Number.parseInt(formStock)
    const updatedProduct: Producto = {
      ...selectedProduct,
      nombre: formNombre,
      categoria: formCategoria,
      stock: stock,
      precio: Number.parseFloat(formPrecio),
      estado: stock === 0 ? "agotado" : stock < 10 ? "bajo" : "disponible",
      proveedor: formProveedor,
      imagen: images[0] || selectedProduct.imagen,
      descripcion: formDescripcion,
    }
    setProductos((prev) => prev.map((p) => (p.id === selectedProduct.id ? updatedProduct : p)))
    setEditDialogOpen(false)
    setSelectedProduct(null)
    resetProductForm()
  }, [selectedProduct, formNombre, formCategoria, formStock, formPrecio, formProveedor, formDescripcion, images, resetProductForm])

  const openEditDialog = useCallback((producto: Producto) => {
    setSelectedProduct(producto)
    setFormNombre(producto.nombre)
    setFormCategoria(producto.categoria)
    setFormDescripcion(producto.descripcion)
    setFormStock(producto.stock.toString())
    setFormPrecio(producto.precio.toString())
    setFormProveedor(producto.proveedor)
    setImages([producto.imagen])
    setEditDialogOpen(true)
  }, [])

  const openImageModal = useCallback((producto: Producto) => {
    setSelectedProduct(producto)
    setImageModalOpen(true)
  }, [])

  const openDeleteDialog = useCallback((producto: Producto) => {
    setSelectedProduct(producto)
    setDeleteDialogOpen(true)
  }, [])

  const handleDelete = useCallback(() => {
    if (!selectedProduct) return
    setProductos((prev) => prev.filter((p) => p.id !== selectedProduct.id))
    setDeleteDialogOpen(false)
    setSelectedProduct(null)
  }, [selectedProduct])

  const handleAddCategory = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    const newCategory: Categoria = {
      id: generateId("CAT", categorias),
      nombre: catNombre,
      descripcion: catDescripcion,
      color: catColor,
    }
    setCategorias((prev) => [...prev, newCategory])
    setAddCategoryDialogOpen(false)
    resetCategoryForm()
  }, [catNombre, catDescripcion, catColor, categorias, generateId, resetCategoryForm])

  const handleAddProvider = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    const newProvider: Proveedor = {
      id: generateId("PROV", proveedores),
      nombre: provNombre,
      contacto: provContacto,
      telefono: provTelefono,
    }
    setProveedores((prev) => [...prev, newProvider])
    setAddProviderDialogOpen(false)
    resetProviderForm()
  }, [provNombre, provContacto, provTelefono, proveedores, generateId, resetProviderForm])

  const deleteCategory = useCallback((id: string) => {
    setCategorias((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const deleteProvider = useCallback((id: string) => {
    setProveedores((prev) => prev.filter((p) => p.id !== id))
  }, [])

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="flex justify-center">
        <div className="relative w-full max-w-lg">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar productos..."
            className="pl-12 pr-4 h-12 rounded-full bg-card border-border shadow-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Gestión de Inventario</h1>
          <p className="text-muted-foreground text-pretty">Controla tu stock, productos y niveles de inventario.</p>
        </div>
        <Button 
          className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg"
          onClick={() => {
            resetProductForm()
            setAddDialogOpen(true)
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          Agregar Producto
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Valor Total</CardTitle>
            <DollarSign className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-foreground">
                  ${totalValue.toLocaleString("en-US", { minimumFractionDigits: 0 })}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{productos.length} productos</p>
              </div>
              <TrendLine color="#22c55e" trend="up" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Disponibles</CardTitle>
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-foreground">{disponibles}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {productos.length > 0 ? Math.round((disponibles / productos.length) * 100) : 0}% del inventario
                </p>
              </div>
              <TrendLine color="#22c55e" trend="up" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Stock Bajo</CardTitle>
            <AlertTriangle className="h-5 w-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-foreground">{stockBajo}</div>
                <p className="text-xs text-muted-foreground mt-1">Requieren reabastecimiento</p>
              </div>
              <TrendLine color="#f59e0b" trend="stable" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Agotados</CardTitle>
            <XCircle className="h-5 w-5 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-foreground">{agotados}</div>
                <p className="text-xs text-muted-foreground mt-1">Pedido urgente</p>
              </div>
              <TrendLine color="#ef4444" trend="down" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Categories and Providers Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Categories Section */}
        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg font-semibold">Categorías</CardTitle>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                resetCategoryForm()
                setAddCategoryDialogOpen(true)
              }}
            >
              <Plus className="h-4 w-4 mr-1" />
              Nueva
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {categorias.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${cat.color}`} />
                    <div>
                      <p className="font-medium text-foreground text-sm">{cat.nombre}</p>
                      <p className="text-xs text-muted-foreground">{cat.descripcion}</p>
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                    onClick={() => deleteCategory(cat.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Providers Section */}
        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg font-semibold">Proveedores</CardTitle>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                resetProviderForm()
                setAddProviderDialogOpen(true)
              }}
            >
              <Plus className="h-4 w-4 mr-1" />
              Nuevo
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {proveedores.map((prov) => (
                <div
                  key={prov.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Truck className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground text-sm">{prov.nombre}</p>
                      <p className="text-xs text-muted-foreground">{prov.contacto} • {prov.telefono}</p>
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                    onClick={() => deleteProvider(prov.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Products Table */}
      <Card className="border-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Catálogo de Productos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="font-semibold">Imagen</TableHead>
                  <TableHead className="font-semibold">Código</TableHead>
                  <TableHead className="font-semibold">Producto</TableHead>
                  <TableHead className="font-semibold hidden md:table-cell">Categoría</TableHead>
                  <TableHead className="font-semibold">Stock</TableHead>
                  <TableHead className="font-semibold">Precio</TableHead>
                  <TableHead className="font-semibold hidden lg:table-cell">Estado</TableHead>
                  <TableHead className="font-semibold hidden xl:table-cell">Proveedor</TableHead>
                  <TableHead className="font-semibold text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((producto) => (
                  <TableRow key={producto.id} className="hover:bg-muted/30">
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => openImageModal(producto)}
                        className="block w-12 h-12 rounded-lg overflow-hidden bg-muted cursor-pointer hover:ring-2 hover:ring-primary transition-all"
                      >
                        <img
                          src={producto.imagen || "/placeholder.svg"}
                          alt={producto.nombre}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">{producto.id}</TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium text-foreground">{producto.nombre}</p>
                        <p className="text-xs text-muted-foreground md:hidden">{producto.categoria}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden md:table-cell">{producto.categoria}</TableCell>
                    <TableCell>
                      <span
                        className={`font-semibold ${
                          producto.stock === 0
                            ? "text-red-600 dark:text-red-400"
                            : producto.stock < 10
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {producto.stock}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">${producto.precio.toFixed(2)}</TableCell>
                    <TableCell className="hidden lg:table-cell">{getEstadoBadge(producto.estado, producto.stock)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground hidden xl:table-cell">{producto.proveedor}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full bg-primary/10 hover:bg-primary/20"
                          >
                            <MoreHorizontal className="h-4 w-4 text-primary" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={() => openImageModal(producto)}>
                            <Eye className="mr-2 h-4 w-4" />
                            Ver Imagen
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(producto)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-red-600 dark:text-red-400 focus:text-red-600"
                            onClick={() => openDeleteDialog(producto)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredProducts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="h-32 text-center">
                      <div className="flex flex-col items-center justify-center text-muted-foreground">
                        <Package className="h-10 w-10 mb-2 opacity-50" />
                        <p>No se encontraron productos</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add Product Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Agregar Nuevo Producto</DialogTitle>
            <DialogDescription>Complete los datos del producto incluyendo imagen</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddProduct}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="add-nombre">Nombre del Producto</Label>
                  <Input
                    id="add-nombre"
                    placeholder="Ej: Laptop HP ProBook"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-categoria">Categoría</Label>
                  <Select value={formCategoria} onValueChange={setFormCategoria}>
                    <SelectTrigger id="add-categoria">
                      <SelectValue placeholder="Seleccione categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categorias.map((cat) => (
                        <SelectItem key={cat.id} value={cat.nombre}>{cat.nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="add-proveedor">Proveedor</Label>
                  <Select value={formProveedor} onValueChange={setFormProveedor}>
                    <SelectTrigger id="add-proveedor">
                      <SelectValue placeholder="Seleccione proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      {proveedores.map((prov) => (
                        <SelectItem key={prov.id} value={prov.nombre}>{prov.nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="add-stock">Stock</Label>
                    <Input
                      id="add-stock"
                      type="number"
                      placeholder="0"
                      min="0"
                      value={formStock}
                      onChange={(e) => setFormStock(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="add-precio">Precio ($)</Label>
                    <Input
                      id="add-precio"
                      type="number"
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      value={formPrecio}
                      onChange={(e) => setFormPrecio(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="add-descripcion">Descripción</Label>
                <Textarea
                  id="add-descripcion"
                  placeholder="Descripción detallada del producto..."
                  className="min-h-[80px]"
                  value={formDescripcion}
                  onChange={(e) => setFormDescripcion(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Imagen del Producto</Label>
                <div className="border-2 border-dashed border-border rounded-xl p-6 bg-muted/30 hover:bg-muted/50 transition-colors">
                  <div className="flex flex-col items-center justify-center gap-3">
                    <div className="p-4 rounded-full bg-primary/10">
                      <ImageIcon className="h-8 w-8 text-primary" />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium text-foreground">Arrastre imágenes aquí</p>
                      <p className="text-xs text-muted-foreground mt-1">PNG, JPG, WEBP hasta 5MB</p>
                    </div>
                    <Input
                      id="add-image-upload"
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="bg-transparent"
                      onClick={() => document.getElementById("add-image-upload")?.click()}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Seleccionar Imagen
                    </Button>
                  </div>

                  {images.length > 0 && (
                    <div className="grid grid-cols-3 md:grid-cols-4 gap-3 mt-4">
                      {images.map((image, index) => (
                        <div key={index} className="relative group aspect-square">
                          <img
                            src={image || "/placeholder.svg"}
                            alt={`Producto ${index + 1}`}
                            className="w-full h-full object-cover rounded-lg border"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute -top-2 -right-2 p-1.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => setAddDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90">
                Agregar Producto
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Product Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Producto</DialogTitle>
            <DialogDescription>Modifique los datos del producto</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditProduct}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-nombre">Nombre del Producto</Label>
                  <Input
                    id="edit-nombre"
                    placeholder="Ej: Laptop HP ProBook"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-categoria">Categoría</Label>
                  <Select value={formCategoria} onValueChange={setFormCategoria}>
                    <SelectTrigger id="edit-categoria">
                      <SelectValue placeholder="Seleccione categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categorias.map((cat) => (
                        <SelectItem key={cat.id} value={cat.nombre}>{cat.nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-proveedor">Proveedor</Label>
                  <Select value={formProveedor} onValueChange={setFormProveedor}>
                    <SelectTrigger id="edit-proveedor">
                      <SelectValue placeholder="Seleccione proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      {proveedores.map((prov) => (
                        <SelectItem key={prov.id} value={prov.nombre}>{prov.nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-stock">Stock</Label>
                    <Input
                      id="edit-stock"
                      type="number"
                      placeholder="0"
                      min="0"
                      value={formStock}
                      onChange={(e) => setFormStock(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-precio">Precio ($)</Label>
                    <Input
                      id="edit-precio"
                      type="number"
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      value={formPrecio}
                      onChange={(e) => setFormPrecio(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-descripcion">Descripción</Label>
                <Textarea
                  id="edit-descripcion"
                  placeholder="Descripción detallada del producto..."
                  className="min-h-[80px]"
                  value={formDescripcion}
                  onChange={(e) => setFormDescripcion(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Imagen del Producto</Label>
                <div className="border-2 border-dashed border-border rounded-xl p-6 bg-muted/30 hover:bg-muted/50 transition-colors">
                  <div className="flex flex-col items-center justify-center gap-3">
                    <div className="p-4 rounded-full bg-primary/10">
                      <ImageIcon className="h-8 w-8 text-primary" />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium text-foreground">Arrastre imágenes aquí</p>
                      <p className="text-xs text-muted-foreground mt-1">PNG, JPG, WEBP hasta 5MB</p>
                    </div>
                    <Input
                      id="edit-image-upload"
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="bg-transparent"
                      onClick={() => document.getElementById("edit-image-upload")?.click()}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Seleccionar Imagen
                    </Button>
                  </div>

                  {images.length > 0 && (
                    <div className="grid grid-cols-3 md:grid-cols-4 gap-3 mt-4">
                      {images.map((image, index) => (
                        <div key={index} className="relative group aspect-square">
                          <img
                            src={image || "/placeholder.svg"}
                            alt={`Producto ${index + 1}`}
                            className="w-full h-full object-cover rounded-lg border"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute -top-2 -right-2 p-1.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => setEditDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90">
                Guardar Cambios
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Image Modal */}
      <Dialog open={imageModalOpen} onOpenChange={setImageModalOpen}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden">
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2 z-10 bg-background/80 hover:bg-background rounded-full"
              onClick={() => setImageModalOpen(false)}
            >
              <X className="h-5 w-5" />
            </Button>
            {selectedProduct && (
              <div className="flex flex-col">
                <div className="aspect-square max-h-[60vh] w-full bg-muted">
                  <img
                    src={selectedProduct.imagen || "/placeholder.svg"}
                    alt={selectedProduct.nombre}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-6 bg-card">
                  <h3 className="text-xl font-bold text-foreground">{selectedProduct.nombre}</h3>
                  <p className="text-muted-foreground mt-1">{selectedProduct.descripcion}</p>
                  <div className="flex items-center gap-4 mt-4">
                    <Badge variant="outline" className="text-sm">{selectedProduct.categoria}</Badge>
                    <span className="font-bold text-lg text-primary">${selectedProduct.precio.toFixed(2)}</span>
                    {getEstadoBadge(selectedProduct.estado, selectedProduct.stock)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Producto</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar "{selectedProduct?.nombre}"? Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Category Dialog */}
      <Dialog open={addCategoryDialogOpen} onOpenChange={setAddCategoryDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nueva Categoría</DialogTitle>
            <DialogDescription>Agregue una nueva categoría de productos</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCategory}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="cat-nombre">Nombre</Label>
                <Input
                  id="cat-nombre"
                  placeholder="Ej: Electrónica"
                  value={catNombre}
                  onChange={(e) => setCatNombre(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cat-descripcion">Descripción</Label>
                <Input
                  id="cat-descripcion"
                  placeholder="Descripción de la categoría"
                  value={catDescripcion}
                  onChange={(e) => setCatDescripcion(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Color</Label>
                <div className="flex gap-2">
                  {["bg-blue-500", "bg-green-500", "bg-purple-500", "bg-orange-500", "bg-red-500", "bg-pink-500"].map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`w-8 h-8 rounded-full ${color} ${catColor === color ? "ring-2 ring-offset-2 ring-primary" : ""}`}
                      onClick={() => setCatColor(color)}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => setAddCategoryDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90">
                Agregar Categoría
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Provider Dialog */}
      <Dialog open={addProviderDialogOpen} onOpenChange={setAddProviderDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo Proveedor</DialogTitle>
            <DialogDescription>Agregue un nuevo proveedor</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddProvider}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="prov-nombre">Nombre de Empresa</Label>
                <Input
                  id="prov-nombre"
                  placeholder="Ej: Tech Supplies Inc."
                  value={provNombre}
                  onChange={(e) => setProvNombre(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prov-contacto">Persona de Contacto</Label>
                <Input
                  id="prov-contacto"
                  placeholder="Nombre del contacto"
                  value={provContacto}
                  onChange={(e) => setProvContacto(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prov-telefono">Teléfono</Label>
                <Input
                  id="prov-telefono"
                  placeholder="+1 555-0123"
                  value={provTelefono}
                  onChange={(e) => setProvTelefono(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => setAddProviderDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90">
                Agregar Proveedor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
