"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PageHeader } from "@/components/ui/page-header"
import {
  Receipt,
  Plus,
  Search,
  Calendar,
  DollarSign,
  Loader2,
  Edit,
  Trash2,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShoppingBag,
  Upload,
  FileCheck,
} from "lucide-react"
import { getInsforge, generateId, nowISO } from "@/lib/insforge"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { ProtectedRoute } from "@/components/protected-route"

interface HistorialPago {
  fecha: Date
  monto: number
  usuario: string
  nota?: string
  comprobanteUrl?: string
}

interface ComprobantePago {
  id: string
  url: string
  nombreArchivo: string
  fechaSubida: string
  monto: number
  usuario: string
  nota?: string
}

interface Gasto {
  id: string
  nombre: string
  descripcion: string
  categoria: string
  fecha: Date
  valor: number
  proveedor: string
  proveedorId?: string | null
  numeroComprobante: string
  estadoPago: "Pendiente" | "Parcial" | "Pagado"
  montoPagado: number
  saldoPendiente: number
  historialPagos: HistorialPago[]
  comprobantesPago?: ComprobantePago[]
  createdBy: string
  createdAt: Date
  esCompra?: boolean
  compraId?: string | null
  numeroCompra?: string | null
}

const CATEGORIAS_GASTOS = [
  "Servicios",
  "Operativos",
  "Transporte",
  "Nómina",
  "Arriendo",
  "Mantenimiento",
  "Publicidad",
  "Impuestos",
  "Deuda",
  "Otros",
]

// Helper function to get current date in Bogotá timezone (UTC-5)
function getBogotaDate(): Date {
  const now = new Date()
  const bogotaOffset = -5 * 60 // minutes
  const utcTime = now.getTime() + (now.getTimezoneOffset() * 60000)
  return new Date(utcTime + bogotaOffset * 60000)
}

function getBogotaDateString(): string {
  const bogotaDate = getBogotaDate()
  return bogotaDate.toISOString().split("T")[0]
}

function parseDateAsBogota(dateString: string): Date {
  const [year, month, day] = dateString.split("-").map(Number)
  // 17:00 UTC = 12:00 Bogotá (evita problemas de TZ)
  return new Date(Date.UTC(year, month - 1, day, 17, 0, 0))
}

type FormDataState = {
  nombre: string
  descripcion: string
  categoria: string
  fecha: string
  valor: number
  proveedor: string
  proveedorId: string
  estadoPago: "Pendiente" | "Parcial" | "Pagado"
  montoPagado: number
}

