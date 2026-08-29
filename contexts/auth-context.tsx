"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
import { getInsforge, loadInsforgeSession, clearInsforgeSession, persistInsforgeSession, refreshStoredInsforgeSession } from "@/lib/insforge"
import { useRealtime } from "@/contexts/realtime-provider"
import { DEFAULT_ROLE_VIEW_ACCESS, normalizeViewKey, hasCrudPermission, type CrudAction, filterCrudSuffixes } from "@/lib/app-views"
import { isSuperUser } from "@/lib/super-user"

export type UserRole = string

export interface Usuario {
  id: string
  identificacion: string
  nombre: string
  email: string
  telefono: string
  rol: UserRole
  estado: "Activo" | "Inactivo"
  ultimoAcceso: string
  foto?: string
  auth_user_id?: string
  // Solo existe en memoria (no se persiste en localStorage)
  password?: string
}

interface AuthContextType {
  user: Usuario | null
  loading: boolean
  login: (identificacion: string, password: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  updateUser: (patch: Partial<Usuario>) => void
  isAuthenticated: boolean
  permissionsLoading: boolean
  allowedViews: string[]
  canAccessView: (viewKey: string) => boolean
  can: (viewKey: string, action: CrudAction) => boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

const DEFAULT_IDLE_TIMEOUT_MINUTES = 1440
const IDLE_TIMEOUT_MINUTES = Number(process.env.NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES || DEFAULT_IDLE_TIMEOUT_MINUTES)
const IDLE_TIMEOUT_MS =
  (Number.isFinite(IDLE_TIMEOUT_MINUTES) && IDLE_TIMEOUT_MINUTES > 0
    ? IDLE_TIMEOUT_MINUTES
    : DEFAULT_IDLE_TIMEOUT_MINUTES) *
  60 *
  1000

function formatBogotaTimestamp(): string {
  const months = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]
  const now = new Date()
  const utcMinus5 = new Date(now.getTime() - 5 * 60 * 60 * 1000)
  const day = utcMinus5.getUTCDate()
  const month = months[utcMinus5.getUTCMonth()]
  const year = utcMinus5.getUTCFullYear()
  const hours = utcMinus5.getUTCHours()
  const minutes = String(utcMinus5.getUTCMinutes()).padStart(2, "0")
  const seconds = String(utcMinus5.getUTCSeconds()).padStart(2, "0")
  const period = hours >= 12 ? "p.m." : "a.m."
  const hours12 = hours % 12 || 12
  return `${day} de ${month} de ${year} a las ${hours12}:${minutes}:${seconds} ${period} UTC-5`
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null)
  const [loading, setLoading] = useState(true)
  const { subscribe, unsubscribe, isConnected } = useRealtime()

  const [allowedViews, setAllowedViews] = useState<string[]>([])
  const [rawAllowedViews, setRawAllowedViews] = useState<string[]>([])
  const [permissionsLoading, setPermissionsLoading] = useState(false)

  const loadRoleViews = useCallback(async (role: string) => {
    const normalizedRole = String(role || "").trim()

    if (normalizedRole === "Administrador") {
      setAllowedViews(DEFAULT_ROLE_VIEW_ACCESS.Administrador)
      setRawAllowedViews(DEFAULT_ROLE_VIEW_ACCESS.Administrador)
      setPermissionsLoading(false)
      return
    }

    setPermissionsLoading(true)
    try {
      const insforge = getInsforge()
      const { data, error } = await insforge.database
        .from("roles")
        .select("allowed_views")
        .eq("name", normalizedRole)
        .limit(1)

      if (!error && data && data.length > 0) {
        const raw = (data[0] as any)?.allowed_views
        const views = Array.isArray(raw) ? raw.map((v) => String(v)) : []
        setRawAllowedViews(views)
        setAllowedViews(filterCrudSuffixes(views))
        return
      }
    } catch {
      // ignore
    } finally {
      setPermissionsLoading(false)
    }

    const fallback = DEFAULT_ROLE_VIEW_ACCESS[normalizedRole] || ["/dashboard"]
    setRawAllowedViews(fallback)
    setAllowedViews(fallback)
  }, [])

  const persistUser = useCallback((u: Usuario | null) => {
    if (!u) {
      localStorage.removeItem("currentUser")
      return
    }
    const userToStore = { ...u } as Partial<Usuario>
    delete userToStore.password
    localStorage.setItem("currentUser", JSON.stringify(userToStore))
  }, [])

