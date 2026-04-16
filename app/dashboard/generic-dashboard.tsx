"use client"

import React, { useMemo } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/contexts/auth-context"
import { APP_VIEWS } from "@/lib/app-views"

export function GenericDashboard() {
  const { user, allowedViews } = useAuth()

  const permittedViews = useMemo(() => {
    const set = new Set(allowedViews)
    return APP_VIEWS.filter((v) => set.has(v.key) && v.key !== "/dashboard")
  }, [allowedViews])

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1 text-balance">Inicio</h1>
          <p className="text-muted-foreground text-pretty">
            {user?.nombre ? `Bienvenido, ${user.nombre}` : "Bienvenido"}
          </p>
        </div>
        {user?.rol ? <Badge variant="secondary">{String(user.rol)}</Badge> : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mis accesos</CardTitle>
          <CardDescription>Vistas habilitadas para tu rol.</CardDescription>
        </CardHeader>
        <CardContent>
          {permittedViews.length === 0 ? (
            <p className="text-sm text-muted-foreground">Solo tienes acceso al inicio.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {permittedViews.map((v) => (
                <Link key={v.key} href={v.key} className="block">
                  <div className="rounded-lg border p-4 hover:bg-muted transition-colors">
                    <p className="font-medium text-foreground">{v.label}</p>
                    <p className="text-xs text-muted-foreground truncate">{v.key}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
