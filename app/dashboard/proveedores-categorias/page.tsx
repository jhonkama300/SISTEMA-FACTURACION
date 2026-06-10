"use client"

import { ProtectedRoute } from "@/components/protected-route"
import React, { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/auth-context"
import { getInsforge } from "@/lib/insforge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"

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
  Loader2,
  Eye,
  DollarSign,
  Receipt
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { useRealtimeData } from "@/hooks/use-realtime-data"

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
  categoria_id: string
  categoria: string
  estado: "activo" | "pendiente" | "inactivo"
  pedidos: number
  deuda: number
  created_at: any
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
  const { user, can } = useAuth()
  const { toast } = useToast()
  
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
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
  
  // Confirmation dialogs
  const [showCatCreateConfirm, setShowCatCreateConfirm] = useState(false)
  const [showCatEditConfirm, setShowCatEditConfirm] = useState(false)
  const [showProvCreateConfirm, setShowProvCreateConfirm] = useState(false)
  const [showProvEditConfirm, setShowProvEditConfirm] = useState(false)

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

  // Pedidos modal state
  const [pedidosModalOpen, setPedidosModalOpen] = useState(false)
  const [selectedProveedorPedidos, setSelectedProveedorPedidos] = useState<Proveedor | null>(null)
  const [comprasProveedor, setComprasProveedor] = useState<any[]>([])
  const [loadingCompras, setLoadingCompras] = useState(false)

  // Gastos (Deuda) modal state
  const [gastosModalOpen, setGastosModalOpen] = useState(false)
  const [selectedProveedorGastos, setSelectedProveedorGastos] = useState<Proveedor | null>(null)
  const [gastosProveedor, setGastosProveedor] = useState<any[]>([])
  const [loadingGastos, setLoadingGastos] = useState(false)
  
  // Compra detail modal state
  const [compraDetalleModalOpen, setCompraDetalleModalOpen] = useState(false)
  const [selectedCompraDetalle, setSelectedCompraDetalle] = useState<any>(null)

  // Gasto detail modal state
  const [gastoDetalleModalOpen, setGastoDetalleModalOpen] = useState(false)
  const [selectedGastoDetalle, setSelectedGastoDetalle] = useState<any>(null)

  // Realtime data loading
  const loadProvCatData = useCallback(async () => {
    const insforge = getInsforge()
    const [{ data: categoriasData }, { data: proveedoresData }] = await Promise.all([
      insforge.database.from("categorias").select(),
      insforge.database.from("proveedores").select(),
    ])

    // Map categorias from DB
    const mappedCategorias = (categoriasData as Record<string, unknown>[] || []).map((c) => ({
      id: c.id as string,
      nombre: (c.nombre as string) || "",
      descripcion: (c.descripcion as string) || "",
      color: (c.color as string) || "blue",
      productosCount: 0,
      estado: "activo" as const,
      createdAt: c.created_at,
    }))

    // Map proveedores from DB
    const mappedProveedores = (proveedoresData as Record<string, unknown>[] || []).map((p) => ({
      id: p.id as string,
      codigo: (p.codigo as string) || "",
      nombre: (p.nombre as string) || "",
      empresa: (p.empresa as string) || "",
      nit: (p.nit as string) || "",
      contacto: (p.contacto as string) || "",
      telefono: (p.telefono as string) || "",
      email: (p.email as string) || "",
      direccion: (p.direccion as string) || "",
      categoria_id: (p.categoria_id as string) || "",
      categoria: (p.categoria as string) || "",
      estado: ((p.estado as string) || "activo") as "activo" | "inactivo",
      pedidos: Number(p.pedidos) || 0,
      deuda: Number(p.deuda) || 0,
      created_at: p.created_at,
    }))

    return {
      categorias: mappedCategorias as Categoria[],
      proveedores: mappedProveedores as Proveedor[],
    }
  }, [])

  const { data: realtimeData, loading: realtimeLoading, refetch } = useRealtimeData(
    loadProvCatData,
    ["categorias", "proveedores"]
  )

  // Sync realtime data to local state
  useEffect(() => {
    if (realtimeData) {
      setCategorias(realtimeData.categorias)
      setProveedores(realtimeData.proveedores)
    }
  }, [realtimeData])

  const loading = realtimeLoading

  const resetCatForm = useCallback(() => {
    setCatNombre("")
    setCatDescripcion("")
    setCatColor("blue")
  }, [])

  const handleAddCategoria = (e: React.FormEvent) => {
    e.preventDefault()

    if (!can("/dashboard/proveedores-categorias", "create")) {
      toast({ title: "Acceso denegado", description: "No tiene permisos para crear categorías", variant: "destructive" })
      return
    }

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

    if (!can("/dashboard/proveedores-categorias", "update")) {
      toast({ title: "Acceso denegado", description: "No tiene permisos para editar categorías", variant: "destructive" })
      return
    }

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
        updated_at: new Date().toISOString(),
        updated_by: user?.id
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
  }, [selectedCategoria, catNombre, catDescripcion, catColor, user, resetCatForm, toast])

  const handleDeleteCategoria = useCallback(async () => {
    if (!selectedCategoria) return

    if (!can("/dashboard/proveedores-categorias", "delete")) {
      toast({ title: "Acceso denegado", description: "No tiene permisos para eliminar categorías", variant: "destructive" })
      return
    }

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

  const handleAddProveedor = (e: React.FormEvent) => {
    e.preventDefault()

    if (!can("/dashboard/proveedores-categorias", "create")) {
      toast({
        title: "Acceso denegado",
        description: "No tiene permisos para registrar proveedores",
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

    setShowProvCreateConfirm(true)
  }

  const confirmAddProveedor = useCallback(async () => {
    try {
      const categoria = categorias.find(c => c.id === provCategoriaId)?.nombre || ""
      const insforge = getInsforge()

      await insforge.database.from("proveedores").insert({
        nombre: provNombre,
        empresa: provEmpresa,
        nit: provNit,
        contacto: provContacto,
        telefono: provTelefono,
        email: provEmail,
        direccion: provDireccion,
      })

      toast({
        title: "Éxito",
        description: "Proveedor registrado correctamente"
      })

      setShowProvCreateConfirm(false)
      setAddProveedorOpen(false)
      resetProveedorForm()
      refetch()
    } catch (error) {
      console.error("Error adding proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el proveedor",
        variant: "destructive"
      })
    }
  }, [provCodigo, provNombre, provEmpresa, provNit, provContacto, provTelefono, provEmail, provDireccion, provCategoriaId, categorias, resetProveedorForm, toast])

  const handleEditProveedor = (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedProveedor || !provCodigo || !provNombre || !provEmpresa || !provCategoriaId) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }

    setShowProvEditConfirm(true)
  }

  const confirmEditProveedor = useCallback(async () => {
    try {
      if (!selectedProveedor) return
      
      const categoria = categorias.find(c => c.id === provCategoriaId)?.nombre || ""
      const insforge = getInsforge()

      await insforge.database.from("proveedores").update({
        codigo: provCodigo,
        nombre: provNombre,
        empresa: provEmpresa,
        nit: provNit,
        contacto: provContacto,
        telefono: provTelefono,
        email: provEmail,
        direccion: provDireccion,
        categoria_id: provCategoriaId,
        categoria: categoria,
        estado: provEstado,
        updated_at: new Date().toISOString(),
        updated_by: user?.id
      }).eq("id", selectedProveedor.id)

      toast({
        title: "Éxito",
        description: "Proveedor actualizado correctamente"
      })

      setShowProvEditConfirm(false)
      setEditProveedorOpen(false)
      setSelectedProveedor(null)
      resetProveedorForm()
      refetch()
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
      const insforge = getInsforge()
      await insforge.database.from("proveedores").delete().eq("id", selectedProveedor.id)

      toast({
        title: "Éxito",
        description: "Proveedor eliminado correctamente"
      })

      setDeleteProveedorOpen(false)
      setSelectedProveedor(null)
      refetch()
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
    if (!can("/dashboard/proveedores-categorias", "update")) {
      toast({
        title: "Acceso denegado",
        description: "No tiene permisos para editar proveedores",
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
    setProvCategoriaId(proveedor.categoria_id)
    setProvEstado(proveedor.estado)
    setEditProveedorOpen(true)
  }, [can, toast])

  const openDeleteProveedor = useCallback((proveedor: Proveedor) => {
    if (!can("/dashboard/proveedores-categorias", "delete")) {
      toast({
        title: "Acceso denegado",
        description: "No tiene permisos para eliminar proveedores",
        variant: "destructive"
      })
      return
    }
    
    setSelectedProveedor(proveedor)
    setDeleteProveedorOpen(true)
  }, [can, toast])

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
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 0,
    }).format(value)
  }

  const handleVerPedidos = async (proveedor: Proveedor) => {
    setSelectedProveedorPedidos(proveedor)
    setPedidosModalOpen(true)
    setLoadingCompras(true)
    
    try {
      const insforge = getInsforge()
      const { data: todasCompras } = await insforge.database
        .from("compras")
        .select()
        .order("created_at", { ascending: false })

      const comprasDelProveedor = (todasCompras as any[] || [])
        .filter(c => c.proveedor_id === proveedor.id)
        .map(c => ({
          id: c.id,
          proveedorId: c.proveedor_id,
          numeroCompra: c.numero_compra || c.numeroCompra,
          items: c.items,
          total: c.total,
          estado: c.estado,
          fecha: c.fecha ? new Date(c.fecha) : new Date()
        }))
      setComprasProveedor(comprasDelProveedor)
    } catch (error) {
      console.error("Error loading compras:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar las compras",
        variant: "destructive"
      })
    } finally {
      setLoadingCompras(false)
    }
  }

  const handleIrACompra = (compra: any) => {
    // Abrir modal de detalle de la compra
    setSelectedCompraDetalle(compra)
    setCompraDetalleModalOpen(true)
  }

  const handleVerGastos = async (proveedor: Proveedor) => {
    setSelectedProveedorGastos(proveedor)
    setGastosModalOpen(true)
    setLoadingGastos(true)
    
    try {
      const insforge = getInsforge()
      const { data: rawGastos } = await insforge.database
        .from("gastos")
        .select()
        .order("fecha", { ascending: false })

      const todosGastos = (rawGastos as any[] || []).map(data => ({
        id: data.id,
        proveedorId: data.proveedor_id || null,
        proveedorNombre: data.proveedor || "",
        numeroComprobante: data.numero_comprobante || data.numeroComprobante || data.id?.substring(0, 8).toUpperCase(),
        concepto: data.nombre || data.concepto || "",
        descripcion: data.descripcion || "",
        monto: data.valor || data.monto || 0,
        abonado: data.monto_pagado || data.montoPagado || data.abonado || 0,
        categoria: data.categoria || "",
        fecha: data.fecha ? new Date(data.fecha) : new Date(),
        estadoPago: data.estado_pago || data.estadoPago || "Pendiente"
      }))
      
      // Filtrar por proveedorId O por nombre del proveedor (para gastos existentes sin ID)
      const gastosDelProveedor = todosGastos.filter(g => 
        g.proveedorId === proveedor.id || 
        g.proveedorNombre === proveedor.nombre ||
        g.proveedorNombre === proveedor.empresa
      )
      setGastosProveedor(gastosDelProveedor)
    } catch (error) {
      console.error("Error loading gastos:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar los gastos",
        variant: "destructive"
      })
    } finally {
      setLoadingGastos(false)
    }
  }

  const handleIrAGasto = (gasto: any) => {
    // Abrir modal de detalle del gasto en lugar de navegar
    setSelectedGastoDetalle(gasto)
    setGastoDetalleModalOpen(true)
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
      const insforge = getInsforge()
      const { data: newCat, error } = await insforge.database.from("categorias").insert({
        nombre: nuevaCatNombre.trim(),
        descripcion: "",
      }).select()

      if (error) throw error

      // Auto-select the new category
      if (newCat && newCat.length > 0) setProvCategoriaId((newCat[0] as any).id)

      refetch()
      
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

  const totalProveedores = proveedores.length
  const proveedoresActivos = proveedores.filter(p => p.estado === "activo").length
  const totalCategorias = categorias.length
  const categoriasActivas = categorias.filter(c => c.estado === "activo").length
  const deudaTotal = proveedores.reduce((sum, p) => sum + p.deuda, 0)

  const filteredProveedores = proveedores.filter(proveedor => 
    proveedor.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    proveedor.empresa.toLowerCase().includes(searchTerm.toLowerCase()) ||
    proveedor.codigo.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const filteredCategorias = categorias.filter(categoria => 
    categoria.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    categoria.descripcion.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-muted-foreground">Cargando...</div>
      </div>
    )
  }

  return (
    <ProtectedRoute>
      <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1 text-balance">
          Proveedores
        </h1>
        <p className="text-muted-foreground text-pretty">
          Administra los proveedores del sistema
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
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
              Deuda Total
            </CardTitle>
            <div className="p-2 rounded-lg bg-orange-50">
              <Clock className="h-4 w-4 text-orange-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{formatCurrency(deudaTotal)}</div>
            <p className="text-xs text-muted-foreground mt-1">{proveedores.filter(p => p.deuda > 0).length} con deuda</p>
          </CardContent>
        </Card>
      </div>

      {/* Lista de Proveedores */}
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
                  {can("/dashboard/proveedores-categorias", "create") && (
                    <Button onClick={() => setAddProveedorOpen(true)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Nuevo
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Vista móvil: Cards */}
              <div className="lg:hidden space-y-4">
                {filteredProveedores.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    No se encontraron proveedores
                  </div>
                ) : (
                  filteredProveedores.map((proveedor) => (
                    <Card key={proveedor.id} className="border shadow-sm">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <p className="font-semibold text-foreground">{proveedor.empresa || proveedor.nombre}</p>
                            <p className="text-xs text-muted-foreground">{proveedor.codigo}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {getEstadoBadge(proveedor.estado)}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {can("/dashboard/proveedores-categorias", "update") && (
                                  <DropdownMenuItem onClick={() => openEditProveedor(proveedor)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Editar
                                  </DropdownMenuItem>
                                )}
                                {can("/dashboard/proveedores-categorias", "delete") && (
                                  <DropdownMenuItem 
                                    className="text-red-600"
                                    onClick={() => openDeleteProveedor(proveedor)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Eliminar
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            <span className="truncate">{proveedor.telefono || "-"}</span>
                          </div>
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Mail className="h-3 w-3" />
                            <span className="truncate">{proveedor.email || "-"}</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-between pt-3 border-t">
                          <div className="flex items-center gap-3">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => handleVerPedidos(proveedor)}
                              className="font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 h-8 px-2"
                            >
                              {proveedor.pedidos} pedidos
                            </Button>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleVerGastos(proveedor)}
                            className={`font-semibold h-8 px-2 ${
                              proveedor.deuda !== 0 ? "text-orange-600 hover:text-orange-700 hover:bg-orange-50" : "text-green-600 hover:text-green-700 hover:bg-green-50"
                            }`}
                          >
                            {formatCurrency(proveedor.deuda)}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
              
              {/* Vista desktop: Tabla */}
              <div className="hidden lg:block rounded-md border">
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
                            <Badge variant="outline">{getCategoriaName(proveedor.categoria_id)}</Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => handleVerPedidos(proveedor)}
                              className="font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                            >
                              {proveedor.pedidos}
                            </Button>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleVerGastos(proveedor)}
                              className={`font-semibold ${
                                proveedor.deuda !== 0 ? "text-orange-600 hover:text-orange-700 hover:bg-orange-50" : "text-green-600 hover:text-green-700 hover:bg-green-50"
                              }`}
                            >
                              {formatCurrency(proveedor.deuda)}
                            </Button>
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
                                {can("/dashboard/proveedores-categorias", "update") && (
                                  <DropdownMenuItem onClick={() => openEditProveedor(proveedor)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Editar
                                  </DropdownMenuItem>
                                )}
                                {can("/dashboard/proveedores-categorias", "delete") && (
                                  <DropdownMenuItem 
                                    className="text-red-600"
                                    onClick={() => openDeleteProveedor(proveedor)}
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

      {/* Add Categoria Dialog - kept for adding categories from proveedor form */}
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

      {/* Modal de Pedidos del Proveedor */}
      <Dialog open={pedidosModalOpen} onOpenChange={setPedidosModalOpen}>
        <DialogContent className="w-full h-full max-w-[1200px] max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>Compras del Proveedor</DialogTitle>
            <DialogDescription>
              {selectedProveedorPedidos?.nombre} - {selectedProveedorPedidos?.empresa}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 flex-1 overflow-y-auto">
            {loadingCompras ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : comprasProveedor.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No hay compras registradas para este proveedor
              </div>
            ) : (
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Número</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {comprasProveedor.map((compra) => (
                      <TableRow key={compra.id} className="hover:bg-muted/50">
                        <TableCell className="font-mono text-sm">{compra.numeroCompra}</TableCell>
                        <TableCell className="text-sm">
                          {compra.fecha?.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{compra.items?.length || 0}</Badge>
                        </TableCell>
                        <TableCell className="font-semibold">${compra.total?.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant={
                            compra.estado === "Recibida" ? "default" :
                            compra.estado === "Aprobada" ? "default" :
                            compra.estado === "Pendiente" ? "secondary" :
                            "destructive"
                          }>
                            {compra.estado}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleIrACompra(compra)}
                            className="gap-1"
                          >
                            <Eye className="h-4 w-4" />
                            Ver Detalle
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="border-t pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Total de compras</p>
                  <p className="text-2xl font-bold">{comprasProveedor.length}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Monto total</p>
                  <p className="text-2xl font-bold text-orange-600">
                    {formatCurrency(comprasProveedor.reduce((sum, c) => sum + (c.total || 0), 0))}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="flex-shrink-0">
            <Button variant="outline" onClick={() => setPedidosModalOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Gastos del Proveedor (Deuda) */}
      <Dialog open={gastosModalOpen} onOpenChange={setGastosModalOpen}>
        <DialogContent className="w-full h-full max-w-[1200px] max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-orange-600" />
              Gastos del Proveedor
            </DialogTitle>
            <DialogDescription>
              {selectedProveedorGastos?.nombre} - {selectedProveedorGastos?.empresa}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 flex-1 overflow-y-auto">
            {loadingGastos ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : gastosProveedor.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No hay gastos registrados para este proveedor
              </div>
            ) : (
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Comprobante</TableHead>
                      <TableHead>Concepto</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Categoría</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-right">Abonado</TableHead>
                      <TableHead className="text-right">Saldo</TableHead>
                      <TableHead className="text-right">Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gastosProveedor.map((gasto) => {
                      const saldo = gasto.monto - gasto.abonado
                      return (
                        <TableRow key={gasto.id} className="hover:bg-muted/50">
                          <TableCell className="font-mono text-sm font-medium">{gasto.numeroComprobante}</TableCell>
                          <TableCell className="font-medium">{gasto.concepto}</TableCell>
                          <TableCell className="text-sm">
                            {gasto.fecha?.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{gasto.categoria}</Badge>
                          </TableCell>
                          <TableCell className="text-right font-semibold">{formatCurrency(gasto.monto)}</TableCell>
                          <TableCell className="text-right text-green-600">{formatCurrency(gasto.abonado)}</TableCell>
                          <TableCell className="text-right">
                            <span className={`font-semibold ${saldo > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                              {formatCurrency(saldo)}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleIrAGasto(gasto)}
                              className="gap-1"
                            >
                              <Eye className="h-4 w-4" />
                              Ver Detalle
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="border-t pt-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Total de gastos</p>
                  <p className="text-2xl font-bold">{gastosProveedor.length}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total gastado</p>
                  <p className="text-2xl font-bold text-gray-700">
                    {formatCurrency(gastosProveedor.reduce((sum, g) => sum + (g.monto || 0), 0))}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Deuda pendiente</p>
                  <p className="text-2xl font-bold text-orange-600">
                    {formatCurrency(gastosProveedor.reduce((sum, g) => sum + ((g.monto || 0) - (g.abonado || 0)), 0))}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="flex-shrink-0">
            <Button variant="outline" onClick={() => setGastosModalOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Modal de Detalle de Compra */}
      <Dialog open={compraDetalleModalOpen} onOpenChange={setCompraDetalleModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader className="pb-4 border-b">
            <DialogTitle className="flex items-center gap-3 text-xl">
              <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-blue-100">
                <Package className="h-5 w-5 text-blue-600" />
              </div>
              Detalle de Compra
            </DialogTitle>
            <DialogDescription>
              Información completa de la transacción
            </DialogDescription>
          </DialogHeader>
          
          {selectedCompraDetalle && (
            <div className="space-y-5 py-4">
              {/* Header Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-3 rounded-lg">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Número Compra</label>
                  <p className="font-mono text-base font-bold text-slate-900 mt-1">{selectedCompraDetalle.numeroCompra}</p>
                </div>
                <div className="bg-slate-50 p-3 rounded-lg">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Fecha</label>
                  <p className="text-base font-medium text-slate-900 mt-1">
                    {selectedCompraDetalle.fecha?.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
              </div>

              {/* Estado */}
              <div className="flex items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100 p-3 rounded-lg border border-slate-200">
                <span className="text-sm font-semibold text-slate-700">Estado:</span>
                <Badge className={`px-3 py-1 rounded-full font-medium ${
                  selectedCompraDetalle.estado === "Recibida" ? "bg-emerald-100 text-emerald-700" :
                  selectedCompraDetalle.estado === "Aprobada" ? "bg-blue-100 text-blue-700" :
                  selectedCompraDetalle.estado === "Pendiente" ? "bg-amber-100 text-amber-700" :
                  "bg-red-100 text-red-700"
                }`}>
                  {selectedCompraDetalle.estado}
                </Badge>
              </div>

              {/* Items */}
              {selectedCompraDetalle.items && selectedCompraDetalle.items.length > 0 && (
                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Productos ({selectedCompraDetalle.items.length})</label>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                    {selectedCompraDetalle.items.map((item: any, idx: number) => (
                      <div key={idx} className="bg-white border border-slate-200 p-3 rounded-lg hover:bg-slate-50 transition-colors">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-semibold text-slate-900">{item.productoNombre || item.nombre || "Producto sin nombre"}</p>
                            {item.productoCodigo && (
                              <p className="text-xs text-slate-500 mt-1">Código: {item.productoCodigo}</p>
                            )}
                          </div>
                          <span className="text-sm font-bold text-blue-600 ml-2">Cant: {item.cantidad}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Total */}
              <div className="border-t pt-4 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg border border-blue-200">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-700">Total Compra:</span>
                  <span className="text-2xl font-bold text-blue-600">${(selectedCompraDetalle.total || 0).toLocaleString('es-CO')}</span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="pt-4 border-t">
            <Button variant="outline" onClick={() => setCompraDetalleModalOpen(false)} className="w-full">
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Detalle del Gasto */}
      <Dialog open={gastoDetalleModalOpen} onOpenChange={setGastoDetalleModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader className="pb-4 border-b">
            <DialogTitle className="flex items-center gap-3 text-xl">
              <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-orange-100">
                <DollarSign className="h-5 w-5 text-orange-600" />
              </div>
              Detalle del Gasto
            </DialogTitle>
            <DialogDescription>
              Información completa del registro
            </DialogDescription>
          </DialogHeader>
          
          {selectedGastoDetalle && (
            <div className="space-y-3 py-3">
              {/* Header Info */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-50 p-2 rounded">
                  <label className="text-xs font-semibold text-slate-600 uppercase">Comprobante</label>
                  <p className="font-mono text-sm font-bold text-slate-900 truncate">{selectedGastoDetalle.numeroComprobante}</p>
                </div>
                <div className="bg-slate-50 p-2 rounded">
                  <label className="text-xs font-semibold text-slate-600 uppercase">Fecha</label>
                  <p className="text-sm font-medium text-slate-900">
                    {selectedGastoDetalle.fecha?.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <div className="bg-slate-50 p-2 rounded">
                  <label className="text-xs font-semibold text-slate-600 uppercase">Estado</label>
                  <Badge className={`text-xs px-2 py-0.5 ${
                    selectedGastoDetalle.estadoPago === "Pagado" ? "bg-emerald-100 text-emerald-700" :
                    selectedGastoDetalle.estadoPago === "Parcial" ? "bg-amber-100 text-amber-700" :
                    "bg-orange-100 text-orange-700"
                  }`}>
                    {selectedGastoDetalle.estadoPago}
                  </Badge>
                </div>
              </div>

              {/* Concepto y Categoría */}
              <div className="space-y-2">
                <div>
                  <p className="text-xs font-semibold text-slate-600 uppercase">Concepto</p>
                  <p className="text-sm font-medium text-slate-900">{selectedGastoDetalle.concepto || selectedGastoDetalle.nombre}</p>
                </div>
                {selectedGastoDetalle.descripcion && (
                  <p className="text-xs text-slate-600 italic">{selectedGastoDetalle.descripcion}</p>
                )}
                <Badge variant="outline" className="text-xs">{selectedGastoDetalle.categoria}</Badge>
              </div>

              {/* Montos Compacto */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t">
                <div className="bg-slate-100 p-2 rounded text-center">
                  <p className="text-xs text-slate-600 font-semibold">Total</p>
                  <p className="text-sm font-bold text-slate-900">{formatCurrency(selectedGastoDetalle.monto)}</p>
                </div>
                <div className="bg-emerald-100 p-2 rounded text-center">
                  <p className="text-xs text-emerald-700 font-semibold">Abonado</p>
                  <p className="text-sm font-bold text-emerald-700">{formatCurrency(selectedGastoDetalle.abonado)}</p>
                </div>
                <div className="bg-orange-100 p-2 rounded text-center">
                  <p className="text-xs text-orange-700 font-semibold">Pendiente</p>
                  <p className="text-sm font-bold text-orange-700">{formatCurrency(selectedGastoDetalle.monto - selectedGastoDetalle.abonado)}</p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="pt-4 border-t">
            <Button variant="outline" onClick={() => setGastoDetalleModalOpen(false)} className="w-full">
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

      {/* AlertDialogs - Confirmaciones de Proveedor */}
      <AlertDialog open={showProvCreateConfirm} onOpenChange={setShowProvCreateConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmar registro de proveedor?</AlertDialogTitle>
            <AlertDialogDescription>
              Estás por registrar un nuevo proveedor con los siguientes datos:
              <div className="mt-3 bg-slate-100 dark:bg-slate-800 p-3 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Nombre:</span>
                  <span className="font-semibold">{provNombre}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Empresa:</span>
                  <span className="font-semibold">{provEmpresa}</span>
                </div>
                {provNit && (
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">NIT:</span>
                    <span className="font-semibold">{provNit}</span>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmAddProveedor} className="bg-emerald-600 hover:bg-emerald-700">
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Confirmar Registro
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showProvEditConfirm} onOpenChange={setShowProvEditConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmar cambios?</AlertDialogTitle>
            <AlertDialogDescription>
              Estás por actualizar la información del proveedor{" "}
              <span className="font-semibold text-slate-900">{selectedProveedor?.nombre}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmEditProveedor} className="bg-blue-600 hover:bg-blue-700">
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Confirmar Cambios
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
