"use client"

import React from "react"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { db } from "@/lib/firebase"
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy, Timestamp, onSnapshot } from "firebase/firestore"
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
import { Truck, Plus, Search, Phone, Mail, Edit, Trash2, MoreVertical, Building2, CheckCircle2, Clock, FolderPlus, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface Proveedor {
  id: string
  codigo: string
  nombre: string
  contacto: string
  telefono: string
  email: string
  direccion: string
  categoriaId: string
  estado: "activo" | "pendiente" | "inactivo"
  pedidos: number
  deuda: number
  createdAt: any
}

interface Categoria {
  id: string
  nombre: string
}

export default function ProveedoresPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  
  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedProveedor, setSelectedProveedor] = useState<Proveedor | null>(null)
  
  // Form states
  const [nombre, setNombre] = useState("")
  const [contacto, setContacto] = useState("")
  const [telefono, setTelefono] = useState("")
  const [email, setEmail] = useState("")
  const [direccion, setDireccion] = useState("")
  const [categoriaId, setCategoriaId] = useState("")
  const [estado, setEstado] = useState<"activo" | "pendiente" | "inactivo">("activo")
  
  // New Category Dialog state
  const [addCategoriaOpen, setAddCategoriaOpen] = useState(false)
  const [nuevaCatNombre, setNuevaCatNombre] = useState("")
  const [savingCategoria, setSavingCategoria] = useState(false)

  // Check if user is admin
  const isAdmin = user?.rol === "Administrador"

  // Real-time data listeners
  useEffect(() => {
    if (typeof window === "undefined" || !db) return

    setLoading(true)

    // Real-time listener for proveedores
    const proveedoresRef = collection(db, "proveedores")
    const proveedoresQuery = query(proveedoresRef, orderBy("createdAt", "desc"))
    const unsubscribeProveedores = onSnapshot(proveedoresQuery, (snapshot) => {
      const proveedoresData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Proveedor))
      setProveedores(proveedoresData)
      setLoading(false)
    }, (error) => {
      console.error("Error loading proveedores:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar los proveedores",
        variant: "destructive"
      })
      setLoading(false)
    })

    // Real-time listener for categorias
    const categoriasRef = collection(db, "categorias")
    const unsubscribeCategorias = onSnapshot(categoriasRef, (snapshot) => {
      const categoriasData = snapshot.docs.map(doc => ({
        id: doc.id,
        nombre: doc.data().nombre
      } as Categoria))
      setCategorias(categoriasData)
    }, (error) => {
      console.error("Error loading categorias:", error)
    })

    // Cleanup subscriptions on unmount
    return () => {
      unsubscribeProveedores()
      unsubscribeCategorias()
    }
  }, [toast])

  const resetForm = () => {
    setNombre("")
    setContacto("")
    setTelefono("")
    setEmail("")
    setDireccion("")
    setCategoriaId("")
    setEstado("activo")
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden registrar proveedores",
        variant: "destructive"
      })
      return
    }
    
    if (!nombre || !categoriaId) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    try {
      const codigo = `PROV-${String(proveedores.length + 1).padStart(3, "0")}`
      
      await addDoc(collection(db, "proveedores"), {
        codigo,
        nombre,
        contacto,
        telefono,
        email,
        direccion,
        categoriaId,
        estado,
        pedidos: 0,
        deuda: 0,
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Proveedor registrado correctamente"
      })
      
      setAddDialogOpen(false)
      resetForm()
    } catch (error) {
      console.error("Error adding proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo registrar el proveedor",
        variant: "destructive"
      })
    }
  }

  const openEdit = (proveedor: Proveedor) => {
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden editar proveedores",
        variant: "destructive"
      })
      return
    }
    
    setSelectedProveedor(proveedor)
    setNombre(proveedor.nombre)
    setContacto(proveedor.contacto)
    setTelefono(proveedor.telefono)
    setEmail(proveedor.email)
    setDireccion(proveedor.direccion)
    setCategoriaId(proveedor.categoriaId)
    setEstado(proveedor.estado)
    setEditDialogOpen(true)
  }

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedProveedor || !nombre || !categoriaId) {
      toast({
        title: "Error",
        description: "Complete todos los campos requeridos",
        variant: "destructive"
      })
      return
    }
    
    try {
      const proveedorRef = doc(db, "proveedores", selectedProveedor.id)
      await updateDoc(proveedorRef, {
        nombre,
        contacto,
        telefono,
        email,
        direccion,
        categoriaId,
        estado,
        updatedAt: Timestamp.now(),
        updatedBy: user?.id
      })
      
      toast({
        title: "Éxito",
        description: "Proveedor actualizado correctamente"
      })
      
      setEditDialogOpen(false)
      setSelectedProveedor(null)
      resetForm()
    } catch (error) {
      console.error("Error updating proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el proveedor",
        variant: "destructive"
      })
    }
  }

  const openDelete = (proveedor: Proveedor) => {
    if (!isAdmin) {
      toast({
        title: "Acceso denegado",
        description: "Solo los administradores pueden eliminar proveedores",
        variant: "destructive"
      })
      return
    }
    
    setSelectedProveedor(proveedor)
    setDeleteDialogOpen(true)
  }

  const handleDelete = async () => {
    if (!selectedProveedor) return
    
    try {
      await deleteDoc(doc(db, "proveedores", selectedProveedor.id))
      
      toast({
        title: "Éxito",
        description: "Proveedor eliminado correctamente"
      })
      
      setDeleteDialogOpen(false)
      setSelectedProveedor(null)
    } catch (error) {
      console.error("Error deleting proveedor:", error)
      toast({
        title: "Error",
        description: "No se pudo eliminar el proveedor",
        variant: "destructive"
      })
    }
  }

  const filteredProveedores = proveedores.filter(p => 
    p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.contacto.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.codigo.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const proveedoresActivos = proveedores.filter(p => p.estado === "activo").length
  const deudaTotal = proveedores.reduce((acc, p) => acc + p.deuda, 0)
  const pedidosTotal = proveedores.reduce((acc, p) => acc + p.pedidos, 0)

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
    return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0 }).format(value)
  }

  // Handler to add new category
  const handleAddCategoria = async () => {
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
      const newCatRef = await addDoc(collection(db, "categorias"), {
        nombre: nuevaCatNombre.trim(),
        descripcion: "",
        color: "blue",
        productosCount: 0,
        estado: "activo",
        createdAt: Timestamp.now(),
        createdBy: user?.id
      })
      
      // Auto-select the new category
      setCategoriaId(newCatRef.id)
      
      toast({
        title: "Éxito",
        description: "Categoría creada correctamente"
      })
      
      setAddCategoriaOpen(false)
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-muted-foreground">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2 text-balance">Gestión de Proveedores</h1>
          <p className="text-muted-foreground text-pretty">
            Administra tus proveedores, contactos y relaciones comerciales
          </p>
        </div>
        {isAdmin && (
          <Button 
            onClick={() => setAddDialogOpen(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nuevo Proveedor
          </Button>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
            <div className="text-2xl font-bold text-foreground">{proveedores.length}</div>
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
            <p className="text-xs text-muted-foreground mt-1">{proveedores.length > 0 ? ((proveedoresActivos / proveedores.length) * 100).toFixed(1) : 0}% del total</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Pedidos
            </CardTitle>
            <div className="p-2 rounded-lg bg-purple-50">
              <Truck className="h-4 w-4 text-purple-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{pedidosTotal}</div>
            <p className="text-xs text-muted-foreground mt-1">Este año</p>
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
            <p className="text-xs text-muted-foreground mt-1">{proveedores.filter(p => p.deuda > 0).length} proveedores</p>
          </CardContent>
        </Card>
      </div>

      {/* Proveedores Table */}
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
            <div className="relative flex-1 md:w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar proveedores..."
                className="pl-9"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Empresa</TableHead>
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
                    <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                      No se encontraron proveedores
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredProveedores.map((proveedor) => (
                    <TableRow key={proveedor.id}>
                      <TableCell className="font-medium">{proveedor.codigo}</TableCell>
                      <TableCell className="font-medium">{proveedor.nombre}</TableCell>
                      <TableCell>{proveedor.contacto}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          {proveedor.telefono}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Mail className="h-3 w-3" />
                          {proveedor.email}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{getCategoriaName(proveedor.categoriaId)}</Badge>
                      </TableCell>
                      <TableCell className="text-center">{proveedor.pedidos}</TableCell>
                      <TableCell>
                        <span className={`font-semibold ${
                          proveedor.deuda !== 0 ? "text-orange-600" : "text-green-600"
                        }`}>
                          {formatCurrency(proveedor.deuda)}
                        </span>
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
                            <DropdownMenuItem onClick={() => openEdit(proveedor)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              className="text-red-600"
                              onClick={() => openDelete(proveedor)}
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
        </CardContent>
      </Card>

      {/* Add Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nuevo Proveedor</DialogTitle>
            <DialogDescription>
              Ingrese la información del nuevo proveedor
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre de la Empresa *</Label>
                  <Input
                    id="nombre"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contacto">Contacto</Label>
                  <Input
                    id="contacto"
                    value={contacto}
                    onChange={(e) => setContacto(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="telefono">Teléfono</Label>
                  <Input
                    id="telefono"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="direccion">Dirección</Label>
                <Textarea
                  id="direccion"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="categoria">Categoría *</Label>
                  <div className="flex gap-2">
                    <Select value={categoriaId} onValueChange={setCategoriaId}>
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
                      onClick={() => setAddCategoriaOpen(true)}
                      title="Nueva categoría"
                    >
                      <FolderPlus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="estado">Estado</Label>
                  <Select value={estado} onValueChange={(v: any) => setEstado(v)}>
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
                setAddDialogOpen(false)
                resetForm()
              }}>
                Cancelar
              </Button>
              <Button type="submit">Guardar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Category Dialog */}
      <Dialog open={addCategoriaOpen} onOpenChange={setAddCategoriaOpen}>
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
                setAddCategoriaOpen(false)
                setNuevaCatNombre("")
              }}
              disabled={savingCategoria}
            >
              Cancelar
            </Button>
            <Button 
              onClick={handleAddCategoria} 
              disabled={savingCategoria || !nuevaCatNombre.trim()}
            >
              {savingCategoria && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crear Categoría
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar Proveedor</DialogTitle>
            <DialogDescription>
              Modifique la información del proveedor
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-nombre">Nombre de la Empresa *</Label>
                  <Input
                    id="edit-nombre"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-contacto">Contacto</Label>
                  <Input
                    id="edit-contacto"
                    value={contacto}
                    onChange={(e) => setContacto(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-telefono">Teléfono</Label>
                  <Input
                    id="edit-telefono"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-email">Email</Label>
                  <Input
                    id="edit-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-direccion">Dirección</Label>
                <Textarea
                  id="edit-direccion"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-categoria">Categoría *</Label>
                  <div className="flex gap-2">
                    <Select value={categoriaId} onValueChange={setCategoriaId}>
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
                      onClick={() => setAddCategoriaOpen(true)}
                      title="Nueva categoría"
                    >
                      <FolderPlus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-estado">Estado</Label>
                  <Select value={estado} onValueChange={(v: any) => setEstado(v)}>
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
                setEditDialogOpen(false)
                setSelectedProveedor(null)
                resetForm()
              }}>
                Cancelar
              </Button>
              <Button type="submit">Actualizar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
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
              setDeleteDialogOpen(false)
              setSelectedProveedor(null)
            }}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
