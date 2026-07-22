"use client"

import React from "react"
import { useMediaQuery } from "@/hooks/use-media-query"
import { AppSidebar } from "@/components/app-sidebar"
import { Topbar } from "@/components/topbar"
import { ProtectedRoute } from "@/components/protected-route"
import { PaymentBlockerDialog } from "@/components/payment-blocker-dialog"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [sidebarWidth, setSidebarWidth] = React.useState(80)
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-background">
        <AppSidebar onWidthChange={setSidebarWidth} />
        <main
          className="min-h-screen transition-all duration-300 ease-in-out pb-18 lg:pb-0"
          style={{ marginLeft: isDesktop ? `${sidebarWidth}px` : 0 }}
        >
          <Topbar />
          <div className="mx-auto pt-0 pb-0 px-3 sm:px-4 md:px-5 lg:px-6 max-w-480">
            {children}
          </div>
        </main>
        <PaymentBlockerDialog />
      </div>
    </ProtectedRoute>
  )
}
