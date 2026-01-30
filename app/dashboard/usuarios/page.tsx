"use client"

import React from "react"

import { useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Search,
  UserPlus,
  Mail,
  MoreHorizontal,
  Edit,
  Trash2,
  Shield,
  ShoppingCart,
  Users,
  UserCheck,
  UserX,
  Eye,
  Phone,
  Calendar,
  Key,
  FileText,
  Package,
  Truck,
  BarChart3,
} from "lucide-react"

interface Usuario {
  id: number
  nombre: string
  email: string
  telefono: string
  rol: "Administrador" | "Vendedor"
  estado: "activo" | "inactivo"
  fechaCreacion: string
  ultimoAcceso: string
  avatar?: string
  permisos: {
    facturacion: boolean
    inventario: boolean
    proveedores: boolean
    reportes: boolean
    usuarios: boolean
  }
}

const usuariosIniciales: Usuario[] = [
  {
    id: 1,
    nombre: "María García",
    email: "maria.garcia@empresa.com",
    telefono: "+1 234 567 8901",
    rol: "Administrador",
    estado: "activo",
    fechaCreacion: "2024-01-15",
    ultimoAcceso: "2026-01-29 10:30",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop",
    permisos: { facturacion: true, inventario: true, proveedores: true, reportes: true, usuarios: true },
  },
  {
    id: 2,
    nombre: "Juan Pérez",
    email: "juan.perez@empresa.com",
    telefono: "+1 234 567 8902",
    rol: "Vendedor",
    estado: "activo",
    fechaCreacion: "2024-03-20",
    ultimoAcceso: "2026-01-28 16:45",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop",
    permisos: { facturacion: true, inventario: true, proveedores: false, reportes: false, usuarios: false },
  },
  {
    id: 3,
    nombre: "Ana López",
    email: "ana.lopez@empresa.com",
    telefono: "+1 234 567 8903",
    rol: "Vendedor",
    estado: "activo",
    fechaCreacion: "2024-05-10",
    ultimoAcceso: "2026-01-29 09:15",
    avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop",
    permisos: { facturacion: true, inventario: true, proveedores: false, reportes: true, usuarios: false },
  },
  {
    id: 4,
    nombre: "Carlos Ruiz",
    email: "carlos.ruiz@empresa.com",
    telefono: "+1 234 567 8904",
    rol: "Administrador",
    estado: "inactivo",
    fechaCreacion: "2024-02-01",
    ultimoAcceso: "2026-01-15 14:20",
    avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop",
    permisos: { facturacion: true, inventario: true, proveedores: true, reportes: true, usuarios: true },
  },
  {
    id: 5,
    nombre: "Laura Sánchez",
    email: "laura.sanchez@empresa.com",
    telefono: "+1 234 567 8905",
    rol: "Vendedor",
    estado: "activo",
    fechaCreacion: "2024-06-15",
    ultimoAcceso: "2026-01-29 11:00",
    permisos: { facturacion: true, inventario: false, proveedores: false, reportes: false, usuarios: false },
  },
  {
    id: 6,
    nombre: "Pedro Martínez",
    email: "pedro.martinez@empresa.com",
    telefono: "+1 234 567 8906",
    rol: "Vendedor",
    estado: "activo",
    fechaCreacion: "2024-07-20",
    ultimoAcceso: "2026-01-28 17:30",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop",
    permisos: { facturacion: true, inventario: true, proveedores: false, reportes: true, usuarios: false },
  },
]

