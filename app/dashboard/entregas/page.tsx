"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { PageHeader } from "@/components/ui/page-header"
import { Truck, Search, CheckCircle2, Clock, MapPin, Phone, AlertCircle, Package } from "lucide-react"
import {
  collection,
  query,
  where,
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
  distribuidorId: string
  distribuidorNombre: string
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

  // Load entregas
  useEffect(() => {
    const loadEntregas = async () => {
      if (!user?.id) return

      try {
        setLoading(true)
        const db = getDb()
        const entregasRef = collection(db, "entregas")

        // Only get entregas assigned to current distribuidor
        const q = query(entregasRef, where("distribuidorId", "==", user.id))
        const snapshot = await getDocs(q)

        const entregasData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Entrega[]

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

  const handleMarcarEntregada = async (entrega: Entrega) => {
    try {
      const db = getDb()
      await updateDoc(doc(db, "entregas", entrega.id), {
        estado: "Entregada",
        fechaEntrega: Timestamp.now(),
      })

      setEntregas((prev) =>
        prev.map((e) =>
          e.id === entrega.id
            ? {
                ...e,
                estado: "Entregada",
                fechaEntrega: new Date(),
              }
            : e
        )
      )

      toast({
        title: "Éxito",
        description: "Entrega marcada como completada",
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

  const filteredEntregas = entregas.filter((entrega) => {
    const matchesBusqueda =
      entrega.clienteNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      entrega.clienteDireccion.toLowerCase().includes(busqueda.toLowerCase()) ||
      entrega.id.toLowerCase().includes(busqueda.toLowerCase())

    const matchesEstado =
      filtroEstado === "todos" || entrega.estado === filtroEstado

    return matchesBusqueda && matchesEstado
  })

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "Pendiente":
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700">Pendiente</Badge>
      case "Entregada":
        return <Badge variant="default" className="bg-green-600">Entregada</Badge>
      case "Cancelada":
        return <Badge variant="destructive">Cancelada</Badge>
      default:
        return <Badge>{estado}</Badge>
    }
  }

  return (
    <ProtectedRoute requiredRole="Distribuidor">
      <div className="flex-1 flex flex-col">
        <PageHeader
          title="Entregas"
          description="Gestiona tus entregas a los puntos de venta"
          icon={Truck}
        />

        <div className="flex-1 overflow-auto px-6 py-6">
          <div className="space-y-6">
            {/* Filtros */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex-1 max-w-sm">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por cliente, dirección..."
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

            {/* Tabla */}
            <Card>
              <CardHeader>
                <CardTitle>Entregas Asignadas</CardTitle>
                <CardDescription>
                  {filteredEntregas.length} entrega{filteredEntregas.length !== 1 ? "s" : ""}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-64">
                    <p className="text-muted-foreground">Cargando entregas...</p>
                  </div>
                ) : filteredEntregas.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 gap-2">
                    <AlertCircle className="h-12 w-12 text-muted-foreground/50" />
                    <p className="text-muted-foreground">No hay entregas disponibles</p>
                  </div>
                ) : (
                  <>
                    {/* Vista móvil: Cards */}
                    <div className="lg:hidden space-y-4">
                      {filteredEntregas.map((entrega) => (
                        <div key={entrega.id} className="border rounded-lg p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-semibold">{entrega.clienteNombre}</p>
                              <p className="text-xs text-muted-foreground">{entrega.clienteNegocio}</p>
                            </div>
                            {getEstadoBadge(entrega.estado)}
                          </div>
                          
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <MapPin className="h-4 w-4 flex-shrink-0" />
                            <span className="line-clamp-2">{entrega.clienteDireccion}</span>
                          </div>
                          
                          <div className="flex items-center justify-between pt-3 border-t">
                            <div className="text-sm">
                              <span className="text-muted-foreground">{entrega.productos.length} productos</span>
                              <span className="mx-2 text-muted-foreground">|</span>
                              <span className="font-semibold">${entrega.total.toLocaleString()}</span>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedEntrega(entrega)
                                setShowDetailModal(true)
                              }}
                            >
                              Ver
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    {/* Vista desktop: Tabla */}
                    <div className="hidden lg:block overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>ID Entrega</TableHead>
                            <TableHead>Cliente</TableHead>
                            <TableHead>Dirección</TableHead>
                            <TableHead>Productos</TableHead>
                            <TableHead>Total</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead>Acciones</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredEntregas.map((entrega) => (
                            <TableRow key={entrega.id} className="hover:bg-muted/50">
                              <TableCell className="font-mono text-sm">{entrega.id.slice(0, 8)}</TableCell>
                              <TableCell>
                                <div>
                                  <p className="font-medium">{entrega.clienteNombre}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {entrega.clienteNegocio}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell className="text-sm">{entrega.clienteDireccion}</TableCell>
                              <TableCell className="text-sm">
                                {entrega.productos.length} producto{entrega.productos.length !== 1 ? "s" : ""}
                              </TableCell>
                              <TableCell className="font-medium">
                                ${entrega.total.toLocaleString()}
                              </TableCell>
                              <TableCell>{getEstadoBadge(entrega.estado)}</TableCell>
                              <TableCell>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedEntrega(entrega)
                                    setShowDetailModal(true)
                                  }}
                                >
                                  Ver Detalles
                                </Button>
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

        {/* Detail Modal */}
        <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
          <DialogContent className="w-full h-full max-w-2xl max-h-[90vh] flex flex-col">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle>Detalles de Entrega</DialogTitle>
              <DialogDescription>
                {selectedEntrega?.id}
              </DialogDescription>
            </DialogHeader>

            {selectedEntrega && (
              <div className="flex-1 overflow-y-auto space-y-6 pr-6">
                {/* Información del Cliente */}
                <div className="space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Información del Cliente
                  </h3>
                  <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                    <p>
                      <span className="font-medium">Nombre:</span> {selectedEntrega.clienteNombre}
                    </p>
                    <p>
                      <span className="font-medium">Negocio:</span> {selectedEntrega.clienteNegocio}
                    </p>
                    <p>
                      <span className="font-medium">Dirección:</span> {selectedEntrega.clienteDireccion}
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone className="h-4 w-4" />
                      <span className="font-medium">Teléfono:</span> {selectedEntrega.clienteTelefono}
                    </p>
                  </div>
                </div>

                {/* Productos */}
                <div className="space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Productos a Entregar
                  </h3>
                  <div className="space-y-2">
                    {selectedEntrega.productos.map((producto, idx) => (
                      <div
                        key={idx}
                        className="bg-muted/50 p-3 rounded-lg flex items-center justify-between"
                      >
                        <div>
                          <p className="font-medium">{producto.nombre}</p>
                          <p className="text-xs text-muted-foreground">{producto.codigo}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">{producto.cantidad} un.</p>
                          <p className="text-xs text-muted-foreground">
                            ${(producto.precioUnitario * producto.cantidad).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Resumen */}
                <div className="space-y-3">
                  <div className="bg-primary/10 p-4 rounded-lg">
                    <p className="text-sm text-muted-foreground">Total a Entregar</p>
                    <p className="text-3xl font-bold text-primary">
                      ${selectedEntrega.total.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Estado */}
                <div className="space-y-3">
                  <h3 className="font-semibold">Estado</h3>
                  <div>{getEstadoBadge(selectedEntrega.estado)}</div>
                </div>
              </div>
            )}

            {/* Acciones */}
            <div className="flex gap-3 border-t pt-4 mt-4 flex-shrink-0">
              <Button
                variant="outline"
                onClick={() => setShowDetailModal(false)}
                className="flex-1"
              >
                Cerrar
              </Button>
              {selectedEntrega?.estado === "Pendiente" && (
                <Button
                  onClick={() => handleMarcarEntregada(selectedEntrega)}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Marcar como Entregada
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  )
}
