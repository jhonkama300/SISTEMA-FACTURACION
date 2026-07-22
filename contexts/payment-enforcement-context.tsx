"use client"

import React, { createContext, useCallback, useContext, useMemo } from "react"
import { getInsforge } from "@/lib/insforge"
import { useRealtimeData } from "@/hooks/use-realtime-data"

export interface LicenciaServidor {
  id: string
  estado: "activo" | "bloqueado"
  motivo: string
  mensaje_bloqueo: string
  fecha_vencimiento: string | null
  contacto_nombre: string
  contacto_telefono: string
  contacto_whatsapp: string
  cuenta_bancolombia: string
  cuenta_nequi: string
  cuenta_daviplata: string
  valor_mensual: number
  referencia_pago: string
  updated_at: string
}

export const DEFAULT_LICENCIA: LicenciaServidor = {
  id: "",
  estado: "activo",
  motivo: "",
  mensaje_bloqueo: "",
  fecha_vencimiento: null,
  contacto_nombre: "",
  contacto_telefono: "",
  contacto_whatsapp: "",
  cuenta_bancolombia: "",
  cuenta_nequi: "",
  cuenta_daviplata: "",
  valor_mensual: 0,
  referencia_pago: "",
  updated_at: new Date().toISOString(),
}

interface PaymentEnforcementContextType {
  licencia: LicenciaServidor
  loading: boolean
  /**
   * Estado crudo de la licencia (activo / bloqueado), independiente del usuario.
   * Útil para mostrar en el panel admin.
   */
  licenciaActiva: boolean
  /**
   * True si el estado es "bloqueado" y el usuario autenticado es el super user
   * objetivo del bloqueo. Solo este usuario verá el modal obligatorio.
   */
  isBlocked: boolean
  refetch: () => Promise<void>
  updateLicencia: (patch: Partial<LicenciaServidor>) => Promise<{ ok: boolean; error?: string }>
}

const PaymentEnforcementContext = createContext<PaymentEnforcementContextType | undefined>(undefined)

export function PaymentEnforcementProvider({ children }: { children: React.ReactNode }) {
  const loadLicencia = useCallback(async (): Promise<LicenciaServidor> => {
    try {
      // Leemos via el endpoint server-side porque la anon key del cliente NO
      // puede leer licencia_servidor (RLS bloquea). El endpoint usa la API
      // key admin (ik_*) que bypasea RLS.
      const resp = await fetch("/api/licencia/get", { cache: "no-store" })
      if (!resp.ok) {
        console.error("[Licencia] GET /api/licencia/get falló:", resp.status)
        return DEFAULT_LICENCIA
      }
      const json = (await resp.json()) as { row?: Record<string, unknown> | null }
      const row = json?.row
      if (!row) {
        console.warn("[Licencia] /api/licencia/get devolvió row vacío")
        return DEFAULT_LICENCIA
      }

      return {
        id: (row.id as string) || "",
        estado: (row.estado as "activo" | "bloqueado") || "activo",
        motivo: (row.motivo as string) || "",
        mensaje_bloqueo: (row.mensaje_bloqueo as string) || "",
        fecha_vencimiento: (row.fecha_vencimiento as string) || null,
        contacto_nombre: (row.contacto_nombre as string) || "",
        contacto_telefono: (row.contacto_telefono as string) || "",
        contacto_whatsapp: (row.contacto_whatsapp as string) || "",
        cuenta_bancolombia: (row.cuenta_bancolombia as string) || "",
        cuenta_nequi: (row.cuenta_nequi as string) || "",
        cuenta_daviplata: (row.cuenta_daviplata as string) || "",
        valor_mensual: Number(row.valor_mensual ?? 0),
        referencia_pago: (row.referencia_pago as string) || "",
        updated_at: (row.updated_at as string) || new Date().toISOString(),
      }
    } catch (err) {
      console.error("[Licencia] Error inesperado cargando:", err)
      return DEFAULT_LICENCIA
    }
  }, [])

  const { data, loading, refetch } = useRealtimeData<LicenciaServidor>(loadLicencia, ["licencia_servidor"])

  const licencia = data || DEFAULT_LICENCIA

  const updateLicencia = useCallback(
    async (patch: Partial<LicenciaServidor>): Promise<{ ok: boolean; error?: string }> => {
      console.log("[Licencia][update] START", {
        licenciaId: licencia.id,
        isDataLoaded: !!data,
        patchKeys: Object.keys(patch),
      })

      if (!licencia.id) {
        console.warn("[Licencia][update] licencia.id está vacío - la licencia aún no cargó desde la BD")
        return { ok: false, error: "No se encontró el registro de licencia del servidor" }
      }

      try {
        // Llamamos al endpoint server-side /api/licencia/update que usa la API
        // key admin (bypasea RLS). El cliente solo necesita el bearer token del
        // usuario para que el server valide que es el super user.
        const insforge = getInsforge()
        const bearer = insforge.auth.tokenManager.getAccessToken() || ""

        console.log("[Licencia][update] Enviando via /api/licencia/update", {
          hasBearer: !!bearer,
          patchKeys: Object.keys(patch),
        })

        const resp = await fetch("/api/licencia/update", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
          },
          body: JSON.stringify(patch),
        })

        const text = await resp.text()
        let parsed: any = null
        try { parsed = JSON.parse(text) } catch { parsed = { raw: text } }

        console.log("[Licencia][update] Respuesta API", {
          status: resp.status,
          ok: parsed?.ok,
          error: parsed?.error,
        })

        if (!resp.ok || !parsed?.ok) {
          return {
            ok: false,
            error: parsed?.error || `Error ${resp.status} al actualizar la licencia`,
          }
        }

        await refetch()
        console.log("[Licencia][update] OK")
        return { ok: true }
      } catch (err: any) {
        console.error("[Licencia] Error inesperado al actualizar:", err)
        return { ok: false, error: err?.message || "Error inesperado al actualizar la licencia" }
      }
    },
    [licencia.id, refetch, data]
  )

  const value = useMemo<PaymentEnforcementContextType>(
    () => ({
      licencia,
      loading,
      licenciaActiva: licencia.estado !== "bloqueado",
      // El bloqueo solo aplica si la licencia está bloqueada.
      // La verificación del usuario objetivo se hace en el componente
      // PaymentBlockerDialog (que conoce el usuario autenticado).
      isBlocked: licencia.estado === "bloqueado",
      refetch,
      updateLicencia,
    }),
    [licencia, loading, refetch, updateLicencia]
  )

  return <PaymentEnforcementContext.Provider value={value}>{children}</PaymentEnforcementContext.Provider>
}

export function usePaymentEnforcement() {
  const ctx = useContext(PaymentEnforcementContext)
  if (!ctx) {
    throw new Error("usePaymentEnforcement must be used within PaymentEnforcementProvider")
  }
  return ctx
}