  useEffect(() => {
    let cancelled = false

    const restore = async () => {
      setLoading(true)
      try {
        const cached = localStorage.getItem("currentUser")
        if (!cached) {
          setUser(null)
          setAllowedViews([])
          return
        }

        // Restore user from localStorage directly (no depende de cookie httpOnly)
        const parsed = JSON.parse(cached) as Partial<Usuario>
        if (!parsed.id || !parsed.rol) {
          setUser(null)
          setAllowedViews([])
          localStorage.removeItem("currentUser")
          return
        }

        const restored: Usuario = {
          id: parsed.id as string,
          identificacion: (parsed.identificacion as string) || "",
          nombre: (parsed.nombre as string) || "",
          email: (parsed.email as string) || "",
          telefono: (parsed.telefono as string) || "",
          rol: parsed.rol as string,
          estado: (parsed.estado as "Activo" | "Inactivo") || "Activo",
          ultimoAcceso: (parsed.ultimoAcceso as string) || "-",
          foto: (parsed.foto as string) || "",
          auth_user_id: (parsed.auth_user_id as string) || "",
        }

        setUser(restored)
        await loadRoleViews(restored.rol)

        // Restaurar sesión InsForge. Sin sesión SDK válida, las edge
        // functions (usuarios-admin) devuelven 401 y el usuario vería
        // "logueado" sin poder actuar. Si falla la restauración, forzamos
        // re-login (igual que el proyecto Palacio Aseo).
        let sessionOk = false
        try {
          const insforge = getInsforge()
          const stored = loadInsforgeSession()
          if (stored) {
            sessionOk = await refreshStoredInsforgeSession()
          } else {
            const res = await insforge.auth.refreshSession()
            sessionOk = Boolean(res?.data?.accessToken)
          }
        } catch {
          sessionOk = false
        }
        if (!sessionOk) {
          if (cancelled) return
          setUser(null)
          setAllowedViews([])
          localStorage.removeItem("currentUser")
          return
        }

      } catch (err) {
        console.warn("[Auth] Failed to restore session:", err)
        const cached = localStorage.getItem("currentUser")
        if (cached) {
          try {
            const parsed = JSON.parse(cached) as Usuario
            if (parsed.id && parsed.rol) {
              setUser(parsed)
              await loadRoleViews(parsed.rol)
              return
            }
          } catch { /* ignore */ }
        }
        setUser(null)
        setAllowedViews([])
        localStorage.removeItem("currentUser")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void restore()
    return () => {
      cancelled = true
    }
  }, [persistUser, loadRoleViews])

  const login = useCallback(async (identificacion: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      setLoading(true)
      const insforge = getInsforge()

      const { data: rows, error } = await insforge.database
        .from("usuarios")
        .select()
        .eq("identificacion", identificacion)
        .limit(1)

      if (error) return { success: false, error: "Error de conexión con la base de datos" }
      if (!rows || rows.length === 0) return { success: false, error: "Usuario no encontrado" }

      const row = rows[0] as Record<string, unknown>
      if (row.estado !== "Activo") return { success: false, error: "Usuario inactivo. Contacte al administrador." }
      if (!(row.email as string)) return { success: false, error: "Usuario sin correo configurado. Contacte al administrador." }

      const email = (row.email as string).trim().toLowerCase()
      const authUserId = (row.auth_user_id as string) || ""

      if (!authUserId) {
        // Public registration is disabled: only admins can migrate/create auth users.
        return { success: false, error: "Usuario no migrado. Contacte al administrador." }
      }

      const { data: authData, error: authError } = await insforge.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        const message = (authError as any)?.message || "Credenciales inválidas"
        return { success: false, error: message }
      }

      // Persistir sesión InsForge (access+refresh token) para que las edge
      // functions sigan funcionando incluso si la cookie de terceros se bloquea.
      try {
        const http = insforge.getHttpClient()
        const mobile = await http.post<{ accessToken?: string; refreshToken?: string }>(
          "/api/auth/sessions?client_type=mobile",
          { email, password },
          { skipAuthRefresh: true }
        )
        if (mobile?.accessToken && mobile?.refreshToken) {
          persistInsforgeSession({ accessToken: mobile.accessToken, refreshToken: mobile.refreshToken })
          insforge.setAccessToken(mobile.accessToken)
          http.setRefreshToken(mobile.refreshToken)
        }
      } catch {
        // Non-blocking: la sesión vía cookie del SDK también puede funcionar.
      }

      const signedId = (authData as any)?.user?.id as string | undefined
      if (signedId && signedId !== authUserId) {
        await insforge.auth.signOut()
        return { success: false, error: "La cuenta autenticada no coincide con el usuario del sistema." }
      }

      const linkedAuthUserId = signedId || authUserId

      const ultimoAcceso = formatBogotaTimestamp()
      await insforge.database
        .from("usuarios")
        .update({ ultimo_acceso: ultimoAcceso, updated_at: new Date().toISOString() })
        .eq("id", row.id as string)

      const loggedInUser: Usuario = {
        id: row.id as string,
        identificacion: row.identificacion as string,
        nombre: row.nombre as string,
        email: email,
        telefono: (row.telefono as string) || "",
        rol: (row.rol as UserRole) || "Vendedor",
        estado: (row.estado as "Activo" | "Inactivo") || "Activo",
        ultimoAcceso,
        foto: (row.foto as string) || "",
        auth_user_id: linkedAuthUserId || undefined,
      }

      setUser(loggedInUser)
      persistUser(loggedInUser)

      await loadRoleViews(loggedInUser.rol)
      return { success: true }
    } catch (err) {
      console.error("Error during login:", err)
      return { success: false, error: "Error al iniciar sesión. Intente nuevamente." }
    } finally {
      setLoading(false)
    }
  }, [persistUser, loadRoleViews])

