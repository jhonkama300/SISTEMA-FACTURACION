"use client"

import React from "react"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  Home,
  Users,
  LogOut,
  Menu,
  BarChart3,
  Package,
  FileText,
  Sun,
  Moon,
  FolderTree,
  Settings,
  ShoppingCart,
  Truck,
  Receipt // Import the Receipt icon
} from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { useAuth } from "@/contexts/auth-context"
import { useCompanyConfig } from "@/contexts/company-config-context"

const navItems = [
  // Operación
  { href: "/dashboard", label: "Panel Principal", icon: Home },
  { href: "/dashboard/ventas", label: "Ventas", icon: ShoppingCart, adminOnly: true, vendedorOnly: true },
  { href: "/dashboard/facturacion", label: "Facturación", icon: FileText, adminOnly: true },
  { href: "/dashboard/entregas", label: "Entregas", icon: Truck, distributorOnly: true },
  { href: "/dashboard/compras", label: "Compras", icon: Package, adminOnly: true },
  { href: "/dashboard/gastos", label: "Gastos", icon: Receipt, adminOnly: true },
  { href: "/dashboard/inventario", label: "Inventario", icon: Package, adminOnly: true, vendedorOnly: true },
  // Gestión
  { href: "/dashboard/clientes", label: "Clientes", icon: Users },
  { href: "/dashboard/proveedores-categorias", label: "Proveedores", icon: FolderTree, adminOnly: true },
  // Control
  { href: "/dashboard/reportes", label: "Reportes", icon: BarChart3, adminOnly: true },
  // Admin
  { href: "/dashboard/usuarios", label: "Usuarios", icon: Users, adminOnly: true },
  { href: "/dashboard/configuracion", label: "Configuración", icon: Settings, adminOnly: true },
]
export function AppSidebar({ onWidthChange }: { onWidthChange?: (width: number) => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, setTheme, resolvedTheme } = useTheme()
  const { user, logout } = useAuth()
  const { config } = useCompanyConfig()
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [mounted, setMounted] = useState(false)

  useState(() => {
    setMounted(true)
  })

  const handleLogout = () => {
    logout()
    router.push("/")
  }
  
  // Filter nav items based on user role
  const filteredNavItems = navItems.filter(item => {
    // Only admins can access items marked as adminOnly
    if ('adminOnly' in item && item.adminOnly && user?.rol !== "Administrador") {
      return false
    }
    // Only distributors can access items marked as distributorOnly
    if ('distributorOnly' in item && item.distributorOnly && user?.rol !== "Distribuidor") {
      return false
    }
    // Vendedores solo ven itemsvendedorOnly
    if ('vendedorOnly' in item && item.vendedorOnly && user?.rol !== "Vendedor") {
      return false
    }
    return true
  })

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark")
  }

  const isExpanded = isHovered

  // Notify parent about width changes
  React.useEffect(() => {
    if (onWidthChange) {
      onWidthChange(isExpanded ? 256 : 80)
    }
  }, [isExpanded, onWidthChange])

  const NavigationContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <>
      {/* Logo */}
      <div className={cn("p-4 border-b border-sidebar-border", !isExpanded && !isMobile && "px-2 py-3")}>
        <Link
          href="/dashboard"
          className="flex items-center gap-3 group"
          onClick={() => isMobile && setIsMobileOpen(false)}
        >
          <div className={cn(
            "relative flex-shrink-0 transition-all duration-300",
            isExpanded || isMobile ? "w-full h-16" : "w-12 h-12"
          )}>
            <Image
              src={config?.logo || "/images/logo.jpeg"}
              alt={`${config?.nombre || "Aseo Colombia"} - Sistema de Gestión`}
              fill
              className="object-contain"
              priority
            />
          </div>
        </Link>
        {(isExpanded || isMobile) && (
          <p className="text-xs text-muted-foreground mt-2 text-center">Sistema de Gestión</p>
        )}
      </div>

      {/* Dark Mode Toggle */}
      <div className={cn("px-3 py-3 border-b border-sidebar-border", !isExpanded && !isMobile && "px-2")}>
        <Button
          variant="outline"
          className={cn(
            "w-full bg-transparent border-sidebar-border hover:bg-sidebar-accent transition-all text-sidebar-foreground",
            !isExpanded && !isMobile && "px-2"
          )}
          onClick={toggleTheme}
        >
          {resolvedTheme === "dark" ? (
            <Sun className={cn("h-5 w-5 flex-shrink-0 text-amber-500", !isExpanded && !isMobile && "h-6 w-6")} />
          ) : (
            <Moon className={cn("h-5 w-5 flex-shrink-0 text-primary", !isExpanded && !isMobile && "h-6 w-6")} />
          )}
          {(isExpanded || isMobile) && <span className="ml-2">{resolvedTheme === "dark" ? "Modo Claro" : "Modo Oscuro"}</span>}
        </Button>
      </div>