export default function GastosPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const [gastos, setGastos] = useState<Gasto[]>([])
  const [proveedores, setProveedores] = useState<{ id: string; nombre: string }[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [filtroEstado, setFiltroEstado] = useState("todos")
  const [filtroCategoria, setFiltroCategoria] = useState("todos")
  const [filtroProveedor, setFiltroProveedor] = useState("todos")
  const [filtroTipo, setFiltroTipo] = useState("todos")
  const [filtroFechaDesde, setFiltroFechaDesde] = useState("")
  const [filtroFechaHasta, setFiltroFechaHasta] = useState("")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isViewOpen, setIsViewOpen] = useState(false)
  const [isAbonoOpen, setIsAbonoOpen] = useState(false)
  const [showAbonoConfirm, setShowAbonoConfirm] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isCreateConfirmOpen, setIsCreateConfirmOpen] = useState(false)
  const [isEditConfirmOpen, setIsEditConfirmOpen] = useState(false)
  const [selectedGasto, setSelectedGasto] = useState<Gasto | null>(null)
  const [gastoToDelete, setGastoToDelete] = useState<Gasto | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [abonoData, setAbonoData] = useState({
    monto: 0,
    nota: "",
    comprobante: null as File | null,
  })

  const [formData, setFormData] = useState<FormDataState>({
    nombre: "",
    descripcion: "",
    categoria: "",
    fecha: getBogotaDateString(),
    valor: 0,
    proveedor: "",
    proveedorId: "",
    estadoPago: "Pendiente",
    montoPagado: 0,
  })

  // Load gastos + proveedores with real-time synchronization
  const loadGastosData = useCallback(async () => {
    const insforge = getInsforge()

    // Load proveedores
    const { data: proveedoresData } = await insforge.database.from("proveedores").select("id,nombre")
    const proveedoresList = (proveedoresData || []).map((p: Record<string, unknown>) => ({ id: p.id as string, nombre: p.nombre as string }))

    // Load gastos
    const { data: gastosData } = await insforge.database.from("gastos").select()
    const gastosList = (gastosData || []).map((row: Record<string, unknown>) => {
      const historialPagos = (row.historial_pagos as Record<string, unknown>[]) || []
      const parsedHistorial = historialPagos.map((pago: Record<string, unknown>) => ({
        fecha: pago.fecha ? new Date(pago.fecha as string) : new Date(),
        monto: Number(pago.monto || 0),
        usuario: (pago.usuario as string) || "",
        nota: (pago.nota as string) || "",
      }))

      return {
        id: row.id as string,
        nombre: (row.nombre as string) || "",
        descripcion: (row.descripcion as string) || "",
        categoria: (row.categoria as string) || "",
        fecha: row.fecha ? new Date(row.fecha as string) : new Date(),
        valor: Number(row.valor || 0),
        proveedor: (row.proveedor as string) || "",
        proveedorId: (row.proveedor_id as string) || null,
        numeroComprobante: (row.numero_comprobante as string) || "",
        estadoPago: (row.estado_pago as "Pendiente" | "Parcial" | "Pagado") || "Pendiente",
        montoPagado: Number(row.monto_pagado || 0),
        saldoPendiente: Number(row.saldo_pendiente || 0),
        historialPagos: parsedHistorial,
        comprobantesPago: (row.comprobantes_pago as ComprobantePago[]) || [],
        createdBy: (row.created_by as string) || "",
        createdAt: row.created_at ? new Date(row.created_at as string) : new Date(),
        esCompra: Boolean(row.es_compra || false),
        compraId: (row.compra_id as string) || null,
        numeroCompra: (row.numero_compra as string) || null,
      } as Gasto
    })

    return { gastos: gastosList, proveedores: proveedoresList }
  }, [])

  const { data, loading: realtimeLoading } = useRealtimeData(
    loadGastosData,
    ["gastos", "proveedores"],
    !!user
  )

  useEffect(() => {
    if (data) {
      setGastos(data.gastos)
      setProveedores(data.proveedores)
    }
    if (!realtimeLoading) {
      setLoading(false)
    }
  }, [data, realtimeLoading])

  const resetForm = () => {
    setFormData({
      nombre: "",
      descripcion: "",
      categoria: "",
      fecha: getBogotaDateString(),
      valor: 0,
      proveedor: "",
      proveedorId: "", // ✅ FIX
      estadoPago: "Pendiente",
      montoPagado: 0,
    })
  }

  const handleCreateGasto = () => {
    if (!user || !formData.nombre || !formData.categoria || formData.valor <= 0) {
      toast({
        title: "Error",
        description: "Por favor completa todos los campos requeridos",
        variant: "destructive",
      })
      return
    }
    setIsCreateConfirmOpen(true)
  }

  const confirmCreateGasto = async () => {
    if (!user) return

    if (formData.montoPagado > formData.valor) {
      toast({
        title: "Error",
        description: "El monto pagado no puede exceder el valor total del gasto",
        variant: "destructive",
      })
      return
    }

    try {
      setSaving(true)
      const insforge = getInsforge()

      const saldoPendiente = formData.valor - formData.montoPagado

      let estadoPago: "Pendiente" | "Parcial" | "Pagado"
      if (formData.montoPagado === 0) estadoPago = "Pendiente"
      else if (formData.montoPagado >= formData.valor) estadoPago = "Pagado"
      else estadoPago = "Parcial"

      const historialPagos =
        formData.montoPagado > 0
          ? [
            {
              fecha: getBogotaDate().toISOString(),
              monto: formData.montoPagado,
              usuario: user.nombre,
              nota: "Pago inicial",
            },
          ]
          : []

      const proveedorNombre =
        formData.proveedor && formData.proveedor !== "" ? formData.proveedor : "Sin proveedor"

      const numeroComprobante = `Gas-${Date.now().toString().slice(-8)}`

      await insforge.database.from("gastos").insert({
        nombre: formData.nombre,
        descripcion: formData.descripcion,
        categoria: formData.categoria,
        fecha: parseDateAsBogota(formData.fecha).toISOString(),
        valor: formData.valor,
        proveedor: proveedorNombre,
        proveedor_id: formData.proveedorId ? formData.proveedorId : null,
        numero_comprobante: numeroComprobante,
        estado_pago: estadoPago,
        monto_pagado: formData.montoPagado,
        saldo_pendiente: saldoPendiente,
        historial_pagos: historialPagos,
        created_by: user.nombre,
        created_at: nowISO(),
      })

      // Update provider debt if provider is selected
      if (proveedorNombre !== "Sin proveedor") {
        const { data: proveedorData } = await insforge.database.from("proveedores").select().eq("nombre", proveedorNombre).limit(1)

        if (proveedorData && proveedorData.length > 0) {
          const proveedor = proveedorData[0] as Record<string, unknown>
          const nuevaDeuda = (Number(proveedor.deuda) || 0) + saldoPendiente

          await insforge.database.from("proveedores").update({ deuda: nuevaDeuda, updated_at: nowISO() }).eq("id", proveedor.id as string)
        }
      }

      toast({ title: "Éxito", description: "Gasto registrado correctamente" })
      setIsCreateOpen(false)
      setIsCreateConfirmOpen(false)
      resetForm()
    } catch (error) {
      console.error("Error creating gasto:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el gasto",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateGasto = () => {
    if (!selectedGasto || !user) return
    setIsEditConfirmOpen(true)
  }

  const confirmUpdateGasto = async () => {
    if (!selectedGasto || !user) return

    try {
      setSaving(true)
      const insforge = getInsforge()

      const nuevoProveedor = formData.proveedor || "Sin proveedor"
      const proveedorAnterior = selectedGasto.proveedor

      await insforge.database.from("gastos").update({
        nombre: formData.nombre,
        descripcion: formData.descripcion,
        categoria: formData.categoria,
        fecha: parseDateAsBogota(formData.fecha).toISOString(),
        proveedor: nuevoProveedor,
        proveedor_id: formData.proveedorId ? formData.proveedorId : null,
        updated_at: nowISO(),
      }).eq("id", selectedGasto.id)

      if (proveedorAnterior !== nuevoProveedor) {
        if (proveedorAnterior !== "Sin proveedor") {
          const { data: proveedorAnteriorData } = await insforge.database.from("proveedores").select().eq("nombre", proveedorAnterior).limit(1)

          if (proveedorAnteriorData && proveedorAnteriorData.length > 0) {
            const proveedor = proveedorAnteriorData[0] as Record<string, unknown>
            const nuevaDeuda = Math.max(0, (Number(proveedor.deuda) || 0) - selectedGasto.saldoPendiente)

            await insforge.database.from("proveedores").update({ deuda: nuevaDeuda, updated_at: nowISO() }).eq("id", proveedor.id as string)
          }
        }

        if (nuevoProveedor !== "Sin proveedor") {
          const { data: proveedorNuevoData } = await insforge.database.from("proveedores").select().eq("nombre", nuevoProveedor).limit(1)

          if (proveedorNuevoData && proveedorNuevoData.length > 0) {
            const proveedor = proveedorNuevoData[0] as Record<string, unknown>
            const nuevaDeuda = (Number(proveedor.deuda) || 0) + selectedGasto.saldoPendiente

            await insforge.database.from("proveedores").update({ deuda: nuevaDeuda, updated_at: nowISO() }).eq("id", proveedor.id as string)
          }
        }
      }

      toast({ title: "Éxito", description: "Gasto actualizado correctamente" })
      setIsEditOpen(false)
      setIsEditConfirmOpen(false)
      resetForm()
    } catch (error) {
      console.error("Error updating gasto:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el gasto",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteGasto = (gasto: Gasto) => {
    setGastoToDelete(gasto)
    setIsDeleteOpen(true)
  }

  const confirmDeleteGasto = async () => {
    if (!gastoToDelete) return

    try {
      setSaving(true)
      const insforge = getInsforge()

      if (gastoToDelete.proveedor && gastoToDelete.proveedor !== "Sin proveedor") {
        const { data: proveedorData } = await insforge.database.from("proveedores").select().eq("nombre", gastoToDelete.proveedor).limit(1)

        if (proveedorData && proveedorData.length > 0) {
          const proveedor = proveedorData[0] as Record<string, unknown>
          const nuevaDeuda = Math.max(0, (Number(proveedor.deuda) || 0) - gastoToDelete.saldoPendiente)

          await insforge.database.from("proveedores").update({ deuda: nuevaDeuda, updated_at: nowISO() }).eq("id", proveedor.id as string)
        }
      }

      await insforge.database.from("gastos").delete().eq("id", gastoToDelete.id)

      toast({ title: "Éxito", description: "Gasto eliminado correctamente" })
      setIsDeleteOpen(false)
      setGastoToDelete(null)
    } catch (error) {
      console.error("Error deleting gasto:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar el gasto",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleAbono = () => {
    if (
      !selectedGasto ||
      !user ||
      abonoData.monto <= 0 ||
      abonoData.monto > selectedGasto.saldoPendiente
    ) {
      toast({
        title: "Error",
        description: "Por favor completa todos los campos requeridos y verifica el monto",
        variant: "destructive",
      })
      return
    }
    setShowAbonoConfirm(true)
  }

  const confirmAbono = async () => {
    if (!selectedGasto || !user) return
    
    try {
      setSaving(true)
      const insforge = getInsforge()

      // Upload receipt if provided
      let comprobanteUrl = ""
      let comprobanteNombre = ""

      if (abonoData.comprobante) {
        try {
          const { uploadToStorage } = await import("@/lib/insforge")
          comprobanteUrl = await uploadToStorage(
            abonoData.comprobante,
            "comprobantes-pago",
            `gastos/${selectedGasto.id}`
          )
          comprobanteNombre = abonoData.comprobante.name
          toast({
            title: "Comprobante subido",
            description: "El comprobante de pago se subió correctamente",
          })
        } catch (uploadError) {
          console.error("Error uploading receipt:", uploadError)
          toast({
            title: "Advertencia",
            description: "El abono se registrará pero el comprobante no se pudo subir",
            variant: "destructive",
          })
        }
      }

      const nuevoMontoPagado = selectedGasto.montoPagado + abonoData.monto
      const nuevoSaldoPendiente = selectedGasto.valor - nuevoMontoPagado

      let nuevoEstadoPago: "Pendiente" | "Parcial" | "Pagado"
      if (nuevoMontoPagado === 0) nuevoEstadoPago = "Pendiente"
      else if (nuevoMontoPagado >= selectedGasto.valor) nuevoEstadoPago = "Pagado"
      else nuevoEstadoPago = "Parcial"

      const nuevoHistorial = [
        ...(selectedGasto.historialPagos || []),
        {
          fecha: getBogotaDate().toISOString(),
          monto: abonoData.monto,
          usuario: user.nombre,
          nota: abonoData.nota,
          comprobanteUrl: comprobanteUrl || undefined,
        },
      ]

      // Create receipt record
      const nuevoComprobante: ComprobantePago = {
        id: generateId(),
        url: comprobanteUrl,
        nombreArchivo: comprobanteNombre,
        fechaSubida: nowISO(),
        monto: abonoData.monto,
        usuario: user.nombre,
        nota: abonoData.nota,
      }

      const comprobantesActualizados = [
        ...(selectedGasto.comprobantesPago || []),
        ...(comprobanteUrl ? [nuevoComprobante] : []),
      ]

      await insforge.database.from("gastos").update({
        estado_pago: nuevoEstadoPago,
        monto_pagado: nuevoMontoPagado,
        saldo_pendiente: nuevoSaldoPendiente,
        historial_pagos: nuevoHistorial,
        comprobantes_pago: comprobantesActualizados,
        updated_at: nowISO(),
      }).eq("id", selectedGasto.id)

      // Update supplier debt
      if (selectedGasto.proveedor && selectedGasto.proveedor !== "Sin proveedor") {
        const { data: proveedorData } = await insforge.database.from("proveedores").select().eq("nombre", selectedGasto.proveedor).limit(1)

        if (proveedorData && proveedorData.length > 0) {
          const proveedor = proveedorData[0] as Record<string, unknown>
          const nuevaDeuda = Math.max(0, (Number(proveedor.deuda) || 0) - abonoData.monto)

          await insforge.database.from("proveedores").update({ deuda: nuevaDeuda, updated_at: nowISO() }).eq("id", proveedor.id as string)
        }
      }

      // If this is a purchase-related expense, also update the compra status if fully paid
      if (selectedGasto.esCompra && selectedGasto.compraId && nuevoEstadoPago === "Pagado") {
        const { data: compraData } = await insforge.database.from("compras").select("estado").eq("id", selectedGasto.compraId).limit(1)
        if (compraData && compraData.length > 0 && (compraData[0] as Record<string, unknown>).estado !== "Cancelada") {
          await insforge.database.from("compras").update({
            estado: "Recibida",
            updated_at: nowISO(),
          }).eq("id", selectedGasto.compraId)
        }
      }

      toast({ title: "Éxito", description: "Abono registrado correctamente" })
      setShowAbonoConfirm(false)
      setIsAbonoOpen(false)
      setAbonoData({ monto: 0, nota: "", comprobante: null })
      resetForm()
    } catch (error) {
      console.error("Error creating abono:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el abono",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const gastosFiltrados = gastos.filter((gasto) => {
    const search = busqueda.trim().toLowerCase()
    const matchBusqueda =
      !search ||
      gasto.nombre.toLowerCase().includes(search) ||
      gasto.categoria.toLowerCase().includes(search) ||
      (gasto.proveedor || "").toLowerCase().includes(search) ||
      (gasto.numeroComprobante || "").toLowerCase().includes(search)

    const matchEstado = filtroEstado === "todos" || gasto.estadoPago === filtroEstado
    const matchCategoria = filtroCategoria === "todos" || gasto.categoria === filtroCategoria
    const matchProveedor = filtroProveedor === "todos" || (gasto.proveedor || "Sin proveedor") === filtroProveedor
    const matchTipo =
      filtroTipo === "todos" ||
      (filtroTipo === "pedido" && gasto.esCompra) ||
      (filtroTipo === "gasto" && !gasto.esCompra)

    const fechaGasto = gasto.fecha
    const desde = filtroFechaDesde ? parseDateAsBogota(filtroFechaDesde) : null
    const hasta = filtroFechaHasta ? parseDateAsBogota(filtroFechaHasta) : null
    if (hasta) hasta.setUTCHours(23, 59, 59, 999)

    const matchFechaDesde = !desde || fechaGasto >= desde
    const matchFechaHasta = !hasta || fechaGasto <= hasta

    return matchBusqueda && matchEstado && matchCategoria && matchProveedor && matchTipo && matchFechaDesde && matchFechaHasta
  })

  const totalFiltrado = gastosFiltrados.reduce((sum, g) => sum + g.valor, 0)
  const pendienteFiltrado = gastosFiltrados.reduce((sum, g) => sum + g.saldoPendiente, 0)
  const proveedoresFiltro = Array.from(
    new Set(gastos.map((g) => g.proveedor || "Sin proveedor").filter(Boolean))
  ).sort()
  const hasActiveFilters =
    !!busqueda ||
    filtroEstado !== "todos" ||
    filtroCategoria !== "todos" ||
    filtroProveedor !== "todos" ||
    filtroTipo !== "todos" ||
    !!filtroFechaDesde ||
    !!filtroFechaHasta

  const clearFilters = () => {
    setBusqueda("")
    setFiltroEstado("todos")
    setFiltroCategoria("todos")
    setFiltroProveedor("todos")
    setFiltroTipo("todos")
    setFiltroFechaDesde("")
    setFiltroFechaHasta("")
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value)
  }

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "Pagado":
        return (
          <Badge className="bg-green-600">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Pagado
          </Badge>
        )
      case "Parcial":
        return (
          <Badge className="bg-yellow-600">
            <Clock className="h-3 w-3 mr-1" />
            Parcial
          </Badge>
        )
      case "Pendiente":
        return (
          <Badge variant="destructive">
            <AlertCircle className="h-3 w-3 mr-1" />
            Pendiente
          </Badge>
        )
      default:
        return <Badge>{estado}</Badge>
    }
  }

  const totalGastos = gastos.reduce((sum, g) => sum + g.valor, 0)
  const totalPagado = gastos.reduce((sum, g) => sum + g.montoPagado, 0)
  const totalPendiente = gastos.reduce((sum, g) => sum + g.saldoPendiente, 0)
  const gastosPendientes = gastos.filter((g) => g.estadoPago === "Pendiente").length

  const openViewDialog = (gasto: Gasto) => {
    setSelectedGasto(gasto)
    setIsViewOpen(true)
  }

  const openEditDialog = (gasto: Gasto) => {
    setSelectedGasto(gasto)

    const proveedorEncontrado = proveedores.find((p) => p.nombre === gasto.proveedor)

    setFormData({
      nombre: gasto.nombre,
      descripcion: gasto.descripcion,
      categoria: gasto.categoria,
      fecha: gasto.fecha.toISOString().split("T")[0],
      valor: gasto.valor,
      proveedor: gasto.proveedor,
      proveedorId: gasto.proveedorId || proveedorEncontrado?.id || "", // ✅ FIX
      estadoPago: gasto.estadoPago,
      montoPagado: gasto.montoPagado,
    })

    setIsEditOpen(true)
  }

  return (
    <ProtectedRoute>
      <div className="flex-1 flex flex-col">
        <PageHeader title="Gastos" description="Gestiona y controla los gastos o deudas de tu negocio" className="mb-4" />

        <div className="flex-1 overflow-auto px-6 py-4">
          <div className="space-y-4">
            {/* Stats Cards */}
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <Card className="hover:shadow-md transition-all duration-200 border-l-4 border-l-primary">
                <CardHeader className="flex flex-row items-center justify-between p-4 pb-2 space-y-0">
                  <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Total Gastos</CardTitle>
                  <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center">
                    <Receipt className="h-3.5 w-3.5 text-primary" />
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-1">
                  <div className="text-xl font-bold bg-linear-to-br from-primary to-primary/60 bg-clip-text text-transparent">
                    {formatCurrency(totalGastos)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {gastos.length} registro{gastos.length !== 1 ? "s" : ""}
                  </p>
                </CardContent>
              </Card>

              <Card className="hover:shadow-md transition-all duration-200 border-l-4 border-l-green-500">
                <CardHeader className="flex flex-row items-center justify-between p-4 pb-2 space-y-0">
                  <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Total Pagado</CardTitle>
                  <div className="h-7 w-7 rounded-full bg-green-500/10 flex items-center justify-center">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-1">
                  <div className="text-xl font-bold text-green-600">{formatCurrency(totalPagado)}</div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {((totalPagado / totalGastos) * 100 || 0).toFixed(1)}% del total
                  </p>
                </CardContent>
              </Card>

              <Card className="hover:shadow-md transition-all duration-200 border-l-4 border-l-destructive">
                <CardHeader className="flex flex-row items-center justify-between p-4 pb-2 space-y-0">
                  <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Total Pendiente</CardTitle>
                  <div className="h-7 w-7 rounded-full bg-destructive/10 flex items-center justify-center">
                    <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-1">
                  <div className="text-xl font-bold text-destructive">{formatCurrency(totalPendiente)}</div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {gastosPendientes} gasto{gastosPendientes !== 1 ? "s" : ""} pendiente
                    {gastosPendientes !== 1 ? "s" : ""}
                  </p>
                </CardContent>
              </Card>

              <Card className="hover:shadow-md transition-all duration-200 border-l-4 border-l-blue-500">
                <CardHeader className="flex flex-row items-center justify-between p-4 pb-2 space-y-0">
                  <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Este Mes</CardTitle>
                  <div className="h-7 w-7 rounded-full bg-blue-500/10 flex items-center justify-center">
                    <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-1">
                  <div className="text-xl font-bold text-blue-600">
                    {formatCurrency(
                      gastos
                        .filter((g) => {
                          const gastoMonth = g.fecha.getMonth()
                          const gastoYear = g.fecha.getFullYear()
                          const now = new Date()
                          return gastoMonth === now.getMonth() && gastoYear === now.getFullYear()
                        })
                        .reduce((sum, g) => sum + g.valor, 0)
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">Gastos del mes actual</p>
                </CardContent>
              </Card>
            </div>

            {/* Filters and Actions */}
            <Card className="shadow-sm">
              <CardContent className="p-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-3 items-end">
                  {/* Buscar — 2 cols */}
                  <div className="space-y-1.5 col-span-2">
                    <Label className="text-xs font-semibold text-muted-foreground">Buscar</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Nombre, comprobante o proveedor"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>

                  {/* Desde */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Desde</Label>
                    <Input type="date" value={filtroFechaDesde} onChange={(e) => setFiltroFechaDesde(e.target.value)} />
                  </div>

                  {/* Hasta */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Hasta</Label>
                    <Input type="date" value={filtroFechaHasta} onChange={(e) => setFiltroFechaHasta(e.target.value)} />
                  </div>

                  {/* Proveedor */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Proveedor</Label>
                    <Select value={filtroProveedor} onValueChange={setFiltroProveedor}>
                      <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos</SelectItem>
                        {proveedoresFiltro.map((p) => (
                          <SelectItem key={p} value={p}>{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Tipo */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Tipo</Label>
                    <Select value={filtroTipo} onValueChange={setFiltroTipo}>
                      <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos</SelectItem>
                        <SelectItem value="gasto">Gasto</SelectItem>
                        <SelectItem value="pedido">Pedido</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Estado */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Estado</Label>
                    <Select value={filtroEstado} onValueChange={setFiltroEstado}>
                      <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos</SelectItem>
                        <SelectItem value="Pendiente">Pendiente</SelectItem>
                        <SelectItem value="Parcial">Parcial</SelectItem>
                        <SelectItem value="Pagado">Pagado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Categoría + botones */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Categoría</Label>
                    <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
                      <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todas</SelectItem>
                        {CATEGORIAS_GASTOS.map((cat) => (
                          <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Fila de acciones */}
                <div className="flex items-center justify-between mt-3 pt-3 border-t">
                  <Button variant="outline" size="sm" onClick={clearFilters} disabled={!hasActiveFilters}>
                    Limpiar filtros
                  </Button>
                  <Button onClick={() => setIsCreateOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Nuevo Gasto
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Gastos Table */}
            <Card className="shadow-md">
              <CardHeader className="border-b bg-muted/30">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <CardTitle className="text-lg">Gastos Registrados</CardTitle>
                    <CardDescription>
                      {gastosFiltrados.length} de {gastos.length} registro{gastos.length !== 1 ? "s" : ""}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="px-3 py-1">
                      Mostrando {gastosFiltrados.length} de {gastos.length}
                    </Badge>
                    <Badge variant="outline" className="px-3 py-1">
                      <Receipt className="h-3 w-3 mr-1" />
                      Total filtrado: {formatCurrency(totalFiltrado)}
                    </Badge>
                    <Badge variant="outline" className="px-3 py-1">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      Pendiente: {formatCurrency(pendienteFiltrado)}
                    </Badge>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                {loading ? (
                  <div className="flex items-center justify-center h-64">
                    <div className="text-center space-y-3">
                      <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
                      <p className="text-sm text-muted-foreground">Cargando gastos...</p>
                    </div>
                  </div>
                ) : gastosFiltrados.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 gap-3">
                    <div className="h-16 w-16 rounded-full bg-muted/30 flex items-center justify-center">
                      <Receipt className="h-8 w-8 text-muted-foreground/50" />
                    </div>
                    <div className="text-center">
                      <p className="font-medium text-muted-foreground">No hay gastos registrados</p>
                      <p className="text-sm text-muted-foreground/70 mt-1">Comienza registrando un nuevo gasto</p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Vista móvil: Cards */}
                    <div className="lg:hidden space-y-3 p-4">
                      {gastosFiltrados.map((gasto) => (
                        <div
                          key={gasto.id}
                          className="border rounded-lg p-4 space-y-3 cursor-pointer hover:bg-muted/30 transition-colors"
                          onClick={() => openViewDialog(gasto)}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-semibold">{gasto.nombre}</p>
                              {gasto.descripcion && (
                                <p className="text-xs text-muted-foreground line-clamp-1">{gasto.descripcion}</p>
                              )}
                            </div>
                            {getEstadoBadge(gasto.estadoPago)}
                          </div>

                          <div className="flex items-center gap-3 text-sm">
                            <Badge variant="outline">{gasto.categoria}</Badge>
                            <span className="text-muted-foreground">{gasto.fecha.toLocaleDateString("es-CO")}</span>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t">
                            <div className="text-sm">
                              <span className="text-muted-foreground">Pagado: </span>
                              <span className="text-green-600 font-medium">{formatCurrency(gasto.montoPagado)}</span>
                            </div>
                            <div className="text-right">
                              <p className="font-bold">{formatCurrency(gasto.valor)}</p>
                              {gasto.saldoPendiente > 0 && (
                                <p className="text-xs text-destructive">Pend: {formatCurrency(gasto.saldoPendiente)}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2" onClick={(e) => e.stopPropagation()}>
                            {gasto.saldoPendiente > 0 && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedGasto(gasto)
                                  setIsAbonoOpen(true)
                                }}
                                className="text-green-600"
                              >
                                <DollarSign className="h-4 w-4 mr-1" />
                                Abonar
                              </Button>
                            )}
                            <Button variant="outline" size="sm" onClick={() => openEditDialog(gasto)}>
                              <Edit className="h-4 w-4 mr-1" />
                              Editar
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Vista desktop: Tabla */}
                    <div className="hidden lg:block overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableHead className="font-semibold">Comprobante</TableHead>
                            <TableHead className="font-semibold">Nombre</TableHead>
                            <TableHead className="font-semibold">Categoría</TableHead>
                            <TableHead className="font-semibold">Proveedor</TableHead>
                            <TableHead className="font-semibold">Fecha</TableHead>
                            <TableHead className="text-right font-semibold">Valor Total</TableHead>
                            <TableHead className="text-right font-semibold">Pagado</TableHead>
                            <TableHead className="text-right font-semibold">Pendiente</TableHead>
                            <TableHead className="font-semibold">Estado</TableHead>
                            <TableHead className="font-semibold">Tipo</TableHead>
                            <TableHead className="text-right font-semibold">Acciones</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {gastosFiltrados.map((gasto) => (
                            <TableRow key={gasto.id} className="hover:bg-muted/30 transition-colors">
                              <TableCell className="py-4">
                                <span className="font-mono text-sm font-semibold text-primary">{gasto.numeroComprobante}</span>
                              </TableCell>
                              <TableCell className="py-4">
                                <div>
                                  <div className="font-semibold text-foreground">{gasto.nombre}</div>
                                  {gasto.descripcion && (
                                    <div className="text-xs text-muted-foreground truncate max-w-62.5 mt-0.5">
                                      {gasto.descripcion}
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className="font-medium">
                                  {gasto.categoria}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm font-medium">{gasto.proveedor || "-"}</span>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1.5 text-sm">
                                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                                  {gasto.fecha.toLocaleDateString("es-CO")}
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <span className="font-bold text-foreground">{formatCurrency(gasto.valor)}</span>
                              </TableCell>
                              <TableCell className="text-right">
                                <span className="font-semibold text-green-600">{formatCurrency(gasto.montoPagado)}</span>
                              </TableCell>
                              <TableCell className="text-right">
                                <span className="font-semibold text-destructive">{formatCurrency(gasto.saldoPendiente)}</span>
                              </TableCell>
                              <TableCell>{getEstadoBadge(gasto.estadoPago)}</TableCell>
                              <TableCell>
                                {gasto.esCompra ? (
                                  <Badge className="bg-blue-600 hover:bg-blue-700 gap-1">
                                    <ShoppingBag className="h-3 w-3" />
                                    Pedido
                                  </Badge>
                                ) : (
                                  <Badge variant="secondary" className="gap-1">
                                    <Receipt className="h-3 w-3" />
                                    Gasto
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-end gap-2">
                                  <Button variant="ghost" size="icon" onClick={() => openViewDialog(gasto)} title="Ver detalles">
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                  {gasto.saldoPendiente > 0 && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => {
                                        setSelectedGasto(gasto)
                                        setIsAbonoOpen(true)
                                      }}
                                      className="text-green-600 hover:text-green-700"
                                      title="Abonar"
                                    >
                                      <DollarSign className="h-4 w-4" />
                                    </Button>
                                  )}
                                  <Button variant="ghost" size="icon" onClick={() => openEditDialog(gasto)} title="Editar">
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDeleteGasto(gasto)}
                                    className="text-destructive hover:text-destructive"
                                    title="Eliminar"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Create Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Registrar Nuevo Gasto</DialogTitle>
              <DialogDescription>Completa los datos del gasto a registrar</DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre del Gasto *</Label>
                  <Input
                    id="nombre"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    placeholder="Ej: Arriendo enero"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="categoria">Categoría *</Label>
                  <Select value={formData.categoria} onValueChange={(value) => setFormData({ ...formData, categoria: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIAS_GASTOS.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="descripcion">Descripción</Label>
                <Textarea
                  id="descripcion"
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  placeholder="Descripción opcional del gasto"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fecha">Fecha *</Label>
                  <Input
                    id="fecha"
                    type="date"
                    value={formData.fecha}
                    onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="valor">Valor Total *</Label>
                  <Input
                    id="valor"
                    type="number"
                    min={0}
                    value={formData.valor}
                    onChange={(e) => setFormData({ ...formData, valor: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="proveedor">Proveedor</Label>
                  <Select
                    value={formData.proveedorId || "none"}
                    onValueChange={(value) => {
                      if (value === "none") {
                        setFormData({ ...formData, proveedor: "Sin proveedor", proveedorId: "" })
                        return
                      }
                      const selectedProv = proveedores.find((p) => p.id === value)
                      setFormData({
                        ...formData,
                        proveedorId: value,
                        proveedor: selectedProv?.nombre || "Sin proveedor",
                      })
                    }}
                  >
                    <SelectTrigger className="bg-transparent">
                      <SelectValue placeholder="Seleccionar proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sin proveedor</SelectItem>
                      {proveedores.map((proveedor) => (
                        <SelectItem key={proveedor.id} value={proveedor.id}>
                          {proveedor.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="estadoPago">Estado de Pago *</Label>
                  <Select
                    value={formData.estadoPago}
                    onValueChange={(value: any) => setFormData({ ...formData, estadoPago: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Pendiente">Pendiente</SelectItem>
                      <SelectItem value="Parcial">Parcial</SelectItem>
                      <SelectItem value="Pagado">Pagado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="montoPagado">Monto Pagado</Label>
                <Input
                  id="montoPagado"
                  type="number"
                  min={0}
                  max={formData.valor}
                  value={formData.montoPagado}
                  onChange={(e) => setFormData({ ...formData, montoPagado: parseFloat(e.target.value) || 0 })}
                  placeholder="0"
                />
              </div>

              <p className="text-xs text-muted-foreground">
                Saldo pendiente: {formatCurrency(formData.valor - formData.montoPagado)}
              </p>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateOpen(false); resetForm() }}>
                Cancelar
              </Button>
              <Button onClick={handleCreateGasto} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Registrar Gasto
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit, View, Abono, Delete, Confirm dialogs: QUEDAN IGUAL QUE LOS TUYOS */}
        {/* ✅ Nota: aquí abajo NO cambié tu UI, solo ya quedó corregido lo que rompía TypeScript. */}

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Editar Gasto</DialogTitle>
              <DialogDescription>Modifica los datos del gasto</DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-nombre">Nombre del Gasto *</Label>
                  <Input
                    id="edit-nombre"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-categoria">Categoría *</Label>
                  <Select value={formData.categoria} onValueChange={(value) => setFormData({ ...formData, categoria: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIAS_GASTOS.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-descripcion">Descripción</Label>
                <Textarea
                  id="edit-descripcion"
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-fecha">Fecha *</Label>
                <Input
                  id="edit-fecha"
                  type="date"
                  value={formData.fecha}
                  onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-proveedor">Proveedor</Label>
                <Select
                  value={formData.proveedorId || "none"}
                  onValueChange={(value) => {
                    if (value === "none") {
                      setFormData({ ...formData, proveedorId: "", proveedor: "Sin proveedor" })
                      return
                    }
                    const selectedProv = proveedores.find((p) => p.id === value)
                    setFormData({
                      ...formData,
                      proveedorId: value,
                      proveedor: selectedProv?.nombre || "Sin proveedor",
                    })
                  }}
                >
                  <SelectTrigger className="bg-transparent">
                    <SelectValue placeholder="Seleccionar proveedor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin proveedor</SelectItem>
                    {proveedores.map((proveedor) => (
                      <SelectItem key={proveedor.id} value={proveedor.id}>
                        {proveedor.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="bg-muted/50 p-4 rounded-md space-y-2">
                <p className="text-sm font-medium text-muted-foreground">Campos no editables (usar "Abonar" para pagos)</p>
                <div className="grid grid-cols-2 gap-4 opacity-60">
                  <div>
                    <Label className="text-xs">Valor Total</Label>
                    <p className="text-sm font-semibold">{formatCurrency(selectedGasto?.valor || 0)}</p>
                  </div>
                  <div>
                    <Label className="text-xs">Estado de Pago</Label>
                    <p className="text-sm font-semibold">{selectedGasto?.estadoPago}</p>
                  </div>
                  <div>
                    <Label className="text-xs">Monto Pagado</Label>
                    <p className="text-sm font-semibold">{formatCurrency(selectedGasto?.montoPagado || 0)}</p>
                  </div>
                  <div>
                    <Label className="text-xs">Saldo Pendiente</Label>
                    <p className="text-sm font-semibold">{formatCurrency(selectedGasto?.saldoPendiente || 0)}</p>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsEditOpen(false); resetForm() }}>
                Cancelar
              </Button>
              <Button onClick={handleUpdateGasto} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Actualizar Gasto
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* View Dialog */}
        <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Detalles del Gasto</DialogTitle>
              <DialogDescription>Información completa del gasto</DialogDescription>
            </DialogHeader>

            {selectedGasto && (
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Comprobante</Label>
                    <p className="font-mono font-semibold text-primary">{selectedGasto.numeroComprobante}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Fecha</Label>
                    <p>{selectedGasto.fecha.toLocaleDateString("es-CO")}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Nombre</Label>
                    <p className="font-medium">{selectedGasto.nombre}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Categoría</Label>
                    <p>
                      <Badge variant="outline">{selectedGasto.categoria}</Badge>
                    </p>
                  </div>
                </div>

                {selectedGasto.descripcion && (
                  <div>
                    <Label className="text-muted-foreground">Descripción</Label>
                    <p className="text-sm">{selectedGasto.descripcion}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Proveedor</Label>
                    <p>{selectedGasto.proveedor || "-"}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Estado de Pago</Label>
                    <p>{getEstadoBadge(selectedGasto.estadoPago)}</p>
                  </div>
                </div>

                {selectedGasto.esCompra && selectedGasto.numeroCompra && (
                  <div className="border rounded-lg p-4 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
                    <div className="flex items-center gap-2 mb-2">
                      <ShoppingBag className="h-4 w-4 text-blue-600" />
                      <Label className="text-blue-900 dark:text-blue-200 font-semibold">Información del Pedido</Label>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Número de Compra</p>
                        <p className="font-mono font-semibold text-blue-600">{selectedGasto.numeroCompra}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Tipo</p>
                        <Badge className="bg-blue-600 hover:bg-blue-700">
                          <ShoppingBag className="h-3 w-3 mr-1" />
                          Pedido a Proveedor
                        </Badge>
                      </div>
                    </div>
                  </div>
                )}

                <div className="border-t pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-muted-foreground">Valor Total</Label>
                      <p className="text-xl font-bold">{formatCurrency(selectedGasto.valor)}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Monto Pagado</Label>
                      <p className="text-lg font-semibold text-green-600">{formatCurrency(selectedGasto.montoPagado)}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Saldo Pendiente</Label>
                    <p className="text-lg font-semibold text-destructive">{formatCurrency(selectedGasto.saldoPendiente)}</p>
                  </div>
                </div>

                {selectedGasto.historialPagos && selectedGasto.historialPagos.length > 0 && (
                  <div className="border-t pt-4">
                    <Label className="text-muted-foreground mb-3 block">Historial de Pagos</Label>
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {selectedGasto.historialPagos.map((pago, index) => (
                        <div key={index} className="bg-muted/50 p-4 rounded-lg border border-border/50">
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <DollarSign className="h-4 w-4 text-green-600" />
                                <p className="font-bold text-green-600 text-lg">{formatCurrency(pago.monto)}</p>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">
                                <Calendar className="h-3 w-3 inline mr-1" />
                                {pago.fecha.toLocaleString("es-CO")}
                              </p>
                              <p className="text-xs mt-1">{pago.usuario}</p>
                              {pago.nota && (
                                <p className="text-xs italic mt-2 bg-background/50 p-2 rounded">{pago.nota}</p>
                              )}
                              {pago.comprobanteUrl && (
                                <div className="mt-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => window.open(pago.comprobanteUrl, "_blank")}
                                    className="text-xs"
                                  >
                                    <FileCheck className="h-3 w-3 mr-1" />
                                    Ver comprobante
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Comprobantes de Pago */}
                {selectedGasto.comprobantesPago && selectedGasto.comprobantesPago.length > 0 && (
                  <div className="border-t pt-4">
                    <div className="flex items-center gap-2 mb-3">
                      <FileCheck className="h-4 w-4 text-blue-600" />
                      <Label className="text-muted-foreground">Comprobantes de Pago ({selectedGasto.comprobantesPago.length})</Label>
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {selectedGasto.comprobantesPago.map((comprobante) => (
                        <div
                          key={comprobante.id}
                          className="flex items-center gap-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800"
                        >
                          <FileCheck className="h-5 w-5 text-blue-600 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-blue-900 dark:text-blue-200 truncate">
                              {comprobante.nombreArchivo}
                            </p>
                            <div className="flex gap-3 text-xs text-blue-700 dark:text-blue-400">
                              <span>{formatCurrency(comprobante.monto)}</span>
                              <span>•</span>
                              <span>{new Date(comprobante.fechaSubida).toLocaleDateString("es-CO")}</span>
                              <span>•</span>
                              <span>{comprobante.usuario}</span>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(comprobante.url, "_blank")}
                            className="flex-shrink-0"
                          >
                            <Eye className="h-3 w-3 mr-1" />
                            Ver
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t pt-4 text-xs text-muted-foreground">
                  <p>Registrado por: {selectedGasto.createdBy}</p>
                  <p>Fecha de registro: {selectedGasto.createdAt.toLocaleString("es-CO")}</p>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsViewOpen(false)}>
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Abono Dialog */}
        <Dialog open={isAbonoOpen} onOpenChange={setIsAbonoOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Abonar a Gasto</DialogTitle>
              <DialogDescription>Registra un pago parcial o total del gasto</DialogDescription>
            </DialogHeader>

            {selectedGasto && (
              <div className="space-y-4 py-4">
                <div className="bg-muted/50 p-3 rounded-md space-y-1">
                  <p className="text-sm font-medium">{selectedGasto.nombre}</p>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Valor total:</span>
                    <span className="font-semibold">{formatCurrency(selectedGasto.valor)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Pagado:</span>
                    <span className="font-semibold text-green-600">{formatCurrency(selectedGasto.montoPagado)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Saldo pendiente:</span>
                    <span className="font-semibold text-destructive">{formatCurrency(selectedGasto.saldoPendiente)}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="abono-monto">Monto del Abono *</Label>
                  <Input
                    id="abono-monto"
                    type="number"
                    min={0}
                    max={selectedGasto.saldoPendiente}
                    value={abonoData.monto}
                    onChange={(e) => setAbonoData({ ...abonoData, monto: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                  />
                  <p className="text-xs text-muted-foreground">Máximo: {formatCurrency(selectedGasto.saldoPendiente)}</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="abono-nota">Nota (opcional)</Label>
                  <Textarea
                    id="abono-nota"
                    value={abonoData.nota}
                    onChange={(e) => setAbonoData({ ...abonoData, nota: e.target.value })}
                    placeholder="Ej: Pago mensual, abono inicial..."
                    rows={3}
                  />
                </div>

                {/* Comprobante de pago */}
                <div className="space-y-2">
                  <Label>Comprobante de Pago (opcional)</Label>
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1"
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        {abonoData.comprobante ? "Cambiar archivo" : "Subir comprobante"}
                      </Button>
                      {abonoData.comprobante && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setAbonoData({ ...abonoData, comprobante: null })
                            if (fileInputRef.current) fileInputRef.current.value = ""
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      )}
                    </div>
                    
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          // Validate file size (max 5MB)
                          if (file.size > 5 * 1024 * 1024) {
                            toast({
                              title: "Error",
                              description: "El archivo no debe superar los 5MB",
                              variant: "destructive",
                            })
                            e.target.value = ""
                            return
                          }
                          setAbonoData({ ...abonoData, comprobante: file })
                        }
                      }}
                      className="hidden"
                    />

                    {abonoData.comprobante && (
                      <div className="flex items-center gap-2 p-3 rounded-md bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
                        <FileCheck className="h-5 w-5 text-green-600" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-green-900 dark:text-green-200 truncate">
                            {abonoData.comprobante.name}
                          </p>
                          <p className="text-xs text-green-700 dark:text-green-400">
                            {(abonoData.comprobante.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Formatos aceptados: Imágenes (JPG, PNG) o PDF. Máximo 5MB
                  </p>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsAbonoOpen(false); setAbonoData({ monto: 0, nota: "", comprobante: null }); if (fileInputRef.current) fileInputRef.current.value = "" }}>
                Cancelar
              </Button>
              <Button onClick={handleAbono} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Registrar Abono
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* AlertDialog - Confirmar Abono */}
        <AlertDialog open={showAbonoConfirm} onOpenChange={setShowAbonoConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-green-600" />
                ¿Confirmar Abono?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {selectedGasto && (
                  <div className="space-y-3 mt-3">
                    <p>Estás por registrar un abono al gasto <span className="font-semibold text-slate-900">{selectedGasto.nombre}</span></p>
                    <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Monto del abono:</span>
                        <span className="font-bold text-green-600">{formatCurrency(abonoData.monto)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Saldo pendiente:</span>
                        <span className="font-semibold">{formatCurrency(selectedGasto.saldoPendiente)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Nuevo saldo:</span>
                        <span className="font-bold text-blue-600">{formatCurrency(selectedGasto.saldoPendiente - abonoData.monto)}</span>
                      </div>
                      {abonoData.comprobante && (
                        <div className="flex justify-between items-center pt-2 border-t">
                          <span className="text-slate-600 dark:text-slate-400">Comprobante:</span>
                          <span className="text-xs text-green-600 flex items-center gap-1">
                            <FileCheck className="h-3 w-3" />
                            {abonoData.comprobante.name}
                          </span>
                        </div>
                      )}
                    </div>
                    {abonoData.nota && (
                      <div className="bg-blue-50 dark:bg-blue-950/20 p-2 rounded border border-blue-200 dark:border-blue-800">
                        <p className="text-xs text-blue-700 dark:text-blue-400">
                          <span className="font-semibold">Nota:</span> {abonoData.nota}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent">Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmAbono}
                disabled={saving}
                className="bg-green-600 hover:bg-green-700"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Procesando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirmar Abono
                  </>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Confirmation */}
        <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar Eliminación</DialogTitle>
              <DialogDescription>
                ¿Estás seguro de que deseas eliminar este gasto? Esta acción no se puede deshacer.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>
                Cancelar
              </Button>
              <Button variant="destructive" onClick={confirmDeleteGasto} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Eliminar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Create Confirmation */}
        <Dialog open={isCreateConfirmOpen} onOpenChange={setIsCreateConfirmOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar Registro</DialogTitle>
              <DialogDescription>¿Deseas registrar este gasto?</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateConfirmOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={confirmCreateGasto} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Confirmar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Confirmation */}
        <Dialog open={isEditConfirmOpen} onOpenChange={setIsEditConfirmOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar Actualización</DialogTitle>
              <DialogDescription>¿Deseas actualizar este gasto?</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditConfirmOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={confirmUpdateGasto} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Confirmar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  )
}