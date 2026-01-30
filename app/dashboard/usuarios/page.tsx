"use client"

import React, { useState, useRef, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { Users, Plus, Search, Edit, Trash2, Mail, Phone, Calendar, Shield, Upload, X, UserCheck, UserX, Crown, Loader2, AlertCircle, CheckCircle2, Eye, EyeOff, Award as IdCard } from "lucide-react"
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc,
  query,
  where
} from "firebase/firestore"
import { db } from "@/lib/firebase"
import { useAuth, type UserRole } from "@/contexts/auth-context"
import { ProtectedRoute } from "@/components/protected-route"

interface Usuario {
  id: string
  identificacion: string
  nombre: string
  email: string
  telefono: string
  rol: UserRole
  estado: "Activo" | "Inactivo"
  ultimoAcceso: string
  foto?: string
  password?: string
}

export default function UsuariosPage() {
  const { user: currentUser } = useAuth()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [filtroRol, setFiltroRol] = useState("todos")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<Usuario | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false)
  const [confirmEditOpen, setConfirmEditOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [formData, setFormData] = useState({
    identificacion: "",
    nombre: "",
    email: "",
    telefono: "",
    rol: "Vendedor" as UserRole,
    estado: "Activo" as "Activo" | "Inactivo",
    foto: "",
    password: ""
  })

  // Load users from Firestore
  const loadUsers = useCallback(async () => {
    try {
      setLoading(true)
      if (!db) {
        setErrorMessage("Error de conexión con la base de datos")
        return
      }
      const usersRef = collection(db, "usuarios")
      const querySnapshot = await getDocs(usersRef)
      
      const usersData: Usuario[] = []
      querySnapshot.forEach((doc) => {
        const data = doc.data()
        usersData.push({
          id: doc.id,
          identificacion: data.identificacion || "",
          nombre: data.nombre || "",
          email: data.email || "",
          telefono: data.telefono || "",
          rol: data.rol || "Vendedor",
          estado: data.estado || "Activo",
          ultimoAcceso: data.ultimoAcceso || "-",
          foto: data.foto || "",
        })
      })
      
      setUsuarios(usersData)
    } catch (error) {
      console.error("Error loading users:", error)
      setErrorMessage("Error al cargar los usuarios")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const totalUsuarios = usuarios.length
  const administradores = usuarios.filter(u => u.rol === "Administrador").length
  const vendedores = usuarios.filter(u => u.rol === "Vendedor").length
  const usuariosActivos = usuarios.filter(u => u.estado === "Activo").length

  const usuariosFiltrados = usuarios.filter(usuario => {
    const matchBusqueda = usuario.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
                          usuario.email.toLowerCase().includes(busqueda.toLowerCase()) ||
                          usuario.identificacion.includes(busqueda)
    const matchRol = filtroRol === "todos" || usuario.rol === filtroRol
    return matchBusqueda && matchRol
  })

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setErrorMessage("La imagen es demasiado grande. Máximo 2MB")
        return
      }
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
      identificacion: "",
      nombre: "",
      email: "",
      telefono: "",
      rol: "Vendedor",
      estado: "Activo",
      foto: "",
      password: ""
    })
    setFotoPreview("")
    setSuccessMessage(null)
    setErrorMessage(null)
    setShowPassword(false)
  }

  const handleCreate = async () => {
    try {
      setSaving(true)
      setErrorMessage(null)

      // Validate required fields
      if (!formData.identificacion || !formData.nombre || !formData.password) {
        setErrorMessage("Identificación, nombre y contraseña son obligatorios")
        setSaving(false)
        return
      }

      if (!db) {
        setErrorMessage("Error de conexión con la base de datos")
        setSaving(false)
        return
      }

      // Check if identification already exists
      const usersRef = collection(db, "usuarios")
      const q = query(usersRef, where("identificacion", "==", formData.identificacion))
      const existingUsers = await getDocs(q)
      
      if (!existingUsers.empty) {
        setErrorMessage("Ya existe un usuario con este número de identificación")
        setSaving(false)
        return
      }

      const nuevoUsuario = {
        identificacion: formData.identificacion,
        nombre: formData.nombre,
        email: formData.email,
        telefono: formData.telefono,
        rol: formData.rol,
        estado: formData.estado,
        foto: formData.foto,
        password: formData.password,
        ultimoAcceso: "-",
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.id || "unknown"
      }

      await addDoc(collection(db, "usuarios"), nuevoUsuario)
      
      setSuccessMessage("Usuario creado exitosamente")
      setConfirmCreateOpen(false)
      setIsCreateOpen(false)
      resetForm()
      loadUsers()
    } catch (error) {
      console.error("Error creating user:", error)
      setErrorMessage("Error al crear el usuario")
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = async () => {
    if (!selectedUser) return
    
    try {
      setSaving(true)
      setErrorMessage(null)

      // Validate required fields
      if (!formData.identificacion || !formData.nombre) {
        setErrorMessage("Identificación y nombre son obligatorios")
        setSaving(false)
        return
      }

      if (!db) {
        setErrorMessage("Error de conexión con la base de datos")
        setSaving(false)
        return
      }

      // Check if identification already exists (excluding current user)
      if (formData.identificacion !== selectedUser.identificacion) {
        const usersRef = collection(db, "usuarios")
        const q = query(usersRef, where("identificacion", "==", formData.identificacion))
        const existingUsers = await getDocs(q)
        
        if (!existingUsers.empty) {
          setErrorMessage("Ya existe un usuario con este número de identificación")
          setSaving(false)
          return
        }
      }

      const updateData: Record<string, unknown> = {
        identificacion: formData.identificacion,
        nombre: formData.nombre,
        email: formData.email,
        telefono: formData.telefono,
        rol: formData.rol,
        estado: formData.estado,
        foto: formData.foto,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser?.id || "unknown"
      }

      // Only update password if a new one is provided
      if (formData.password) {
        updateData.password = formData.password
      }

      const userRef = doc(db, "usuarios", selectedUser.id)
      await updateDoc(userRef, updateData)
      
      setSuccessMessage("Usuario actualizado exitosamente")
      setConfirmEditOpen(false)
      setIsEditOpen(false)
      setSelectedUser(null)
      resetForm()
      loadUsers()
    } catch (error) {
      console.error("Error updating user:", error)
      setErrorMessage("Error al actualizar el usuario")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedUser) return
    
    try {
      setSaving(true)
      
      // Prevent deleting yourself
      if (selectedUser.id === currentUser?.id) {
        setErrorMessage("No puedes eliminar tu propio usuario")
        setSaving(false)
        return
      }

      if (!db) {
        setErrorMessage("Error de conexión con la base de datos")
        setSaving(false)
        return
      }

      const userRef = doc(db, "usuarios", selectedUser.id)
      await deleteDoc(userRef)
      
      setSuccessMessage("Usuario eliminado exitosamente")
      setIsDeleteOpen(false)
      setSelectedUser(null)
      loadUsers()
    } catch (error) {
      console.error("Error deleting user:", error)
      setErrorMessage("Error al eliminar el usuario")
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (usuario: Usuario) => {
    setSelectedUser(usuario)
    setFormData({
      identificacion: usuario.identificacion,
      nombre: usuario.nombre,
      email: usuario.email,
      telefono: usuario.telefono,
      rol: usuario.rol,
      estado: usuario.estado,
      foto: usuario.foto || "",
      password: ""
    })
    setFotoPreview(usuario.foto || "")
    setErrorMessage(null)
    setIsEditOpen(true)
  }

  const openDelete = (usuario: Usuario) => {
    setSelectedUser(usuario)
    setIsDeleteOpen(true)
  }

  const getRolBadge = (rol: UserRole) => {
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

  const handleFormKeyDown = (e: React.KeyboardEvent) => {
    // Prevent form submission on Enter key and stop propagation to dialog
    if (e.key === "Enter") {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const UserForm = ({ isEdit = false }: { isEdit?: boolean }) => (
    <div className="space-y-6" onKeyDown={handleFormKeyDown}>
      {errorMessage && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}
      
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
          <Label htmlFor="identificacion" className="flex items-center gap-2">
            <IdCard className="h-4 w-4" />
            Número de Identificación *
          </Label>
          <Input
            id="identificacion"
            value={formData.identificacion}
            onChange={(e) => setFormData(prev => ({ ...prev, identificacion: e.target.value }))}
            placeholder="Número de identificación"
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="nombre">Nombre completo *</Label>
          <Input
            id="nombre"
            value={formData.nombre}
            onChange={(e) => setFormData(prev => ({ ...prev, nombre: e.target.value }))}
            placeholder="Nombre del usuario"
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Correo electrónico</Label>
          <Input
            id="email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
            placeholder="correo@empresa.com"
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="telefono">Teléfono</Label>
          <Input
            id="telefono"
            value={formData.telefono}
            onChange={(e) => setFormData(prev => ({ ...prev, telefono: e.target.value }))}
            placeholder="+1 234 567 8900"
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="flex items-center gap-2">
            {isEdit ? "Nueva Contraseña (dejar vacío para mantener)" : "Contraseña *"}
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={formData.password}
              onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
              placeholder={isEdit ? "Nueva contraseña (opcional)" : "Contraseña"}
              className="pr-10"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rol">Rol</Label>
          <Select value={formData.rol} onValueChange={(value: UserRole) => setFormData(prev => ({ ...prev, rol: value }))}>
            <SelectTrigger>
              <SelectValue placeholder="Seleccionar rol" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Administrador">Administrador</SelectItem>
              <SelectItem value="Vendedor">Vendedor</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="estado">Estado</Label>
          <Select value={formData.estado} onValueChange={(value: "Activo" | "Inactivo") => setFormData(prev => ({ ...prev, estado: value }))}>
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

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={["Administrador"]}>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-10 w-10 text-primary animate-spin" />
            <p className="text-muted-foreground">Cargando usuarios...</p>
          </div>
        </div>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute allowedRoles={["Administrador"]}>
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

        {/* Success Message */}
        {successMessage && (
          <Alert className="bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>{successMessage}</AlertDescription>
          </Alert>
        )}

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
              <p className="text-xs text-muted-foreground mt-1">{totalUsuarios > 0 ? Math.round((usuariosActivos / totalUsuarios) * 100) : 0}% del total</p>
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
                  placeholder="Buscar por nombre, email o identificación..."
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
                    <TableHead>Identificación</TableHead>
                    <TableHead>Contacto</TableHead>
                    <TableHead>Rol</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Último Acceso</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usuariosFiltrados.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No se encontraron usuarios
                      </TableCell>
                    </TableRow>
                  ) : (
                    usuariosFiltrados.map((usuario, index) => (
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
                          <div className="flex items-center gap-2 text-sm">
                            <IdCard className="h-3 w-3 text-muted-foreground" />
                            {usuario.identificacion}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Mail className="h-3 w-3" />
                              {usuario.email || "-"}
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              {usuario.telefono || "-"}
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
                              disabled={usuario.id === currentUser?.id}
                              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-200 hover:scale-110 disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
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
            <UserForm isEdit={false} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)} className="bg-transparent" disabled={saving}>
                Cancelar
              </Button>
              <Button onClick={() => setConfirmCreateOpen(true)} className="transition-all duration-200 hover:scale-105" disabled={saving}>
                Crear Usuario
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirm Create Dialog */}
        <AlertDialog open={confirmCreateOpen} onOpenChange={setConfirmCreateOpen}>
          <AlertDialogContent className="animate-in zoom-in-95 duration-200">
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar Creación</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Está seguro de que desea crear el usuario <strong>{formData.nombre || "sin nombre"}</strong> con identificación <strong>{formData.identificacion || "sin identificación"}</strong>?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent" disabled={saving}>Cancelar</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleCreate} 
                className="bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-200"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creando...
                  </>
                ) : (
                  "Crear Usuario"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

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
            <UserForm isEdit={true} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditOpen(false)} className="bg-transparent" disabled={saving}>
                Cancelar
              </Button>
              <Button onClick={() => setConfirmEditOpen(true)} className="transition-all duration-200 hover:scale-105" disabled={saving}>
                Guardar Cambios
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirm Edit Dialog */}
        <AlertDialog open={confirmEditOpen} onOpenChange={setConfirmEditOpen}>
          <AlertDialogContent className="animate-in zoom-in-95 duration-200">
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar Modificación</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Está seguro de que desea guardar los cambios del usuario <strong>{selectedUser?.nombre}</strong>?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent" disabled={saving}>Cancelar</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleEdit} 
                className="bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-200"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  "Guardar Cambios"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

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
              <AlertDialogCancel className="bg-transparent" disabled={saving}>Cancelar</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleDelete} 
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-all duration-200 hover:scale-105"
                disabled={saving}
              >
                {saving ? "Eliminando..." : "Eliminar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
