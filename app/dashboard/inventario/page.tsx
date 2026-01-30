"use client"

import React from "react"
import { useState, useCallback } from "react"
import Link from "next/link"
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
  ExternalLink,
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

// Categorías y proveedores se obtienen de la Gestión Comercial
const categoriasDisponibles = [
  { id: "CAT-001", nombre: "Electrónica" },
  { id: "CAT-002", nombre: "Accesorios" },
  { id: "CAT-003", nombre: "Almacenamiento" },
  { id: "CAT-004", nombre: "Redes" },
  { id: "CAT-005", nombre: "Limpieza" },
  { id: "CAT-006", nombre: "Aseo" },
]

const proveedoresDisponibles = [
  { id: "PROV-001", nombre: "Tech Supplies Inc." },
  { id: "PROV-002", nombre: "Office Depot" },
  { id: "PROV-003", nombre: "Gaming World" },
  { id: "PROV-004", nombre: "Network Solutions" },
  { id: "PROV-005", nombre: "Aseo Colombia" },
]

const productosIniciales: Producto[] = [
  {
    id: "PRD-001",
    nombre: "Escoba DB Plus X5 Doc",
    categoria: "Limpieza",
    stock: 45,
    precio: 353600,
    estado: "disponible",
    proveedor: "Aseo Colombia",
    imagen: "https://images.unsplash.com/photo-1563453392212-326f5e854473?w=400&h=400&fit=crop",
    descripcion: "Escoba de alta calidad para limpieza profunda",
  },
  {
    id: "PRD-002",
    nombre: "Escoba DB Colombia X5 Doc",
    categoria: "Limpieza",
    stock: 8,
    precio: 353600,
    estado: "bajo",
    proveedor: "Aseo Colombia",
    imagen: "https://images.unsplash.com/photo-1563453392212-326f5e854473?w=400&h=400&fit=crop",
    descripcion: "Escoba diseño Colombia para limpieza eficiente",
  },
  {
    id: "PRD-003",
    nombre: "Coca Algodón 160 Color Promoción X 13 Und",
    categoria: "Limpieza",
    stock: 23,
    precio: 90000,
    estado: "disponible",
    proveedor: "Aseo Colombia",
    imagen: "https://images.unsplash.com/photo-1585421514284-efb74c2b69ba?w=400&h=400&fit=crop",
    descripcion: "Pack de 13 unidades de coca de algodón",
  },
  {
    id: "PRD-004",
    nombre: "Trapero Industrial",
    categoria: "Limpieza",
    stock: 0,
    precio: 120000,
    estado: "agotado",
    proveedor: "Aseo Colombia",
    imagen: "https://images.unsplash.com/photo-1558317374-067fb5f30001?w=400&h=400&fit=crop",
    descripcion: "Trapero para uso industrial de alta resistencia",
  },
  {
    id: "PRD-005",
    nombre: "Detergente Líquido 5L",
    categoria: "Aseo",
    stock: 67,
    precio: 45000,
    estado: "disponible",
    proveedor: "Aseo Colombia",
    imagen: "https://images.unsplash.com/photo-1585421514284-efb74c2b69ba?w=400&h=400&fit=crop",
    descripcion: "Detergente líquido concentrado para múltiples usos",
  },
  {
    id: "PRD-006",
    nombre: "Guantes de Látex Caja x100",
    categoria: "Aseo",
    stock: 5,
    precio: 35000,
    estado: "bajo",
    proveedor: "Aseo Colombia",
    imagen: "https://images.unsplash.com/photo-1584744982491-665216d95f8b?w=400&h=400&fit=crop",
    descripcion: "Caja de 100 guantes de látex desechables",
  },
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
  const [searchTerm, setSearchTerm] = useState("")
  const [filterCategoria, setFilterCategoria] = useState("all")
  const [filterEstado, setFilterEstado] = useState("all")
  
  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [imageModalOpen, setImageModalOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  
  const [selectedProduct, setSelectedProduct] = useState<Producto | null>(null)
  const [images, setImages] = useState<string[]>([])
  
  // Form fields
  const [formNombre, setFormNombre] = useState("")
  const [formCategoria, setFormCategoria] = useState("")
  const [formDescripcion, setFormDescripcion] = useState("")
  const [formStock, setFormStock] = useState("")
  const [formPrecio, setFormPrecio] = useState("")
  const [formProveedor, setFormProveedor] = useState("")

  const totalValue = productos.reduce((sum, p) => sum + p.precio * p.stock, 0)
  const disponibles = productos.filter((p) => p.stock > 10).length
  const stockBajo = productos.filter((p) => p.stock > 0 && p.stock <= 10).length
  const agotados = productos.filter((p) => p.stock === 0).length

  const filteredProducts = productos.filter((p) => {
    const matchesSearch = 
      p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.categoria.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesCategoria = filterCategoria === "all" || p.categoria === filterCategoria
    const matchesEstado = filterEstado === "all" || p.estado === filterEstado
    
    return matchesSearch && matchesCategoria && matchesEstado
  })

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

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Gestión de Inventario</h1>
          <p className="text-muted-foreground text-pretty">Controla tu stock, productos y niveles de inventario.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/categorias-proveedores">
            <Button variant="outline" className="bg-transparent">
              <ExternalLink className="mr-2 h-4 w-4" />
              Gestionar Categorías y Proveedores
            </Button>
          </Link>
          <Button 
            className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover-lift"
            onClick={() => {
              resetProductForm()
              setAddDialogOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Agregar Producto
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card border-border shadow-sm card-hover animate-slide-up">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Valor Total</CardTitle>
            <DollarSign className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-foreground">
                  ${totalValue.toLocaleString("es-CO", { minimumFractionDigits: 0 })}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{productos.length} productos</p>
              </div>
              <TrendLine color="#22c55e" trend="up" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-100">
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

        <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-200">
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

        <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-300">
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

      {/* Search and Filters */}
      <Card className="bg-card border-border shadow-sm animate-slide-up delay-150">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar por nombre, código o categoría..."
                className="pl-10 bg-background"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={filterCategoria} onValueChange={setFilterCategoria}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Categoría" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las categorías</SelectItem>
                {categoriasDisponibles.map((cat) => (
                  <SelectItem key={cat.id} value={cat.nombre}>
                    {cat.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterEstado} onValueChange={setFilterEstado}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="disponible">Disponible</SelectItem>
                <SelectItem value="bajo">Stock Bajo</SelectItem>
                <SelectItem value="agotado">Agotado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Products Table */}
      <Card className="bg-card border-border shadow-sm animate-slide-up delay-200">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold">Lista de Productos</CardTitle>
            <Badge variant="secondary" className="font-normal">
              {filteredProducts.length} productos encontrados
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="font-semibold">Producto</TableHead>
                  <TableHead className="font-semibold">Categoría</TableHead>
                  <TableHead className="font-semibold">Proveedor</TableHead>
                  <TableHead className="font-semibold text-center">Stock</TableHead>
                  <TableHead className="font-semibold text-right">Precio</TableHead>
                  <TableHead className="font-semibold text-center">Estado</TableHead>
                  <TableHead className="font-semibold text-center">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((producto, index) => (
                  <TableRow 
                    key={producto.id} 
                    className="hover:bg-muted/50 transition-colors"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div 
                          className="relative w-12 h-12 rounded-lg overflow-hidden bg-muted cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => openImageModal(producto)}
                        >
                          <img
                            src={producto.imagen || "/placeholder.svg"}
                            alt={producto.nombre}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{producto.nombre}</p>
                          <p className="text-xs text-muted-foreground">{producto.id}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">
                        {producto.categoria}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{producto.proveedor}</TableCell>
                    <TableCell className="text-center font-medium">{producto.stock}</TableCell>
                    <TableCell className="text-right font-medium">
                      ${producto.precio.toLocaleString("es-CO")}
                    </TableCell>
                    <TableCell className="text-center">
                      {getEstadoBadge(producto.estado, producto.stock)}
                    </TableCell>
                    <TableCell className="text-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openImageModal(producto)}>
                            <Eye className="mr-2 h-4 w-4" />
                            Ver Detalles
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(producto)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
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
                    <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                      No se encontraron productos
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
            <DialogDescription>
              Completa la información del producto. Las categorías y proveedores se gestionan en{" "}
              <Link href="/dashboard/categorias-proveedores" className="text-primary hover:underline">
                Gestión Comercial
              </Link>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddProduct}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre del Producto *</Label>
                  <Input
                    id="nombre"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    placeholder="Ej: Escoba Industrial"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="categoria">Categoría *</Label>
                  <Select value={formCategoria} onValueChange={setFormCategoria} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categoriasDisponibles.map((cat) => (
                        <SelectItem key={cat.id} value={cat.nombre}>
                          {cat.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="proveedor">Proveedor *</Label>
                  <Select value={formProveedor} onValueChange={setFormProveedor} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      {proveedoresDisponibles.map((prov) => (
                        <SelectItem key={prov.id} value={prov.nombre}>
                          {prov.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="stock">Stock Inicial *</Label>
                  <Input
                    id="stock"
                    type="number"
                    min="0"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    placeholder="0"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="precio">Precio Unitario *</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                  <Input
                    id="precio"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formPrecio}
                    onChange={(e) => setFormPrecio(e.target.value)}
                    className="pl-8"
                    placeholder="0.00"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="descripcion">Descripción</Label>
                <Textarea
                  id="descripcion"
                  value={formDescripcion}
                  onChange={(e) => setFormDescripcion(e.target.value)}
                  placeholder="Descripción del producto..."
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label>Imagen del Producto</Label>
                <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    id="image-upload"
                  />
                  <label htmlFor="image-upload" className="cursor-pointer">
                    {images.length > 0 ? (
                      <div className="relative inline-block">
                        <img
                          src={images[0] || "/placeholder.svg"}
                          alt="Preview"
                          className="w-32 h-32 object-cover rounded-lg mx-auto"
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="destructive"
                          className="absolute -top-2 -right-2 h-6 w-6"
                          onClick={(e) => {
                            e.preventDefault()
                            removeImage(0)
                          }}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <Upload className="h-10 w-10 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          Haz clic o arrastra una imagen
                        </p>
                        <p className="text-xs text-muted-foreground">
                          PNG, JPG hasta 5MB
                        </p>
                      </div>
                    )}
                  </label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => setAddDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!formNombre || !formCategoria || !formStock || !formPrecio || !formProveedor}>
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
            <DialogDescription>
              Modifica la información del producto.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditProduct}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-nombre">Nombre del Producto *</Label>
                  <Input
                    id="edit-nombre"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-categoria">Categoría *</Label>
                  <Select value={formCategoria} onValueChange={setFormCategoria} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categoriasDisponibles.map((cat) => (
                        <SelectItem key={cat.id} value={cat.nombre}>
                          {cat.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-proveedor">Proveedor *</Label>
                  <Select value={formProveedor} onValueChange={setFormProveedor} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      {proveedoresDisponibles.map((prov) => (
                        <SelectItem key={prov.id} value={prov.nombre}>
                          {prov.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-stock">Stock *</Label>
                  <Input
                    id="edit-stock"
                    type="number"
                    min="0"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-precio">Precio Unitario *</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                  <Input
                    id="edit-precio"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formPrecio}
                    onChange={(e) => setFormPrecio(e.target.value)}
                    className="pl-8"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-descripcion">Descripción</Label>
                <Textarea
                  id="edit-descripcion"
                  value={formDescripcion}
                  onChange={(e) => setFormDescripcion(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label>Imagen del Producto</Label>
                <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    id="edit-image-upload"
                  />
                  <label htmlFor="edit-image-upload" className="cursor-pointer">
                    {images.length > 0 ? (
                      <div className="relative inline-block">
                        <img
                          src={images[0] || "/placeholder.svg"}
                          alt="Preview"
                          className="w-32 h-32 object-cover rounded-lg mx-auto"
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="destructive"
                          className="absolute -top-2 -right-2 h-6 w-6"
                          onClick={(e) => {
                            e.preventDefault()
                            removeImage(0)
                          }}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <ImageIcon className="h-10 w-10 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          Haz clic para cambiar imagen
                        </p>
                      </div>
                    )}
                  </label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => setEditDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">
                Guardar Cambios
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Product Image Modal */}
      <Dialog open={imageModalOpen} onOpenChange={setImageModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedProduct?.nombre}</DialogTitle>
            <DialogDescription>{selectedProduct?.id}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="aspect-square rounded-lg overflow-hidden bg-muted">
              <img
                src={selectedProduct?.imagen || "/placeholder.svg"}
                alt={selectedProduct?.nombre}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Categoría</p>
                <p className="font-medium">{selectedProduct?.categoria}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Proveedor</p>
                <p className="font-medium">{selectedProduct?.proveedor}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Stock</p>
                <p className="font-medium">{selectedProduct?.stock} unidades</p>
              </div>
              <div>
                <p className="text-muted-foreground">Precio</p>
                <p className="font-medium">${selectedProduct?.precio.toLocaleString("es-CO")}</p>
              </div>
            </div>
            <div>
              <p className="text-muted-foreground text-sm">Descripción</p>
              <p className="text-sm">{selectedProduct?.descripcion || "Sin descripción"}</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Producto</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar <strong>{selectedProduct?.nombre}</strong>? 
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
