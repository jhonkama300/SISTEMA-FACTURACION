"use client"

import { notif } from "@/lib/notifications"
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/ui/page-header"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { Users, Plus, Search, Edit, Trash2, Mail, Phone, Calendar, Shield, Upload, X, UserCheck, UserX, Crown, Loader2, AlertCircle, CheckCircle2, Eye, EyeOff, Award as IdCard, Truck, MoreVertical } from "lucide-react"
import { getInsforge, uploadToStorage, deleteFromStorage, getStorageObjectKey } from "@/lib/insforge"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { useAuth, type UserRole } from "@/contexts/auth-context"
import { ProtectedRoute } from "@/components/protected-route"
import { useToast } from "@/hooks/use-toast"
import { isSuperUser } from "@/lib/super-user"
import { RolesPermissionsManager } from "./roles-permissions-manager"

interface Usuario {
  id: string
  identificacion: string
  nombre: string
  email: string
  telefono: string
  rol: UserRole
  estado: "Activo" | "Inactivo"
  ultimo_acceso: string
  foto?: string
  auth_user_id?: string
  password?: string
}

export default function UsuariosPage() {
  const { user: currentUser, updateUser, logout } = useAuth()
  const { toast } = useToast()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [filtroRol, setFiltroRol] = useState("todos")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<Usuario | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string>("")
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showCreateConfirm, setShowCreateConfirm] = useState(false)
  const [showEditConfirm, setShowEditConfirm] = useState(false)
  const [showChangePasswordDialog, setShowChangePasswordDialog] = useState(false)
  const [newPasswordValue, setNewPasswordValue] = useState("")
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("")
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  // "Enviar correo" OTP modal
  const [showResetEmailDialog, setShowResetEmailDialog] = useState(false)
  const [resetEmailStep, setResetEmailStep] = useState<"code">("code")
  const [resetEmailCode, setResetEmailCode] = useState("")
  const [resetEmailNewPwd, setResetEmailNewPwd] = useState("")
  const [resetEmailConfirm, setResetEmailConfirm] = useState("")
  const [resetEmailLoading, setResetEmailLoading] = useState(false)
  const [resetEmailError, setResetEmailError] = useState<string | null>(null)
  const [showResetEmailPwd, setShowResetEmailPwd] = useState(false)
  const [showPwdResult, setShowPwdResult] = useState(false)
  const [pwdResultOk, setPwdResultOk] = useState(false)
  const [pwdResultMsg, setPwdResultMsg] = useState("")

  const [dupModalOpen, setDupModalOpen] = useState(false)
  const [dupModalMessage, setDupModalMessage] = useState("")
  const lastDupNotifiedRef = useRef<{ email: string; identificacion: string }>({ email: "", identificacion: "" })
  const [emailDuplicate, setEmailDuplicate] = useState(false)
  const [identDuplicate, setIdentDuplicate] = useState(false)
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

  const [availableRoles, setAvailableRoles] = useState<string[]>([
    "Administrador",
    "Vendedor",
    "Distribuidor",
  ])

  const loadRolesList = useCallback(async () => {
    try {
      const insforge = getInsforge()
      const { data, error } = await insforge.database.from("roles").select("name").order("name")
      if (error) throw error

      const names = ((data as any[]) || [])
        .map((r) => String(r?.name || "").trim())
        .filter((n) => n.length > 0)

      if (names.length > 0) {
        setAvailableRoles(names)
      }
    } catch (err) {
      // If roles table isn't present yet, fallback to the built-in roles.
      setAvailableRoles(["Administrador", "Vendedor", "Distribuidor"])
    }
  }, [])

  useEffect(() => {
    void loadRolesList()
  }, [loadRolesList])

  const loadUsuariosData = useCallback(async () => {
    const insforge = getInsforge()
    const { data, error } = await insforge.database.from("usuarios").select().limit(10000000)
    if (error) {
      console.error("Error loading users:", error)
      toast({ title: "Error", description: "Error al cargar los usuarios", variant: "destructive" })
      return []
    }
    const currentIsSuper = isSuperUser(currentUser?.identificacion)
    return ((data || []) as any[])
      .filter((u) => currentIsSuper || !isSuperUser(u.identificacion))
      .map(u => ({
        id: u.id,
        identificacion: u.identificacion || "",
        nombre: u.nombre || "",
        email: u.email || "",
        telefono: u.telefono || "",
        rol: u.rol || "Vendedor",
        estado: u.estado || "Activo",
        ultimo_acceso: u.ultimo_acceso || "-",
        foto: u.foto || "",
        auth_user_id: u.auth_user_id || "",
      })) as Usuario[]
  }, [toast])

  const { data: realtimeUsuarios, loading, refetch } = useRealtimeData(loadUsuariosData, ["usuarios"])

  // Sync realtime data to local state
  useEffect(() => {
    if (realtimeUsuarios) {
      setUsuarios(realtimeUsuarios)
    }
  }, [realtimeUsuarios])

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

  // Paginación
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 12
  const totalPages = Math.max(1, Math.ceil(usuariosFiltrados.length / itemsPerPage))
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedUsuarios = usuariosFiltrados.slice(startIndex, startIndex + itemsPerPage)

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [busqueda, filtroRol])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const maxSizeBytes = 10 * 1024 * 1024

      if (!file.type.startsWith("image/")) {
        toast({
          title: "Error",
          description: "Solo se permiten archivos de imagen",
          variant: "destructive",
        })
        e.target.value = ""
        return
      }

      if (file.size > maxSizeBytes) {
        toast({
          title: "Error",
          description: "La imagen es demasiado grande. Máximo 10MB",
          variant: "destructive"
        })
        e.target.value = ""
        return
      }

      const reader = new FileReader()
      reader.onload = (event) => {
        setFotoPreview(event.target?.result as string)
        setPendingPhotoFile(file)
        setFormData(prev => ({ ...prev, foto: "" }))
      }
      reader.readAsDataURL(file)
    }
    e.target.value = ""
  }

  const removeFoto = () => {
    setFotoPreview("")
    setPendingPhotoFile(null)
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
    setPendingPhotoFile(null)
    setShowPassword(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const normalizeEmail = (value: string) => value.trim().toLowerCase()
  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const normalizeIdent = (value: string) => value.trim()

  const openDupModal = useCallback((message: string) => {
    setDupModalMessage(message)
    setDupModalOpen(true)
  }, [])

  // Real-time validation for duplicates while typing (create/edit dialogs).
  useEffect(() => {
    const inForm = isCreateOpen || isEditOpen
    if (!inForm) {
      setEmailDuplicate(false)
      setIdentDuplicate(false)
      lastDupNotifiedRef.current = { email: "", identificacion: "" }
      return
    }
    if (showCreateConfirm || showEditConfirm) return

    const excludeId = isEditOpen && selectedUser ? selectedUser.id : ""

    const ident = normalizeIdent(formData.identificacion)
    const email = normalizeEmail(formData.email)
    const currentEmail = selectedUser ? normalizeEmail(selectedUser.email || "") : ""
    const currentIdent = selectedUser ? normalizeIdent(selectedUser.identificacion || "") : ""

    const identChanged = !isEditOpen || !selectedUser ? true : ident !== currentIdent
    const emailChanged = !isEditOpen || !selectedUser ? true : email !== currentEmail

    const identDup =
      !!ident &&
      identChanged &&
      usuarios.some((u) => u.id !== excludeId && normalizeIdent(u.identificacion) === ident)

    const shouldCheckEmail =
      !!email &&
      isValidEmail(email) &&
      emailChanged &&
      // Email is not editable for migrated users.
      (!isEditOpen || !selectedUser?.auth_user_id)

    const emailDup =
      shouldCheckEmail && usuarios.some((u) => u.id !== excludeId && normalizeEmail(u.email) === email)

    setIdentDuplicate(!!identDup)
    setEmailDuplicate(!!emailDup)

    // Allow re-notifying if user fixes the value.
    if (!identDup) lastDupNotifiedRef.current.identificacion = ""
    if (!emailDup) lastDupNotifiedRef.current.email = ""

    // Open modal automatically when a duplicate is detected.
    if (identDup && lastDupNotifiedRef.current.identificacion !== ident) {
      lastDupNotifiedRef.current.identificacion = ident
      openDupModal("Identificacion ya registrada en el sistema")
      return
    }

    if (emailDup && lastDupNotifiedRef.current.email !== email) {
      lastDupNotifiedRef.current.email = email
      openDupModal("Correo ya se encuentra registrado")
    }
  }, [
    isCreateOpen,
    isEditOpen,
    showCreateConfirm,
    showEditConfirm,
    selectedUser?.id,
    selectedUser?.email,
    selectedUser?.identificacion,
    selectedUser?.auth_user_id,
    formData.identificacion,
    formData.email,
    usuarios,
    openDupModal,
  ])

  // Helper to normalize photo URL for display
  const getPhotoUrl = (photo: string | undefined): string => {
    if (!photo) return ""
    // Already a full URL from upload
    if (photo.startsWith("http")) return photo
    // Relative path - construct full URL
    return `${process.env.NEXT_PUBLIC_INSFORGE_URL}/api/storage/buckets/usuarios-fotos/objects/${photo}`
  }

  const uploadPendingPhotoIfNeeded = useCallback(async () => {
    if (!pendingPhotoFile) {
      return formData.foto
    }

    setUploadingPhoto(true)
    try {
      return await uploadToStorage(pendingPhotoFile, "usuarios-fotos", "usuarios")
    } finally {
      setUploadingPhoto(false)
    }
  }, [formData.foto, pendingPhotoFile])

  const handleCreate = async () => {
    try {
      const email = normalizeEmail(formData.email)
      const ident = normalizeIdent(formData.identificacion)

      // Validación de campos requeridos
      if (!formData.identificacion || !formData.nombre || !email || !formData.password) {
        toast({
          title: "Error",
          description: "Identificación, nombre, correo y contraseña son obligatorios",
          variant: "destructive"
        })
        return
      }

      // Validación de formato de email
      if (!isValidEmail(email)) {
        toast({
          title: "Error",
          description: "El formato del email no es válido",
          variant: "destructive"
        })
        return
      }

      // Validación: correo único (registrado en la base de datos)
      if (usuarios.some((u) => normalizeIdent(u.identificacion) === ident)) {
        openDupModal("Identificacion ya registrada en el sistema")
        return
      }

      if (usuarios.some((u) => normalizeEmail(u.email) === email)) {
        openDupModal("Correo ya se encuentra registrado")
        return
      }

      // Validación de teléfono (solo números)
      if (formData.telefono && !/^\d+$/.test(formData.telefono)) {
        toast({
          title: "Error",
          description: "El teléfono debe contener solo números",
          variant: "destructive"
        })
        return
      }

      // Validación de longitud de contraseña
      if (formData.password.length < 6) {
        toast({
          title: "Error",
          description: "La contraseña debe tener al menos 6 caracteres",
          variant: "destructive"
        })
        return
      }

      setShowCreateConfirm(true)
    } catch (error) {
      console.error("Error in handleCreate:", error)
    }
  }

  const confirmCreate = async () => {
    let uploadedPhotoUrl = ""
    try {
      setSaving(true)

      const insforge = getInsforge()
      const email = normalizeEmail(formData.email)
      const foto = await uploadPendingPhotoIfNeeded()
      uploadedPhotoUrl = foto || ""

      const { data, error } = await insforge.functions.invoke("usuarios-admin", {
        body: {
          action: "create",
          identificacion: formData.identificacion,
          nombre: formData.nombre,
          email,
          telefono: formData.telefono,
          rol: formData.rol,
          estado: formData.estado,
          foto,
          password: formData.password,
        },
      })

      if (error) {
        throw error
      }

      if (!(data as any)?.ok) {
        throw new Error("No se pudo crear el usuario")
      }

      void notif.usuarioCreado(formData.nombre)
      toast({
        title: "Usuario creado",
        description: "El usuario se ha creado exitosamente"
      })
      setShowCreateConfirm(false)
      setIsCreateOpen(false)
      resetForm()
      refetch()
    } catch (error: any) {
      console.error("Error creating user:", error)
      if (uploadedPhotoUrl) {
        const key = getStorageObjectKey(uploadedPhotoUrl, "usuarios-fotos")
        if (key) {
          try {
            await deleteFromStorage("usuarios-fotos", key)
            console.log("[Storage] Deleted pending photo after create failure:", key)
          } catch (cleanupError) {
            console.warn("[Storage] Failed to cleanup pending photo after create failure:", cleanupError)
          }
        }
      }
      const errorDetails = error?.details || error?.message || "Error al crear el usuario"
      toast({
        title: "Error",
        description: errorDetails,
        variant: "destructive"
      })
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = async () => {
    if (!selectedUser) return

    try {
      if (!formData.identificacion || !formData.nombre) {
        toast({
          title: "Error",
          description: "Identificación y nombre son obligatorios",
          variant: "destructive"
        })
        return
      }

      setShowEditConfirm(true)
    } catch (error) {
      console.error("Error in handleEdit:", error)
    }
  }

  const confirmEdit = async () => {
    if (!selectedUser) return

    let uploadedPhotoUrl = ""
    try {
      let shouldLogoutAfterSave = false
      const newPassword = (formData.password || "").trim()
      const nextEmail = normalizeEmail(formData.email)
      const currentEmail = normalizeEmail(selectedUser.email || "")
      const emailChanged = nextEmail !== currentEmail

      // Email changes are disabled once a user is migrated.
      if (emailChanged && selectedUser.auth_user_id) {
        toast({
          title: "Accion no permitida",
          description: "No se permite modificar el correo de usuarios migrados.",
          variant: "destructive",
        })
        return
      }

      // Email validations for legacy users
      if (!selectedUser.auth_user_id) {
        if (nextEmail && !isValidEmail(nextEmail)) {
          toast({
            title: "Error",
            description: "El formato del email no es válido",
            variant: "destructive",
          })
          return
        }

        // If migrating (setting password), email must exist and be unique.
        if (newPassword) {
          if (!nextEmail) {
            toast({
              title: "Error",
              description: "Para migrar el usuario debes registrar un correo electrónico",
              variant: "destructive",
            })
            return
          }
          if (!isValidEmail(nextEmail)) {
            toast({
              title: "Error",
              description: "El formato del email no es válido",
              variant: "destructive",
            })
            return
          }
        }
      }

      setSaving(true)

      const insforge = getInsforge()
      const foto = await uploadPendingPhotoIfNeeded()
      uploadedPhotoUrl = pendingPhotoFile ? foto || "" : ""

      // Check if identification already exists (excluding current user)
      if (formData.identificacion !== selectedUser.identificacion) {
        const nextIdent = normalizeIdent(formData.identificacion)
        const exists = usuarios.some((u) => u.id !== selectedUser.id && normalizeIdent(u.identificacion) === nextIdent)
        if (exists) {
          openDupModal("Identificacion ya registrada en el sistema")
          setSaving(false)
          return
        }
      }

      // Validación: correo único (registrado en la base de datos)
      if (!selectedUser.auth_user_id && nextEmail && emailChanged) {
        const exists = usuarios.some((u) => u.id !== selectedUser.id && normalizeEmail(u.email) === nextEmail)
        if (exists) {
          openDupModal("Correo ya se encuentra registrado")
          setSaving(false)
          return
        }
      }

      // (newPassword/emailChanged already computed)

      const updateData: Record<string, unknown> = {
        identificacion: formData.identificacion,
        nombre: formData.nombre,
        telefono: formData.telefono,
        rol: formData.rol,
        estado: formData.estado,
        foto,
      }

      // Email sync: if the user is already linked to InsForge Auth, update email via function.
      // For legacy users (no auth_user_id), allow updating the email on the app table.
      if (!emailChanged || !selectedUser.auth_user_id) {
        updateData.email = nextEmail
      }

      console.log("[Usuarios] Updating user:", selectedUser.id, "with data:", updateData)

      const { error: updateError } = await insforge.database
        .from("usuarios")
        .update(updateData)
        .eq("id", selectedUser.id)

      if (updateError) {
        console.error("[Usuarios] Update error:", updateError)
        throw new Error(`Failed to update user: ${updateError}`)
      }

      // Legacy migration only: when there is no auth_user_id, setting a password migrates the user.
      if (newPassword && !selectedUser.auth_user_id) {
        const { data, error } = await insforge.functions.invoke("usuarios-admin", {
          body: {
            action: "set_password",
            usuarioId: selectedUser.id,
            newPassword,
          },
        })
        if (error) throw error
        if (!(data as any)?.ok) throw new Error("No se pudo actualizar la contraseña")
        if ((data as any)?.selfChanged) shouldLogoutAfterSave = true
      }

      // If the user updated their own profile, sync auth state so the sidebar updates immediately.
      if (currentUser?.id === selectedUser.id) {
        updateUser({
          identificacion: formData.identificacion,
          nombre: formData.nombre,
          email: formData.email,
          telefono: formData.telefono,
          rol: formData.rol,
          estado: formData.estado,
          foto,
        })
      }

      // If the user is a Vendedor and name changed, update all clients assigned to this vendor
      if ((selectedUser.rol === "Vendedor" || formData.rol === "Vendedor") &&
          formData.nombre !== selectedUser.nombre) {
        try {
          const { data: clientesData } = await insforge.database
            .from("clientes")
            .select()
            .eq("vendedor_id", selectedUser.id)

          if (clientesData && clientesData.length > 0) {
            await Promise.all(
              (clientesData as any[]).map(c =>
                insforge.database.from("clientes").update({
                  vendedor: formData.nombre,
                  updated_at: new Date().toISOString()
                }).eq("id", c.id)
              )
            )
            toast({
              title: "Clientes actualizados",
              description: `Se actualizaron ${clientesData.length} clientes con el nuevo nombre del vendedor`
            })
          }
        } catch (clientError) {
          console.error("Error updating clients:", clientError)
        }
      }

      // If photo changed/removed, delete the previous stored photo from bucket.
      const prevFoto = selectedUser.foto || ""
      const nextFoto = foto || ""
      if (prevFoto && prevFoto !== nextFoto) {
        const key = getStorageObjectKey(prevFoto, "usuarios-fotos")
        if (key) {
          try {
            await deleteFromStorage("usuarios-fotos", key)
            console.log("[Storage] Deleted replaced user photo:", key)
          } catch (delErr) {
            console.warn("[Storage] Failed to delete replaced user photo:", delErr)
          }
        }
      }
      
      toast({
        title: "Usuario actualizado",
        description: "El usuario se ha actualizado exitosamente"
      })

      if (shouldLogoutAfterSave) {
        toast({
          title: "Vuelve a iniciar sesión",
          description: "Tus credenciales fueron actualizadas. Inicia sesión nuevamente.",
        })
        logout()
        return
      }

      setShowEditConfirm(false)
      setIsEditOpen(false)
      setSelectedUser(null)
      resetForm()
      refetch()
    } catch (error) {
      console.error("Error updating user:", error)
      if (uploadedPhotoUrl) {
        const key = getStorageObjectKey(uploadedPhotoUrl, "usuarios-fotos")
        if (key) {
          try {
            await deleteFromStorage("usuarios-fotos", key)
            console.log("[Storage] Deleted pending photo after update failure:", key)
          } catch (cleanupError) {
            console.warn("[Storage] Failed to cleanup pending photo after update failure:", cleanupError)
          }
        }
      }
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

      const fotoToDelete = selectedUser.foto || ""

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

      const insforge = getInsforge()
      const { data, error } = await insforge.functions.invoke("usuarios-admin", {
        body: {
          action: "delete",
          usuarioId: selectedUser.id,
        },
      })

      if (error) throw error
      if (!(data as any)?.ok) throw new Error("No se pudo eliminar el usuario")

      // Cleanup photo from storage after deleting the user.
      if (fotoToDelete) {
        const key = getStorageObjectKey(fotoToDelete, "usuarios-fotos")
        if (key) {
          try {
            await deleteFromStorage("usuarios-fotos", key)
            console.log("[Storage] Deleted photo for deleted user:", key)
          } catch (delErr) {
            console.warn("[Storage] Failed to delete deleted-user photo:", delErr)
          }
        }
      }

      void notif.usuarioEliminado(selectedUser?.nombre || "")
      toast({
        title: "Usuario eliminado",
        description: "El usuario se ha eliminado exitosamente"
      })
      setIsDeleteOpen(false)
      setSelectedUser(null)
      refetch()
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

  const openEdit = (usuario: Usuario) => {
    setSelectedUser(usuario)
    setPendingPhotoFile(null)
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
    // Normalize photo URL
    setFotoPreview(getPhotoUrl(usuario.foto))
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
    <ProtectedRoute>
      <div className="space-y-4 animate-in fade-in duration-500">
        <Tabs defaultValue="usuarios" className="space-y-4">
          <PageHeader
            title="Gestión de Usuarios"
            description="Administra los usuarios del sistema y sus permisos"
            className="mb-4"
            action={
              <TabsList className="grid w-full max-w-md grid-cols-2 h-11">
                <TabsTrigger value="usuarios" className="gap-2">
                  <Users className="h-4 w-4" />
                  Usuarios
                </TabsTrigger>
                <TabsTrigger value="roles" className="gap-2">
                  <Shield className="h-4 w-4" />
                  Roles y permisos
                </TabsTrigger>
              </TabsList>
            }
          />

          <TabsContent value="usuarios" className="space-y-4">
            {/* Stats Cards */}
            <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              <Card className="relative overflow-hidden p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Total usuarios</p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                    <Users className="h-4 w-4 text-primary" />
                  </span>
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums">{totalUsuarios}</div>
                <p className="text-[11px] text-muted-foreground">Registrados en el sistema</p>
              </Card>

              <Card className="relative overflow-hidden p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Administradores</p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10">
                    <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  </span>
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums">{administradores}</div>
                <p className="text-[11px] text-muted-foreground">Acceso administrativo</p>
              </Card>

              <Card className="relative overflow-hidden p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Vendedores</p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10">
                    <Shield className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  </span>
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums">{vendedores}</div>
                <p className="text-[11px] text-muted-foreground">Gestión de clientes</p>
              </Card>

              <Card className="relative overflow-hidden p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Distribuidores</p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/10">
                    <Truck className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                  </span>
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums">{distribuidores}</div>
                <p className="text-[11px] text-muted-foreground">Encargados de entregas</p>
              </Card>

              <Card className="relative overflow-hidden p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Activos</p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10">
                    <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  </span>
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums">{usuariosActivos}</div>
                <p className="text-[11px] text-muted-foreground">
                  {totalUsuarios > 0 ? ((usuariosActivos / totalUsuarios) * 100).toFixed(0) : 0}% del total
                </p>
              </Card>
            </div>

            {/* Main Card */}
            <Card className="animate-in slide-in-from-bottom duration-500">
              <CardHeader className="border-b border-border/60 pb-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Users className="h-4 w-4 text-primary" />
                      Directorio de usuarios
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {usuariosFiltrados.length} de {totalUsuarios} usuarios
                      {filtroRol !== "todos" && ` · Rol: ${filtroRol}`}
                    </CardDescription>
                  </div>
                  <Button onClick={() => { resetForm(); setIsCreateOpen(true) }} className="gap-2 shadow-sm">
                    <Plus className="h-4 w-4" />
                    Nuevo Usuario
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center mb-4">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por nombre, email o identificación..."
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      className="pl-9"
                    />
                    {busqueda && (
                      <button
                        type="button"
                        onClick={() => setBusqueda("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        aria-label="Limpiar búsqueda"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <Select value={filtroRol} onValueChange={setFiltroRol}>
                    <SelectTrigger className="w-full sm:w-[200px]">
                      <SelectValue placeholder="Filtrar por rol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos los roles</SelectItem>
                      {availableRoles.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Cargando usuarios...</p>
              </div>
            ) : usuariosFiltrados.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                  <Users className="h-7 w-7 text-muted-foreground/60" />
                </span>
                <p className="mt-4 text-sm font-medium">No se encontraron usuarios</p>
                <p className="text-xs text-muted-foreground">Ajusta la búsqueda o los filtros e intenta de nuevo</p>
              </div>
            ) : (
              <>
                {/* Vista móvil: Cards */}
                <div className="space-y-3 lg:hidden">
                  {paginatedUsuarios.map((usuario) => (
                    <div key={usuario.id} className="rounded-lg border bg-card p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar className="h-11 w-11 flex-shrink-0 border">
                            {usuario.foto ? (
                              <AvatarImage src={getPhotoUrl(usuario.foto) || "/placeholder.svg"} alt={usuario.nombre} />
                            ) : (
                              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                                {getInitials(usuario.nombre)}
                              </AvatarFallback>
                            )}
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold leading-tight">{usuario.nombre}</p>
                            <p className="truncate text-xs text-muted-foreground">CC {usuario.identificacion}</p>
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(usuario)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => openDelete(usuario)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {getRolBadge(usuario.rol)}
                        {getEstadoBadge(usuario.estado)}
                        {usuario.id === currentUser?.id && (
                          <Badge variant="outline" className="text-[10px]">Tú</Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 text-xs text-muted-foreground">
                        {usuario.email && (
                          <div className="flex items-center gap-2">
                            <Mail className="h-3.5 w-3.5 flex-shrink-0" />
                            <span className="truncate">{usuario.email}</span>
                          </div>
                        )}
                        {usuario.telefono && (
                          <div className="flex items-center gap-2">
                            <Phone className="h-3.5 w-3.5 flex-shrink-0" />
                            <span className="truncate">{usuario.telefono}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 flex-shrink-0" />
                          <span>Último acceso: {usuario.ultimo_acceso}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Vista desktop: Tabla */}
                <div className="hidden overflow-hidden rounded-lg border lg:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead>Usuario</TableHead>
                        <TableHead>Identificación</TableHead>
                        <TableHead>Contacto</TableHead>
                        <TableHead>Rol</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Último acceso</TableHead>
                        <TableHead className="w-16"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedUsuarios.map((usuario) => (
                        <TableRow key={usuario.id} className="group">
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-9 w-9 border">
                                {usuario.foto ? (
                                  <AvatarImage src={getPhotoUrl(usuario.foto) || "/placeholder.svg"} alt={usuario.nombre} />
                                ) : (
                                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                                    {getInitials(usuario.nombre)}
                                  </AvatarFallback>
                                )}
                              </Avatar>
                              <div className="min-w-0">
                                <p className="truncate font-medium leading-tight">
                                  {usuario.nombre}
                                  {usuario.id === currentUser?.id && (
                                    <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px]">Tú</Badge>
                                  )}
                                </p>
                                {usuario.email ? (
                                  <p className="truncate text-xs text-muted-foreground">{usuario.email}</p>
                                ) : (
                                  <p className="text-xs text-muted-foreground/60 italic">Sin correo</p>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {usuario.identificacion}
                          </TableCell>
                          <TableCell>
                            {usuario.telefono ? (
                              <span className="text-sm tabular-nums">{usuario.telefono}</span>
                            ) : (
                              <span className="text-sm text-muted-foreground/60">—</span>
                            )}
                          </TableCell>
                          <TableCell>{getRolBadge(usuario.rol)}</TableCell>
                          <TableCell>{getEstadoBadge(usuario.estado)}</TableCell>
                          <TableCell>
                            <span className="text-xs text-muted-foreground tabular-nums">{usuario.ultimo_acceso}</span>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => openEdit(usuario)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => openDelete(usuario)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Eliminar
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={usuariosFiltrados.length}
                  pageSize={itemsPerPage}
                  onPageChange={setCurrentPage}
                />
              </>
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
                      onClick={() => removeFoto()}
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
                    disabled={uploadingPhoto}
                    className="gap-2"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {uploadingPhoto ? "Subiendo..." : "Seleccionar foto"}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                    disabled={uploadingPhoto}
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
                      {availableRoles.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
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
                      onClick={() => removeFoto()}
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
                    disabled={uploadingPhoto}
                    className="gap-2"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {uploadingPhoto ? "Subiendo..." : "Seleccionar foto"}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                    disabled={uploadingPhoto}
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
                    disabled={saving || !!selectedUser?.auth_user_id}
                  />
                  {!!selectedUser?.auth_user_id && (
                    <p className="text-xs text-muted-foreground">
                      El correo no se puede modificar una vez el usuario ha sido migrado.
                    </p>
                  )}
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

                {selectedUser?.auth_user_id ? (
                  <div className="space-y-2 md:col-span-2">
                    <Label className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-muted-foreground" />
                      Contraseña
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="default"
                        disabled={saving}
                        className="gap-2"
                        onClick={async () => {
                          try {
                            const email = (formData.email || "").trim().toLowerCase()
                            if (!email) { toast({ title: "Error", description: "Usuario sin correo configurado.", variant: "destructive" }); return }
                            const insforge = getInsforge()
                            const { error } = await insforge.auth.sendResetPasswordEmail({ email })
                            if (error) { toast({ title: "Error", description: (error as any)?.message || "No se pudo enviar el correo", variant: "destructive" }); return }
                            setResetEmailCode(""); setResetEmailNewPwd(""); setResetEmailConfirm(""); setResetEmailError(null)
                            setShowResetEmailDialog(true)
                          } catch { toast({ title: "Error", description: "No se pudo enviar el correo de restablecimiento", variant: "destructive" }) }
                        }}
                      >
                        <Shield className="h-4 w-4" />
                        Cambiar contraseña
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="edit-password" className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-muted-foreground" />
                      Contrasena (migracion)
                    </Label>
                    <div className="relative">
                      <Input
                        id="edit-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Asignar contrasena"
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
                    <p className="text-xs text-muted-foreground">
                      Si el usuario no esta migrado, asignar una contrasena lo migrara a InsForge Auth.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="edit-rol">Rol</Label>
                  <Select value={formData.rol} onValueChange={(value: UserRole) => setFormData(prev => ({ ...prev, rol: value }))}>
                    <SelectTrigger id="edit-rol">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableRoles.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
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

        {/* AlertDialog - Confirmar Creación de Usuario */}
        <AlertDialog open={showCreateConfirm} onOpenChange={setShowCreateConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Confirmar registro de usuario?</AlertDialogTitle>
              <AlertDialogDescription>
                Estás por registrar un nuevo usuario con los siguientes datos:
              </AlertDialogDescription>
              <div className="mt-3 bg-slate-100 dark:bg-slate-800 p-3 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Nombre:</span>
                  <span className="font-semibold">{formData.nombre}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Identificación:</span>
                  <span className="font-semibold">{formData.identificacion}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Rol:</span>
                  <span className="font-semibold">{formData.rol}</span>
                </div>
              </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={confirmCreate} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirmar Registro
                  </>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

            {/* AlertDialog - Confirmar Edición de Usuario */}
            <AlertDialog open={showEditConfirm} onOpenChange={setShowEditConfirm}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Confirmar cambios?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Estás por actualizar la información del usuario{" "}
                    <span className="font-semibold text-slate-900">{selectedUser?.nombre}</span>.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={confirmEdit} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Guardando...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                        Confirmar Cambios
                      </>
                    )}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            {/* AlertDialog - Duplicados (validación en tiempo real) */}
            <AlertDialog open={dupModalOpen} onOpenChange={setDupModalOpen}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Validación</AlertDialogTitle>
                  <AlertDialogDescription>{dupModalMessage}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogAction>Aceptar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

          </TabsContent>

          <TabsContent value="roles" className="space-y-6">
            <RolesPermissionsManager onRolesChanged={() => { void loadRolesList() }} />
          </TabsContent>
        </Tabs>

      </div>

      {/* ── Dialog: Cambiar contraseña ── */}
      <Dialog open={showChangePasswordDialog} onOpenChange={(open) => {
        setShowChangePasswordDialog(open)
        if (!open) { setNewPasswordValue(""); setNewPasswordConfirm(""); setShowNewPassword(false) }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-600" />
              Cambiar contraseña
            </DialogTitle>
            <DialogDescription>
              Nueva contraseña para <span className="font-semibold">{selectedUser?.nombre}</span>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nueva contraseña</Label>
              <div className="relative">
                <Input
                  type={showNewPassword ? "text" : "password"}
                  placeholder="Mínimo 6 caracteres"
                  value={newPasswordValue}
                  onChange={(e) => setNewPasswordValue(e.target.value)}
                  className="pr-10"
                />
                <Button type="button" variant="ghost" size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowNewPassword(!showNewPassword)}>
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Confirmar contraseña</Label>
              <Input
                type={showNewPassword ? "text" : "password"}
                placeholder="Repite la contraseña"
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
              />
              {newPasswordConfirm && newPasswordValue !== newPasswordConfirm && (
                <p className="text-xs text-red-500">Las contraseñas no coinciden</p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowChangePasswordDialog(false)}>
              Cancelar
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  disabled={newPasswordValue.length < 6 || newPasswordValue !== newPasswordConfirm}
                  className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
                >
                  <Shield className="h-4 w-4" />
                  Cambiar contraseña
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Confirmar cambio de contraseña?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Se actualizará la contraseña de <span className="font-semibold">{selectedUser?.nombre}</span>. El usuario deberá usar la nueva clave en su próximo inicio de sesión.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-blue-600 hover:bg-blue-700"
                    onClick={async () => {
                      if (!selectedUser) return
                      setChangingPassword(true)
                      try {
                        const res = await fetch("/api/admin/set-password", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            authUserId: selectedUser.auth_user_id,
                            newPassword: newPasswordValue,
                          }),
                        })
                        const resData = await res.json()
                        if (!res.ok) throw new Error(resData?.error || "No se pudo actualizar la contraseña")
                        toast({ title: "Contraseña actualizada", description: `Contraseña de ${selectedUser.nombre} cambiada exitosamente.` })
                        setShowChangePasswordDialog(false)
                      } catch (err: any) {
                        toast({ title: "Error", description: err?.message || "No se pudo cambiar la contraseña", variant: "destructive" })
                      } finally {
                        setChangingPassword(false)
                      }
                    }}
                  >
                    {changingPassword ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Cambiando...</> : "Sí, cambiar"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Enviar correo de restablecimiento (flujo OTP) ── */}
      <Dialog open={showResetEmailDialog} onOpenChange={(open) => {
        setShowResetEmailDialog(open)
        if (!open) { setResetEmailCode(""); setResetEmailNewPwd(""); setResetEmailConfirm(""); setResetEmailError(null) }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-blue-600" />
              Restablecer contraseña — {selectedUser?.nombre}
            </DialogTitle>
            <DialogDescription>
              Se envió un código de verificación a <span className="font-semibold">{selectedUser?.email}</span>. Ingresa el código y la nueva contraseña.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Código de verificación</Label>
              <Input
                placeholder="000000"
                maxLength={6}
                value={resetEmailCode}
                onChange={(e) => setResetEmailCode(e.target.value.replace(/\D/g, ""))}
                className="text-center text-lg tracking-widest font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label>Nueva contraseña</Label>
              <div className="relative">
                <Input
                  type={showResetEmailPwd ? "text" : "password"}
                  placeholder="Mínimo 6 caracteres"
                  value={resetEmailNewPwd}
                  onChange={(e) => setResetEmailNewPwd(e.target.value)}
                  className="pr-10"
                />
                <Button type="button" variant="ghost" size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowResetEmailPwd(!showResetEmailPwd)}>
                  {showResetEmailPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Confirmar contraseña</Label>
              <Input
                type={showResetEmailPwd ? "text" : "password"}
                placeholder="Repite la contraseña"
                value={resetEmailConfirm}
                onChange={(e) => setResetEmailConfirm(e.target.value)}
              />
              {resetEmailConfirm && resetEmailNewPwd !== resetEmailConfirm && (
                <p className="text-xs text-red-500">Las contraseñas no coinciden</p>
              )}
            </div>
            {resetEmailError && <p className="text-xs text-red-500">{resetEmailError}</p>}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowResetEmailDialog(false)} disabled={resetEmailLoading}>
              Cancelar
            </Button>
            <Button
              disabled={resetEmailLoading || resetEmailCode.length !== 6 || resetEmailNewPwd.length < 6 || resetEmailNewPwd !== resetEmailConfirm}
              className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
              onClick={async () => {
                if (!selectedUser?.email) return
                setResetEmailLoading(true); setResetEmailError(null)
                try {
                  const insforge = getInsforge()
                  const { data: exData, error: exErr } = await insforge.auth.exchangeResetPasswordToken({
                    email: selectedUser.email,
                    code: resetEmailCode,
                  })
                  if (exErr) throw exErr
                  const token = (exData as any)?.token as string
                  if (!token) throw new Error("Token inválido")
                  const { error: resetErr } = await insforge.auth.resetPassword({ newPassword: resetEmailNewPwd, otp: token })
                  if (resetErr) throw resetErr
                  setShowResetEmailDialog(false)
                  setPwdResultOk(true)
                  setPwdResultMsg(`Contraseña de ${selectedUser.nombre} actualizada exitosamente.`)
                  setShowPwdResult(true)
                } catch (err: any) {
                  setShowResetEmailDialog(false)
                  setPwdResultOk(false)
                  setPwdResultMsg(err?.message || "Código inválido o expirado. Intenta de nuevo.")
                  setShowPwdResult(true)
                } finally { setResetEmailLoading(false) }
              }}
            >
              {resetEmailLoading ? <><Loader2 className="h-4 w-4 animate-spin" />Verificando...</> : <><Shield className="h-4 w-4" />Restablecer contraseña</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Modal: Resultado cambio de contraseña ── */}
      <Dialog open={showPwdResult} onOpenChange={setShowPwdResult}>
        <DialogContent className="sm:max-w-sm text-center">
          <DialogHeader className="items-center">
            <div className={`mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full ${pwdResultOk ? "bg-green-100 dark:bg-green-900" : "bg-red-100 dark:bg-red-900"}`}>
              {pwdResultOk
                ? <CheckCircle2 className="h-7 w-7 text-green-600 dark:text-green-400" />
                : <AlertCircle className="h-7 w-7 text-red-600 dark:text-red-400" />}
            </div>
            <DialogTitle className={pwdResultOk ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}>
              {pwdResultOk ? "Contraseña actualizada" : "Error al cambiar contraseña"}
            </DialogTitle>
            <DialogDescription className="text-center">{pwdResultMsg}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="justify-center">
            <Button onClick={() => setShowPwdResult(false)} className={pwdResultOk ? "bg-green-600 hover:bg-green-700 text-white" : ""}>
              Aceptar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </ProtectedRoute>
  )
}
