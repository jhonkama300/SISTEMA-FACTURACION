"use client"

import React, { createContext, useContext, useCallback } from "react"
import { getInsforge } from "@/lib/insforge"
import { useRealtimeData } from "@/hooks/use-realtime-data"

interface CompanyConfig {
  nombre: string
  logo: string
  nit: string
  email: string
  telefono: string
  direccion?: string
  loginMediaUrl?: string
  loginMediaTipo?: "image" | "video"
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
  direccion: "",
  loginMediaUrl: "/images/login-bg.jpg",
  loginMediaTipo: "image",
}

const CompanyConfigContext = createContext<CompanyConfigContextType>({
  config: null,
  loading: true,
})

export function CompanyConfigProvider({ children }: { children: React.ReactNode }) {
  const loadConfig = useCallback(async (): Promise<CompanyConfig> => {
    try {
      const insforge = getInsforge()
      const { data, error } = await insforge.database.from("configuracion").select().limit(1)

      if (!error && data && data.length > 0) {
        const row = data[0] as Record<string, unknown>
        const tipoRaw = (row.login_media_tipo ?? row.login_media_type) as string | undefined
        const loginMediaTipo: CompanyConfig["loginMediaTipo"] = tipoRaw === "video" ? "video" : "image"
        const loginMediaUrl =
          (row.login_media_url as string) ||
          (row.login_media as string) ||
          ""
        return {
          nombre: (row.nombre as string) || DEFAULTS.nombre,
          logo: (row.logo as string) || DEFAULTS.logo,
          nit: (row.nit as string) || "",
          email: (row.email as string) || "",
          telefono: (row.telefono as string) || "",
          direccion: (row.direccion as string) || "",
          loginMediaUrl: loginMediaUrl || DEFAULTS.loginMediaUrl,
          loginMediaTipo,
        }
      }
    } catch (err) {
      console.error("Error loading company config:", err)
    }
    return DEFAULTS
  }, [])

  const { data: config, loading } = useRealtimeData(loadConfig, ["configuracion"])

  return (
    <CompanyConfigContext.Provider value={{ config: config || DEFAULTS, loading }}>
      {children}
    </CompanyConfigContext.Provider>
  )
}

export function useCompanyConfig() {
  return useContext(CompanyConfigContext)
}
