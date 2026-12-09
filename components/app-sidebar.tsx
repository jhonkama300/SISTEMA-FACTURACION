"use client"

import React, { useState, useEffect } from "react"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  Home,
  Users,
  LogOut,
  BarChart3,
  Package,
  FileText,
  Sun,
  Moon,
  FolderTree,
  Settings,
  ShoppingCart,
  Truck,
  Receipt,
  Ellipsis,
  X,
  ArrowLeftRight,
  ClipboardList,
  Calculator,
  Shield,
  KeyRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { apiFetch } from "@/lib/api-client"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"
import { useAuth } from "@/contexts/auth-context"
import { useCompanyConfig } from "@/contexts/company-config-context"
import { isSuperUser } from "@/lib/super-user"

// Helper to normalize photo URL for display
function getPhotoUrl(photo: string | undefined): string {
  if (!photo) return ""
  if (photo.startsWith("http")) return photo
  return photo
}

const navItems = [
  { href: "/dashboard", label: "Inicio", icon: Home },
  { href: "/dashboard/ventas", label: "Ventas", icon: ShoppingCart, adminOnly: true, vendedorOnly: true },
  { href: "/dashboard/facturacion", label: "Facturas", icon: FileText, adminOnly: true },
  { href: "/dashboard/liquidaciones", label: "Liquidaciones", icon: Calculator, adminOnly: true },
  { href: "/dashboard/devoluciones", label: "Devoluciones", icon: ArrowLeftRight, adminOnly: true },
  { href: "/dashboard/entregas", label: "Entregas", icon: Truck, adminOnly: true, distributorOnly: true },
  { href: "/dashboard/cargue", label: "Cargue", icon: ClipboardList, adminOnly: true },
  { href: "/dashboard/compras", label: "Compras", icon: Package, adminOnly: true },
  { href: "/dashboard/gastos", label: "Gastos / Deudas", icon: Receipt, adminOnly: true },
  { href: "/dashboard/inventario", label: "Inventario", icon: Package, adminOnly: true },
  { href: "/dashboard/clientes", label: "Clientes", icon: Users },
  { href: "/dashboard/proveedores-categorias", label: "Proveedores", icon: FolderTree, adminOnly: true },
  { href: "/dashboard/reportes", label: "Reportes", icon: BarChart3, adminOnly: true },
  { href: "/dashboard/usuarios", label: "Usuarios", icon: Users, adminOnly: true },
  { href: "/dashboard/admin-licencia", label: "Licencia servidor", icon: Shield, superUserOnly: true },
  { href: "/dashboard/configuracion", label: "Configuraciones", icon: Settings, adminOnly: true },
]

