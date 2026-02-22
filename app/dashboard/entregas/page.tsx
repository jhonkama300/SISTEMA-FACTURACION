"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { PageHeader } from "@/components/ui/page-header"
import { Truck, Search, CheckCircle2, MapPin, Phone, Package, X, Calendar, User, DollarSign, FileText, Clock, TrendingUp, Eye } from "lucide-react"
import {
  collection,
  getDocs,
  updateDoc,
  doc,
  Timestamp,
} from "firebase/firestore"
import { getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { ProtectedRoute } from "@/components/protected-route"
import { useToast } from "@/hooks/use-toast"

interface Entrega {
  id: string
  ventaId: string
  clienteId: string
  clienteNombre: string
  clienteDireccion: string
  clienteTelefono: string
  clienteNegocio: string
  productos: {
    nombre: string
    codigo: string
    cantidad: number
    precioUnitario: number
  }[]
  total: number
  estado: "Pendiente" | "Entregada" | "Cancelada"
  fechaCreacion: any
  fechaEntrega?: any
  horaEntrega?: string
  fechaCancelacion?: any
  distribuidorId: string
  distribuidorNombre: string
  descripcion?: string
  motivoCancelacion?: string
}

const getEstadoBadge = (estado: string) => {
  const variants: Record<string, { bg: string; text: string; label: string }> = {
    Pendiente: {
      bg: "bg-yellow-100 border-yellow-300",
      text: "text-yellow-800",
      label: "Pendiente",
    },
    Entregada: {
      bg: "bg-green-100 border-green-300",
      text: "text-green-800",
      label: "Entregada",
    },
    Cancelada: {
      bg: "bg-red-100 border-red-300",
      text: "text-red-800",
      label: "Cancelada",
    },
  }
  const variant = variants[estado] || variants.Pendiente
  return (
    <Badge className={`${variant.bg} ${variant.text} border`}>
      {variant.label}
    </Badge>
  )
}

export default function EntregasPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [entregas, setEntregas] = useState<Entrega[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [filtroEstado, setFiltroEstado] = useState("todos")
  const [loading, setLoading] = useState(true)
  const [selectedEntrega, setSelectedEntrega] = useState<Entrega | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [editingDescription, setEditingDescription] = useState<string>("")
  const [savingDescription, setSavingDescription] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [cancelingEntrega, setCancelingEntrega] = useState(false)
  const [cancelationReason, setCancelationReason] = useState("")
  const [horaEntrega, setHoraEntrega] = useState<string>("")

  // Load entregas
  useEffect(() => {
    const loadEntregas = async () => {
      if (!user?.id) {
        return
      }

      try {
        setLoading(true)
        const db = getDb()
        const entregasRef = collection(db, "entregas")

        // Load all entregas from collection
        const snapshot = await getDocs(entregasRef)
        
        let entregasData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Entrega[]

        // Filter based on user role
        if (user?.rol === "Administrador") {
          // Administrador sees all entregas
        } else if (user?.rol === "Distribuidor") {
          // Distribuidor sees only their entregas
          entregasData = entregasData.filter(e => e.distribuidorId === user.id)
        } else {
          entregasData = []
        }

        setEntregas(entregasData)
      } catch (error) {
        console.error("[v0] Error loading entregas:", error)
        toast({
          title: "Error",
          description: "No se pudieron cargar las entregas",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    loadEntregas()
  }, [user?.id, toast])

  // Update editing description when selected entrega changes
  useEffect(() => {
    if (selectedEntrega) {
      setEditingDescription(selectedEntrega.descripcion || "")
    }
  }, [selectedEntrega])

  const handleMarcarEntregada = async (entrega: Entrega) => {
    try {
      const db = getDb()
      const now = new Date()
      const horaFormato = now.toLocaleTimeString("es-CO", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })

      await updateDoc(doc(db, "entregas", entrega.id), {
        estado: "Entregada",
        fechaEntrega: Timestamp.now(),
        horaEntrega: horaFormato,
      })

      setEntregas((prev) =>
        prev.map((e) =>
          e.id === entrega.id
            ? {
                ...e,
                estado: "Entregada",
                fechaEntrega: new Date(),
                horaEntrega: horaFormato,
              }
            : e
        )
      )

      setSelectedEntrega((prev) =>
        prev?.id === entrega.id
          ? { ...prev, estado: "Entregada", fechaEntrega: new Date(), horaEntrega: horaFormato }
          : prev
      )

      toast({
        title: "Éxito",
        description: `Entrega marcada como completada a las ${horaFormato}`,
      })
    } catch (error) {
      console.error("Error updating entrega:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar la entrega",
        variant: "destructive",
      })
    }
  }

  const handleSaveDescription = async (entrega: Entrega, description: string) => {
    try {
      setSavingDescription(true)
      const db = getDb()
      
      await updateDoc(doc(db, "entregas", entrega.id), {
        descripcion: description,
      })

      setEntregas((prev) =>
        prev.map((e) =>
          e.id === entrega.id
            ? { ...e, descripcion: description }
            : e
        )
      )

      if (selectedEntrega?.id === entrega.id) {
        setSelectedEntrega({ ...selectedEntrega, descripcion: description })
      }
      
      toast({
        title: "Éxito",
        description: "Descripción guardada",
      })
    } catch (error) {
      console.error("[v0] Error saving description:", error)
      toast({
        title: "Error",
        description: "No se pudo guardar la descripción",
        variant: "destructive",
      })
    } finally {
      setSavingDescription(false)
    }
  }

  const handleCancelEntrega = async (entrega: Entrega) => {
    if (!cancelationReason.trim()) {
      toast({
        title: "Error",
        description: "Debes proporcionar una justificación para cancelar la entrega",
        variant: "destructive",
      })
      return
    }

    try {
      setCancelingEntrega(true)
      const db = getDb()

      await updateDoc(doc(db, "entregas", entrega.id), {
        estado: "Cancelada",
        fechaCancelacion: Timestamp.now(),
        motivoCancelacion: cancelationReason,
      })

      setEntregas((prev) =>
        prev.map((e) =>
          e.id === entrega.id
            ? {
                ...e,
                estado: "Cancelada",
                fechaCancelacion: new Date(),
                motivoCancelacion: cancelationReason,
              }
            : e
        )
      )

      if (selectedEntrega?.id === entrega.id) {
        setSelectedEntrega({
          ...selectedEntrega,
          estado: "Cancelada",
          fechaCancelacion: new Date(),
          motivoCancelacion: cancelationReason,
        })
      }

      toast({
        title: "Éxito",
        description: "Entrega cancelada correctamente",
      })

      setShowCancelConfirm(false)
      setCancelationReason("")
    } catch (error) {
      console.error("[v0] Error canceling entrega:", error)
      toast({
        title: "Error",
        description: "No se pudo cancelar la entrega",
        variant: "destructive",
      })
    } finally {
      setCancelingEntrega(false)
    }
  }

  const filteredEntregas = entregas.filter((entrega) => {
    const matchesBusqueda = entrega.clienteNombre
      .toLowerCase()
      .includes(busqueda.toLowerCase()) || entrega.clienteDireccion
      .toLowerCase()
      .includes(busqueda.toLowerCase())
    const matchesEstado = filtroEstado === "todos" || entrega.estado === filtroEstado
    return matchesBusqueda && matchesEstado
  })

  return (
    <ProtectedRoute requiredRole={["Administrador", "Distribuidor"]}>
      <div className="flex-1 flex flex-col bg-background">
        <PageHeader
          title="Entregas"
          description="Gestiona y registra el estado de entregas a puntos de venta"
          icon={Truck}
        />

        <div className="flex-1 overflow-auto px-6 py-6">
          <div className="space-y-6">
            {/* Filtros */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex-1 max-w-md">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por cliente o dirección..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                {["todos", "Pendiente", "Entregada", "Cancelada"].map((estado) => (
                  <Button
                    key={estado}
                    variant={filtroEstado === estado ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFiltroEstado(estado)}
                  >
                    {estado === "todos" ? "Todas" : estado}
                  </Button>
                ))}
              </div>
            </div>

            {/* Tabla de Entregas - Responsive */}
            <div className="border rounded-lg bg-card overflow-hidden shadow-sm">
              {loading ? (
                <div className="flex items-center justify-center h-96">
                  <div className="text-center text-muted-foreground">
                    <Truck className="h-12 w-12 mx-auto mb-2 opacity-30" />
                    <p>Cargando entregas...</p>
                  </div>
                </div>
              ) : filteredEntregas.length === 0 ? (
                <div className="flex items-center justify-center h-96">
                  <div className="text-center text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-2 opacity-30" />
                    <p>No hay entregas disponibles</p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Desktop View */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-100 border-b border-slate-300 hover:bg-slate-100">
                          <TableHead className="font-bold text-slate-800 py-4 px-6">Entrega ID</TableHead>
                          <TableHead className="font-bold text-slate-800 px-6">Cliente</TableHead>
                          <TableHead className="font-bold text-slate-800 hidden lg:table-cell px-6">Dirección</TableHead>
                          <TableHead className="font-bold text-slate-800 text-right px-6">Total</TableHead>
                          <TableHead className="font-bold text-slate-800 px-6">Fecha de Entrega</TableHead>
                          <TableHead className="font-bold text-slate-800 px-6">Estado</TableHead>
                          <TableHead className="font-bold text-slate-800 text-center px-6">Acción</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredEntregas.map((entrega, idx) => (
                          <TableRow
                            key={entrega.id}
                            className={`border-b border-slate-200 transition-colors ${
                              idx % 2 === 0 ? "bg-white hover:bg-blue-50" : "bg-slate-50 hover:bg-blue-50"
                            }`}
                          >
                            <TableCell className="py-4 px-6">
                              <div className="flex items-center gap-2 group">
                                <code className="text-xs font-mono bg-slate-100 px-3 py-1 rounded text-slate-800 font-semibold group-hover:bg-blue-100 transition-colors">
                                  {entrega.id.slice(0, 12)}
                                </code>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    navigator.clipboard.writeText(entrega.id)
                                    toast({
                                      title: "Copiado",
                                      description: "ID copiado al portapapeles",
                                    })
                                  }}
                                  className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0"
                                  title="Copiar ID"
                                >
                                  <DollarSign className="h-3 w-3" />
                                </Button>
                              </div>
                            </TableCell>
                            <TableCell className="px-6">
                              <div className="flex flex-col gap-0.5">
                                <p className="font-semibold text-slate-900 text-sm">{entrega.clienteNombre}</p>
                                <p className="text-xs text-slate-500">{entrega.clienteNegocio}</p>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-slate-600 hidden lg:table-cell px-6 truncate max-w-xs">
                              {entrega.clienteDireccion}
                            </TableCell>
                            <TableCell className="text-right px-6 font-bold text-slate-900 text-base">
                              ${entrega.total.toLocaleString()}
                            </TableCell>
                            <TableCell className="px-6">
                              <div className="flex flex-col gap-0.5">
                                <span className="font-medium text-slate-800 text-sm">
                                  {entrega.fechaCreacion?.toDate?.()?.toLocaleDateString?.("es-CO") ||
                                    new Date(entrega.fechaCreacion?.seconds * 1000)?.toLocaleDateString?.("es-CO")}
                                </span>
                                {entrega.horaEntrega && (
                                  <span className="flex items-center gap-1 text-xs text-slate-500">
                                    <Clock className="h-3 w-3" />
                                    {entrega.horaEntrega}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="px-6">{getEstadoBadge(entrega.estado)}</TableCell>
                            <TableCell className="text-center px-6">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedEntrega(entrega)
                                  setShowDetailModal(true)
                                }}
                                className="hover:bg-blue-100 hover:text-blue-600 text-slate-700 transition-colors"
                                title="Ver detalles"
                              >
                                <Eye className="h-5 w-5" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile/Tablet View */}
                  <div className="md:hidden">
                    <div className="space-y-3 p-4">
                      {filteredEntregas.map((entrega) => (
                        <div
                          key={entrega.id}
                          className="p-4 border border-slate-200 rounded-lg bg-white shadow-sm hover:shadow-md hover:border-blue-300 transition-all duration-200"
                        >
                          {/* Header con ID y Estado */}
                          <div className="flex items-start justify-between mb-4 pb-3 border-b border-slate-100">
                            <div className="flex-1 flex items-center gap-2">
                              <code className="text-xs font-mono bg-slate-100 px-2.5 py-1 rounded text-slate-700 font-bold">
                                {entrega.id.slice(0, 8)}
                              </code>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  navigator.clipboard.writeText(entrega.id)
                                  toast({
                                    title: "Copiado",
                                    description: "ID copiado al portapapeles",
                                  })
                                }}
                                className="opacity-70 hover:opacity-100 h-6 w-6 p-0"
                              >
                                <DollarSign className="h-3 w-3" />
                              </Button>
                            </div>
                            <div className="text-right">
                              {getEstadoBadge(entrega.estado)}
                            </div>
                          </div>

                          {/* Cliente */}
                          <div className="mb-3">
                            <p className="text-sm font-bold text-slate-900">{entrega.clienteNombre}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{entrega.clienteNegocio}</p>
                          </div>

                          {/* Total y Fecha */}
                          <div className="grid grid-cols-2 gap-3 mb-3 py-3 border-y border-slate-100">
                            <div>
                              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total</p>
                              <p className="font-bold text-slate-900 mt-1 text-lg">
                                ${entrega.total.toLocaleString()}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Fecha</p>
                              <p className="font-semibold text-slate-900 mt-1">
                                {entrega.fechaCreacion?.toDate?.()?.toLocaleDateString?.("es-CO") ||
                                  new Date(entrega.fechaCreacion?.seconds * 1000)?.toLocaleDateString?.("es-CO")}
                              </p>
                              {entrega.horaEntrega && (
                                <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                                  <Clock className="h-3 w-3" />
                                  {entrega.horaEntrega}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Dirección */}
                          <p className="text-xs text-slate-600 mb-3 flex items-center gap-1.5 line-clamp-2">
                            <MapPin className="h-4 w-4 flex-shrink-0 text-slate-400" />
                            {entrega.clienteDireccion}
                          </p>

                          {/* Botón de Acción */}
                          <Button
                            onClick={() => {
                              setSelectedEntrega(entrega)
                              setShowDetailModal(true)
                            }}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2"
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            Ver Detalles
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Modal de Detalles */}
        <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader className="pb-4 border-b">
              <DialogTitle className="text-2xl">Detalles de Entrega</DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {selectedEntrega?.id}
              </p>
            </DialogHeader>

            {selectedEntrega && (
              <div className="space-y-6 py-4">
                {/* Estado y Total */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Estado</p>
                    <div>{getEstadoBadge(selectedEntrega.estado)}</div>
                  </div>
                  <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Total a Entregar</p>
                    <p className="text-2xl font-bold text-green-700">
                      ${selectedEntrega.total.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Información del Cliente */}
                <div className="space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Información del Cliente
                  </h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="p-3 rounded-lg bg-muted">
                      <p className="text-xs text-muted-foreground font-medium mb-1">Nombre</p>
                      <p className="font-medium">{selectedEntrega.clienteNombre}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted">
                      <p className="text-xs text-muted-foreground font-medium mb-1">Negocio</p>
                      <p className="font-medium">{selectedEntrega.clienteNegocio}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted col-span-2">
                      <p className="text-xs text-muted-foreground font-medium mb-1">Dirección</p>
                      <p className="font-medium">{selectedEntrega.clienteDireccion}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted col-span-2">
                      <p className="text-xs text-muted-foreground font-medium mb-1 flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        Teléfono
                      </p>
                      <p className="font-medium">{selectedEntrega.clienteTelefono}</p>
                    </div>
                  </div>
                </div>

                {/* Productos */}
                <div className="space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Productos ({selectedEntrega.productos.length})
                  </h3>
                  <div className="space-y-2">
                    {selectedEntrega.productos.map((producto, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-muted text-sm">
                        <div className="flex items-start justify-between mb-1">
                          <div>
                            <p className="font-medium">{producto.nombre}</p>
                            <p className="text-xs text-muted-foreground">{producto.codigo}</p>
                          </div>
                          <p className="font-semibold">${producto.precioUnitario.toLocaleString()}</p>
                        </div>
                        <p className="text-xs text-muted-foreground">Cantidad: {producto.cantidad} un.</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Información de Entrega - Si está entregada */}
                {selectedEntrega.estado === "Entregada" && (
                  <div className="p-4 rounded-lg bg-green-50 border border-green-200 space-y-3">
                    <h3 className="font-semibold text-green-900 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4" />
                      Información de Entrega
                    </h3>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-green-700 font-medium flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Fecha
                        </p>
                        <p className="text-green-900 font-semibold mt-1">
                          {selectedEntrega.fechaEntrega?.toDate?.()?.toLocaleDateString?.("es-CO") ||
                            new Date(selectedEntrega.fechaEntrega?.seconds * 1000)?.toLocaleDateString?.("es-CO")}
                        </p>
                      </div>
                      <div>
                        <p className="text-green-700 font-medium flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Hora
                        </p>
                        <p className="text-green-900 font-semibold mt-1">
                          {selectedEntrega.horaEntrega || "No registrada"}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Novedades si existen */}
                {selectedEntrega.descripcion && (
                  <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
                    <p className="text-xs font-medium text-blue-700 mb-1 flex items-center gap-1">
                      <FileText className="h-3 w-3" />
                      Novedades Registradas
                    </p>
                    <p className="text-sm text-blue-900">{selectedEntrega.descripcion}</p>
                  </div>
                )}

                {/* Motivo de cancelación si existe */}
                {selectedEntrega.estado === "Cancelada" && selectedEntrega.motivoCancelacion && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                    <p className="text-xs font-medium text-red-700 mb-1 flex items-center gap-1">
                      <X className="h-3 w-3" />
                      Motivo de Cancelación
                    </p>
                    <p className="text-sm text-red-900">{selectedEntrega.motivoCancelacion}</p>
                  </div>
                )}

                {/* Editor de Novedades - Solo si está pendiente */}
                {selectedEntrega.estado === "Pendiente" && (
                  <div className="space-y-3 pt-4 border-t">
                    <h3 className="font-semibold flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Agregar Novedades
                    </h3>
                    <div className="space-y-2">
                      <Textarea
                        placeholder="Registra cambios, incidentes o información relevante de la entrega..."
                        value={editingDescription}
                        onChange={(e) => setEditingDescription(e.target.value)}
                        className="min-h-[100px]"
                        disabled={savingDescription}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (selectedEntrega) {
                            handleSaveDescription(selectedEntrega, editingDescription)
                          }
                        }}
                        disabled={savingDescription}
                        className="w-full"
                      >
                        {savingDescription ? "Guardando..." : "Guardar Novedades"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Acciones - Al Final */}
            <div className="border-t pt-4 mt-4 space-y-2">
              {selectedEntrega?.estado === "Pendiente" && (
                <>
                  <Button
                    onClick={() => {
                      if (selectedEntrega) handleMarcarEntregada(selectedEntrega)
                    }}
                    className="w-full bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Marcar como Entregada
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setShowCancelConfirm(true)}
                    className="w-full"
                    disabled={cancelingEntrega}
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancelar Entrega
                  </Button>
                </>
              )}
              <Button
                variant="outline"
                onClick={() => setShowDetailModal(false)}
                className="w-full"
              >
                Cerrar
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Alert Dialog para Cancelación */}
        <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
          <AlertDialogContent className="max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle>Cancelar Entrega</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de cancelar esta entrega a {selectedEntrega?.clienteNombre}? Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Justificación de cancelación *
                </label>
                <Textarea
                  placeholder="Explica el motivo de la cancelación..."
                  value={cancelationReason}
                  onChange={(e) => setCancelationReason(e.target.value)}
                  disabled={cancelingEntrega}
                  className="min-h-[100px]"
                />
                {!cancelationReason.trim() && (
                  <p className="text-xs text-red-600">La justificación es obligatoria</p>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <AlertDialogCancel 
                disabled={cancelingEntrega}
                onClick={() => setCancelationReason("")}
              >
                Mantener
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (selectedEntrega) {
                    handleCancelEntrega(selectedEntrega)
                  }
                }}
                disabled={cancelingEntrega || !cancelationReason.trim()}
                className="bg-red-600 hover:bg-red-700 disabled:opacity-50"
              >
                {cancelingEntrega ? "Cancelando..." : "Cancelar"}
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
