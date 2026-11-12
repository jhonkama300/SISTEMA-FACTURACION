"use client"

import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ProtectedRoute } from "@/components/protected-route"

import { useRealtimeData } from "@/hooks/use-realtime-data"

import React, { useState, useCallback, useEffect } from "react"
import Link from "next/link"
import { getInsforge, uploadToStorage, deleteFromStorage, selectAll } from "@/lib/insforge"
import { AuthedImage } from "@/components/authed-image"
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
  FolderTree,
  MoreVertical,
} from "lucide-react"

interface Producto {
  id: string
  codigo: string
  codigo_barras?: string
  nombre: string
  descripcion: string
  categoria_id: string
  categoria: string
  proveedor_id: string
  proveedor: string
  stock: number
  precio_compra: number
  precio_venta: number
  precio_venta_opcion1?: number | null
  precio_venta_opcion2?: number | null
  precio_venta_opcion3?: number | null
  precio_venta_opcion4?: number | null
  porcentaje_comision?: number
  porcentaje: number
  estado: "disponible" | "bajo" | "agotado"
  imagen: string
  created_at: any
}

interface Categoria {
  id: string
  nombre: string
  descripcion: string
  color: string
  productosCount?: number
}

interface Proveedor {
  id: string
  nombre: string
  empresa: string
  nit: string
  telefono: string
  email: string
  direccion: string
  contacto: string
}

interface StockConfig {
  stockBajo: number
  stockMedio: number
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

function computeEan13CheckDigit(digits12: string): string {
  const base = String(digits12 || "").replace(/\D/g, "").slice(0, 12)
  if (base.length !== 12) return "0"
  let sum = 0
  for (let i = 0; i < 12; i++) {
    const n = Number(base[i])
    sum += i % 2 === 0 ? n : n * 3
  }
  const check = (10 - (sum % 10)) % 10
  return String(check)
}

function generateEan13(): string {
  const digits12 = Array.from({ length: 12 }, () => String(Math.floor(Math.random() * 10))).join("")
  return `${digits12}${computeEan13CheckDigit(digits12)}`
}

export default function InventarioPage() {
  const { user, can } = useAuth()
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
  const [activeTab, setActiveTab] = useState("productos")

  // Categorías states
  const [addCategoriaOpen, setAddCategoriaOpen] = useState(false)
  const [editCategoriaOpen, setEditCategoriaOpen] = useState(false)
  const [deleteCategoriaOpen, setDeleteCategoriaOpen] = useState(false)
  const [selectedCategoria, setSelectedCategoria] = useState<Categoria | null>(null)
  const [catNombre, setCatNombre] = useState("")
  const [catDescripcion, setCatDescripcion] = useState("")
  const [catColor, setCatColor] = useState("blue")

  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)
  const [imageModalOpen, setImageModalOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Producto | null>(null)
  const [images, setImages] = useState<string[]>([])
  const [imageUrl, setImageUrl] = useState<string>("")
  const [originalImageUrl, setOriginalImageUrl] = useState<string>("")
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)
  
  // Confirmation dialogs
  const [showProductCreateConfirm, setShowProductCreateConfirm] = useState(false)
  const [showProductEditConfirm, setShowProductEditConfirm] = useState(false)
  const [showCatCreateConfirm, setShowCatCreateConfirm] = useState(false)
  const [showCatEditConfirm, setShowCatEditConfirm] = useState(false)

  // Form fields
  const [formCodigo, setFormCodigo] = useState("")
  const [formCodigoBarras, setFormCodigoBarras] = useState("")
  const [formNombre, setFormNombre] = useState("")
  const [formDescripcion, setFormDescripcion] = useState("")
  const [formCategoriaId, setFormCategoriaId] = useState("default")
  const [formProveedorId, setFormProveedorId] = useState("default")
  const [formStock, setFormStock] = useState("")
  const [formPrecioCompra, setFormPrecioCompra] = useState("")
  const [formPrecioVenta, setFormPrecioVenta] = useState("")
  const [formPrecioVentaOpcion1, setFormPrecioVentaOpcion1] = useState("")
  const [formPrecioVentaOpcion2, setFormPrecioVentaOpcion2] = useState("")
  const [formPrecioVentaOpcion3, setFormPrecioVentaOpcion3] = useState("")
  const [formPrecioVentaOpcion4, setFormPrecioVentaOpcion4] = useState("")
const [formPorcentajeComision, setFormPorcentajeComision] = useState("")