export function AppSidebar({ onWidthChange }: { onWidthChange?: (width: number) => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const { user, logout, canAccessView } = useAuth()
  const { config } = useCompanyConfig()
  const { toast } = useToast()
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [pwdOpen, setPwdOpen] = useState(false)
  const [pwdActual, setPwdActual] = useState("")
  const [pwdNueva, setPwdNueva] = useState("")
  const [pwdConfirm, setPwdConfirm] = useState("")
  const [pwdSaving, setPwdSaving] = useState(false)
  const [pwdError, setPwdError] = useState<string | null>(null)

  const openPwdDialog = () => {
    setPwdActual("")
    setPwdNueva("")
    setPwdConfirm("")
    setPwdError(null)
    setPwdOpen(true)
  }

  const handlePasswordSave = async () => {
    if (pwdNueva.length < 6) {
      setPwdError("La nueva contraseña debe tener al menos 6 caracteres")
      return
    }
    if (pwdNueva !== pwdConfirm) {
      setPwdError("Las contraseñas no coinciden")
      return
    }

    try {
      setPwdSaving(true)
      setPwdError(null)

      await apiFetch("/auth/password", {
        method: "PUT",
        body: JSON.stringify({
          current_password: pwdActual,
          password: pwdNueva,
          password_confirmation: pwdConfirm,
        }),
      })

      setPwdOpen(false)
      toast({
        title: "Contraseña actualizada",
        description: "Tus otros dispositivos quedaron cerrados.",
      })
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : "No se pudo actualizar la contraseña")
    } finally {
      setPwdSaving(false)
    }
  }

  const handleLogout = () => {
    logout()
    router.push("/")
  }

  const filteredNavItems = navItems.filter((item) => {
    if (!user) return false
    if ((item as any).superUserOnly && !isSuperUser(user.identificacion)) return false
    return canAccessView(item.href)
  })

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark")
  }

  const isExpanded = isHovered

  useEffect(() => {
    if (onWidthChange) {
      onWidthChange(isExpanded ? 256 : 80)
    }
  }, [isExpanded, onWidthChange])

  // Mobile: show first 4 items in bottom bar, rest in "more" panel
  const mobileMainItems = filteredNavItems.slice(0, 4)
  const mobileMoreItems = filteredNavItems.slice(4)

  return (
    <>
      {/* ========== MOBILE BOTTOM NAV ========== */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-card border-t border-border safe-bottom">
        <div className="flex items-stretch justify-around h-16">
          {mobileMainItems.map((item) => {
            const isActive = pathname === item.href
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 gap-0.5 text-[10px] font-medium transition-colors relative",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground active:text-foreground"
                )}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-primary" />
                )}
                <Icon className={cn("h-5 w-5", isActive && "text-primary")} />
                <span className="truncate max-w-[56px]">{item.label}</span>
              </Link>
            )
          })}
          {/* More button */}
          <button
            onClick={() => setMobileMoreOpen(!mobileMoreOpen)}
            className={cn(
              "flex flex-col items-center justify-center flex-1 gap-0.5 text-[10px] font-medium transition-colors",
              mobileMoreOpen ? "text-primary" : "text-muted-foreground"
            )}
          >
            {mobileMoreOpen ? <X className="h-5 w-5" /> : <Ellipsis className="h-5 w-5" />}
            <span>Mas</span>
          </button>
        </div>
      </nav>

      {/* ========== MOBILE "MORE" PANEL ========== */}
      {mobileMoreOpen && (
        <div
          className="fixed inset-0 z-30 lg:hidden"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="absolute bottom-16 left-0 right-0 bg-card border-t border-border rounded-t-2xl shadow-xl max-h-[70vh] overflow-y-auto animate-in slide-in-from-bottom-4 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* User info */}
            <div className="flex items-center gap-3 px-5 pt-5 pb-3">
              <div className="relative flex-shrink-0">
                <div className="w-10 h-10 rounded-full bg-primary/10 border-2 border-primary/60 ring-2 ring-primary/20 ring-offset-1 ring-offset-card overflow-hidden flex items-center justify-center">
                  {user?.foto ? (
                    <img src={getPhotoUrl(user.foto)} alt={user.nombre} className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <Users className="h-5 w-5 text-primary" />
                  )}
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-card rounded-full" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">{user?.nombre || "Usuario"}</p>
                <p className="text-xs text-muted-foreground truncate">{user?.rol || "Rol"}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={toggleTheme} className="h-9 w-9 p-0 flex-shrink-0">
                {resolvedTheme === "dark" ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4" />}
              </Button>
            </div>

            <div className="h-px bg-border mx-4" />

            {/* More nav items */}
            <div className="p-3 grid grid-cols-4 gap-1">
              {mobileMoreItems.map((item) => {
                const isActive = pathname === item.href
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMoreOpen(false)}
                    className={cn(
                      "flex flex-col items-center gap-1 px-2 py-3 rounded-xl text-center transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted active:bg-muted"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-[10px] font-medium leading-tight">{item.label}</span>
                  </Link>
                )
              })}
            </div>

            <div className="h-px bg-border mx-4" />

            {/* Cambiar contraseña */}
            <div className="px-3">
              <button
                onClick={() => {
                  setMobileMoreOpen(false)
                  openPwdDialog()
                }}
                className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-foreground hover:bg-accent transition-colors"
              >
                <KeyRound className="h-5 w-5" />
                <span className="text-sm font-medium">Cambiar contrasena</span>
              </button>
            </div>

            {/* Logout */}
            <div className="p-3">
              <button
                onClick={() => {
                  setMobileMoreOpen(false)
                  setShowLogoutModal(true)
                }}
                className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-destructive hover:bg-destructive/10 transition-colors"
              >
                <LogOut className="h-5 w-5" />
                <span className="text-sm font-medium">Cerrar Sesion</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========== DESKTOP SIDEBAR ========== */}
      <aside
        className={cn(
          "hidden lg:flex fixed left-0 top-0 bottom-0 z-20 bg-sidebar border-r border-sidebar-border flex-col transition-all duration-300 shadow-lg",
          isExpanded ? "w-64" : "w-20"
        )}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Logo */}
        <div className={cn("p-4 border-b border-sidebar-border", !isExpanded && "px-2 py-3")}>
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className={cn(
              "relative flex-shrink-0 transition-all duration-300",
              isExpanded ? "w-full h-16" : "w-12 h-12"
            )}>
              <Image
                src={config?.logo || "/images/logo.jpeg"}
                alt={`${config?.nombre || "Empresa"} - Sistema`}
                fill
                className="object-contain"
                priority
              />
            </div>
          </Link>
          {isExpanded && (
            <p className="text-xs text-muted-foreground mt-2 text-center">Sistema de Gestion</p>
          )}
        </div>

        {/* Theme Toggle */}
        <div className={cn("px-3 py-3 border-b border-sidebar-border", !isExpanded && "px-2")}>
          <Button
            variant="outline"
            className={cn(
              "w-full bg-transparent border-sidebar-border hover:bg-sidebar-accent transition-all text-sidebar-foreground",
              !isExpanded && "px-2"
            )}
            onClick={toggleTheme}
          >
            {resolvedTheme === "dark" ? (
              <Sun className={cn("h-5 w-5 flex-shrink-0 text-amber-500", !isExpanded && "h-6 w-6")} />
            ) : (
              <Moon className={cn("h-5 w-5 flex-shrink-0 text-primary", !isExpanded && "h-6 w-6")} />
            )}
            {isExpanded && <span className="ml-2">{resolvedTheme === "dark" ? "Modo Claro" : "Modo Oscuro"}</span>}
          </Button>
        </div>

        {/* User Info */}
        <div className={cn("px-3 py-3 border-b border-sidebar-border", !isExpanded && "px-2")}>
          <div className={cn(
            "flex items-center gap-3 p-2 rounded-lg bg-sidebar-accent/30",
            !isExpanded && "justify-center p-1"
          )}>
            <div className="relative flex-shrink-0">
              <div className="relative w-10 h-10 rounded-full bg-primary/10 border-2 border-primary/60 ring-2 ring-primary/20 ring-offset-1 ring-offset-sidebar overflow-hidden flex items-center justify-center">
                {user?.foto ? (
                  <Image src={getPhotoUrl(user.foto) || "/placeholder.svg"} alt={user.nombre} fill className="object-cover rounded-full" />
                ) : (
                  <Users className="h-5 w-5 text-primary" />
                )}
              </div>
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-sidebar rounded-full" />
            </div>
            {isExpanded && (
              <div className="flex flex-col min-w-0">
                <span className="font-medium text-sidebar-foreground text-sm truncate">{user?.nombre || "Usuario"}</span>
                <span className="text-xs text-muted-foreground truncate">{user?.rol || "Rol"}</span>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {filteredNavItems.map((item) => {
            const isActive = pathname === item.href
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-3 rounded-lg transition-all text-sm font-medium group relative",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50",
                  !isExpanded && "justify-center px-2"
                )}
                title={!isExpanded ? item.label : undefined}
              >
                {isActive && isExpanded && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary rounded-r-full" />
                )}
                <Icon className={cn(
                  "h-5 w-5 flex-shrink-0 transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground group-hover:text-primary",
                  !isExpanded && "h-6 w-6"
                )} />
                {isExpanded && <span className="flex-1">{item.label}</span>}
              </Link>
            )
          })}
        </nav>

        {/* Cambiar contrasena */}
        <div className={cn("px-4 pt-3", !isExpanded && "px-2")}>
          <Button
            variant="outline"
            className={cn("w-full transition-all shadow-sm", !isExpanded && "px-2")}
            onClick={openPwdDialog}
            title="Cambiar contrasena"
          >
            <KeyRound className={cn("h-5 w-5 flex-shrink-0", !isExpanded && "h-6 w-6")} />
            {isExpanded && <span className="ml-2">Cambiar contrasena</span>}
          </Button>
        </div>

        {/* Logout */}
        <div className={cn("p-4 border-t border-sidebar-border", !isExpanded && "px-2")}>
          <Button
            className={cn(
              "w-full bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-all shadow-sm",
              !isExpanded && "px-2"
            )}
            onClick={() => setShowLogoutModal(true)}
          >
            <LogOut className={cn("h-5 w-5 flex-shrink-0", !isExpanded && "h-6 w-6")} />
            {isExpanded && <span className="ml-2">Cerrar Sesion</span>}
          </Button>
        </div>
      </aside>

      {/* ========== CAMBIAR CONTRASEÑA DIALOG ========== */}
      <Dialog open={pwdOpen} onOpenChange={setPwdOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              Cambiar contrasena
            </DialogTitle>
            <DialogDescription>
              Al cambiarla se cierran tus otras sesiones activas.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Contrasena actual</Label>
              <Input
                type="password"
                value={pwdActual}
                onChange={(e) => { setPwdActual(e.target.value); setPwdError(null) }}
                disabled={pwdSaving}
              />
            </div>
            <div className="space-y-2">
              <Label>Nueva contrasena</Label>
              <Input
                type="password"
                placeholder="Minimo 6 caracteres"
                value={pwdNueva}
                onChange={(e) => { setPwdNueva(e.target.value); setPwdError(null) }}
                disabled={pwdSaving}
              />
            </div>
            <div className="space-y-2">
              <Label>Confirmar nueva contrasena</Label>
              <Input
                type="password"
                value={pwdConfirm}
                onChange={(e) => { setPwdConfirm(e.target.value); setPwdError(null) }}
                disabled={pwdSaving}
              />
            </div>
            {pwdError && (
              <p className="text-sm text-destructive">{pwdError}</p>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPwdOpen(false)} disabled={pwdSaving}>
              Cancelar
            </Button>
            <Button
              onClick={handlePasswordSave}
              disabled={pwdSaving || !pwdActual || pwdNueva.length < 6 || pwdNueva !== pwdConfirm}
            >
              {pwdSaving ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Guardando...
                </span>
              ) : (
                "Guardar contrasena"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== LOGOUT DIALOG ========== */}
      <AlertDialog open={showLogoutModal} onOpenChange={setShowLogoutModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Cierre de Sesion</AlertDialogTitle>
            <AlertDialogDescription>
              Estas seguro de que deseas cerrar sesion? Tendras que volver a iniciar sesion para acceder al sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleLogout} className="bg-destructive text-destructive-foreground">
              Cerrar Sesion
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
