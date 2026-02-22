"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PageHeader } from "@/components/ui/page-header"
import { Truck, Search, CheckCircle2, MapPin, Phone, Package, X, Calendar, Clock, Eye, TrendingUp, ArrowRight, Zap } from "lucide-react"
import {
  collection,
  getDocs,
  updateDoc,
  doc,
  Timestamp,
  query,
  where,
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

  const filteredEntregas = entregas.filter((entrega) => {
    const matchesBusqueda =
      entrega.clienteNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      entrega.clienteDireccion.toLowerCase().includes(busqueda.toLowerCase()) ||
      entrega.id.toLowerCase().includes(busqueda.toLowerCase())
    const matchesEstado = filtroEstado === "todos" || entrega.estado === filtroEstado
    return matchesBusqueda && matchesEstado
  })

  useEffect(() => {
    const loadEntregas = async () => {
      if (!user?.id) return

      try {
        setLoading(true)
        const db = getDb()
        const entregasRef = collection(db, "entregas")

        const snapshot = await getDocs(entregasRef)
        let entregasData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Entrega[]

        if (user?.rol === "Administrador") {
          // Administrador sees all
        } else if (user?.rol === "Distribuidor") {
          entregasData = entregasData.filter(e => e.distribuidorId === user.id)
        } else {
          entregasData = []
        }

        setEntregas(entregasData)
      } catch (error) {
        console.error("Error loading entregas:", error)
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

  useEffect(() => {
    if (selectedEntrega) {
      setEditingDescription(selectedEntrega.descripcion || "")
    }
  }, [selectedEntrega])

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "Entregada":
        return <Badge className="bg-green-100 text-green-800 border border-green-300 hover:bg-green-100"><CheckCircle2 className="h-3 w-3 mr-1" />Entregada</Badge>
      case "Cancelada":
        return <Badge className="bg-red-100 text-red-800 border border-red-300 hover:bg-red-100"><X className="h-3 w-3 mr-1" />Cancelada</Badge>
      default:
        return <Badge className="bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-100"><Zap className="h-3 w-3 mr-1" />Pendiente</Badge>
    }
  }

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
      setShowDetailModal(false)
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
      console.error("Error saving description:", error)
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
      console.error("Error canceling entrega:", error)
      toast({
        title: "Error",
        description: "No se pudo cancelar la entrega",
        variant: "destructive",
      })
    } finally {
      setCancelingEntrega(false)
    }
  }

  return (
    <ProtectedRoute requiredRole={["Administrador", "Distribuidor"]}>
      <div className="flex-1 flex flex-col bg-gradient-to-br from-slate-50 via-white to-slate-50">
        {/* Header Section */}
        <div className="border-b border-slate-200 bg-white">
          <div className="px-6 py-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
                <Truck className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-slate-900">Entregas</h1>
            </div>
            <p className="text-slate-600 ml-11">Gestiona y monitorea todas tus entregas en tiempo real</p>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-6 py-8">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Filtros y Búsqueda */}
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Buscar por cliente, dirección o ID..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="pl-10 py-3 bg-white border-slate-200 text-slate-700 placeholder:text-slate-400"
                />
              </div>

              <div className="flex gap-2 flex-wrap">
                {["todos", "Pendiente", "Entregada", "Cancelada"].map((estado) => (
                  <Button
                    key={estado}
                    variant={filtroEstado === estado ? "default" : "outline"}
                    onClick={() => setFiltroEstado(estado)}
                    className={`transition-all ${
                      filtroEstado === estado
                        ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md"
                        : "border-slate-300 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {estado === "todos" ? "Todas" : estado}
                    <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-white/20">
                      {filteredEntregas.filter(e => estado === "todos" || e.estado === estado).length}
                    </span>
                  </Button>
                ))}
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
                <p className="text-sm text-slate-600 font-medium">Total de Entregas</p>
                <p className="text-2xl font-bold text-slate-900 mt-2">{entregas.length}</p>
              </div>
              <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
                <p className="text-sm text-slate-600 font-medium">Pendientes</p>
                <p className="text-2xl font-bold text-amber-600 mt-2">{entregas.filter(e => e.estado === "Pendiente").length}</p>
              </div>
              <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
                <p className="text-sm text-slate-600 font-medium">Entregadas</p>
                <p className="text-2xl font-bold text-green-600 mt-2">{entregas.filter(e => e.estado === "Entregada").length}</p>
              </div>
            </div>

            {/* Lista de Entregas - Tabla Horizontal */}
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center py-20">
                  <div className="text-center">
                    <Truck className="h-12 w-12 mx-auto mb-3 text-slate-300 animate-pulse" />
                    <p className="text-slate-500 font-medium">Cargando entregas...</p>
                  </div>
                </div>
              ) : filteredEntregas.length === 0 ? (
                <div className="flex items-center justify-center py-20">
                  <div className="text-center">
                    <Package className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                    <p className="text-slate-500 font-medium">No hay entregas disponibles</p>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-300 hover:bg-slate-100">
                        <TableHead className="font-bold text-slate-800 py-4 px-6 text-sm">ID Entrega</TableHead>
                        <TableHead className="font-bold text-slate-800 px-6 text-sm">Cliente</TableHead>
                        <TableHead className="font-bold text-slate-800 px-6 text-sm hidden lg:table-cell">Negocio</TableHead>
                        <TableHead className="font-bold text-slate-800 px-6 text-sm hidden xl:table-cell">Dirección</TableHead>
                        <TableHead className="font-bold text-slate-800 px-6 text-sm">Fecha</TableHead>
                        <TableHead className="font-bold text-slate-800 px-6 text-sm hidden md:table-cell">Hora</TableHead>
                        <TableHead className="font-bold text-slate-800 px-6 text-sm text-right">Total</TableHead>
                        <TableHead className="font-bold text-slate-800 px-6 text-sm">Estado</TableHead>
                        <TableHead className="font-bold text-slate-800 px-6 text-sm text-center">Acción</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredEntregas.map((entrega, idx) => (
                        <TableRow
                          key={entrega.id}
                          className={`border-b border-slate-200 hover:bg-blue-50 transition-colors ${
                            idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"
                          }`}
                        >
                          <TableCell className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <code className="text-xs font-mono bg-slate-100 px-2.5 py-1 rounded text-slate-700 font-bold whitespace-nowrap">
                                {entrega.id.slice(0, 10)}
                              </code>
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-4">
                            <div className="flex flex-col gap-0.5">
                              <p className="font-semibold text-slate-900">{entrega.clienteNombre}</p>
                              <p className="text-xs text-slate-500">{entrega.clienteTelefono}</p>
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-4 hidden lg:table-cell">
                            <Badge variant="outline" className="text-xs">{entrega.clienteNegocio}</Badge>
                          </TableCell>
                          <TableCell className="px-6 py-4 hidden xl:table-cell">
                            <p className="text-sm text-slate-600 truncate max-w-xs flex items-center gap-1">
                              <MapPin className="h-4 w-4 text-slate-400 flex-shrink-0" />
                              {entrega.clienteDireccion}
                            </p>
                          </TableCell>
                          <TableCell className="px-6 py-4">
                            <p className="font-medium text-slate-900 text-sm">
                              {entrega.fechaCreacion?.toDate?.()?.toLocaleDateString?.("es-CO") ||
                                new Date(entrega.fechaCreacion?.seconds * 1000)?.toLocaleDateString?.("es-CO")}
                            </p>
                          </TableCell>
                          <TableCell className="px-6 py-4 hidden md:table-cell">
                            {entrega.horaEntrega ? (
                              <p className="font-medium text-slate-900 text-sm flex items-center gap-1">
                                <Clock className="h-4 w-4 text-blue-600" />
                                {entrega.horaEntrega}
                              </p>
                            ) : (
                              <p className="text-slate-400 text-sm">-</p>
                            )}
                          </TableCell>
                          <TableCell className="px-6 py-4 text-right">
                            <p className="font-bold text-slate-900 text-base">
                              ${entrega.total.toLocaleString()}
                            </p>
                          </TableCell>
                          <TableCell className="px-6 py-4">
                            {getEstadoBadge(entrega.estado)}
                          </TableCell>
                          <TableCell className="px-6 py-4 text-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedEntrega(entrega)
                                setShowDetailModal(true)
                              }}
                              className="hover:bg-blue-100 hover:text-blue-600 text-slate-700 transition-colors"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal de Detalles */}
        <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold">Detalles de Entrega</DialogTitle>
              <p className="text-sm text-slate-500 font-mono mt-2">{selectedEntrega?.id}</p>
            </DialogHeader>

            {selectedEntrega && (
              <div className="space-y-5">
                {/* Estado y Total - Tarjetas */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
                    <p className="text-xs text-blue-600 font-semibold uppercase tracking-wide">Estado</p>
                    <div className="mt-3">{getEstadoBadge(selectedEntrega.estado)}</div>
                  </div>
                  <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                    <p className="text-xs text-green-600 font-semibold uppercase tracking-wide">Total a Entregar</p>
                    <p className="text-2xl font-bold text-green-700 mt-2">${selectedEntrega.total.toLocaleString()}</p>
                  </div>
                </div>

                {/* Información del Cliente */}
                <div className="space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-slate-600" />
                    Información del Cliente
                  </h3>
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-slate-100">
                        <p className="text-xs text-slate-600 font-semibold">Nombre</p>
                        <p className="font-semibold text-slate-900 mt-1">{selectedEntrega.clienteNombre}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-100">
                        <p className="text-xs text-slate-600 font-semibold">Negocio</p>
                        <p className="font-semibold text-slate-900 mt-1">{selectedEntrega.clienteNegocio}</p>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-100">
                      <p className="text-xs text-slate-600 font-semibold">Dirección</p>
                      <p className="font-semibold text-slate-900 mt-1">{selectedEntrega.clienteDireccion}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-100">
                      <p className="text-xs text-slate-600 font-semibold flex items-center gap-2">
                        <Phone className="h-4 w-4" />
                        Teléfono
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selectedEntrega.clienteTelefono}</p>
                    </div>
                  </div>
                </div>

                {/* Productos */}
                <div className="space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Package className="h-4 w-4 text-slate-600" />
                    Productos ({selectedEntrega.productos.length})
                  </h3>
                  <div className="space-y-2">
                    {selectedEntrega.productos.map((producto, idx) => (
                      <div key={idx} className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="font-semibold text-slate-900">{producto.nombre}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{producto.codigo}</p>
                          </div>
                          <p className="font-bold text-slate-900">${producto.precioUnitario.toLocaleString()}</p>
                        </div>
                        <p className="text-sm text-slate-600">Cantidad: {producto.cantidad} un.</p>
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
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-green-700 font-semibold flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Fecha
                        </p>
                        <p className="font-bold text-green-900 mt-1">
                          {selectedEntrega.fechaEntrega?.toDate?.()?.toLocaleDateString?.("es-CO") ||
                            new Date(selectedEntrega.fechaEntrega?.seconds * 1000)?.toLocaleDateString?.("es-CO")}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-green-700 font-semibold flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Hora
                        </p>
                        <p className="font-bold text-green-900 mt-1">{selectedEntrega.horaEntrega || "No registrada"}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Motivo de Cancelación - Si está cancelada */}
                {selectedEntrega.estado === "Cancelada" && selectedEntrega.motivoCancelacion && (
                  <div className="p-4 rounded-lg bg-red-50 border border-red-200 space-y-2">
                    <h3 className="font-semibold text-red-900 flex items-center gap-2">
                      <X className="h-4 w-4" />
                      Motivo de Cancelación
                    </h3>
                    <p className="text-sm text-red-800">{selectedEntrega.motivoCancelacion}</p>
                  </div>
                )}

                {/* Agregar Novedades - Solo si está pendiente */}
                {selectedEntrega.estado === "Pendiente" && (
                  <div className="space-y-3">
                    <h3 className="font-semibold">Agregar Novedades</h3>
                    <div className="space-y-2">
                      <Textarea
                        placeholder="Agrega novedades o cambios en la entrega..."
                        value={editingDescription}
                        onChange={(e) => setEditingDescription(e.target.value)}
                        className="min-h-[80px]"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSaveDescription(selectedEntrega, editingDescription)}
                        disabled={savingDescription}
                        className="w-full"
                      >
                        {savingDescription ? "Guardando..." : "Guardar Novedades"}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Botones de Acción */}
                <div className="space-y-2 pt-4 border-t">
                  {selectedEntrega.estado === "Pendiente" && (
                    <>
                      <Button
                        onClick={() => handleMarcarEntregada(selectedEntrega)}
                        className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2"
                      >
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                        Marcar como Entregada
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => setShowCancelConfirm(true)}
                        className="w-full"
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
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Alert Dialog para Cancelación */}
        <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancelar Entrega</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de que deseas cancelar esta entrega? Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium">Justificación de la cancelación *</label>
                <Textarea
                  placeholder="Explica el motivo por el cual se cancela esta entrega..."
                  value={cancelationReason}
                  onChange={(e) => setCancelationReason(e.target.value)}
                  disabled={cancelingEntrega}
                  className="min-h-[100px] mt-2"
                />
                {!cancelationReason.trim() && (
                  <p className="text-xs text-red-600 mt-1">La justificación es obligatoria</p>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <AlertDialogCancel disabled={cancelingEntrega}>No, mantener</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => selectedEntrega && handleCancelEntrega(selectedEntrega)}
                disabled={cancelingEntrega || !cancelationReason.trim()}
                className="bg-red-600 hover:bg-red-700"
              >
                {cancelingEntrega ? "Cancelando..." : "Sí, cancelar"}
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