  const handleGenerateBarcode = useCallback(() => {
    const existing = new Set(
      (productos || [])
        .map((p) => (p.codigo_barras || "").trim())
        .filter(Boolean)
    )

    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = generateEan13()
      if (!existing.has(candidate)) {
        setFormCodigoBarras(candidate)
        return
      }
    }

    setFormCodigoBarras(generateEan13())
  }, [productos])

  const loadData = useCallback(async () => {
    try {
      const insforge = getInsforge()

      const [productosData, categoriasData, proveedoresData, configResult] = await Promise.all([
        selectAll("productos", { order: { column: "nombre", ascending: true } }),
        selectAll("categorias", { order: { column: "nombre", ascending: true } }),
        selectAll("proveedores", { order: { column: "empresa", ascending: true } }),
        insforge.database.from("configuracion").select(),
      ])
      const configData = configResult.data || []

      // Load stock config from configuracion table
      let loadedStockBajo = 10
      let loadedStockMedio = 50
      if (configData && configData.length > 0) {
        const config = configData[0] as any
        loadedStockBajo = config.stock_bajo ?? config.stockBajo ?? 10
        loadedStockMedio = config.stock_medio ?? config.stockMedio ?? 50
      }
      setStockConfig({ stockBajo: loadedStockBajo, stockMedio: loadedStockMedio })

      // Build lookup maps
      const catMap = new Map((categoriasData || []).map((c: any) => [c.id, c.nombre || ""]))
      const provMap = new Map((proveedoresData || []).map((p: any) => [p.id, p.empresa || p.nombre || ""]))

      // Map productos with derived fields using loaded config
      const mappedProductos: Producto[] = (productosData || []).map((p: any) => {
        const stock = Number(p.stock || 0)
        const precioCompra = Number(p.precio_compra || 0)
        const precioVenta = Number(p.precio_venta || 0)
        const precioVentaOpcion1 =
          p.precio_venta_opcion1 === null || p.precio_venta_opcion1 === undefined ? null : Number(p.precio_venta_opcion1 || 0)
        const precioVentaOpcion2 =
          p.precio_venta_opcion2 === null || p.precio_venta_opcion2 === undefined ? null : Number(p.precio_venta_opcion2 || 0)
        const precioVentaOpcion3 =
          p.precio_venta_opcion3 === null || p.precio_venta_opcion3 === undefined ? null : Number(p.precio_venta_opcion3 || 0)
        const precioVentaOpcion4 =
          p.precio_venta_opcion4 === null || p.precio_venta_opcion4 === undefined ? null : Number(p.precio_venta_opcion4 || 0)
        // Compute percentage dynamically
        const porcentaje = precioCompra > 0 ? Math.round(((precioVenta - precioCompra) / precioCompra) * 100) : 0
        // Compute estado dynamically based on loaded config
        const estado = stock === 0 ? "agotado" : stock <= loadedStockBajo ? "bajo" : "disponible"
        // Get image URL - prefer imagen field, fallback to first image from storage
        const imagen = (p.imagen as string) || ""

        return {
          id: p.id,
          codigo: p.codigo || "",
          codigo_barras: p.codigo_barras || "",
          nombre: p.nombre || "",
          descripcion: p.descripcion || "",
          categoria_id: p.categoria_id || "",
          categoria: catMap.get(p.categoria_id) || "",
          proveedor_id: p.proveedor_id || "",
          proveedor: provMap.get(p.proveedor_id) || "",
          stock,
          precio_compra: precioCompra,
          precio_venta: precioVenta,
          precio_venta_opcion1: precioVentaOpcion1,
          precio_venta_opcion2: precioVentaOpcion2,
          precio_venta_opcion3: precioVentaOpcion3,
          precio_venta_opcion4: precioVentaOpcion4,
          porcentaje_comision: Number(p.porcentaje_comision || 0),
          porcentaje,
          estado,
          imagen,
          created_at: p.created_at,
        }
      })

      // Map categorias
      const mappedCategorias: Categoria[] = (categoriasData || []).map((c: any) => ({
        id: c.id,
        nombre: c.nombre || "",
        descripcion: c.descripcion || "",
        color: c.color || "blue",
      }))

      // Count products per category
      const catCount = new Map<string, number>()
      mappedProductos.forEach((p) => {
        const cid = p.categoria_id
        catCount.set(cid, (catCount.get(cid) || 0) + 1)
      })
      mappedCategorias.forEach((c) => {
        c.productosCount = catCount.get(c.id) || 0
      })

      // Map proveedores
      const mappedProveedores: Proveedor[] = (proveedoresData || []).map((p: any) => ({
        id: p.id,
        nombre: p.nombre || "",
        empresa: p.empresa || "",
        nit: p.nit || "",
        telefono: p.telefono || "",
        email: p.email || "",
        direccion: p.direccion || "",
        contacto: p.contacto || "",
      }))

      return { productos: mappedProductos, categorias: mappedCategorias, proveedores: mappedProveedores }
    } catch (error) {
      console.error("Error loading data:", error)
      return { productos: [], categorias: [], proveedores: [] }
    }
  }, [])

  const { data: realtimeData, loading: rtLoading, refetch } = useRealtimeData(loadData, ["productos", "categorias", "proveedores", "configuracion"])

  useEffect(() => {
    if (realtimeData) {
      setProductos(realtimeData.productos)
      setCategorias(realtimeData.categorias)
      setProveedores(realtimeData.proveedores)
    }
  }, [realtimeData])

  useEffect(() => {
    setLoading(rtLoading)
  }, [rtLoading])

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

  const totalValue = productos.reduce((sum, p) => sum + (p.precio_venta || 0) * p.stock, 0)
  const disponibles = productos.filter((p) => p.stock > stockConfig.stockBajo).length
  const stockBajo = productos.filter((p) => p.stock > 0 && p.stock <= stockConfig.stockBajo).length
  const agotados = productos.filter((p) => p.stock === 0).length

  // New calculations for profit
  const totalCostValue = productos.reduce((sum, p) => sum + (p.precio_compra || 0) * p.stock, 0)
  const totalSaleValue = productos.reduce((sum, p) => sum + (p.precio_venta || 0) * p.stock, 0)
  const totalProfit = totalSaleValue - totalCostValue
  const profitPercentage = totalCostValue > 0 ? ((totalProfit / totalCostValue) * 100) : 0

  const filteredProducts = productos.filter((p) => {
    const matchesSearch =
      (p.nombre || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.codigo || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.codigo_barras || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.categoria || "").toLowerCase().includes(searchTerm.toLowerCase())

    const matchesCategoria = filterCategoria === "all" || p.categoria_id === filterCategoria
    const matchesProveedor = filterProveedor === "all" || p.proveedor_id === filterProveedor
    const matchesEstado = filterEstado === "all" || p.estado === filterEstado

    return matchesSearch && matchesCategoria && matchesProveedor && matchesEstado
  }).sort((a, b) =>
    (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" })
  )

  // Pagination logic
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedProducts = filteredProducts.slice(startIndex, endIndex)

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, filterCategoria, filterProveedor, filterEstado])

  // Helper to extract storage path from full URL for deletion
  const getStoragePath = (url: string): string => {
    if (!url) return ""
    // URL format: https://.../objects/productos/filename.png
    const match = url.match(/\/objects\/(.+)$/)
    return match ? decodeURIComponent(match[1]) : ""
  }

  // Helper to delete old image from storage bucket
  const deleteOldImage = async (oldUrl: string, newUrl: string) => {
    if (!oldUrl || oldUrl === newUrl) return
    // Only delete if the old URL is from our bucket (not a placeholder)
    if (oldUrl.startsWith("http") && oldUrl.includes("inventario-fotos")) {
      try {
        const path = getStoragePath(oldUrl)
        if (path) {
          await deleteFromStorage("inventario-fotos", path)
          console.log("[Storage] Deleted old image:", path)
        }
      } catch (error) {
        console.error("[Storage] Failed to delete old image:", error)
        // Don't throw - just log and continue
      }
    }
  }

  const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Error al subir imagen",
        description: "Solo se permiten archivos de imagen.",
        variant: "destructive",
      })
      e.target.value = ""
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const preview = event.target?.result as string
      setPendingImageFile(file)
      setImages(preview ? [preview] : [])
      setImageUrl("")
    }
    reader.readAsDataURL(file)
    e.target.value = ""
  }, [toast])

  const removeImage = useCallback((index: number) => {
    if (index !== 0) return
    setPendingImageFile(null)
    setImages([])
    setImageUrl("")
  }, [])

  const parseOptionalPrice = useCallback((value: string) => {
    const n = Number.parseFloat(String(value || "").trim())
    if (!Number.isFinite(n) || n <= 0) return null
    return n
  }, [])

  const resetProductForm = useCallback(() => {
    setFormCodigo("")
    setFormCodigoBarras("")
    setFormNombre("")
    setFormDescripcion("")
    setFormCategoriaId("default")
    setFormProveedorId("default")
    setFormStock("")
    setFormPrecioCompra("")
    setFormPrecioVenta("")
    setFormPrecioVentaOpcion1("")
    setFormPrecioVentaOpcion2("")
    setFormPrecioVentaOpcion3("")
    setFormPrecioVentaOpcion4("")
    setFormPorcentajeComision("")
    setImages([])
    setImageUrl("")
    setOriginalImageUrl("")
    setPendingImageFile(null)
  }, [])

  const uploadPendingProductImageIfNeeded = useCallback(async () => {
    if (!pendingImageFile) {
      return imageUrl || images[0] || ""
    }

    setUploadingImage(true)
    try {
      return await uploadToStorage(pendingImageFile, "inventario-fotos", "productos")
    } finally {
      setUploadingImage(false)
    }
  }, [pendingImageFile, imageUrl, images])

  const handlePrecioCompraChange = useCallback((precioCompra: string) => {
    setFormPrecioCompra(precioCompra)
  }, [])

  const getValidationErrors = useCallback((isEdit: boolean, editProductId?: string): string[] => {
    const errors: string[] = []

    if (!formCodigo || !formNombre || !formCategoriaId || formCategoriaId === "default") {
      errors.push("Complete todos los campos requeridos (Código, Nombre, Categoría)")
      return errors
    }

    const codeDup = productos.find(
      (p) => p.codigo.toLowerCase() === formCodigo.trim().toLowerCase() && (!isEdit || p.id !== editProductId)
    )
    if (codeDup) {
      errors.push(`El código "${formCodigo}" ya está registrado en el producto "${codeDup.nombre}".`)
    }

    const barcode = formCodigoBarras.trim()
    if (barcode) {
      const barcodeDup = productos.find(
        (p) => p.codigo_barras?.toLowerCase() === barcode.toLowerCase() && (!isEdit || p.id !== editProductId)
      )
      if (barcodeDup) {
        errors.push(`El código de barras "${barcode}" ya está registrado en "${barcodeDup.nombre}".`)
      }
    }

    return errors
  }, [productos, formCodigo, formCodigoBarras, formNombre, formCategoriaId])

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault()
    const errors = getValidationErrors(false)
    if (errors.length > 0) {
      toast({
        title: "Error de validación",
        description: errors.join("\n"),
        variant: "destructive"
      })
      return
    }
    setShowProductCreateConfirm(true)
  }

  const confirmAddProduct = useCallback(async () => {
    let uploadedImageUrl = ""
    try {
      const stock = Number.parseInt(formStock) || 0
      const imagen = await uploadPendingProductImageIfNeeded()
      uploadedImageUrl = pendingImageFile ? imagen || "" : ""

      const insforge = getInsforge()
      const codigoBarras = formCodigoBarras.trim()
      const payload: Record<string, unknown> = {
        codigo: formCodigo,
        codigo_barras: codigoBarras ? codigoBarras : null,
        nombre: formNombre,
        descripcion: formDescripcion,
        stock: stock,
        precio_compra: Number.parseFloat(formPrecioCompra) || 0,
        precio_venta: Number.parseFloat(formPrecioVenta) || 0,
        precio_venta_opcion1: parseOptionalPrice(formPrecioVentaOpcion1),
        precio_venta_opcion2: parseOptionalPrice(formPrecioVentaOpcion2),
        precio_venta_opcion3: parseOptionalPrice(formPrecioVentaOpcion3),
        precio_venta_opcion4: parseOptionalPrice(formPrecioVentaOpcion4),
        porcentaje_comision: Number.parseFloat(formPorcentajeComision) || 0,
        imagen,
      }
      // Only include foreign keys if they have a real value
      if (formCategoriaId !== "default") payload.categoria_id = formCategoriaId
      if (formProveedorId !== "default") payload.proveedor_id = formProveedorId

      console.log("[Inventario] Insert payload:", JSON.stringify(payload, null, 2))

      const { data: insertedData, error } = await insforge.database.from("productos").insert(payload).select()

      console.log("[Inventario] Insert response - data:", insertedData, "error:", error)

      if (error) {
        console.error("[Inventario] Insert error:", JSON.stringify(error, null, 2))
        throw error
      }

      toast({
        title: "Éxito",
        description: "Producto agregado correctamente"
      })

      setShowProductCreateConfirm(false)
      setAddDialogOpen(false)
      resetProductForm()
      refetch()
    } catch (error) {
      console.error("Error adding product:", error)
      if (uploadedImageUrl) {
        const path = getStoragePath(uploadedImageUrl)
        if (path) {
          try {
            await deleteFromStorage("inventario-fotos", path)
          } catch (cleanupError) {
            console.warn("[Storage] Failed to cleanup pending product image:", cleanupError)
          }
        }
      }
      const errObj = (error as any)?.message ? error as any : ((error as any)?.error || error)
      const errMsg = String(errObj?.message || errObj?.error || "")
      const errDetails = String(errObj?.details || "")
      const combinedMsg = `${errMsg} ${errDetails}`.toLowerCase()
      let desc = "No se pudo agregar el producto"
      if (combinedMsg.includes("codigo_barras")) {
        desc = "El código de barras ya está registrado en otro producto."
      } else if (combinedMsg.includes("codigo") && combinedMsg.includes("already exists")) {
        desc = `El código "${formCodigo}" ya está registrado en otro producto.`
      }
      toast({
        title: "Error",
        description: desc,
        variant: "destructive"
      })
    }
  }, [formCodigo, formCodigoBarras, formNombre, formDescripcion, formCategoriaId, formProveedorId, formStock, formPrecioCompra, formPrecioVenta, formPrecioVentaOpcion1, formPrecioVentaOpcion2, formPrecioVentaOpcion3, formPrecioVentaOpcion4, formPorcentajeComision, parseOptionalPrice, toast, resetProductForm, uploadPendingProductImageIfNeeded, pendingImageFile])

  const confirmEditProduct = useCallback(async () => {
    let uploadedImageUrl = ""
    try {
      if (!selectedProduct) return

      if (!formCodigo || !formNombre || !formCategoriaId) {
        toast({
          title: "Error",
          description: "Complete todos los campos requeridos",
          variant: "destructive"
        })
        return
      }

      const stock = Number.parseInt(formStock) || 0
      const imagen = await uploadPendingProductImageIfNeeded()
      uploadedImageUrl = pendingImageFile ? imagen || "" : ""

      const insforge = getInsforge()
      const codigoBarras = formCodigoBarras.trim()
      const payload: Record<string, unknown> = {
        codigo: formCodigo,
        codigo_barras: codigoBarras ? codigoBarras : null,
        nombre: formNombre,
        descripcion: formDescripcion,
        stock: stock,
        precio_compra: Number.parseFloat(formPrecioCompra) || 0,
        precio_venta: Number.parseFloat(formPrecioVenta) || 0,
        precio_venta_opcion1: parseOptionalPrice(formPrecioVentaOpcion1),
        precio_venta_opcion2: parseOptionalPrice(formPrecioVentaOpcion2),
        precio_venta_opcion3: parseOptionalPrice(formPrecioVentaOpcion3),
        precio_venta_opcion4: parseOptionalPrice(formPrecioVentaOpcion4),
        porcentaje_comision: Number.parseFloat(formPorcentajeComision) || 0,
        imagen,
      }
      if (formCategoriaId !== "default") payload.categoria_id = formCategoriaId
      if (formProveedorId !== "default") payload.proveedor_id = formProveedorId

      const { error: updateError } = await insforge.database.from("productos").update(payload).eq("id", selectedProduct.id)
      if (updateError) throw updateError

      // Delete old image fire-and-forget — never block the update on this
      if (originalImageUrl && originalImageUrl !== imagen) {
        deleteOldImage(originalImageUrl, imagen).catch(() => {})
      }

      toast({
        title: "Éxito",
        description: "Producto actualizado correctamente"
      })

      setShowProductEditConfirm(false)
      setEditDialogOpen(false)
      setSelectedProduct(null)
      resetProductForm()
      refetch()
    } catch (error) {
      console.error("Error updating product:", error)
      if (uploadedImageUrl) {
        const path = getStoragePath(uploadedImageUrl)
        if (path) {
          try {
            await deleteFromStorage("inventario-fotos", path)
          } catch (cleanupError) {
            console.warn("[Storage] Failed to cleanup pending product image:", cleanupError)
          }
        }
      }
      const errObj = (error as any)?.message ? error as any : ((error as any)?.error || error)
      const errMsg = String(errObj?.message || errObj?.error || "")
      const errDetails = String(errObj?.details || "")
      const combinedMsg = `${errMsg} ${errDetails}`.toLowerCase()
      let desc = "No se pudo actualizar el producto"
      if (combinedMsg.includes("codigo_barras")) {
        desc = "El código de barras ya está registrado en otro producto."
      } else if (combinedMsg.includes("codigo") && combinedMsg.includes("already exists")) {
        desc = `El código "${formCodigo}" ya está registrado en otro producto.`
      }
      toast({
        title: "Error",
        description: desc,
        variant: "destructive"
      })
    }
  }, [selectedProduct, formCodigo, formCodigoBarras, formNombre, formDescripcion, formCategoriaId, formProveedorId, formStock, formPrecioCompra, formPrecioVenta, formPrecioVentaOpcion1, formPrecioVentaOpcion2, formPrecioVentaOpcion3, formPrecioVentaOpcion4, formPorcentajeComision, parseOptionalPrice, toast, resetProductForm, uploadPendingProductImageIfNeeded, pendingImageFile, originalImageUrl])

  const openEditDialog = useCallback((producto: Producto) => {
    setSelectedProduct(producto)
    setFormCodigo(producto.codigo)
    setFormCodigoBarras(producto.codigo_barras || "")
    setFormNombre(producto.nombre)
    setFormDescripcion(producto.descripcion)
    setFormCategoriaId(producto.categoria_id || "default")
    setFormProveedorId(producto.proveedor_id || "default")
    setFormStock(producto.stock.toString())
    setFormPrecioCompra((producto.precio_compra || 0).toString())
    setFormPrecioVenta((producto.precio_venta || 0).toString())
    setFormPrecioVentaOpcion1((producto.precio_venta_opcion1 || 0) > 0 ? String(producto.precio_venta_opcion1) : "")
    setFormPrecioVentaOpcion2((producto.precio_venta_opcion2 || 0) > 0 ? String(producto.precio_venta_opcion2) : "")
    setFormPrecioVentaOpcion3((producto.precio_venta_opcion3 || 0) > 0 ? String(producto.precio_venta_opcion3) : "")
    setFormPrecioVentaOpcion4((producto.precio_venta_opcion4 || 0) > 0 ? String(producto.precio_venta_opcion4) : "")
    setFormPorcentajeComision(producto.porcentaje_comision != null ? String(producto.porcentaje_comision) : "")
    // Store original image URL for tracking changes
    const img = producto.imagen || ""
    setImageUrl(img)
    setOriginalImageUrl(img)
    setPendingImageFile(null)
    setImages(img ? [img] : [])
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

    try {
      const insforge = getInsforge()

      // Delete product image from storage if it exists
      if (selectedProduct.imagen) {
        await deleteOldImage(selectedProduct.imagen, "")
      }

      await insforge.database.from("productos").delete().eq("id", selectedProduct.id)

      // productosCount se calcula dinámicamente al recargar

      toast({
        title: "Éxito",
        description: "Producto eliminado correctamente"
      })
      setDeleteDialogOpen(false)
      setSelectedProduct(null)
      refetch()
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

  // Categorías functions
  const resetCatForm = useCallback(() => {
    setCatNombre("")
    setCatDescripcion("")
    setCatColor("blue")
  }, [])

  const handleAddCategoria = (e: React.FormEvent) => {
    e.preventDefault()

    if (!catNombre) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }

    setShowCatCreateConfirm(true)
  }

  const confirmAddCategoria = useCallback(async () => {
    try {
      const insforge = getInsforge()
      await insforge.database.from("categorias").insert({
        nombre: catNombre,
        descripcion: catDescripcion,
        color: catColor,
      })

      toast({
        title: "Éxito",
        description: "Categoría registrada correctamente"
      })

      setShowCatCreateConfirm(false)
      setAddCategoriaOpen(false)
      resetCatForm()
      refetch()
    } catch (error) {
      console.error("Error adding categoria:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar la categoría",
        variant: "destructive"
      })
    }
  }, [catNombre, catDescripcion, catColor, resetCatForm, refetch, toast])

  const handleEditCategoria = (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedCategoria || !catNombre) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }

    setShowCatEditConfirm(true)
  }

  const confirmEditCategoria = useCallback(async () => {
    try {
      if (!selectedCategoria) return
      
      const insforge = getInsforge()
      await insforge.database.from("categorias").update({
        nombre: catNombre,
        descripcion: catDescripcion,
        color: catColor,
      }).eq("id", selectedCategoria.id)

      toast({
        title: "Éxito",
        description: "Categoría actualizada correctamente"
      })

      setShowCatEditConfirm(false)
      setEditCategoriaOpen(false)
      setSelectedCategoria(null)
      resetCatForm()
      refetch()
    } catch (error) {
      console.error("Error updating categoria:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar la categoría",
        variant: "destructive"
      })
    }
  }, [selectedCategoria, catNombre, catDescripcion, catColor, resetCatForm, refetch, toast])

  const openEditCategoria = useCallback((categoria: Categoria) => {
    setSelectedCategoria(categoria)
    setCatNombre(categoria.nombre)
    setCatDescripcion((categoria as any).descripcion || "")
    setCatColor((categoria as any).color || "blue")
    setEditCategoriaOpen(true)
  }, [])

  const openDeleteCategoria = useCallback((categoria: Categoria) => {
    setSelectedCategoria(categoria)
    setDeleteCategoriaOpen(true)
  }, [])

  const handleDeleteCategoria = useCallback(async () => {
    if (!selectedCategoria) return

    try {
      const insforge = getInsforge()
      await insforge.database.from("categorias").delete().eq("id", selectedCategoria.id)

      toast({
        title: "Éxito",
        description: "Categoría eliminada correctamente"
      })

      setDeleteCategoriaOpen(false)
      setSelectedCategoria(null)
      refetch()
    } catch (error) {
      console.error("Error deleting categoria:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar la categoría",
        variant: "destructive"
      })
    }
  }, [selectedCategoria, toast])

  const filteredCategorias = categorias.filter(c =>
    c.nombre.toLowerCase().includes(searchTerm.toLowerCase())
  )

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
    <ProtectedRoute>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Gestión de Inventario</h1>
            <p className="text-muted-foreground text-pretty">Controla tu stock, productos, categorías y niveles de inventario.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/proveedores-categorias">
              <Button variant="outline" className="bg-transparent">
                <ExternalLink className="mr-2 h-4 w-4" />
                Gestionar Proveedores
              </Button>
            </Link>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList>
            <TabsTrigger value="productos">
              <Package className="mr-2 h-4 w-4" />
              Productos
            </TabsTrigger>
            <TabsTrigger value="categorias">
              <FolderTree className="mr-2 h-4 w-4" />
              Categorías
            </TabsTrigger>
          </TabsList>

          {/* Productos Tab */}
          <TabsContent value="productos" className="space-y-6">
            <div className="flex justify-end">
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
                        placeholder="Buscar por nombre, código, código de barras o categoría..."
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
                {/* Vista móvil: Cards */}
                <div className="lg:hidden p-4 space-y-3">
                  {paginatedProducts.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 py-12">
                      <ImageIcon className="h-12 w-12 text-muted-foreground/50" />
                      <p className="text-sm text-muted-foreground">No se encontraron productos</p>
                    </div>
                  ) : (
                    paginatedProducts.map((producto) => (
                      <div
                        key={producto.id}
                        className={`border rounded-lg p-4 space-y-3 ${producto.stock === 0
                            ? 'border-l-4 border-l-red-500 bg-red-50 dark:bg-red-950/20'
                            : producto.stock <= stockConfig.stockBajo
                              ? 'border-l-4 border-l-amber-500 bg-amber-50 dark:bg-amber-950/20'
                              : ''
                          }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="relative w-16 h-16 rounded-lg overflow-hidden bg-muted border cursor-pointer shrink-0"
                            onClick={() => openImageModal(producto)}
                          >
                            <AuthedImage
                              src={producto.imagen}
                              alt={producto.nombre}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-semibold truncate">{producto.nombre}</p>
                                <p className="text-xs text-muted-foreground font-mono">{producto.codigo}</p>
                              </div>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => {
                                    setSelectedProduct(producto)
                                    setDetailDialogOpen(true)
                                  }}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    Ver Detalle
                                  </DropdownMenuItem>
                                  {can("/dashboard/inventario", "update") && (
                                    <DropdownMenuItem onClick={() => openEditDialog(producto)}>
                                      <Edit className="mr-2 h-4 w-4" />
                                      Editar
                                    </DropdownMenuItem>
                                  )}
                                  {can("/dashboard/inventario", "delete") && (
                                    <DropdownMenuItem onClick={() => openDeleteDialog(producto)} className="text-destructive">
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Eliminar
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                            <Badge variant="outline" className="text-xs mt-1">{producto.categoria}</Badge>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t">
                          <div className="flex items-center gap-2">
                            {getEstadoBadge(producto.estado, producto.stock)}
                            <span className="font-bold">{producto.stock} uds</span>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold text-emerald-600">{formatCurrency(producto.precio_venta)}</p>
                            <p className="text-xs text-muted-foreground">Compra: {formatCurrency(producto.precio_compra)}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Vista desktop: Tabla */}
                <div className="hidden lg:block overflow-x-auto">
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
                            className={`transition-colors ${producto.stock === 0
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
                                  <AuthedImage
                                    src={producto.imagen}
                                    alt={producto.nombre}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="flex-1 min-w-0 max-w-[250px]">
                                  <p className="font-semibold text-foreground truncate">{producto.nombre}</p>
                                  <p className="text-xs text-muted-foreground line-clamp-2 whitespace-normal wrap-break-word">{producto.descripcion || "Sin descripción"}</p>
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
                                  <span className="text-sm font-medium">{formatCurrency(producto.precio_compra)}</span>
                                </div>
                                <div className="flex items-center justify-end gap-2">
                                  <span className="text-xs text-muted-foreground">Venta:</span>
                                  <span className="text-sm font-semibold text-emerald-600">{formatCurrency(producto.precio_venta)}</span>
                                </div>
                                <Badge variant="secondary" className="text-xs">
                                  +{formatCurrency(producto.precio_venta - producto.precio_compra)} utilidad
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
                        {(() => {
                          const pages: (number | "...")[] = []
                          if (totalPages <= 7) {
                            for (let i = 1; i <= totalPages; i++) pages.push(i)
                          } else {
                            pages.push(1)
                            if (currentPage > 3) pages.push("...")
                            for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) pages.push(i)
                            if (currentPage < totalPages - 2) pages.push("...")
                            pages.push(totalPages)
                          }
                          return pages.map((page, idx) =>
                            page === "..." ? (
                              <span key={`ellipsis-${idx}`} className="px-2 py-1 text-sm text-muted-foreground self-center">...</span>
                            ) : (
                              <Button
                                key={page}
                                variant={currentPage === page ? "default" : "outline"}
                                size="sm"
                                onClick={() => setCurrentPage(page)}
                                className={currentPage === page ? "" : "bg-transparent"}
                              >
                                {page}
                              </Button>
                            )
                          )
                        })()}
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
                      <Label htmlFor="codigo-barras">Código de barras</Label>
                      <div className="flex gap-2">
                        <Input
                          id="codigo-barras"
                          value={formCodigoBarras}
                          onChange={(e) => setFormCodigoBarras(e.target.value)}
                          placeholder="Ej: 7701234567890"
                          className="font-mono"
                        />
                        <Button type="button" variant="outline" className="bg-transparent" onClick={handleGenerateBarcode}>
                          Generar
                        </Button>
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
                      <Label>Precios alternativos (opcional)</Label>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div className="space-y-2">
                          <Label htmlFor="precioVentaOpcion1" className="text-xs text-muted-foreground">Opción 1</Label>
                          <Input
                            id="precioVentaOpcion1"
                            type="number"
                            value={formPrecioVentaOpcion1}
                            onChange={(e) => setFormPrecioVentaOpcion1(e.target.value)}
                            placeholder="Ej: 2500"
                            step="0.01"
                            min="0"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="precioVentaOpcion2" className="text-xs text-muted-foreground">Opción 2</Label>
                          <Input
                            id="precioVentaOpcion2"
                            type="number"
                            value={formPrecioVentaOpcion2}
                            onChange={(e) => setFormPrecioVentaOpcion2(e.target.value)}
                            placeholder="Ej: 3500"
                            step="0.01"
                            min="0"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="precioVentaOpcion3" className="text-xs text-muted-foreground">Opción 3</Label>
                          <Input
                            id="precioVentaOpcion3"
                            type="number"
                            value={formPrecioVentaOpcion3}
                            onChange={(e) => setFormPrecioVentaOpcion3(e.target.value)}
                            placeholder="Ej: 3200"
                            step="0.01"
                            min="0"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="precioVentaOpcion4" className="text-xs text-muted-foreground">Opción 4</Label>
                          <Input
                            id="precioVentaOpcion4"
                            type="number"
                            value={formPrecioVentaOpcion4}
                            onChange={(e) => setFormPrecioVentaOpcion4(e.target.value)}
                            placeholder="Ej: 4200"
                            step="0.01"
                            min="0"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="porcentajeComision">% Comisión</Label>
                      <Input
                        id="porcentajeComision"
                        type="number"
                        value={formPorcentajeComision}
                        onChange={(e) => setFormPorcentajeComision(e.target.value)}
                        placeholder="Ej: 5"
                        step="0.1"
                        min="0"
                        max="100"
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
                <form onSubmit={(e) => {
                  e.preventDefault()
                  const errors = getValidationErrors(true, selectedProduct?.id)
                  if (errors.length > 0) {
                    toast({
                      title: "Error de validación",
                      description: errors.join("\n"),
                      variant: "destructive"
                    })
                    return
                  }
                  setShowProductEditConfirm(true)
                }}>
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
                      <Label htmlFor="edit-codigo-barras">Código de barras</Label>
                      <div className="flex gap-2">
                        <Input
                          id="edit-codigo-barras"
                          value={formCodigoBarras}
                          onChange={(e) => setFormCodigoBarras(e.target.value)}
                          placeholder="Ej: 7701234567890"
                          className="font-mono"
                        />
                        <Button type="button" variant="outline" className="bg-transparent" onClick={handleGenerateBarcode}>
                          Generar
                        </Button>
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
                      <Label>Precios alternativos (opcional)</Label>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div className="space-y-2">
                          <Label htmlFor="edit-precioVentaOpcion1" className="text-xs text-muted-foreground">Opción 1</Label>
                          <Input
                            id="edit-precioVentaOpcion1"
                            type="number"
                            value={formPrecioVentaOpcion1}
                            onChange={(e) => setFormPrecioVentaOpcion1(e.target.value)}
                            placeholder="Ej: 2500"
                            step="0.01"
                            min="0"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-precioVentaOpcion2" className="text-xs text-muted-foreground">Opción 2</Label>
                          <Input
                            id="edit-precioVentaOpcion2"
                            type="number"
                            value={formPrecioVentaOpcion2}
                            onChange={(e) => setFormPrecioVentaOpcion2(e.target.value)}
                            placeholder="Ej: 3500"
                            step="0.01"
                            min="0"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-precioVentaOpcion3" className="text-xs text-muted-foreground">Opción 3</Label>
                          <Input
                            id="edit-precioVentaOpcion3"
                            type="number"
                            value={formPrecioVentaOpcion3}
                            onChange={(e) => setFormPrecioVentaOpcion3(e.target.value)}
                            placeholder="Ej: 3200"
                            step="0.01"
                            min="0"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-precioVentaOpcion4" className="text-xs text-muted-foreground">Opción 4</Label>
                          <Input
                            id="edit-precioVentaOpcion4"
                            type="number"
                            value={formPrecioVentaOpcion4}
                            onChange={(e) => setFormPrecioVentaOpcion4(e.target.value)}
                            placeholder="Ej: 4200"
                            step="0.01"
                            min="0"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="edit-porcentajeComision">% Comisión</Label>
                      <Input
                        id="edit-porcentajeComision"
                        type="number"
                        value={formPorcentajeComision}
                        onChange={(e) => setFormPorcentajeComision(e.target.value)}
                        placeholder="Ej: 5"
                        step="0.1"
                        min="0"
                        max="100"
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
                  <AuthedImage
                    src={selectedProduct?.imagen}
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
                  <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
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
                        <AuthedImage
                          src={selectedProduct.imagen}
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

                        {!!selectedProduct.codigo_barras && (
                          <div>
                            <Label className="text-sm font-semibold text-muted-foreground">Código de barras</Label>
                            <p className="text-lg font-mono font-medium mt-1">{selectedProduct.codigo_barras}</p>
                          </div>
                        )}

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
                          <p className="text-lg font-semibold mt-1">{formatCurrency(selectedProduct.precio_compra)}</p>
                        </div>

                        <div>
                          <Label className="text-sm font-semibold text-muted-foreground">Precio de Venta</Label>
                          <p className="text-lg font-semibold text-emerald-600 mt-1">
                            {formatCurrency(selectedProduct.precio_venta)}
                          </p>
                        </div>

                        {(Number(selectedProduct.precio_venta_opcion1 || 0) > 0 ||
                          Number(selectedProduct.precio_venta_opcion2 || 0) > 0 ||
                          Number(selectedProduct.precio_venta_opcion3 || 0) > 0 ||
                          Number(selectedProduct.precio_venta_opcion4 || 0) > 0) && (
                          <div>
                            <Label className="text-sm font-semibold text-muted-foreground">Precios alternativos</Label>
                            <div className="flex flex-wrap gap-2 mt-2">
                              {[
                                selectedProduct.precio_venta_opcion1,
                                selectedProduct.precio_venta_opcion2,
                                selectedProduct.precio_venta_opcion3,
                                selectedProduct.precio_venta_opcion4,
                              ]
                                .filter((v) => Number(v || 0) > 0)
                                .map((v, idx) => (
                                  <Badge key={`${idx}-${v}`} variant="secondary" className="font-semibold">
                                    {formatCurrency(Number(v))}
                                  </Badge>
                                ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <Label className="text-sm font-semibold text-muted-foreground">Utilidad por Unidad</Label>
                          <p className="text-lg font-semibold text-emerald-600 mt-1">
                            {formatCurrency(selectedProduct.precio_venta - selectedProduct.precio_compra)}
                          </p>
                        </div>

                        <div>
                          <Label className="text-sm font-semibold text-muted-foreground">Utilidad Total</Label>
                          <p className="text-xl font-bold text-emerald-600 mt-1">
                            {formatCurrency((selectedProduct.precio_venta - selectedProduct.precio_compra) * selectedProduct.stock)}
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
                            {formatCurrency(selectedProduct.precio_compra * selectedProduct.stock)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-muted-foreground">Valor de Venta (Inventario)</span>
                          <span className="text-sm font-semibold text-emerald-600">
                            {formatCurrency(selectedProduct.precio_venta * selectedProduct.stock)}
                          </span>
                        </div>
                        <Separator />
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-semibold">Ganancia Potencial</span>
                          <span className="text-base font-bold text-emerald-600">
                            {formatCurrency((selectedProduct.precio_venta - selectedProduct.precio_compra) * selectedProduct.stock)}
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
            {/* AlertDialogs - Confirmaciones de Producto */}
            <AlertDialog open={showProductCreateConfirm} onOpenChange={setShowProductCreateConfirm}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Confirmar registro de producto?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Estás por registrar un nuevo producto con los siguientes datos:
                    <div className="mt-3 bg-slate-100 dark:bg-slate-800 p-3 rounded-lg space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Código:</span>
                        <span className="font-semibold">{formCodigo}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Nombre:</span>
                        <span className="font-semibold">{formNombre}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Precio:</span>
                        <span className="font-bold text-emerald-600">${Number(formPrecioVenta).toLocaleString()}</span>
                      </div>
                    </div>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={confirmAddProduct} className="bg-emerald-600 hover:bg-emerald-700">
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirmar Registro
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={showProductEditConfirm} onOpenChange={setShowProductEditConfirm}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Confirmar cambios?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Estás por actualizar el producto{" "}
                    <span className="font-semibold text-slate-900">{selectedProduct?.nombre}</span>.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={confirmEditProduct} className="bg-blue-600 hover:bg-blue-700">
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirmar Cambios
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </TabsContent>

          {/* Categorias Tab */}
          <TabsContent value="categorias" className="space-y-6">
            <div className="flex justify-end">
              <Button
                className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover-lift"
                onClick={() => {
                  resetCatForm()
                  setAddCategoriaOpen(true)
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Agregar Categoría
              </Button>
            </div>

            <Card className="bg-card border-border shadow-sm">
              <CardHeader>
                <CardTitle>Lista de Categorías</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {filteredCategorias.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <FolderTree className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                      <p>No se encontraron categorías</p>
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {filteredCategorias.map((categoria) => (
                        <Card key={categoria.id} className="bg-card border-border">
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className={`w-3 h-3 rounded-full ${getColorClass(categoria.color)}`} />
                                <CardTitle className="text-lg">{categoria.nombre}</CardTitle>
                              </div>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => openEditCategoria(categoria)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Editar
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => openDeleteCategoria(categoria)}
                                    className="text-destructive focus:text-destructive"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Eliminar
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </CardHeader>
                          <CardContent>
                            <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                              {categoria.descripcion || "Sin descripción"}
                            </p>
                            <Badge variant="secondary">
                              {categoria.productosCount || 0} productos
                            </Badge>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Add Categoria Dialog */}
            <Dialog open={addCategoriaOpen} onOpenChange={setAddCategoriaOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Agregar Categoría</DialogTitle>
                  <DialogDescription>Registra una nueva categoría de productos</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleAddCategoria}>
                  <div className="grid gap-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="cat-nombre">Nombre *</Label>
                      <Input
                        id="cat-nombre"
                        value={catNombre}
                        onChange={(e) => setCatNombre(e.target.value)}
                        placeholder="Ej: Aseo"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cat-descripcion">Descripción</Label>
                      <Textarea
                        id="cat-descripcion"
                        value={catDescripcion}
                        onChange={(e) => setCatDescripcion(e.target.value)}
                        placeholder="Descripción de la categoría"
                        rows={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cat-color">Color</Label>
                      <Select value={catColor} onValueChange={setCatColor}>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione color" />
                        </SelectTrigger>
                        <SelectContent>
                          {coloresCategoria.map((color) => (
                            <SelectItem key={color.value} value={color.value}>
                              <div className="flex items-center gap-2">
                                <div className={`w-4 h-4 rounded-full ${color.class}`} />
                                {color.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" className="bg-transparent" onClick={() => setAddCategoriaOpen(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit">Agregar Categoría</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            {/* Edit Categoria Dialog */}
            <Dialog open={editCategoriaOpen} onOpenChange={setEditCategoriaOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Editar Categoría</DialogTitle>
                  <DialogDescription>Modifica la información de la categoría</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleEditCategoria}>
                  <div className="grid gap-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-cat-nombre">Nombre *</Label>
                      <Input
                        id="edit-cat-nombre"
                        value={catNombre}
                        onChange={(e) => setCatNombre(e.target.value)}
                        placeholder="Ej: Aseo"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-cat-descripcion">Descripción</Label>
                      <Textarea
                        id="edit-cat-descripcion"
                        value={catDescripcion}
                        onChange={(e) => setCatDescripcion(e.target.value)}
                        placeholder="Descripción de la categoría"
                        rows={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-cat-color">Color</Label>
                      <Select value={catColor} onValueChange={setCatColor}>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione color" />
                        </SelectTrigger>
                        <SelectContent>
                          {coloresCategoria.map((color) => (
                            <SelectItem key={color.value} value={color.value}>
                              <div className="flex items-center gap-2">
                                <div className={`w-4 h-4 rounded-full ${color.class}`} />
                                {color.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" className="bg-transparent" onClick={() => setEditCategoriaOpen(false)}>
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
                  <AlertDialogTitle>Confirmar Eliminación</AlertDialogTitle>
                  <AlertDialogDescription>
                    ¿Estás seguro de que deseas eliminar la categoría "{selectedCategoria?.nombre}"?
                    Esta acción no se puede deshacer.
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

            {/* AlertDialogs - Confirmaciones de Categoría */}
            <AlertDialog open={showCatCreateConfirm} onOpenChange={setShowCatCreateConfirm}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Confirmar registro de categoría?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Estás por registrar la categoría{" "}
                    <span className="font-semibold text-slate-900">{catNombre}</span>.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={confirmAddCategoria} className="bg-emerald-600 hover:bg-emerald-700">
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirmar Registro
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={showCatEditConfirm} onOpenChange={setShowCatEditConfirm}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Confirmar cambios?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Estás por actualizar la categoría{" "}
                    <span className="font-semibold text-slate-900">{selectedCategoria?.nombre}</span>.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={confirmEditCategoria} className="bg-blue-600 hover:bg-blue-700">
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirmar Cambios
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </TabsContent>
        </Tabs>
      </div>
    </ProtectedRoute>
  )
}
