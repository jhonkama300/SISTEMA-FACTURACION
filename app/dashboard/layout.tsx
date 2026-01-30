"use client"

import React from "react"
import { AppSidebar } from "@/components/app-sidebar"
import { ProtectedRoute } from "@/components/protected-route"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [sidebarWidth, setSidebarWidth] = React.useState(80)

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-background flex">
        <AppSidebar onWidthChange={setSidebarWidth} />
        <main 
          className="flex-1 min-h-screen transition-all duration-300 ease-in-out"
          style={{ marginLeft: `${sidebarWidth}px` }}
        >
          <div className="container mx-auto p-4 md:p-6 lg:p-8 max-w-[1600px] animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </ProtectedRoute>
  )
}
