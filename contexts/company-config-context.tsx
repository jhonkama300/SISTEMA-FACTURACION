"use client"

import React, { createContext, useContext, useState, useEffect } from "react"
import { doc, getDoc, onSnapshot } from "firebase/firestore"
import { db, getDb } from "@/lib/firebase"

interface CompanyConfig {
  nombre: string
  logo: string
  nit: string
  email: string
  telefono: string
}

interface CompanyConfigContextType {
  config: CompanyConfig | null
  loading: boolean
}

const CompanyConfigContext = createContext<CompanyConfigContextType>({
  config: null,
  loading: true
})

export function CompanyConfigProvider({ children }: { children: React.Node }) {
  const [config, setConfig] = useState<CompanyConfig | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!db) {
      setLoading(false)
      return
    }

    // Real-time listener for company configuration
    const unsubscribe = onSnapshot(
      doc(getDb(), "configuracion", "empresa"),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data()
          setConfig({
            nombre: data.nombre || "Aseo Colombia",
            logo: data.logo || "/images/logo.jpeg",
            nit: data.nit || "",
            email: data.email || "",
            telefono: data.telefono || ""
          })
        } else {
          // Default values
          setConfig({
            nombre: "Aseo Colombia",
            logo: "/images/logo.jpeg",
            nit: "",
            email: "",
            telefono: ""
          })
        }
        setLoading(false)
      },
      (error) => {
        console.error("Error loading company config:", error)
        // Set defaults on error
        setConfig({
          nombre: "Aseo Colombia",
          logo: "/images/logo.jpeg",
          nit: "",
          email: "",
          telefono: ""
        })
        setLoading(false)
      }
    )

    return () => unsubscribe()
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
