"use client"

import React from "react"
import { useAuth } from "@/contexts/auth-context"
import { AdminDashboard } from "./admin-dashboard"
import { VendedorDashboard } from "./vendor-dashboard"
import { DistribuidorDashboard } from "./distributor-dashboard"
import { GenericDashboard } from "./generic-dashboard"

export default function DashboardPage() {
  const { user, loading } = useAuth()

  // ProtectedRoute (layout) handles redirects/spinner.
  if (loading || !user) return null

  const role = String(user.rol || "").trim()

  if (role === "Administrador") return <AdminDashboard />
  if (role === "Vendedor") return <VendedorDashboard />
  if (role === "Distribuidor") return <DistribuidorDashboard />
  return <GenericDashboard />
}
