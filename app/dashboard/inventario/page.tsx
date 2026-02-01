"use client"

import { Separator } from "@/components/ui/separator"

import React, { useState, useCallback, useEffect } from "react"
import Link from "next/link"
import { collection, addDoc, updateDoc, deleteDoc, doc, getDocs, onSnapshot, Timestamp, getDoc } from "firebase/firestore"
import { db, getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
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
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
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
  ChevronLeft,
  ChevronRight,
  Loader2,
  TrendingUp,
  Package,
} from "lucide-react"

interface Producto {
  id: string
  codigo: string
  nombre: string
  descripcion: string
  categoriaId: string
  categoria: string
  proveedorId: string
  proveedor: string
  stock: number
  precioCompra: number
  precioVenta: number
  porcentaje: number
  estado: "disponible" | "bajo" | "agotado"
  imagen: string
  createdAt: any
}

interface Categoria {
  id: string
  codigo: string
  nombre: string
  productosCount?: number
}

interface Proveedor {
  id: string
  codigo: string
  nombre: string
  empresa: string
}

interface StockConfig {
  stockBajo: number
  stockMedio: number
}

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

export default function InventarioPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  
  const [productos, setProductos] = useState<Producto[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [stockConfig, setStockConfig] = useState<StockConfig>({ stockBajo: 10, stockMedio: 50 })
  const [loading, setLoading] = useState(true)
  
  const [searchTerm, setSearchTerm] = useState("")
  const [filterCategoria, setFilterCategoria] = useState("all")
  const [filterProveedor, setFilterProveedor] = useState("all")
  const [filterEstado, setFilterEstado] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10
  
  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)
  const [imageModalOpen, setImageModalOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Producto | null>(null)
  const [images, setImages] = useState<string[]>([])
  
  // Form fields
  const [formCodigo, setFormCodigo] = useState("")
  const [formNombre, setFormNombre] = useState("")
  const [formDescripcion, setFormDescripcion] = useState("")
  const [formCategoriaId, setFormCategoriaId] = useState("default")
  const [formProveedorId, setFormProveedorId] = useState("default")
  const [formStock, setFormStock] = useState("")
  const [formPrecioCompra, setFormPrecioCompra] = useState("")
  const [formPrecioVenta, setFormPrecioVenta] = useState("")
  const [formPorcentaje, setFormPorcentaje] = useState("")

  // Load stock configuration
  useEffect(() => {
    if (!db) return
    const loadStockConfig = async () => {
      try {
        const docRef = doc(getDb(), "configuracion", "inventario")
        const docSnap = await getDoc(docRef)
        if (docSnap.exists()) {
          setStockConfig(docSnap.data() as StockConfig)
        }
      } catch (error) {
        console.error("Error loading stock config:", error)
      }
    }
    loadStockConfig()
  }, [])

  // Load productos from Firestore
  useEffect(() => {
    if (!db) return
    const unsubscribe = onSnapshot(collection(db, "productos"), (snapshot) => {
      const productosData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Producto[]
      setProductos(productosData)
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  // Load categorias from Firestore
  useEffect(() => {
    if (!db) return
    const unsubscribe = onSnapshot(collection(db, "categorias"), (snapshot) => {
      const categoriasData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Categoria[]
      setCategorias(categoriasData)
    })
    return () => unsubscribe()
  }, [])

  // Load proveedores from Firestore
  useEffect(() => {
    if (!db) return
    const unsubscribe = onSnapshot(collection(db, "proveedores"), (snapshot) => {
      const proveedoresData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Proveedor[]
      setProveedores(proveedoresData)
    })
    return () => unsubscribe()
  }, [])

  const getEstadoBadge = (estado: string, stock: number) => {
    if (estado === "agotado" || stock === 0) {
      return (
        <Badge className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-500/20 font-medium">
          Agotado
        </Badge>
      )
    }
    if (estado === "bajo" || stock < stockConfig.stockBajo) {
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

  const totalValue = productos.reduce((sum, p) => sum + p.precioVenta * p.stock, 0)
  const disponibles = productos.filter((p) => p.stock > stockConfig.stockBajo).length
  const stockBajo = productos.filter((p) => p.stock > 0 && p.stock <= stockConfig.stockBajo).length
  const agotados = productos.filter((p) => p.stock === 0).length
  
  // New calculations for profit
  const totalCostValue = productos.reduce((sum, p) => sum + p.precioCompra * p.stock, 0)
  const totalSaleValue = productos.reduce((sum, p) => sum + p.precioVenta * p.stock, 0)
  const totalProfit = totalSaleValue - totalCostValue
  const profitPercentage = totalCostValue > 0 ? ((totalProfit / totalCostValue) * 100) : 0

  const filteredProducts = productos.filter((p) => {
    const matchesSearch = 
      p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.codigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.categoria.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesCategoria = filterCategoria === "all" || p.categoriaId === filterCategoria
    const matchesProveedor = filterProveedor === "all" || p.proveedorId === filterProveedor
    const matchesEstado = filterEstado === "all" || p.estado === filterEstado
    
    return matchesSearch && matchesCategoria && matchesProveedor && matchesEstado
  })

  // Pagination logic
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedProducts = filteredProducts.slice(startIndex, endIndex)

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, filterCategoria, filterProveedor, filterEstado])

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

  const resetProductForm = useCallback(() => {
    setFormCodigo("")
    setFormNombre("")
    setFormDescripcion("")
    setFormCategoriaId("default")
    setFormProveedorId("default")
    setFormStock("")
    setFormPrecioCompra("")
    setFormPrecioVenta("")
    setFormPorcentaje("")
    setImages([])
  }, [])

  const handlePorcentajeChange = useCallback((porcentaje: string) => {
    setFormPorcentaje(porcentaje)
    const porcentajeNum = Number.parseFloat(porcentaje)
    const precioCompraNum = Number.parseFloat(formPrecioCompra)
    if (!isNaN(porcentajeNum) && !isNaN(precioCompraNum) && precioCompraNum > 0) {
      const precioVenta = precioCompraNum * (1 + porcentajeNum / 100)
      setFormPrecioVenta(precioVenta.toFixed(2))
    }
  }, [formPrecioCompra])

  const handlePrecioCompraChange = useCallback((precioCompra: string) => {
    setFormPrecioCompra(precioCompra)
    const precioCompraNum = Number.parseFloat(precioCompra)
    const porcentajeNum = Number.parseFloat(formPorcentaje)
    if (!isNaN(precioCompraNum) && !isNaN(porcentajeNum) && precioCompraNum > 0) {
      const precioVenta = precioCompraNum * (1 + porcentajeNum / 100)
      setFormPrecioVenta(precioVenta.toFixed(2))
    }
  }, [formPorcentaje])

  const handleAddProduct = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formCodigo || !formNombre || !formCategoriaId) {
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
    
    try {
      const stock = Number.parseInt(formStock) || 0
      const categoria = categorias.find(c => c.id === formCategoriaId)
      const proveedor = proveedores.find(p => p.id === formProveedorId)
      
      await addDoc(collection(db, "productos"), {
        codigo: formCodigo,
        nombre: formNombre,
        descripcion: formDescripcion,
        categoriaId: formCategoriaId,
        categoria: categoria?.nombre || "",
        proveedorId: formProveedorId || "sin-proveedor",
        proveedor: proveedor?.empresa || "Sin proveedor",
        stock: stock,
        precioCompra: Number.parseFloat(formPrecioCompra) || 0,
        precioVenta: Number.parseFloat(formPrecioVenta) || 0,
        porcentaje: Number.parseFloat(formPorcentaje) || 0,
        estado: stock === 0 ? "agotado" : stock < stockConfig.stockBajo ? "bajo" : "disponible",
        imagen: images[0] || "",
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })

      // Update category product count
      if (formCategoriaId && categoria) {
        const catRef = doc(getDb(), "categorias", formCategoriaId)
        const currentCount = categoria.productosCount || 0
        await updateDoc(catRef, {
          productosCount: currentCount + 1
        })
      }
      
      toast({
        title: "Éxito",
        description: "Producto agregado correctamente"
      })
      
      setAddDialogOpen(false)
      resetProductForm()
    } catch (error) {
      console.error("Error adding product:", error)
      toast({
        title: "Error",
        description: "No se pudo agregar el producto",
        variant: "destructive"
      })
    }
  }, [formCodigo, formNombre, formDescripcion, formCategoriaId, formProveedorId, formStock, formPrecioCompra, formPrecioVenta, formPorcentaje, images, categorias, proveedores, stockConfig, user, toast, resetProductForm])

  const handleEditProduct = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct) return
    
    if (!formCodigo || !formNombre || !formCategoriaId) {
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
    
    try {
      const stock = Number.parseInt(formStock) || 0
      const categoria = categorias.find(c => c.id === formCategoriaId)
      const proveedor = proveedores.find(p => p.id === formProveedorId)
      const oldCategoriaId = selectedProduct.categoriaId
      
      await updateDoc(doc(getDb(), "productos", selectedProduct.id), {
        codigo: formCodigo,
        nombre: formNombre,
        descripcion: formDescripcion,
        categoriaId: formCategoriaId,
        categoria: categoria?.nombre || "",
        proveedorId: formProveedorId || "sin-proveedor",
        proveedor: proveedor?.empresa || "Sin proveedor",
        stock: stock,
        precioCompra: Number.parseFloat(formPrecioCompra) || 0,
        precioVenta: Number.parseFloat(formPrecioVenta) || 0,
        porcentaje: Number.parseFloat(formPorcentaje) || 0,
        estado: stock === 0 ? "agotado" : stock < stockConfig.stockBajo ? "bajo" : "disponible",
        imagen: images[0] || "",
        updatedAt: Timestamp.now(),
        updatedBy: user?.id
      })

      // Update category counts if category changed
      if (oldCategoriaId !== formCategoriaId) {
        // Decrease old category count
        if (oldCategoriaId) {
          const oldCat = categorias.find(c => c.id === oldCategoriaId)
          if (oldCat) {
            const oldCatRef = doc(getDb(), "categorias", oldCategoriaId)
            const oldCount = oldCat.productosCount || 0
            await updateDoc(oldCatRef, {
              productosCount: Math.max(0, oldCount - 1)
            })
          }
        }
        // Increase new category count
        if (formCategoriaId && categoria) {
          const newCatRef = doc(getDb(), "categorias", formCategoriaId)
          const newCount = categoria.productosCount || 0
          await updateDoc(newCatRef, {
            productosCount: newCount + 1
          })
        }
      }
      
      toast({
        title: "Éxito",
        description: "Producto actualizado correctamente"
      })
      
      setEditDialogOpen(false)
      setSelectedProduct(null)
      resetProductForm()
    } catch (error) {
      console.error("Error updating product:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el producto",
        variant: "destructive"
      })
    }
  }, [selectedProduct, formCodigo, formNombre, formDescripcion, formCategoriaId, formProveedorId, formStock, formPrecioCompra, formPrecioVenta, images, categorias, proveedores, stockConfig, user, toast, resetProductForm])

  const openEditDialog = useCallback((producto: Producto) => {
    setSelectedProduct(producto)
    setFormCodigo(producto.codigo)
    setFormNombre(producto.nombre)
    setFormDescripcion(producto.descripcion)
    setFormCategoriaId(producto.categoriaId)
    setFormProveedorId(producto.proveedorId === "sin-proveedor" ? "" : producto.proveedorId)
    setFormStock(producto.stock.toString())
    setFormPrecioCompra(producto.precioCompra.toString())
    setFormPrecioVenta(producto.precioVenta.toString())
    setImages(producto.imagen ? [producto.imagen] : [])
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

  const handleDelete = useCallback(async () => {
    if (!selectedProduct) return
    
    if (!db) {
      toast({
        title: "Error",
        description: "Error de conexión con la base de datos",
        variant: "destructive"
      })
      return
    }
    
    try {
      await deleteDoc(doc(getDb(), "productos", selectedProduct.id))

      // Decrease category product count
      if (selectedProduct.categoriaId) {
        const categoria = categorias.find(c => c.id === selectedProduct.categoriaId)
        if (categoria) {
          const catRef = doc(getDb(), "categorias", selectedProduct.categoriaId)
          const currentCount = categoria.productosCount || 0
          await updateDoc(catRef, {
            productosCount: Math.max(0, currentCount - 1)
          })
        }
      }

      toast({
        title: "Éxito",
        description: "Producto eliminado correctamente"
      })
      setDeleteDialogOpen(false)
      setSelectedProduct(null)
    } catch (error) {
      console.error("Error deleting product:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar el producto",
        variant: "destructive"
      })
    }
  }, [selectedProduct, categorias, toast])

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 text-primary animate-spin" />
          <p className="text-muted-foreground">Cargando inventario...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Gestión de Inventario</h1>
          <p className="text-muted-foreground text-pretty">Controla tu stock, productos y niveles de inventario.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/proveedores-categorias">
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
<div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
  <Card className="bg-card border-border shadow-sm card-hover animate-slide-up">
    <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
      <CardTitle className="text-xs font-medium text-muted-foreground">Utilidad del Inventario</CardTitle>
      <TrendingUp className="h-4 w-4 text-emerald-500" />
    </CardHeader>
    <CardContent className="pb-2">
      <div className="space-y-1">
        <div className="text-xl font-bold text-emerald-600">
          {formatCurrency(totalProfit)}
        </div>
        <p className="text-xs text-muted-foreground">
          {profitPercentage.toFixed(1)}% de ganancia
        </p>
      </div>
    </CardContent>
  </Card>

  <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-100">
    <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
      <CardTitle className="text-xs font-medium text-muted-foreground">Valor de Inventario</CardTitle>
      <DollarSign className="h-4 w-4 text-blue-500" />
    </CardHeader>
    <CardContent className="pb-2">
      <div className="space-y-1">
        <div>
          <p className="text-xs text-muted-foreground">Costo</p>
          <div className="text-sm font-bold text-foreground">
            {formatCurrency(totalCostValue)}
          </div>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Venta</p>
          <div className="text-sm font-bold text-emerald-600">
            {formatCurrency(totalSaleValue)}
          </div>
        </div>
      </div>
    </CardContent>
  </Card>

  <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-200">
    <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
      <CardTitle className="text-xs font-medium text-muted-foreground">Disponibles</CardTitle>
      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
    </CardHeader>
    <CardContent className="pb-2">
      <div className="space-y-1">
        <div className="text-xl font-bold text-foreground">{disponibles}</div>
        <p className="text-xs text-muted-foreground">
          {productos.length > 0 ? Math.round((disponibles / productos.length) * 100) : 0}% del inventario
        </p>
      </div>
    </CardContent>
  </Card>

  <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-300">
    <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
      <CardTitle className="text-xs font-medium text-muted-foreground">Stock Bajo</CardTitle>
      <AlertTriangle className="h-4 w-4 text-amber-500" />
    </CardHeader>
    <CardContent className="pb-2">
      <div className="space-y-1">
        <div className="text-xl font-bold text-foreground">{stockBajo}</div>
        <p className="text-xs text-muted-foreground">Requieren reabastecimiento</p>
      </div>
    </CardContent>
  </Card>

  <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-400">
    <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
      <CardTitle className="text-xs font-medium text-muted-foreground">Agotados</CardTitle>
      <XCircle className="h-4 w-4 text-red-500" />
    </CardHeader>
    <CardContent className="pb-2">
      <div className="space-y-1">
        <div className="text-xl font-bold text-foreground">{agotados}</div>
        <p className="text-xs text-muted-foreground">Pedido urgente</p>
      </div>
    </CardContent>
  </Card>

  <Card className="bg-card border-border shadow-sm card-hover animate-slide-up delay-500">
    <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
      <CardTitle className="text-xs font-medium text-muted-foreground">Total Productos</CardTitle>
      <Package className="h-4 w-4 text-blue-500" />
    </CardHeader>
    <CardContent className="pb-2">
      <div className="space-y-1">
        <div className="text-xl font-bold text-foreground">{productos.length}</div>
        <p className="text-xs text-muted-foreground">En inventario</p>
      </div>
    </CardContent>
  </Card>
</div>

      {/* Filters */}
      <Card className="bg-card border-border shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Buscar por nombre, código o categoría..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 bg-background"
                />
              </div>
            </div>
            <Select value={filterCategoria} onValueChange={setFilterCategoria}>
              <SelectTrigger className="w-full md:w-[200px] bg-background">
                <SelectValue placeholder="Todas las categorías" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las categorías</SelectItem>
                {categorias.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterProveedor} onValueChange={setFilterProveedor}>
              <SelectTrigger className="w-full md:w-[200px] bg-background">
                <SelectValue placeholder="Todos los proveedores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los proveedores</SelectItem>
                <SelectItem value="sin-proveedor">Sin proveedor</SelectItem>
                {proveedores.map((prov) => (
                  <SelectItem key={prov.id} value={prov.id}>
                    {prov.empresa}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterEstado} onValueChange={setFilterEstado}>
              <SelectTrigger className="w-full md:w-[180px] bg-background">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="disponible">Disponibles</SelectItem>
                <SelectItem value="bajo">Stock Bajo</SelectItem>
                <SelectItem value="agotado">Agotados</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Products Table - Improved Design */}
      <Card className="bg-card border-border shadow-sm animate-slide-up delay-200">
        <CardHeader className="pb-3 border-b border-border">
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
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="font-semibold w-[120px]">Código</TableHead>
                  <TableHead className="font-semibold min-w-[300px]">Producto</TableHead>
                  <TableHead className="font-semibold w-[140px]">Categoría / Proveedor</TableHead>
                  <TableHead className="font-semibold text-center w-[100px]">Stock</TableHead>
                  <TableHead className="font-semibold text-right w-[180px]">Precios</TableHead>
                  <TableHead className="font-semibold text-center w-[100px]">Estado</TableHead>
                  <TableHead className="font-semibold text-center w-[80px]">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-12">
                      <div className="flex flex-col items-center gap-2">
                        <ImageIcon className="h-12 w-12 text-muted-foreground/50" />
                        <p className="text-sm">No se encontraron productos</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedProducts.map((producto) => (
                    <TableRow 
                      key={producto.id} 
                      className={`transition-colors ${
                        producto.stock === 0 
                          ? 'bg-red-50 dark:bg-red-950/20 hover:bg-red-100 dark:hover:bg-red-950/30 border-l-4 border-l-red-500' 
                          : producto.stock <= stockConfig.stockBajo 
                          ? 'bg-amber-50 dark:bg-amber-950/20 hover:bg-amber-100 dark:hover:bg-amber-950/30 border-l-4 border-l-amber-500' 
                          : 'hover:bg-muted/40'
                      }`}
                    >
                      <TableCell className="font-mono text-sm font-medium">
                        {producto.codigo}
                      </TableCell>
                      
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div 
                            className="relative w-14 h-14 rounded-lg overflow-hidden bg-muted border border-border cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
                            onClick={() => openImageModal(producto)}
                          >
                            <img
                              src={producto.imagen || "/placeholder.svg"}
                              alt={producto.nombre}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 max-w-[250px]">
                            <p className="font-semibold text-foreground truncate">{producto.nombre}</p>
                            <p className="text-xs text-muted-foreground line-clamp-2 whitespace-normal break-words">{producto.descripcion || "Sin descripción"}</p>
                          </div>
                        </div>
                      </TableCell>
                      
                      <TableCell>
                        <div className="space-y-1">
                          <Badge variant="outline" className="text-xs font-normal">
                            {producto.categoria}
                          </Badge>
                          <p className="text-xs text-muted-foreground truncate max-w-[130px]">
                            {producto.proveedor}
                          </p>
                        </div>
                      </TableCell>
                      
                      <TableCell className="text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span className="text-lg font-bold">{producto.stock}</span>
                          <span className="text-xs text-muted-foreground">unidades</span>
                        </div>
                      </TableCell>
                      
                      <TableCell>
                        <div className="space-y-1 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-xs text-muted-foreground">Compra:</span>
                            <span className="text-sm font-medium">{formatCurrency(producto.precioCompra)}</span>
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-xs text-muted-foreground">Venta:</span>
                            <span className="text-sm font-semibold text-emerald-600">{formatCurrency(producto.precioVenta)}</span>
                          </div>
                          <Badge variant="secondary" className="text-xs">
                            +{formatCurrency(producto.precioVenta - producto.precioCompra)} utilidad
                          </Badge>
                        </div>
                      </TableCell>
                      
                      <TableCell className="text-center">
                        {getEstadoBadge(producto.estado, producto.stock)}
                      </TableCell>
                      
                      <TableCell className="text-center">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-9 w-9 hover:bg-muted">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-[160px]">
                            <DropdownMenuItem onClick={() => {
                              setSelectedProduct(producto)
                              setDetailDialogOpen(true)
                            }}>
                              <Eye className="mr-2 h-4 w-4" />
                              Ver Detalle
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => openEditDialog(producto)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => openDeleteDialog(producto)}
                              className="text-destructive focus:text-destructive"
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
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-4 border-t border-border">
              <div className="text-sm text-muted-foreground">
                Mostrando {startIndex + 1} - {Math.min(endIndex, filteredProducts.length)} de {filteredProducts.length} productos
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="bg-transparent"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Anterior
                </Button>
                <div className="flex gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <Button
                      key={page}
                      variant={currentPage === page ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCurrentPage(page)}
                      className={currentPage === page ? "" : "bg-transparent"}
                    >
                      {page}
                    </Button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="bg-transparent"
                >
                  Siguiente
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Product Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Agregar Producto</DialogTitle>
            <DialogDescription>Registra un nuevo producto en el inventario</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddProduct}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="codigo">Código *</Label>
                  <Input
                    id="codigo"
                    value={formCodigo}
                    onChange={(e) => setFormCodigo(e.target.value)}
                    placeholder="Ej: PRD-001"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre del Producto *</Label>
                  <Input
                    id="nombre"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    placeholder="Ej: Escoba DB Plus"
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
                  placeholder="Descripción del producto"
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="categoria">Categoría *</Label>
                  <Select value={formCategoriaId} onValueChange={setFormCategoriaId} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categorias.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="proveedor">Proveedor</Label>
                  <Select value={formProveedorId} onValueChange={setFormProveedorId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Sin proveedor</SelectItem>
                      {proveedores.map((prov) => (
                        <SelectItem key={prov.id} value={prov.id}>
                          {prov.empresa}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="stock">Stock</Label>
                  <Input
                    id="stock"
                    type="number"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    placeholder="0"
                    min="0"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="precioCompra">Precio de Compra</Label>
                  <Input
                    id="precioCompra"
                    type="number"
                    value={formPrecioCompra}
                    onChange={(e) => handlePrecioCompraChange(e.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="precioVenta">Precio de Venta</Label>
                <Input
                  id="precioVenta"
                  type="number"
                  value={formPrecioVenta}
                  onChange={(e) => setFormPrecioVenta(e.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                />
              </div>

              <div className="space-y-2">
                <Label>Imagen del Producto</Label>
                <div className="flex items-center gap-4">
                  {images.length > 0 && (
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-muted">
                      <img
                        src={images[0] || "/placeholder.svg"}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(0)}
                        className="absolute top-1 right-1 p-1 rounded-full bg-destructive text-destructive-foreground"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      id="image-upload"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="bg-transparent"
                      onClick={() => document.getElementById("image-upload")?.click()}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Subir Imagen
                    </Button>
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => setAddDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Agregar Producto</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Product Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Producto</DialogTitle>
            <DialogDescription>Modifica la información del producto</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditProduct}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-codigo">Código *</Label>
                  <Input
                    id="edit-codigo"
                    value={formCodigo}
                    onChange={(e) => setFormCodigo(e.target.value)}
                    placeholder="Ej: PRD-001"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-nombre">Nombre del Producto *</Label>
                  <Input
                    id="edit-nombre"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    placeholder="Ej: Escoba DB Plus"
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
                  placeholder="Descripción del producto"
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-categoria">Categoría *</Label>
                  <Select value={formCategoriaId} onValueChange={setFormCategoriaId} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categorias.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-proveedor">Proveedor</Label>
                  <Select value={formProveedorId} onValueChange={setFormProveedorId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Sin proveedor</SelectItem>
                      {proveedores.map((prov) => (
                        <SelectItem key={prov.id} value={prov.id}>
                          {prov.empresa}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-stock">Stock</Label>
                  <Input
                    id="edit-stock"
                    type="number"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    placeholder="0"
                    min="0"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-precioCompra">Precio de Compra</Label>
                  <Input
                    id="edit-precioCompra"
                    type="number"
                    value={formPrecioCompra}
                    onChange={(e) => handlePrecioCompraChange(e.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-precioVenta">Precio de Venta</Label>
                <Input
                  id="edit-precioVenta"
                  type="number"
                  value={formPrecioVenta}
                  onChange={(e) => setFormPrecioVenta(e.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                />
              </div>

              <div className="space-y-2">
                <Label>Imagen del Producto</Label>
                <div className="flex items-center gap-4">
                  {images.length > 0 && (
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-muted">
                      <img
                        src={images[0] || "/placeholder.svg"}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(0)}
                        className="absolute top-1 right-1 p-1 rounded-full bg-destructive text-destructive-foreground"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      id="edit-image-upload"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="bg-transparent"
                      onClick={() => document.getElementById("edit-image-upload")?.click()}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Cambiar Imagen
                    </Button>
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => setEditDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Image Modal */}
      <Dialog open={imageModalOpen} onOpenChange={setImageModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedProduct?.nombre}</DialogTitle>
          </DialogHeader>
          <div className="relative w-full h-[500px] bg-muted rounded-lg overflow-hidden">
            <img
              src={selectedProduct?.imagen || "/placeholder.svg"}
              alt={selectedProduct?.nombre}
              className="w-full h-full object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Eliminación</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar el producto "{selectedProduct?.nombre}"?
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Product Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">Detalle del Producto</DialogTitle>
            <DialogDescription>
              Información completa del producto
            </DialogDescription>
          </DialogHeader>
          {selectedProduct && (
            <div className="space-y-6">
              {/* Product Image */}
              {selectedProduct.imagen && (
                <div className="relative w-full h-64 rounded-lg overflow-hidden bg-muted border border-border">
                  <img
                    src={selectedProduct.imagen || "/placeholder.svg"}
                    alt={selectedProduct.nombre}
                    className="w-full h-full object-contain cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => openImageModal(selectedProduct)}
                  />
                </div>
              )}

              {/* Product Info Grid */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Código</Label>
                    <p className="text-lg font-mono font-medium mt-1">{selectedProduct.codigo}</p>
                  </div>
                  
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Nombre</Label>
                    <p className="text-lg font-semibold mt-1">{selectedProduct.nombre}</p>
                  </div>
                  
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Descripción</Label>
                    <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">
                      {selectedProduct.descripcion || "Sin descripción"}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Categoría</Label>
                    <div className="mt-1">
                      <Badge variant="outline" className="text-sm">
                        {selectedProduct.categoria}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Proveedor</Label>
                    <p className="text-sm text-foreground mt-1">{selectedProduct.proveedor}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Stock Disponible</Label>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-3xl font-bold">{selectedProduct.stock}</span>
                      <span className="text-sm text-muted-foreground">unidades</span>
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Precio de Compra</Label>
                    <p className="text-lg font-semibold mt-1">{formatCurrency(selectedProduct.precioCompra)}</p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Precio de Venta</Label>
                    <p className="text-lg font-semibold text-emerald-600 mt-1">
                      {formatCurrency(selectedProduct.precioVenta)}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Utilidad por Unidad</Label>
                    <p className="text-lg font-semibold text-emerald-600 mt-1">
                      {formatCurrency(selectedProduct.precioVenta - selectedProduct.precioCompra)}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Utilidad Total</Label>
                    <p className="text-xl font-bold text-emerald-600 mt-1">
                      {formatCurrency((selectedProduct.precioVenta - selectedProduct.precioCompra) * selectedProduct.stock)}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Estado</Label>
                    <div className="mt-1">
                      {getEstadoBadge(selectedProduct.estado, selectedProduct.stock)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Value Summary Card */}
              <Card className="bg-muted/50 border-border">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold">Resumen de Valores</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Valor de Compra (Inventario)</span>
                    <span className="text-sm font-semibold">
                      {formatCurrency(selectedProduct.precioCompra * selectedProduct.stock)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Valor de Venta (Inventario)</span>
                    <span className="text-sm font-semibold text-emerald-600">
                      {formatCurrency(selectedProduct.precioVenta * selectedProduct.stock)}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold">Ganancia Potencial</span>
                    <span className="text-base font-bold text-emerald-600">
                      {formatCurrency((selectedProduct.precioVenta - selectedProduct.precioCompra) * selectedProduct.stock)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailDialogOpen(false)} className="bg-transparent">
              Cerrar
            </Button>
            <Button onClick={() => {
              setDetailDialogOpen(false)
              openEditDialog(selectedProduct!)
            }}>
              <Edit className="mr-2 h-4 w-4" />
              Editar Producto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
