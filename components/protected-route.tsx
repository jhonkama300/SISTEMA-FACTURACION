"use client"

import React from "react"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { normalizeViewKey } from "@/lib/app-views"

interface ProtectedRouteProps {
  children: React.ReactNode
  viewKey?: string
  requiredRole?: string | string[]
  allowedRoles?: string | string[]
}

export function ProtectedRoute({ children, viewKey, requiredRole, allowedRoles }: ProtectedRouteProps) {
  const { user, loading, isAuthenticated, permissionsLoading, canAccessView } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  // Support both requiredRole and allowedRoles for compatibility
  const roles = requiredRole || allowedRoles

  // Normalize roles to always be an array
  const allowedRolesList = roles
    ? Array.isArray(roles)
      ? roles
      : [roles]
    : undefined

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.push("/")
    }
  }, [loading, isAuthenticated, router])

  const resolvedViewKey = normalizeViewKey(viewKey || pathname || "/dashboard")

  useEffect(() => {
    if (loading || permissionsLoading) return
    if (!isAuthenticated || !user) return

    if (!canAccessView(resolvedViewKey)) {
      // Redirect away from unauthorized pages.
      if (resolvedViewKey !== "/dashboard") {
        router.push("/dashboard")
      }
    }
  }, [loading, permissionsLoading, isAuthenticated, user, canAccessView, resolvedViewKey, router])

  useEffect(() => {
    if (!loading && user && allowedRolesList && !allowedRolesList.includes(user.rol)) {
      router.push("/dashboard")
    }
  }, [loading, user, allowedRolesList, router])

  if (loading || permissionsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <svg className="animate-spin h-10 w-10 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <p className="text-muted-foreground">Verificando acceso...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return null
  }

  if (allowedRolesList && user && !allowedRolesList.includes(user.rol)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-destructive mb-2">Acceso Denegado</h2>
          <p className="text-muted-foreground">No tienes permisos para acceder a esta página.</p>
        </div>
      </div>
    )
  }

  if (user && !canAccessView(resolvedViewKey)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-destructive mb-2">Acceso Denegado</h2>
          <p className="text-muted-foreground">No tienes permisos para acceder a esta página.</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
