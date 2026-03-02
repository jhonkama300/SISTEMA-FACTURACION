"use client"

import React from "react"
import { useMediaQuery } from "@/hooks/use-media-query"
import { AppSidebar } from "@/components/app-sidebar"
import { ProtectedRoute } from "@/components/protected-route"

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
          className="min-h-screen transition-all duration-300 ease-in-out pb-[72px] lg:pb-0"
          style={{ marginLeft: isDesktop ? `${sidebarWidth}px` : 0 }}
        >
          <div className="mx-auto p-3 sm:p-4 md:p-6 lg:p-8 max-w-[1600px]">
            {children}
          </div>
        </main>
      </div>
    </ProtectedRoute>
  )
}
