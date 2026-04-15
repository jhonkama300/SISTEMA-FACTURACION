"use client"

import React, { createContext, useContext, useState, useEffect } from "react"
import { getInsforge } from "@/lib/insforge"

interface CompanyConfig {
  nombre: string
  logo: string
  nit: string
  email: string
  telefono: string
  direccion?: string
}

interface CompanyConfigContextType {
  config: CompanyConfig | null
  loading: boolean
}

const DEFAULTS: CompanyConfig = {
  nombre: "Aseo Colombia",
  logo: "/images/logo.jpeg",
  nit: "",
  email: "",
  telefono: "",
}

const CompanyConfigContext = createContext<CompanyConfigContextType>({
  config: null,
  loading: true,
})

export function CompanyConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<CompanyConfig | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadConfig() {
      try {
        const insforge = getInsforge()
        const { data, error } = await insforge.database
          .from("configuracion")
          .select()
          .limit(1)

        if (!cancelled) {
          if (!error && data && data.length > 0) {
            const row = data[0] as Record<string, unknown>
            setConfig({
              nombre: (row.nombre as string) || DEFAULTS.nombre,
              logo: (row.logo as string) || DEFAULTS.logo,
              nit: (row.nit as string) || "",
              email: (row.email as string) || "",
              telefono: (row.telefono as string) || "",
              direccion: (row.direccion as string) || "",
            })
          } else {
            setConfig(DEFAULTS)
          }
          setLoading(false)
        }
      } catch (err) {
        console.error("Error loading company config:", err)
        if (!cancelled) {
          setConfig(DEFAULTS)
          setLoading(false)
        }
      }
    }

    loadConfig()
    return () => { cancelled = true }
  }, [])

  return (
    <CompanyConfigContext.Provider value={{ config, loading }}>
      {children}
    </CompanyConfigContext.Provider>
  )
}

export function useCompanyConfig() {
  return useContext(CompanyConfigContext)
}
