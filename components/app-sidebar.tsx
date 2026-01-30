"use client"

import { useState } from "react"
import Link from "next/link"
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
  Truck,
  Sun,
  Moon,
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

const navItems = [
  { href: "/dashboard", label: "Panel Principal", icon: Home },
  { href: "/dashboard/facturacion", label: "Facturación", icon: FileText },
  { href: "/dashboard/inventario", label: "Inventario", icon: Package },
  { href: "/dashboard/proveedores", label: "Proveedores", icon: Truck },
  { href: "/dashboard/reportes", label: "Reportes", icon: BarChart3 },
  { href: "/dashboard/usuarios", label: "Usuarios", icon: Users },
]

export function AppSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [mounted, setMounted] = useState(false)

  useState(() => {
    setMounted(true)
  })

  const handleLogout = () => {
    router.push("/")
  }

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark")
  }

  const isExpanded = isHovered

  const NavigationContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <>
      {/* Logo */}
      <div className={cn("p-6 border-b border-sidebar-border", !isExpanded && !isMobile && "px-3 pb-4")}>
        <Link
          href="/dashboard"
          className="flex items-center gap-3 group"
          onClick={() => isMobile && setIsMobileOpen(false)}
        >
          <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
            <span className="text-primary-foreground font-bold text-xl">A</span>
          </div>
          {(isExpanded || isMobile) && (
            <div className="flex flex-col">
              <span className="font-bold text-sidebar-foreground text-lg">FacturaFácil</span>
              <span className="text-xs text-muted-foreground">Sistema de Facturación</span>
            </div>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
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

      {/* Theme Toggle & Logout */}
      <div className={cn("p-4 border-t border-sidebar-border space-y-2", !isExpanded && !isMobile && "px-2")}>
        <Button
          variant="outline"
          className={cn(
            "w-full bg-transparent border-sidebar-border hover:bg-sidebar-accent transition-all",
            !isExpanded && !isMobile && "px-2",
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
          "hidden lg:flex fixed left-0 top-0 bottom-0 z-20 bg-sidebar border-r border-sidebar-border flex-col transition-all duration-300 shadow-sm",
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