  const logout = useCallback(() => {
    try {
      clearInsforgeSession()
      void getInsforge().auth.signOut()
    } catch {
      // ignore
    }
    setUser(null)
    setAllowedViews([])
    localStorage.removeItem("currentUser")
  }, [])

  // Auto-logout after inactivity
  useEffect(() => {
    if (!user?.id) return
    if (!Number.isFinite(IDLE_TIMEOUT_MS) || IDLE_TIMEOUT_MS <= 0) return

    const ACTIVITY_KEY = "auth:lastActivityAt"
    const CHECK_INTERVAL_MS = 10_000
    const WRITE_THROTTLE_MS = 5_000

    let didLogout = false
    let lastWrite = 0

    const safeSet = (value: string) => {
      try {
        localStorage.setItem(ACTIVITY_KEY, value)
      } catch {
        // ignore
      }
    }

    const safeGet = () => {
      try {
        return localStorage.getItem(ACTIVITY_KEY)
      } catch {
        return null
      }
    }

    const markActivity = () => {
      const now = Date.now()
      if (now - lastWrite < WRITE_THROTTLE_MS) return
      lastWrite = now
      safeSet(String(now))
    }

    const checkIdle = () => {
      const raw = safeGet()
      const last = raw ? Number(raw) : NaN
      const lastTs = Number.isFinite(last) ? last : Date.now()

      if (!didLogout && Date.now() - lastTs >= IDLE_TIMEOUT_MS) {
        didLogout = true
        logout()
      }
    }

    markActivity()

    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart"] as const
    for (const ev of events) {
      window.addEventListener(ev, markActivity, { passive: true })
    }

    const interval = window.setInterval(checkIdle, CHECK_INTERVAL_MS)

    const onVisibility = () => {
      if (!document.hidden) markActivity()
    }
    document.addEventListener("visibilitychange", onVisibility)

    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVITY_KEY) {
        // Another tab reported activity; next interval tick will pick it up.
      }
    }
    window.addEventListener("storage", onStorage)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("storage", onStorage)
      for (const ev of events) {
        window.removeEventListener(ev, markActivity)
      }
    }
  }, [user?.id, logout])

  const updateUser = useCallback((patch: Partial<Usuario>) => {
    setUser((prev) => {
      if (!prev) return prev
      const next = { ...prev, ...patch }
      persistUser(next)
      return next
    })

    if (patch.rol && patch.rol !== user?.rol) {
      void loadRoleViews(String(patch.rol))
    }
  }, [persistUser, user?.rol, loadRoleViews])

  const canAccessView = useCallback((viewKey: string) => {
    const v = normalizeViewKey(viewKey)

    if (!user) return false

    // /dashboard/admin-licencia es EXCLUSIVO del super user. Ni siquiera
    // otros administradores pueden acceder.
    if (v === "/dashboard/admin-licencia") {
      return isSuperUser(user.identificacion)
    }

    // Super user bypasea TODAS las demás restricciones de vista.
    if (isSuperUser(user.identificacion)) return true

    if (String(user.rol).trim() === "Administrador") return true

    return allowedViews.includes(v)
  }, [user, allowedViews])

  const can = useCallback((viewKey: string, action: CrudAction) => {
    const v = normalizeViewKey(viewKey)

    if (!user) return false

    // /dashboard/admin-licencia es EXCLUSIVO del super user.
    if (v === "/dashboard/admin-licencia") {
      return action === "read" && isSuperUser(user.identificacion)
    }

    // Super user bypasea TODAS las restricciones de acción.
    if (isSuperUser(user.identificacion)) return true

    if (String(user.rol).trim() === "Administrador") return true

    return hasCrudPermission(rawAllowedViews, v, action)
  }, [user, rawAllowedViews])

  // Keep role permissions in sync when roles table changes.
  useEffect(() => {
    if (!user?.rol) return
    if (!isConnected) return

    const client = getInsforge()
    let cancelled = false

    const handleUpdate = () => {
      if (cancelled) return
      void loadRoleViews(String(user.rol))
    }

    void subscribe("roles")
    client.realtime.on("roles:*", handleUpdate)
    client.realtime.on("UPDATE_roles", handleUpdate)
    client.realtime.on("INSERT_roles", handleUpdate)
    client.realtime.on("DELETE_roles", handleUpdate)

    return () => {
      cancelled = true
      client.realtime.off("roles:*", handleUpdate)
      client.realtime.off("UPDATE_roles", handleUpdate)
      client.realtime.off("INSERT_roles", handleUpdate)
      client.realtime.off("DELETE_roles", handleUpdate)
      unsubscribe("roles")
    }
  }, [user?.rol, isConnected, subscribe, unsubscribe, loadRoleViews])

  // Keep current user in sync (eg. foto/nombre) so the sidebar updates without reload.
  useEffect(() => {
    if (!user?.id) return

    const client = getInsforge()
    let cancelled = false

    const refresh = async () => {
      try {
        const { data, error } = await client.database
          .from("usuarios")
          .select("id,identificacion,nombre,email,telefono,rol,estado,ultimo_acceso,foto,auth_user_id")
          .eq("id", user.id)
          .limit(1)

        if (cancelled) return
        if (error || !data || data.length === 0) return

        const row = data[0] as Record<string, unknown>
        const next: Usuario = {
          id: (row.id as string) || user.id,
          identificacion: (row.identificacion as string) || user.identificacion,
          nombre: (row.nombre as string) || user.nombre,
          email: (row.email as string) || "",
          telefono: (row.telefono as string) || "",
          rol: (row.rol as UserRole) || user.rol,
          estado: (row.estado as "Activo" | "Inactivo") || user.estado,
          ultimoAcceso: (row.ultimo_acceso as string) || user.ultimoAcceso,
          foto: (row.foto as string) || "",
          auth_user_id: (row.auth_user_id as string) || "",
          password: user.password,
        }

        setUser((prev) => {
          if (!prev) return next
          // Preserve in-memory password and any fields not returned by DB.
          const merged = { ...prev, ...next, password: prev.password }
          persistUser(merged)
          return merged
        })

        // If the role changed, refresh view permissions.
        if (String(row.rol || "").trim() && String(row.rol) !== String(user.rol)) {
          await loadRoleViews(String(row.rol))
        }
      } catch (err) {
        console.warn("[Auth] Failed to refresh current user:", err)
      }
    }

    const handleUpdate = () => { void refresh() }

    // Initial refresh (covers stale localStorage values)
    void refresh()

    // Subscribe only when realtime connection is ready.
    if (!isConnected) {
      return () => { cancelled = true }
    }

    void subscribe("usuarios")
    client.realtime.on("usuarios:*", handleUpdate)
    client.realtime.on("UPDATE_usuarios", handleUpdate)

    return () => {
      cancelled = true
      client.realtime.off("usuarios:*", handleUpdate)
      client.realtime.off("UPDATE_usuarios", handleUpdate)
      unsubscribe("usuarios")
    }
  }, [user?.id, user?.rol, isConnected, subscribe, unsubscribe, persistUser, loadRoleViews])

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser, isAuthenticated: !!user, permissionsLoading, allowedViews, canAccessView, can }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider")
  return context
}