const getInitials = (name: string) => {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase()
}

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Usuario[]>(usuariosIniciales)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterRole, setFilterRole] = useState<string>("todos")
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<Usuario | null>(null)

  // Individual form state variables to prevent focus loss
  const [formNombre, setFormNombre] = useState("")
  const [formEmail, setFormEmail] = useState("")
  const [formTelefono, setFormTelefono] = useState("")
  const [formRol, setFormRol] = useState<"Administrador" | "Vendedor" | "">("")
  const [formPassword, setFormPassword] = useState("")
  const [formPermisoFacturacion, setFormPermisoFacturacion] = useState(true)
  const [formPermisoInventario, setFormPermisoInventario] = useState(false)
  const [formPermisoProveedores, setFormPermisoProveedores] = useState(false)
  const [formPermisoReportes, setFormPermisoReportes] = useState(false)
  const [formPermisoUsuarios, setFormPermisoUsuarios] = useState(false)

  const totalUsuarios = usuarios.length
  const administradores = usuarios.filter((u) => u.rol === "Administrador").length
  const vendedores = usuarios.filter((u) => u.rol === "Vendedor").length
  const activos = usuarios.filter((u) => u.estado === "activo").length

  const filteredUsers = usuarios.filter((u) => {
    const matchesSearch =
      u.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = filterRole === "todos" || u.rol === filterRole
    return matchesSearch && matchesRole
  })

  const resetForm = useCallback(() => {
    setFormNombre("")
    setFormEmail("")
    setFormTelefono("")
    setFormRol("")
    setFormPassword("")
    setFormPermisoFacturacion(true)
    setFormPermisoInventario(false)
    setFormPermisoProveedores(false)
    setFormPermisoReportes(false)
    setFormPermisoUsuarios(false)
  }, [])

  const handleRoleChange = useCallback((rol: "Administrador" | "Vendedor") => {
    setFormRol(rol)
    if (rol === "Administrador") {
      setFormPermisoFacturacion(true)
      setFormPermisoInventario(true)
      setFormPermisoProveedores(true)
      setFormPermisoReportes(true)
      setFormPermisoUsuarios(true)
    } else {
      setFormPermisoFacturacion(true)
      setFormPermisoInventario(false)
      setFormPermisoProveedores(false)
      setFormPermisoReportes(false)
      setFormPermisoUsuarios(false)
    }
  }, [])

  const handleAdd = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!formNombre || !formEmail || !formRol) return
    
    const newUser: Usuario = {
      id: Math.max(...usuarios.map((u) => u.id), 0) + 1,
      nombre: formNombre,
      email: formEmail,
      telefono: formTelefono,
      rol: formRol as "Administrador" | "Vendedor",
      estado: "activo",
      fechaCreacion: new Date().toISOString().split("T")[0],
      ultimoAcceso: "-",
      permisos: {
        facturacion: formPermisoFacturacion,
        inventario: formPermisoInventario,
        proveedores: formPermisoProveedores,
        reportes: formPermisoReportes,
        usuarios: formPermisoUsuarios,
      },
    }
    setUsuarios((prev) => [...prev, newUser])
    setAddDialogOpen(false)
    resetForm()
  }, [formNombre, formEmail, formTelefono, formRol, formPermisoFacturacion, formPermisoInventario, formPermisoProveedores, formPermisoReportes, formPermisoUsuarios, usuarios, resetForm])

  const handleEdit = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser || !formNombre || !formEmail || !formRol) return
    
    const updatedUser: Usuario = {
      ...selectedUser,
      nombre: formNombre,
      email: formEmail,
      telefono: formTelefono,
      rol: formRol as "Administrador" | "Vendedor",
      permisos: {
        facturacion: formPermisoFacturacion,
        inventario: formPermisoInventario,
        proveedores: formPermisoProveedores,
        reportes: formPermisoReportes,
        usuarios: formPermisoUsuarios,
      },
    }
    setUsuarios((prev) => prev.map((u) => (u.id === selectedUser.id ? updatedUser : u)))
    setEditDialogOpen(false)
    setSelectedUser(null)
    resetForm()
  }, [selectedUser, formNombre, formEmail, formTelefono, formRol, formPermisoFacturacion, formPermisoInventario, formPermisoProveedores, formPermisoReportes, formPermisoUsuarios, resetForm])

  const openEditDialog = useCallback((user: Usuario) => {
    setSelectedUser(user)
    setFormNombre(user.nombre)
    setFormEmail(user.email)
    setFormTelefono(user.telefono)
    setFormRol(user.rol)
    setFormPassword("")
    setFormPermisoFacturacion(user.permisos.facturacion)
    setFormPermisoInventario(user.permisos.inventario)
    setFormPermisoProveedores(user.permisos.proveedores)
    setFormPermisoReportes(user.permisos.reportes)
    setFormPermisoUsuarios(user.permisos.usuarios)
    setEditDialogOpen(true)
  }, [])

  const openViewDialog = useCallback((user: Usuario) => {
    setSelectedUser(user)
    setViewDialogOpen(true)
  }, [])

  const openDeleteDialog = useCallback((user: Usuario) => {
    setSelectedUser(user)
    setDeleteDialogOpen(true)
  }, [])

  const handleDelete = useCallback(() => {
    if (!selectedUser) return
    setUsuarios((prev) => prev.filter((u) => u.id !== selectedUser.id))
    setDeleteDialogOpen(false)
    setSelectedUser(null)
  }, [selectedUser])

  const toggleUserStatus = useCallback((userId: number) => {
    setUsuarios((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, estado: u.estado === "activo" ? "inactivo" : "activo" } : u
      )
    )
  }, [])

  const openAddDialog = useCallback(() => {
    resetForm()
    setAddDialogOpen(true)
  }, [resetForm])

  const isAdmin = formRol === "Administrador"

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Gestión de Usuarios</h1>
          <p className="text-muted-foreground text-pretty">Administra los usuarios del sistema y sus permisos.</p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg"
          onClick={openAddDialog}
        >
          <UserPlus className="h-4 w-4 mr-2" />
          Nuevo Usuario
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Usuarios</CardTitle>
            <Users className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{totalUsuarios}</div>
            <p className="text-xs text-muted-foreground mt-1">Registrados en el sistema</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Administradores</CardTitle>
            <Shield className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{administradores}</div>
            <p className="text-xs text-muted-foreground mt-1">Acceso completo</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Vendedores</CardTitle>
            <ShoppingCart className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{vendedores}</div>
            <p className="text-xs text-muted-foreground mt-1">Acceso limitado</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Usuarios Activos</CardTitle>
            <UserCheck className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{activos}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {totalUsuarios > 0 ? Math.round((activos / totalUsuarios) * 100) : 0}% del total
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card className="border-border">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre o email..."
                className="pl-10 bg-background border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={filterRole} onValueChange={setFilterRole}>
              <SelectTrigger className="w-full md:w-48 bg-background border-input">
                <SelectValue placeholder="Filtrar por rol" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los roles</SelectItem>
                <SelectItem value="Administrador">Administradores</SelectItem>
                <SelectItem value="Vendedor">Vendedores</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card className="border-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Lista de Usuarios</CardTitle>
          <CardDescription>
            {filteredUsers.length} usuario{filteredUsers.length !== 1 ? "s" : ""} encontrado
            {filteredUsers.length !== 1 ? "s" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="font-semibold">Usuario</TableHead>
                  <TableHead className="font-semibold hidden md:table-cell">Contacto</TableHead>
                  <TableHead className="font-semibold">Rol</TableHead>
                  <TableHead className="font-semibold">Estado</TableHead>
                  <TableHead className="font-semibold hidden lg:table-cell">Último Acceso</TableHead>
                  <TableHead className="font-semibold text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id} className="hover:bg-muted/30">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10 border-2 border-border">
                          <AvatarImage src={user.avatar || "/placeholder.svg"} alt={user.nombre} />
                          <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                            {getInitials(user.nombre)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-foreground">{user.nombre}</p>
                          <p className="text-xs text-muted-foreground md:hidden">{user.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Mail className="h-3 w-3" />
                          {user.email}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          {user.telefono}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          user.rol === "Administrador"
                            ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                        }
                      >
                        {user.rol === "Administrador" ? (
                          <Shield className="h-3 w-3 mr-1" />
                        ) : (
                          <ShoppingCart className="h-3 w-3 mr-1" />
                        )}
                        {user.rol}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(user.id)}
                        className="cursor-pointer"
                      >
                        <Badge
                          className={
                            user.estado === "activo"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-500/20"
                              : "bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-500/20"
                          }
                        >
                          {user.estado === "activo" ? (
                            <UserCheck className="h-3 w-3 mr-1" />
                          ) : (
                            <UserX className="h-3 w-3 mr-1" />
                          )}
                          {user.estado === "activo" ? "Activo" : "Inactivo"}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {user.ultimoAcceso}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="rounded-full bg-primary/10 hover:bg-primary/20">
                            <MoreHorizontal className="h-4 w-4 text-primary" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={() => openViewDialog(user)}>
                            <Eye className="mr-2 h-4 w-4" />
                            Ver Detalles
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(user)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-red-600 dark:text-red-400 focus:text-red-600"
                            onClick={() => openDeleteDialog(user)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredUsers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center">
                      <div className="flex flex-col items-center justify-center text-muted-foreground">
                        <Users className="h-10 w-10 mb-2 opacity-50" />
                        <p>No se encontraron usuarios</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add User Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Crear Nuevo Usuario</DialogTitle>
            <DialogDescription>Complete los datos del nuevo usuario y asigne sus permisos</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="add-nombre">Nombre Completo</Label>
                  <Input
                    id="add-nombre"
                    placeholder="Ej: Juan Pérez"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    className="bg-background border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-email">Correo Electrónico</Label>
                  <Input
                    id="add-email"
                    type="email"
                    placeholder="correo@empresa.com"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="bg-background border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    autoComplete="off"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="add-telefono">Teléfono</Label>
                  <Input
                    id="add-telefono"
                    placeholder="+1 234 567 8900"
                    value={formTelefono}
                    onChange={(e) => setFormTelefono(e.target.value)}
                    className="bg-background border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-rol">Rol</Label>
                  <Select
                    value={formRol}
                    onValueChange={(value) => handleRoleChange(value as "Administrador" | "Vendedor")}
                  >
                    <SelectTrigger className="bg-background border-input">
                      <SelectValue placeholder="Seleccione rol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Administrador">
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-primary" />
                          Administrador
                        </div>
                      </SelectItem>
                      <SelectItem value="Vendedor">
                        <div className="flex items-center gap-2">
                          <ShoppingCart className="h-4 w-4 text-emerald-500" />
                          Vendedor
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="add-password">Contraseña</Label>
                <Input
                  id="add-password"
                  type="password"
                  placeholder="Mínimo 8 caracteres"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  className="bg-background border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="space-y-4 pt-4 border-t border-border">
                <Label className="text-base font-semibold">Permisos del Usuario</Label>
                <p className="text-sm text-muted-foreground">
                  {isAdmin
                    ? "Los administradores tienen acceso completo al sistema."
                    : "Personaliza los permisos del vendedor."}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-blue-500/10">
                        <FileText className="h-4 w-4 text-blue-500" />
                      </div>
                      <span className="text-sm font-medium">Facturación</span>
                    </div>
                    <Switch
                      checked={formPermisoFacturacion}
                      onCheckedChange={setFormPermisoFacturacion}
                      disabled={isAdmin}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-emerald-500/10">
                        <Package className="h-4 w-4 text-emerald-500" />
                      </div>
                      <span className="text-sm font-medium">Inventario</span>
                    </div>
                    <Switch
                      checked={formPermisoInventario}
                      onCheckedChange={setFormPermisoInventario}
                      disabled={isAdmin}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-amber-500/10">
                        <Truck className="h-4 w-4 text-amber-500" />
                      </div>
                      <span className="text-sm font-medium">Proveedores</span>
                    </div>
                    <Switch
                      checked={formPermisoProveedores}
                      onCheckedChange={setFormPermisoProveedores}
                      disabled={isAdmin}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-purple-500/10">
                        <BarChart3 className="h-4 w-4 text-purple-500" />
                      </div>
                      <span className="text-sm font-medium">Reportes</span>
                    </div>
                    <Switch
                      checked={formPermisoReportes}
                      onCheckedChange={setFormPermisoReportes}
                      disabled={isAdmin}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border md:col-span-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-red-500/10">
                        <Key className="h-4 w-4 text-red-500" />
                      </div>
                      <div>
                        <span className="text-sm font-medium">Gestión de Usuarios</span>
                        <p className="text-xs text-muted-foreground">Permite crear, editar y eliminar usuarios</p>
                      </div>
                    </div>
                    <Switch
                      checked={formPermisoUsuarios}
                      onCheckedChange={setFormPermisoUsuarios}
                      disabled={isAdmin}
                    />
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                className="bg-transparent"
                onClick={() => setAddDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90">
                Crear Usuario
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Editar Usuario</DialogTitle>
            <DialogDescription>Modifique los datos y permisos del usuario</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-nombre">Nombre Completo</Label>
                  <Input
                    id="edit-nombre"
                    placeholder="Ej: Juan Pérez"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    className="bg-background border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-email">Correo Electrónico</Label>
                  <Input
                    id="edit-email"
                    type="email"
                    placeholder="correo@empresa.com"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="bg-background border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    autoComplete="off"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-telefono">Teléfono</Label>
                  <Input
                    id="edit-telefono"
                    placeholder="+1 234 567 8900"
                    value={formTelefono}
                    onChange={(e) => setFormTelefono(e.target.value)}
                    className="bg-background border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-rol">Rol</Label>
                  <Select
                    value={formRol}
                    onValueChange={(value) => handleRoleChange(value as "Administrador" | "Vendedor")}
                  >
                    <SelectTrigger className="bg-background border-input">
                      <SelectValue placeholder="Seleccione rol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Administrador">
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-primary" />
                          Administrador
                        </div>
                      </SelectItem>
                      <SelectItem value="Vendedor">
                        <div className="flex items-center gap-2">
                          <ShoppingCart className="h-4 w-4 text-emerald-500" />
                          Vendedor
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-border">
                <Label className="text-base font-semibold">Permisos del Usuario</Label>
                <p className="text-sm text-muted-foreground">
                  {isAdmin
                    ? "Los administradores tienen acceso completo al sistema."
                    : "Personaliza los permisos del vendedor."}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-blue-500/10">
                        <FileText className="h-4 w-4 text-blue-500" />
                      </div>
                      <span className="text-sm font-medium">Facturación</span>
                    </div>
                    <Switch
                      checked={formPermisoFacturacion}
                      onCheckedChange={setFormPermisoFacturacion}
                      disabled={isAdmin}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-emerald-500/10">
                        <Package className="h-4 w-4 text-emerald-500" />
                      </div>
                      <span className="text-sm font-medium">Inventario</span>
                    </div>
                    <Switch
                      checked={formPermisoInventario}
                      onCheckedChange={setFormPermisoInventario}
                      disabled={isAdmin}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-amber-500/10">
                        <Truck className="h-4 w-4 text-amber-500" />
                      </div>
                      <span className="text-sm font-medium">Proveedores</span>
                    </div>
                    <Switch
                      checked={formPermisoProveedores}
                      onCheckedChange={setFormPermisoProveedores}
                      disabled={isAdmin}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-purple-500/10">
                        <BarChart3 className="h-4 w-4 text-purple-500" />
                      </div>
                      <span className="text-sm font-medium">Reportes</span>
                    </div>
                    <Switch
                      checked={formPermisoReportes}
                      onCheckedChange={setFormPermisoReportes}
                      disabled={isAdmin}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border md:col-span-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-red-500/10">
                        <Key className="h-4 w-4 text-red-500" />
                      </div>
                      <div>
                        <span className="text-sm font-medium">Gestión de Usuarios</span>
                        <p className="text-xs text-muted-foreground">Permite crear, editar y eliminar usuarios</p>
                      </div>
                    </div>
                    <Switch
                      checked={formPermisoUsuarios}
                      onCheckedChange={setFormPermisoUsuarios}
                      disabled={isAdmin}
                    />
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                className="bg-transparent"
                onClick={() => setEditDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90">
                Guardar Cambios
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View User Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Detalles del Usuario</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16 border-2 border-border">
                  <AvatarImage src={selectedUser.avatar || "/placeholder.svg"} alt={selectedUser.nombre} />
                  <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xl">
                    {getInitials(selectedUser.nombre)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-xl font-bold text-foreground">{selectedUser.nombre}</h3>
                  <Badge
                    className={
                      selectedUser.rol === "Administrador"
                        ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                        : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                    }
                  >
                    {selectedUser.rol}
                  </Badge>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span>{selectedUser.email}</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span>{selectedUser.telefono}</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span>Creado: {selectedUser.fechaCreacion}</span>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-border">
                <h4 className="font-semibold text-foreground">Permisos</h4>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(selectedUser.permisos).map(([key, value]) => (
                    <div
                      key={key}
                      className={`flex items-center gap-2 p-2 rounded-lg text-sm ${
                        value ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {value ? <UserCheck className="h-4 w-4" /> : <UserX className="h-4 w-4" />}
                      <span className="capitalize">{key}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Usuario</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar a &ldquo;{selectedUser?.nombre}&rdquo;? Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