{/* Logged In User Info */}
      <div className={cn("px-3 py-3 border-b border-sidebar-border", !isExpanded && !isMobile && "px-2")}>
        <div className={cn(
          "flex items-center gap-3 p-2 rounded-lg bg-sidebar-accent/30",
          !isExpanded && !isMobile && "justify-center p-1"
        )}>
          <div className="relative flex-shrink-0">
            <div className="w-10 h-10 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center overflow-hidden">
              {user?.foto ? (
                <Image src={user.foto || "/placeholder.svg"} alt={user.nombre} fill className="object-cover" />
              ) : (
                <Users className="h-5 w-5 text-primary" />
              )}
            </div>
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-sidebar rounded-full" />
          </div>
          {(isExpanded || isMobile) && (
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
              onClick={() => isMobile && setIsMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-3 rounded-lg transition-all text-sm font-medium group relative",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                  : "text-sidebar-foreground hover:bg-sidebar-accent/50",
                !isExpanded && !isMobile && "justify-center px-2",
              )}
              title={!isExpanded && !isMobile ? item.label : undefined}
            >
              {isActive && (isExpanded || isMobile) && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary rounded-r-full" />
              )}
              <Icon
                className={cn(
                  "h-5 w-5 flex-shrink-0 transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground group-hover:text-primary",
                  !isExpanded && !isMobile && "h-6 w-6",
                )}
              />
              {(isExpanded || isMobile) && <span className="flex-1">{item.label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className={cn("p-4 border-t border-sidebar-border", !isExpanded && !isMobile && "px-2")}>
        <Button
          className={cn(
            "w-full bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-all shadow-sm",
            !isExpanded && !isMobile && "px-2",
          )}
          onClick={() => setShowLogoutModal(true)}
        >
          <LogOut className={cn("h-5 w-5 flex-shrink-0", !isExpanded && !isMobile && "h-6 w-6")} />
          {(isExpanded || isMobile) && <span className="ml-2">Cerrar Sesión</span>}
        </Button>
      </div>
    </>
  )

  return (
    <>
      {/* Mobile Menu Button */}
      <div className="fixed top-4 left-4 z-50 lg:hidden">
        <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="bg-card border-border shadow-lg hover:shadow-xl transition-shadow"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-72 bg-sidebar border-sidebar-border">
            <div className="flex flex-col h-full">
              <NavigationContent isMobile={true} />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex fixed left-0 top-0 bottom-0 z-20 bg-sidebar border-r border-sidebar-border flex-col transition-all duration-300 shadow-lg backdrop-blur-xl",
          isExpanded ? "w-64" : "w-20",
        )}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <NavigationContent />
      </aside>

      {/* Logout Confirmation Dialog */}
      <AlertDialog open={showLogoutModal} onOpenChange={setShowLogoutModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Cierre de Sesión</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas cerrar sesión? Tendrás que volver a iniciar sesión para acceder al sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleLogout} className="bg-destructive text-destructive-foreground">
              Cerrar Sesión
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
