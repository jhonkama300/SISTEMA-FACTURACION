"use client"

import React from "react"

import { useState, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
import { 
  Users, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Mail, 
  Phone,
  Calendar,
  Shield,
  ShieldCheck,
  Upload,
  X,
  UserCheck,
  UserX,
  Crown
} from "lucide-react"

interface Usuario {
  id: number
  nombre: string
  email: string
  telefono: string
  rol: string
  estado: string
  ultimoAcceso: string
  foto?: string
}

const usuariosIniciales: Usuario[] = [
  {
    id: 1,
    nombre: "María García",
    email: "maria.garcia@empresa.com",
    telefono: "+1 234 567 6501",
    rol: "Administrador",
    estado: "Activo",
    ultimoAcceso: "2026-01-29 10:30",
    foto: ""
  },
  {
    id: 2,
    nombre: "Juan Pérez",
    email: "juan.perez@empresa.com",
    telefono: "+1 234 567 8902",
    rol: "Vendedor",
    estado: "Activo",
    ultimoAcceso: "2026-01-23 16:45",
    foto: ""
  },
  {
    id: 3,
    nombre: "Ana López",
    email: "ana.lopez@empresa.com",
    telefono: "+1 234 567 8903",
    rol: "Vendedor",
    estado: "Activo",
    ultimoAcceso: "2026-01-29 09:15",
    foto: ""
  },
  {
    id: 4,
    nombre: "Carlos Ruiz",
    email: "carlos.ruiz@empresa.com",
    telefono: "+1 234 567 8904",
    rol: "Administrador",
    estado: "Inactivo",
    ultimoAcceso: "2026-01-15 14:20",
    foto: ""
  },
  {
    id: 5,
    nombre: "Laura Martínez",
    email: "laura.martinez@empresa.com",
    telefono: "+1 234 567 8905",
    rol: "Contador",
    estado: "Activo",
    ultimoAcceso: "2026-01-28 11:00",
    foto: ""
  },
  {
    id: 6,
    nombre: "Pedro Sánchez",
    email: "pedro.sanchez@empresa.com",
    telefono: "+1 234 567 8906",
    rol: "Vendedor",
    estado: "Activo",
    ultimoAcceso: "2026-01-29 08:45",
    foto: ""
  },
]

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Usuario[]>(usuariosIniciales)
  const [busqueda, setBusqueda] = useState("")
  const [filtroRol, setFiltroRol] = useState("todos")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<Usuario | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string>("")
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [formData, setFormData] = useState({
    nombre: "",
    email: "",
    telefono: "",
    rol: "Vendedor",
    estado: "Activo",
    foto: ""
  })

  const totalUsuarios = usuarios.length
  const administradores = usuarios.filter(u => u.rol === "Administrador").length
  const vendedores = usuarios.filter(u => u.rol === "Vendedor").length
  const usuariosActivos = usuarios.filter(u => u.estado === "Activo").length

  const usuariosFiltrados = usuarios.filter(usuario => {
    const matchBusqueda = usuario.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
                          usuario.email.toLowerCase().includes(busqueda.toLowerCase())
    const matchRol = filtroRol === "todos" || usuario.rol === filtroRol
    return matchBusqueda && matchRol
  })

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        const result = reader.result as string
        setFotoPreview(result)
        setFormData(prev => ({ ...prev, foto: result }))
      }
      reader.readAsDataURL(file)
    }
  }

  const removeFoto = () => {
    setFotoPreview("")
    setFormData(prev => ({ ...prev, foto: "" }))
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const resetForm = () => {
    setFormData({
      nombre: "",
      email: "",
      telefono: "",
      rol: "Vendedor",
      estado: "Activo",
      foto: ""
    })
    setFotoPreview("")
  }

  const handleCreate = () => {
    const nuevoUsuario: Usuario = {
      id: Math.max(...usuarios.map(u => u.id)) + 1,
      ...formData,
      ultimoAcceso: new Date().toISOString().slice(0, 16).replace("T", " ")
    }
    setUsuarios([...usuarios, nuevoUsuario])
    setIsCreateOpen(false)
    resetForm()
  }

  const handleEdit = () => {
    if (selectedUser) {
      setUsuarios(usuarios.map(u => 
        u.id === selectedUser.id 
          ? { ...u, ...formData }
          : u
      ))
      setIsEditOpen(false)
      setSelectedUser(null)
      resetForm()
    }
  }

  const handleDelete = () => {
    if (selectedUser) {
      setUsuarios(usuarios.filter(u => u.id !== selectedUser.id))
      setIsDeleteOpen(false)
      setSelectedUser(null)
    }
  }

  const openEdit = (usuario: Usuario) => {
    setSelectedUser(usuario)
    setFormData({
      nombre: usuario.nombre,
      email: usuario.email,
      telefono: usuario.telefono,
      rol: usuario.rol,
      estado: usuario.estado,
      foto: usuario.foto || ""
    })
    setFotoPreview(usuario.foto || "")
    setIsEditOpen(true)
  }

  const openDelete = (usuario: Usuario) => {
    setSelectedUser(usuario)
    setIsDeleteOpen(true)
  }

  const getRolBadge = (rol: string) => {
    switch (rol) {
      case "Administrador":
        return (
          <Badge className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/20">
            <Crown className="w-3 h-3 mr-1" />
            {rol}
          </Badge>
        )
      case "Vendedor":
        return (
          <Badge className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800">
            <Shield className="w-3 h-3 mr-1" />
            {rol}
          </Badge>
        )
      case "Contador":
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">
            <ShieldCheck className="w-3 h-3 mr-1" />
            {rol}
          </Badge>
        )
      default:
        return <Badge variant="outline">{rol}</Badge>
    }
  }

  const getEstadoBadge = (estado: string) => {
    return estado === "Activo" ? (
      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">
        <UserCheck className="w-3 h-3 mr-1" />
        Activo
      </Badge>
    ) : (
      <Badge className="bg-red-50 text-red-700 border-red-200 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">
        <UserX className="w-3 h-3 mr-1" />
        Inactivo
      </Badge>
    )
  }

  const getInitials = (nombre: string) => {
    return nombre.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
  }

  const UserForm = () => (
    <div className="space-y-6">
      {/* Photo Upload */}
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="w-24 h-24 rounded-full border-2 border-dashed border-muted-foreground/30 flex items-center justify-center overflow-hidden bg-muted">
            {fotoPreview ? (
              <img src={fotoPreview || "/placeholder.svg"} alt="Preview" className="w-full h-full object-cover" />
            ) : (
              <Users className="w-8 h-8 text-muted-foreground" />
            )}
          </div>
          {fotoPreview && (
            <button
              type="button"
              onClick={removeFoto}
              className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-1 shadow-md hover:bg-destructive/90 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            id="foto-upload"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="bg-transparent"
          >
            <Upload className="w-4 h-4 mr-2" />
            Subir foto
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="nombre">Nombre completo</Label>
          <Input
            id="nombre"
            value={formData.nombre}
            onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
            placeholder="Nombre del usuario"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Correo electrónico</Label>
          <Input
            id="email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="correo@empresa.com"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="telefono">Teléfono</Label>
          <Input
            id="telefono"
            value={formData.telefono}
            onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
            placeholder="+1 234 567 8900"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rol">Rol</Label>
          <Select value={formData.rol} onValueChange={(value) => setFormData({ ...formData, rol: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Seleccionar rol" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Administrador">Administrador</SelectItem>
              <SelectItem value="Vendedor">Vendedor</SelectItem>
              <SelectItem value="Contador">Contador</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="estado">Estado</Label>
          <Select value={formData.estado} onValueChange={(value) => setFormData({ ...formData, estado: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Seleccionar estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Activo">Activo</SelectItem>
              <SelectItem value="Inactivo">Inactivo</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2 text-balance">Gestión de Usuarios</h1>
          <p className="text-muted-foreground text-pretty">
            Administra los usuarios del sistema y sus permisos
          </p>
        </div>
        <Button 
          onClick={() => { resetForm(); setIsCreateOpen(true) }}
          className="bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 hover:shadow-lg hover:scale-105"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Usuario
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Usuarios</CardTitle>
            <div className="p-2 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
              <Users className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{totalUsuarios}</div>
            <p className="text-xs text-muted-foreground mt-1">Registrados en el sistema</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Administradores</CardTitle>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-900/30 group-hover:bg-amber-100 dark:group-hover:bg-amber-900/50 transition-colors">
              <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{administradores}</div>
            <p className="text-xs text-muted-foreground mt-1">Acceso completo</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Vendedores</CardTitle>
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50 transition-colors">
              <Shield className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{vendedores}</div>
            <p className="text-xs text-muted-foreground mt-1">Acceso limitado</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Usuarios Activos</CardTitle>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/50 transition-colors">
              <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{usuariosActivos}</div>
            <p className="text-xs text-muted-foreground mt-1">{Math.round((usuariosActivos / totalUsuarios) * 100)}% del total</p>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter */}
      <Card className="animate-in slide-in-from-bottom-4 duration-500 delay-100">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar por nombre o email..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-10 transition-all duration-300 focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <Select value={filtroRol} onValueChange={setFiltroRol}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Todos los roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los roles</SelectItem>
                <SelectItem value="Administrador">Administrador</SelectItem>
                <SelectItem value="Vendedor">Vendedor</SelectItem>
                <SelectItem value="Contador">Contador</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card className="animate-in slide-in-from-bottom-4 duration-500 delay-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Lista de Usuarios
          </CardTitle>
          <CardDescription>{usuariosFiltrados.length} usuarios encontrados</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Usuario</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Último Acceso</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usuariosFiltrados.map((usuario, index) => (
                  <TableRow 
                    key={usuario.id} 
                    className="hover:bg-muted/50 transition-all duration-200 animate-in fade-in slide-in-from-left-4"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10 border-2 border-muted transition-transform duration-300 hover:scale-110">
                          <AvatarImage src={usuario.foto || "/placeholder.svg"} alt={usuario.nombre} />
                          <AvatarFallback className="bg-primary/10 text-primary font-medium">
                            {getInitials(usuario.nombre)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium text-foreground">{usuario.nombre}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Mail className="h-3 w-3" />
                          {usuario.email}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          {usuario.telefono}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{getRolBadge(usuario.rol)}</TableCell>
                    <TableCell>{getEstadoBadge(usuario.estado)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {usuario.ultimoAcceso}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(usuario)}
                          className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all duration-200 hover:scale-110"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDelete(usuario)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-200 hover:scale-110"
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
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[500px] animate-in zoom-in-95 duration-200">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-primary" />
              Nuevo Usuario
            </DialogTitle>
            <DialogDescription>
              Complete los datos para registrar un nuevo usuario en el sistema.
            </DialogDescription>
          </DialogHeader>
          <UserForm />
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button onClick={handleCreate} className="transition-all duration-200 hover:scale-105">
              Crear Usuario
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[500px] animate-in zoom-in-95 duration-200">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-primary" />
              Editar Usuario
            </DialogTitle>
            <DialogDescription>
              Modifique los datos del usuario seleccionado.
            </DialogDescription>
          </DialogHeader>
          <UserForm />
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button onClick={handleEdit} className="transition-all duration-200 hover:scale-105">
              Guardar Cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent className="animate-in zoom-in-95 duration-200">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Eliminación</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Está seguro de que desea eliminar al usuario <strong>{selectedUser?.nombre}</strong>? 
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-transparent">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-all duration-200 hover:scale-105">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
