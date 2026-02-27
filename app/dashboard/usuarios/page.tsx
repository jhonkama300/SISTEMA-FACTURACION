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
import { Users, Plus, Search, Edit, Trash2, Mail, Phone, Calendar, Shield, Upload, X, UserCheck, UserX, Crown, Loader2, AlertCircle, CheckCircle2, Eye, EyeOff, Award as IdCard, Truck } from "lucide-react"
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc,
  query,
  where,
  onSnapshot
} from "firebase/firestore"
import { db, getDb } from "@/lib/firebase"
import { useAuth, type UserRole } from "@/contexts/auth-context"
import { ProtectedRoute } from "@/components/protected-route"
import { useToast } from "@/hooks/use-toast"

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
  isVisible?: boolean
}

function loadUsers() {
  // Function to load users from the database
}

export default function UsuariosPage() {
  const { user: currentUser } = useAuth()
  const { toast } = useToast()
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
  const [showPassword, setShowPassword] = useState(false)
  const [showChangeRoleConfirm, setShowChangeRoleConfirm] = useState(false)
  const [selectedUserForRoleChange, setSelectedUserForRoleChange] = useState<{ usuario: Usuario; nuevoRol: UserRole } | null>(null)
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

  // Real-time listener for users
  useEffect(() => {
    if (typeof window === "undefined" || !db) {
      toast({
        title: "Error",
        description: "Error de conexión con la base de datos",
        variant: "destructive"
      })
      return
    }

    setLoading(true)
    const usersRef = collection(db, "usuarios")
    
    const unsubscribe = onSnapshot(usersRef, (snapshot) => {
      const usersData: Usuario[] = []
      snapshot.forEach((doc) => {
        const data = doc.data()
        // Only show users with isVisible === true (or undefined for backwards compatibility)
        if (data.isVisible === false) {
          return
        }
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
          isVisible: data.isVisible !== false,
        })
      })
      
      setUsuarios(usersData)
      setLoading(false)
    }, (error) => {
      console.error("Error loading users:", error)
      toast({
        title: "Error",
        description: "Error al cargar los usuarios",
        variant: "destructive"
      })
      setLoading(false)
    })

    // Cleanup subscription on unmount
    return () => unsubscribe()
  }, [toast])

  const totalUsuarios = usuarios.length
  const administradores = usuarios.filter(u => u.rol === "Administrador").length
  const vendedores = usuarios.filter(u => u.rol === "Vendedor").length
  const distribuidores = usuarios.filter(u => u.rol === "Distribuidor").length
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
        toast({
          title: "Error",
          description: "La imagen es demasiado grande. Máximo 2MB",
          variant: "destructive"
        })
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
    setShowPassword(false)
  }

  const handleCreate = async () => {
    try {
      setSaving(true)

      // Validación de campos requeridos
      if (!formData.identificacion || !formData.nombre || !formData.password) {
        toast({
          title: "Error",
          description: "Identificación, nombre y contraseña son obligatorios",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      // Validación de formato de email
      if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        toast({
          title: "Error",
          description: "El formato del email no es válido",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      // Validación de teléfono (solo números)
      if (formData.telefono && !/^\d+$/.test(formData.telefono)) {
        toast({
          title: "Error",
          description: "El teléfono debe contener solo números",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      // Validación de longitud de contraseña
      if (formData.password.length < 6) {
        toast({
          title: "Error",
          description: "La contraseña debe tener al menos 6 caracteres",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      if (!db) {
        toast({
          title: "Error",
          description: "Error de conexión con la base de datos",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      // Check if identification already exists
      const usersRef = collection(db, "usuarios")
      const q = query(usersRef, where("identificacion", "==", formData.identificacion))
      const existingUsers = await getDocs(q)
      
      if (!existingUsers.empty) {
        toast({
          title: "Usuario Duplicado",
          description: `Ya existe un usuario con la identificación ${formData.identificacion}. Por favor usa otra identificación.`,
          variant: "destructive",
          duration: 5000,
        })
        setSaving(false)
        return
      }

      // Check if email already exists (if provided)
      if (formData.email) {
        const emailQuery = query(usersRef, where("email", "==", formData.email))
        const existingEmails = await getDocs(emailQuery)
        
        if (!existingEmails.empty) {
          toast({
            title: "Email Duplicado",
            description: `El email ${formData.email} ya está registrado. Por favor usa otro email.`,
            variant: "destructive",
            duration: 5000,
          })
          setSaving(false)
          return
        }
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
        isVisible: true,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.id || "unknown"
      }

      await addDoc(collection(db, "usuarios"), nuevoUsuario)
      
      toast({
        title: "Usuario creado",
        description: "El usuario se ha creado exitosamente"
      })
      setIsCreateOpen(false)
      resetForm()
      loadUsers()
    } catch (error) {
      console.error("Error creating user:", error)
      toast({
        title: "Error",
        description: "Error al crear el usuario",
        variant: "destructive"
      })
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = async () => {
    if (!selectedUser) return
    
    try {
      setSaving(true)

      if (!formData.identificacion || !formData.nombre) {
        toast({
          title: "Error",
          description: "Identificación y nombre son obligatorios",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      if (!db) {
        toast({
          title: "Error",
          description: "Error de conexión con la base de datos",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      // Check if identification already exists (excluding current user)
      if (formData.identificacion !== selectedUser.identificacion) {
        const usersRef = collection(db, "usuarios")
        const q = query(usersRef, where("identificacion", "==", formData.identificacion))
        const existingUsers = await getDocs(q)
        
        if (!existingUsers.empty) {
          toast({
            title: "Error",
            description: "Ya existe un usuario con este número de identificación",
            variant: "destructive"
          })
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

      const userRef = doc(getDb(), "usuarios", selectedUser.id)
      await updateDoc(userRef, updateData)

      // If the user is a Vendedor and name changed, update all clients assigned to this vendor
      if ((selectedUser.rol === "Vendedor" || formData.rol === "Vendedor") && 
          formData.nombre !== selectedUser.nombre) {
        try {
          const clientesRef = collection(db, "clientes")
          const q = query(clientesRef, where("vendedorId", "==", selectedUser.id))
          const clientesSnapshot = await getDocs(q)
          
          const updatePromises = clientesSnapshot.docs.map(clienteDoc => {
            return updateDoc(doc(getDb(), "clientes", clienteDoc.id), {
              vendedor: formData.nombre,
              updatedAt: new Date().toISOString()
            })
          })
          
          await Promise.all(updatePromises)
          
          if (clientesSnapshot.docs.length > 0) {
            toast({
              title: "Clientes actualizados",
              description: `Se actualizaron ${clientesSnapshot.docs.length} clientes con el nuevo nombre del vendedor`
            })
          }
        } catch (clientError) {
          console.error("Error updating clients:", clientError)
          // Don't fail the entire operation, just log the error
        }
      }
      
      toast({
        title: "Usuario actualizado",
        description: "El usuario se ha actualizado exitosamente"
      })
      setIsEditOpen(false)
      setSelectedUser(null)
      resetForm()
    } catch (error) {
      console.error("Error updating user:", error)
      toast({
        title: "Error",
        description: "Error al actualizar el usuario",
        variant: "destructive"
      })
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
        toast({
          title: "Error",
          description: "No puedes eliminar tu propio usuario",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      if (!db) {
        toast({
          title: "Error",
          description: "Error de conexión con la base de datos",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      const userRef = doc(getDb(), "usuarios", selectedUser.id)
      await deleteDoc(userRef)
      
      toast({
        title: "Usuario eliminado",
        description: "El usuario se ha eliminado exitosamente"
      })
      setIsDeleteOpen(false)
      setSelectedUser(null)
      loadUsers()
    } catch (error) {
      console.error("Error deleting user:", error)
      toast({
        title: "Error",
        description: "Error al eliminar el usuario",
        variant: "destructive"
      })
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateRol = async (usuario: Usuario, nuevoRol: UserRole) => {
    try {
      // Prevent changing own role
      if (usuario.id === currentUser?.id) {
        toast({
          title: "Error",
          description: "No puedes cambiar tu propio rol",
          variant: "destructive"
        })
        return
      }

      // If role hasn't changed, don't do anything
      if (usuario.rol === nuevoRol) {
        return
      }

      setSaving(true)

      if (!db) {
        toast({
          title: "Error",
          description: "Error de conexión con la base de datos",
          variant: "destructive"
        })
        setSaving(false)
        return
      }

      const userRef = doc(getDb(), "usuarios", usuario.id)
      await updateDoc(userRef, {
        rol: nuevoRol,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser?.id || "unknown"
      })

      toast({
        title: "Rol actualizado",
        description: `El rol de ${usuario.nombre} ha sido cambiado a ${nuevoRol}`,
      })

      // The real-time listener will update the state automatically
    } catch (error) {
      console.error("Error updating role:", error)
      toast({
        title: "Error",
        description: "Error al actualizar el rol",
        variant: "destructive"
      })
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
          <Badge className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/20 transition-colors">
            <Crown className="w-3 h-3 mr-1" />
            {rol}
          </Badge>
        )
      case "Vendedor":
        return (
          <Badge className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800 transition-colors">
            <Shield className="w-3 h-3 mr-1" />
            {rol}
          </Badge>
        )
      case "Distribuidor":
        return (
          <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800 transition-colors">
            <Truck className="w-3 h-3 mr-1" />
            {rol}
          </Badge>
        )
      default:
        return <Badge variant="outline">{rol}</Badge>
    }
  }

  const getEstadoBadge = (estado: string) => {
    return estado === "Activo" ? (
      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800 transition-colors">
        <UserCheck className="w-3 h-3 mr-1" />
        Activo
      </Badge>
    ) : (
      <Badge className="bg-red-50 text-red-700 border-red-200 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800 transition-colors">
        <UserX className="w-3 h-3 mr-1" />
        Inactivo
      </Badge>
    )
  }

  const getInitials = (nombre: string) => {
    return nombre.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
  }

  return (
    <ProtectedRoute requiredRole="Administrador">
      <div className="container mx-auto p-6 space-y-6 animate-in fade-in duration-500">
        <PageHeader
          title="Gestión de Usuarios"
          description="Administra los usuarios del sistema y sus permisos"
        />

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02]">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Total Usuarios</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalUsuarios}</div>
              <p className="text-xs text-muted-foreground">Registrados en el sistema</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02]">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Administradores</CardTitle>
              <Crown className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{administradores}</div>
              <p className="text-xs text-muted-foreground">Acceso administrativo</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02]">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Vendedores</CardTitle>
              <Shield className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{vendedores}</div>
              <p className="text-xs text-muted-foreground">Usuarios vendedores</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02]">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Distribuidores</CardTitle>
              <Truck className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{distribuidores}</div>
              <p className="text-xs text-muted-foreground">Encargados de entregas</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-all duration-200 hover:scale-[1.02]">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Usuarios Activos</CardTitle>
              <UserCheck className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{usuariosActivos}</div>
              <p className="text-xs text-muted-foreground">{((usuariosActivos / totalUsuarios) * 100).toFixed(0)}% del total</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Card */}
        <Card className="animate-in slide-in-from-bottom duration-500">
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Lista de Usuarios
                </CardTitle>
                <CardDescription>{usuariosFiltrados.length} usuarios encontrados</CardDescription>
              </div>
              <Button onClick={() => { resetForm(); setIsCreateOpen(true) }} className="gap-2 transition-all hover:scale-105 shadow-md">
                <Plus className="h-4 w-4" />
                Nuevo Usuario
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center mb-6">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nombre, email o identificación..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="pl-9 transition-all focus:scale-[1.01]"
                />
              </div>
              <Select value={filtroRol} onValueChange={setFiltroRol}>
                <SelectTrigger className="w-full sm:w-[200px] transition-all focus:scale-[1.01]">
                  <SelectValue placeholder="Filtrar por rol" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los roles</SelectItem>
                  <SelectItem value="Administrador">Administrador</SelectItem>
                  <SelectItem value="Vendedor">Vendedor</SelectItem>
                  <SelectItem value="Distribuidor">Distribuidor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {usuariosFiltrados.length === 0 ? (
                  <div className="col-span-full text-center py-12">
                    <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground">No se encontraron usuarios</p>
                  </div>
                ) : (
                  usuariosFiltrados.map((usuario) => (
                    <Card 
                      key={usuario.id} 
                      className="group hover:shadow-xl transition-all duration-300 hover:scale-[1.02] cursor-pointer border-2 hover:border-primary/20"
                    >
                      <CardContent className="p-6">
                        <div className="flex flex-col items-center text-center gap-4">
                          <Avatar className="h-20 w-20 border-4 border-background shadow-lg group-hover:scale-110 transition-transform duration-300">
                            {usuario.foto ? (
                              <AvatarImage src={usuario.foto || "/placeholder.svg"} alt={usuario.nombre} />
                            ) : (
                              <AvatarFallback className="text-lg bg-primary/10 text-primary">
                                {getInitials(usuario.nombre)}
                              </AvatarFallback>
                            )}
                          </Avatar>

                          <div className="w-full space-y-2">
                            <h3 className="font-semibold text-lg line-clamp-1">{usuario.nombre}</h3>
                            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                              <IdCard className="h-4 w-4" />
                              <span className="line-clamp-1">{usuario.identificacion}</span>
                            </div>
                            {usuario.email && (
                              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                                <Mail className="h-4 w-4" />
                                <span className="line-clamp-1">{usuario.email}</span>
                              </div>
                            )}
                            {usuario.telefono && (
                              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                                <Phone className="h-4 w-4" />
                                <span>{usuario.telefono}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex gap-2 flex-wrap justify-center w-full items-start">
                            <div className="flex-1 min-w-[150px]">
                              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Rol</label>
                              <Select
                                value={usuario.rol}
                                onValueChange={(nuevoRol: UserRole) => {
                                  if (nuevoRol !== usuario.rol) {
                                    setSelectedUserForRoleChange({ usuario, nuevoRol })
                                    setShowChangeRoleConfirm(true)
                                  }
                                }}
                              >
                                <SelectTrigger className="w-full text-xs h-9 bg-background hover:bg-muted transition-colors">
                                  <SelectValue placeholder="Seleccionar rol" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Administrador">Administrador</SelectItem>
                                  <SelectItem value="Vendedor">Vendedor</SelectItem>
                                  <SelectItem value="Distribuidor">Distribuidor</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="flex-none">
                              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Estado</label>
                              {getEstadoBadge(usuario.estado)}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            <span>Último acceso: {usuario.ultimoAcceso}</span>
                          </div>

                          <div className="flex gap-2 w-full pt-4 border-t">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEdit(usuario)}
                              className="flex-1 gap-2 transition-all hover:scale-105"
                            >
                              <Edit className="h-4 w-4" />
                              Editar
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openDelete(usuario)}
                              className="flex-1 gap-2 hover:bg-destructive hover:text-destructive-foreground transition-all hover:scale-105"
                            >
                              <Trash2 className="h-4 w-4" />
                              Eliminar
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent 
            className="max-w-2xl max-h-[90vh] overflow-y-auto"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onPointerDownOutside={(e) => {
              const target = e.target as HTMLElement
              if (target.tagName !== 'BUTTON') {
                e.preventDefault()
              }
            }}
          >
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <Plus className="h-5 w-5 text-primary" />
                Nuevo Usuario
              </DialogTitle>
              <DialogDescription>
                Complete los datos para registrar un nuevo usuario en el sistema.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {/* Photo Upload */}
              <div className="flex flex-col items-center gap-3 p-4 bg-muted/30 rounded-lg">
                <div className="relative">
                  <Avatar className="h-24 w-24 border-4 border-background shadow-lg">
                    {fotoPreview ? (
                      <AvatarImage src={fotoPreview || "/placeholder.svg"} alt="Preview" />
                    ) : (
                      <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                        <Users className="h-10 w-10" />
                      </AvatarFallback>
                    )}
                  </Avatar>
                  {fotoPreview && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute -top-2 -right-2 h-8 w-8 rounded-full shadow-lg"
                      onClick={removeFoto}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="gap-2"
                  >
                    <Upload className="h-4 w-4" />
                    Subir foto
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              {/* Form Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="create-identificacion" className="flex items-center gap-2">
                    <IdCard className="h-4 w-4 text-muted-foreground" />
                    Número de Identificación *
                  </Label>
                  <Input
                    id="create-identificacion"
                    placeholder="Número de identificación"
                    value={formData.identificacion}
                    onChange={(e) => setFormData(prev => ({ ...prev, identificacion: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="create-nombre" className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    Nombre completo *
                  </Label>
                  <Input
                    id="create-nombre"
                    placeholder="Nombre del usuario"
                    value={formData.nombre}
                    onChange={(e) => setFormData(prev => ({ ...prev, nombre: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="create-email" className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    Correo electrónico
                  </Label>
                  <Input
                    id="create-email"
                    type="email"
                    placeholder="correo@empresa.com"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="create-telefono" className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    Teléfono
                  </Label>
                  <Input
                    id="create-telefono"
                    placeholder="+1 234 567 8900"
                    value={formData.telefono}
                    onChange={(e) => setFormData(prev => ({ ...prev, telefono: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="create-password" className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-muted-foreground" />
                    Contraseña
                  </Label>
                  <div className="relative">
                    <Input
                      id="create-password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Contraseña"
                      value={formData.password}
                      onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="create-rol">Rol</Label>
                  <Select value={formData.rol} onValueChange={(value: UserRole) => setFormData(prev => ({ ...prev, rol: value }))}>
                    <SelectTrigger id="create-rol">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Vendedor">Vendedor</SelectItem>
                      <SelectItem value="Distribuidor">Distribuidor</SelectItem>
                      <SelectItem value="Administrador">Administrador</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="create-estado">Estado</Label>
                  <Select value={formData.estado} onValueChange={(value: "Activo" | "Inactivo") => setFormData(prev => ({ ...prev, estado: value }))}>
                    <SelectTrigger id="create-estado">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Activo">Activo</SelectItem>
                      <SelectItem value="Inactivo">Inactivo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateOpen(false); resetForm() }} disabled={saving}>
                Cancelar
              </Button>
              <Button onClick={handleCreate} disabled={saving} className="gap-2 transition-transform hover:scale-105">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Crear Usuario
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent 
            className="max-w-2xl max-h-[90vh] overflow-y-auto"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onPointerDownOutside={(e) => {
              const target = e.target as HTMLElement
              if (target.tagName !== 'BUTTON') {
                e.preventDefault()
              }
            }}
          >
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <Edit className="h-5 w-5 text-primary" />
                Editar Usuario
              </DialogTitle>
              <DialogDescription>
                Modifica los datos del usuario seleccionado.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {/* Photo Upload */}
              <div className="flex flex-col items-center gap-3 p-4 bg-muted/30 rounded-lg">
                <div className="relative">
                  <Avatar className="h-24 w-24 border-4 border-background shadow-lg">
                    {fotoPreview ? (
                      <AvatarImage src={fotoPreview || "/placeholder.svg"} alt="Preview" />
                    ) : (
                      <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                        <Users className="h-10 w-10" />
                      </AvatarFallback>
                    )}
                  </Avatar>
                  {fotoPreview && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute -top-2 -right-2 h-8 w-8 rounded-full shadow-lg"
                      onClick={removeFoto}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="gap-2"
                  >
                    <Upload className="h-4 w-4" />
                    Subir foto
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              {/* Form Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-identificacion" className="flex items-center gap-2">
                    <IdCard className="h-4 w-4 text-muted-foreground" />
                    Número de Identificación *
                  </Label>
                  <Input
                    id="edit-identificacion"
                    placeholder="Número de identificación"
                    value={formData.identificacion}
                    onChange={(e) => setFormData(prev => ({ ...prev, identificacion: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-nombre" className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    Nombre completo *
                  </Label>
                  <Input
                    id="edit-nombre"
                    placeholder="Nombre del usuario"
                    value={formData.nombre}
                    onChange={(e) => setFormData(prev => ({ ...prev, nombre: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-email" className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    Correo electrónico
                  </Label>
                  <Input
                    id="edit-email"
                    type="email"
                    placeholder="correo@empresa.com"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-telefono" className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    Teléfono
                  </Label>
                  <Input
                    id="edit-telefono"
                    placeholder="+1 234 567 8900"
                    value={formData.telefono}
                    onChange={(e) => setFormData(prev => ({ ...prev, telefono: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-password" className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-muted-foreground" />
                    Contraseña (dejar vacío para no cambiar)
                  </Label>
                  <div className="relative">
                    <Input
                      id="edit-password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Contraseña"
                      value={formData.password}
                      onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-rol">Rol</Label>
                  <Select value={formData.rol} onValueChange={(value: UserRole) => setFormData(prev => ({ ...prev, rol: value }))}>
                    <SelectTrigger id="edit-rol">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Vendedor">Vendedor</SelectItem>
                      <SelectItem value="Distribuidor">Distribuidor</SelectItem>
                      <SelectItem value="Administrador">Administrador</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="edit-estado">Estado</Label>
                  <Select value={formData.estado} onValueChange={(value: "Activo" | "Inactivo") => setFormData(prev => ({ ...prev, estado: value }))}>
                    <SelectTrigger id="edit-estado">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Activo">Activo</SelectItem>
                      <SelectItem value="Inactivo">Inactivo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsEditOpen(false); setSelectedUser(null); resetForm() }} disabled={saving}>
                Cancelar
              </Button>
              <Button onClick={handleEdit} disabled={saving} className="gap-2 transition-transform hover:scale-105">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Guardar Cambios
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Dialog */}
        <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-destructive" />
                Confirmar Eliminación
              </AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de que deseas eliminar el usuario <strong>{selectedUser?.nombre}</strong>? Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} disabled={saving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Role Change Confirmation Dialog */}
        <AlertDialog open={showChangeRoleConfirm} onOpenChange={setShowChangeRoleConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-blue-600" />
                Cambiar Rol
              </AlertDialogTitle>
              <AlertDialogDescription>
                {selectedUserForRoleChange && (
                  <>
                    Estás a punto de cambiar el rol de <strong>{selectedUserForRoleChange.usuario.nombre}</strong> de <strong>{selectedUserForRoleChange.usuario.rol}</strong> a <strong>{selectedUserForRoleChange.nuevoRol}</strong>.
                    <br />
                    <br />
                    Este cambio afectará los permisos y acceso a vistas del sistema. ¿Estás seguro?
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
              <AlertDialogAction 
                onClick={async () => {
                  if (selectedUserForRoleChange) {
                    await handleUpdateRol(selectedUserForRoleChange.usuario, selectedUserForRoleChange.nuevoRol)
                    setShowChangeRoleConfirm(false)
                    setSelectedUserForRoleChange(null)
                  }
                }} 
                disabled={saving} 
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Cambiar Rol
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
