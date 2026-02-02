"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/auth-context"
import { db, getDb } from "@/lib/firebase"
import { collection, addDoc, updateDoc, deleteDoc, doc, query, orderBy, Timestamp, getDocs, onSnapshot } from "firebase/firestore"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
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
  Edit,
  Trash2,
  Users,
  MapPin,
  Phone,
  Mail,
  Hash,
  Store,
  CheckCircle2,
  UserCheck,
  ChevronLeft,
  ChevronRight
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"

// Types
interface Cliente {
  id: string
  codigo: string
  poblacion: string
  nombre: string
  negocio: string
  direccion: string
  telefono: string
  nit: string
  vendedor: string
  vendedorId: string
  estado: "activo" | "inactivo"
  createdAt: any
}

interface Vendedor {
  id: string
  nombre: string
}

export default function ClientesPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [vendedores, setVendedores] = useState<Vendedor[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterVendedor, setFilterVendedor] = useState<string>("todos")
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10
  
  // Dialogs
  const [addClienteOpen, setAddClienteOpen] = useState(false)
  const [editClienteOpen, setEditClienteOpen] = useState(false)
  const [deleteClienteOpen, setDeleteClienteOpen] = useState(false)
  const [selectedCliente, setSelectedCliente] = useState<Cliente | null>(null)
  
  // Form state for Cliente
  const [cliCodigo, setCliCodigo] = useState("")
  const [cliPoblacion, setCliPoblacion] = useState("")
  const [cliNombre, setCliNombre] = useState("")
  const [cliNegocio, setCliNegocio] = useState("")
  const [cliDireccion, setCliDireccion] = useState("")
  const [cliTelefono, setCliTelefono] = useState("")
  const [cliNit, setCliNit] = useState("")
  const [cliVendedor, setCliVendedor] = useState("")

  // Check roles
  const isAdmin = user?.rol === "Administrador"
  const isVendedor = user?.rol === "Vendedor"
  const canRegisterClients = isAdmin || isVendedor

  // Real-time data listeners
  useEffect(() => {
    if (typeof window === "undefined" || !db) return

    setLoading(true)

    // Real-time listener for clientes
    const clientesRef = collection(db, "clientes")
    const clientesQuery = query(clientesRef, orderBy("createdAt", "desc"))
    const unsubscribeClientes = onSnapshot(clientesQuery, (snapshot) => {
      const clientesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Cliente))
      setClientes(clientesData)
      setLoading(false)
    }, (error) => {
      console.error("Error loading clientes:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar los clientes",
        variant: "destructive"
      })
      setLoading(false)
    })

    // Real-time listener for vendedores (usuarios)
    const usuariosRef = collection(db, "usuarios")
    const unsubscribeUsuarios = onSnapshot(usuariosRef, (snapshot) => {
      const vendedoresData = snapshot.docs
        .filter(doc => doc.data().rol === "Vendedor")
        .map(doc => ({
          id: doc.id,
          nombre: doc.data().nombre
        } as Vendedor))
      setVendedores(vendedoresData)
    }, (error) => {
      console.error("Error loading vendedores:", error)
    })

    // Cleanup subscriptions on unmount
    return () => {
      unsubscribeClientes()
      unsubscribeUsuarios()
    }
  }, [toast])

  // Stats
  const totalClientes = clientes.length
  const clientesActivos = clientes.filter(c => c.estado === "activo").length
  
  // Filtered data
  const filteredClientes = clientes.filter(c => {
    const matchesSearch = c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.negocio.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.codigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.poblacion.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.nit.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesVendedor = filterVendedor === "todos" || c.vendedorId === filterVendedor
    
    // Si el usuario es vendedor, solo mostrar sus clientes
    if (isVendedor && !isAdmin) {
      return matchesSearch && matchesVendedor && c.vendedorId === user?.id
    }
    
    return matchesSearch && matchesVendedor
  })

  // Pagination logic
  const totalPages = Math.ceil(filteredClientes.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedClientes = filteredClientes.slice(startIndex, endIndex)

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, filterVendedor])
  
  // Cliente handlers
  const resetClienteForm = useCallback(() => {
    setCliCodigo("")
    setCliPoblacion("")
    setCliNombre("")
    setCliNegocio("")
    setCliDireccion("")
    setCliTelefono("")
    setCliNit("")
    setCliVendedor(isVendedor ? user?.id || "" : "")
  }, [isVendedor, user?.id])

  const handleAddCliente = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!canRegisterClients) {
      toast({
        title: "Acceso denegado",
        description: "No tiene permisos para registrar clientes",
        variant: "destructive"
      })
      return
    }
    
    if (!cliNombre || !cliNegocio) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    // Validate duplicate NIT if provided
    if (cliNit && cliNit.trim()) {
      const existingClient = clientes.find(c => c.nit === cliNit.trim())
      if (existingClient) {
        toast({
          title: "Cliente duplicado",
          description: `Ya existe un cliente con el NIT ${cliNit}`,
          variant: "destructive"
        })
        return
      }
    }
    
    try {
      const codigo = cliCodigo || `CLI-${String(clientes.length + 1).padStart(3, "0")}`
      const vendedorId = isVendedor ? user?.id : cliVendedor || ""
      const vendedorNombre = isVendedor ? user?.nombre : vendedores.find(v => v.id === vendedorId)?.nombre || "Sin asignar"
      
      await addDoc(collection(db, "clientes"), {
        codigo,
        poblacion: cliPoblacion,
        nombre: cliNombre,
        negocio: cliNegocio,
        direccion: cliDireccion,
        telefono: cliTelefono,
        nit: cliNit,
        vendedor: vendedorNombre,
        vendedorId: vendedorId,
        estado: "activo",
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Cliente registrado correctamente"
      })
      
      setAddClienteOpen(false)
      resetClienteForm()
    } catch (error) {
      console.error("Error adding cliente:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el cliente",
        variant: "destructive"
      })
    }
  }, [canRegisterClients, cliNombre, cliNegocio, cliCodigo, cliPoblacion, cliDireccion, cliTelefono, cliNit, cliVendedor, isVendedor, user, clientes.length, vendedores, resetClienteForm, toast])

  const handleEditCliente = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedCliente || !cliNombre) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    // Validate duplicate NIT if provided and changed
    if (cliNit && cliNit.trim() && cliNit.trim() !== selectedCliente.nit) {
      const existingClient = clientes.find(c => c.id !== selectedCliente.id && c.nit === cliNit.trim())
      if (existingClient) {
        toast({
          title: "Cliente duplicado",
          description: `Ya existe un cliente con el NIT ${cliNit}`,
          variant: "destructive"
        })
        return
      }
    }
    
    try {
      const vendedorNombre = vendedores.find(v => v.id === cliVendedor)?.nombre || selectedCliente.vendedor
      
      await updateDoc(doc(getDb(), "clientes", selectedCliente.id), {
        codigo: cliCodigo,
        poblacion: cliPoblacion,
        nombre: cliNombre,
        negocio: cliNegocio,
        direccion: cliDireccion,
        telefono: cliTelefono,
        nit: cliNit,
        vendedor: vendedorNombre,
        vendedorId: cliVendedor || selectedCliente.vendedorId,
        updatedAt: Timestamp.now(),
        updatedBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Cliente actualizado correctamente"
      })
      
      setEditClienteOpen(false)
      setSelectedCliente(null)
      resetClienteForm()
    } catch (error) {
      console.error("Error updating cliente:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el cliente",
        variant: "destructive"
      })
    }
  }, [selectedCliente, cliNombre, cliCodigo, cliPoblacion, cliNegocio, cliDireccion, cliTelefono, cliNit, cliVendedor, clientes, vendedores, user, resetClienteForm, toast])

  const handleDeleteCliente = useCallback(async () => {
    if (!selectedCliente) return
    
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden eliminar clientes",
        variant: "destructive"
      })
      return
    }
    
    try {
      await deleteDoc(doc(getDb(), "clientes", selectedCliente.id))
      
      toast({
        title: "Éxito",
        description: "Cliente eliminado correctamente"
      })
      
      setDeleteClienteOpen(false)
      setSelectedCliente(null)
    } catch (error) {
      console.error("Error deleting cliente:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar el cliente",
        variant: "destructive"
      })
    }
  }, [selectedCliente, isAdmin, toast])

  const openEditDialog = useCallback((cliente: Cliente) => {
    setSelectedCliente(cliente)
    setCliCodigo(cliente.codigo)
    setCliPoblacion(cliente.poblacion)
    setCliNombre(cliente.nombre)
    setCliNegocio(cliente.negocio)
    setCliDireccion(cliente.direccion)
    setCliTelefono(cliente.telefono)
    setCliNit(cliente.nit)
    setCliVendedor(cliente.vendedorId)
    setEditClienteOpen(true)
  }, [])

  const openDeleteDialog = useCallback((cliente: Cliente) => {
    setSelectedCliente(cliente)
    setDeleteClienteOpen(true)
  }, [])

  const loadData = useCallback(() => {
    // Function to load data if needed in the future
  }, [])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1 text-balance">
          Gestión de Clientes
        </h1>
        <p className="text-muted-foreground text-pretty">
          Administra los clientes y sus información de contacto
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Clientes</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalClientes}</div>
            <p className="text-xs text-muted-foreground">Registrados en el sistema</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Clientes Activos</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{clientesActivos}</div>
            <p className="text-xs text-muted-foreground">100% del total</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vendedores</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{vendedores.length}</div>
            <p className="text-xs text-muted-foreground">Asignados</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Lista de Clientes
              </CardTitle>
              <CardDescription>{filteredClientes.length} clientes encontrados</CardDescription>
            </div>
            {canRegisterClients && (
              <Button onClick={() => {
                resetClienteForm()
                setAddClienteOpen(true)
              }}>
                <Plus className="h-4 w-4 mr-2" />
                Nuevo Cliente
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Buscar por nombre, negocio, código, población o NIT..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            {isAdmin && (
              <Select value={filterVendedor} onValueChange={setFilterVendedor}>
                <SelectTrigger className="w-full md:w-[200px]">
                  <SelectValue placeholder="Filtrar vendedor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los vendedores</SelectItem>
                  {vendedores.map((v) => (
                    <SelectItem key={v.id} value={v.id}>{v.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Vista móvil: Cards */}
          <div className="lg:hidden space-y-3">
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Cargando clientes...</div>
            ) : paginatedClientes.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No se encontraron clientes</div>
            ) : (
              paginatedClientes.map((cliente) => (
                <div key={cliente.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold">{cliente.nombre}</p>
                      <p className="text-xs text-muted-foreground">{cliente.codigo}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={cliente.estado === "activo" ? "default" : "secondary"}>
                        {cliente.estado}
                      </Badge>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditDialog(cliente)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          {isAdmin && (
                            <DropdownMenuItem 
                              onClick={() => openDeleteDialog(cliente)}
                              className="text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Eliminar
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm">
                    <Store className="h-4 w-4 text-muted-foreground" />
                    <span>{cliente.negocio}</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span className="truncate">{cliente.poblacion}</span>
                    </div>
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Phone className="h-3 w-3" />
                      <span>{cliente.telefono || "-"}</span>
                    </div>
                  </div>
                  
                  <div className="pt-2 border-t text-xs text-muted-foreground">
                    Vendedor: {cliente.vendedor}
                  </div>
                </div>
              ))
            )}
          </div>
          
          {/* Vista desktop: Tabla */}
          <div className="hidden lg:block rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Negocio</TableHead>
                  <TableHead>Población</TableHead>
                  <TableHead>NIT</TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead>Vendedor</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      Cargando clientes...
                    </TableCell>
                  </TableRow>
                ) : paginatedClientes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      No se encontraron clientes
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedClientes.map((cliente) => (
                    <TableRow key={cliente.id}>
                      <TableCell className="font-medium">{cliente.codigo}</TableCell>
                      <TableCell>{cliente.nombre}</TableCell>
                      <TableCell>{cliente.negocio}</TableCell>
                      <TableCell>{cliente.poblacion}</TableCell>
                      <TableCell>{cliente.nit || "-"}</TableCell>
                      <TableCell>{cliente.telefono || "-"}</TableCell>
                      <TableCell>{cliente.vendedor}</TableCell>
                      <TableCell>
                        <Badge variant={cliente.estado === "activo" ? "default" : "secondary"}>
                          {cliente.estado}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEditDialog(cliente)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                            {isAdmin && (
                              <DropdownMenuItem 
                                onClick={() => openDeleteDialog(cliente)}
                                className="text-destructive"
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
          
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-4 border-t border-border">
              <div className="text-sm text-muted-foreground">
                Mostrando {startIndex + 1} - {Math.min(endIndex, filteredClientes.length)} de {filteredClientes.length} clientes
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

      {/* Add Cliente Dialog */}
      <Dialog open={addClienteOpen} onOpenChange={setAddClienteOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nuevo Cliente</DialogTitle>
            <DialogDescription>
              Complete los datos del nuevo cliente
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCliente} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cli-codigo">Código</Label>
                <Input
                  id="cli-codigo"
                  value={cliCodigo}
                  onChange={(e) => setCliCodigo(e.target.value)}
                  placeholder="Generado automáticamente"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-poblacion">Población *</Label>
                <Input
                  id="cli-poblacion"
                  value={cliPoblacion}
                  onChange={(e) => setCliPoblacion(e.target.value)}
                  placeholder="Ciudad o municipio"
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cli-nombre">Nombre *</Label>
                <Input
                  id="cli-nombre"
                  value={cliNombre}
                  onChange={(e) => setCliNombre(e.target.value)}
                  placeholder="Nombre del cliente"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-negocio">Negocio *</Label>
                <Input
                  id="cli-negocio"
                  value={cliNegocio}
                  onChange={(e) => setCliNegocio(e.target.value)}
                  placeholder="Nombre del negocio"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cli-direccion">Dirección</Label>
              <Input
                id="cli-direccion"
                value={cliDireccion}
                onChange={(e) => setCliDireccion(e.target.value)}
                placeholder="Dirección completa"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cli-telefono">Teléfono</Label>
                <Input
                  id="cli-telefono"
                  value={cliTelefono}
                  onChange={(e) => setCliTelefono(e.target.value)}
                  placeholder="Número de teléfono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-nit">NIT</Label>
                <Input
                  id="cli-nit"
                  value={cliNit}
                  onChange={(e) => setCliNit(e.target.value)}
                  placeholder="NIT del cliente"
                />
              </div>
            </div>
            {isAdmin && (
              <div className="space-y-2">
                <Label htmlFor="cli-vendedor">Vendedor Asignado</Label>
                <Select value={cliVendedor} onValueChange={setCliVendedor}>
                  <SelectTrigger id="cli-vendedor">
                    <SelectValue placeholder="Seleccionar vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin asignar</SelectItem>
                    {vendedores.map((v) => (
                      <SelectItem key={v.id} value={v.id}>{v.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddClienteOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Guardar Cliente</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Cliente Dialog */}
      <Dialog open={editClienteOpen} onOpenChange={setEditClienteOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Cliente</DialogTitle>
            <DialogDescription>
              Modifique los datos del cliente
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditCliente} className="space-y-4">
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
                <Label htmlFor="edit-cli-poblacion">Población *</Label>
                <Input
                  id="edit-cli-poblacion"
                  value={cliPoblacion}
                  onChange={(e) => setCliPoblacion(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-cli-nombre">Nombre *</Label>
                <Input
                  id="edit-cli-nombre"
                  value={cliNombre}
                  onChange={(e) => setCliNombre(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-cli-negocio">Negocio *</Label>
                <Input
                  id="edit-cli-negocio"
                  value={cliNegocio}
                  onChange={(e) => setCliNegocio(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-cli-direccion">Dirección</Label>
              <Input
                id="edit-cli-direccion"
                value={cliDireccion}
                onChange={(e) => setCliDireccion(e.target.value)}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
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
            </div>
            {isAdmin && (
              <div className="space-y-2">
                <Label htmlFor="edit-cli-vendedor">Vendedor Asignado</Label>
                <Select value={cliVendedor} onValueChange={setCliVendedor}>
                  <SelectTrigger id="edit-cli-vendedor">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin asignar</SelectItem>
                    {vendedores.map((v) => (
                      <SelectItem key={v.id} value={v.id}>{v.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditClienteOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Guardar Cambios</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Cliente Dialog */}
      <AlertDialog open={deleteClienteOpen} onOpenChange={setDeleteClienteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente el cliente{" "}
              <span className="font-semibold">{selectedCliente?.nombre}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCliente} className="bg-destructive text-destructive-foreground">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
