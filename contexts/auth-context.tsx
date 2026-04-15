"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
import { getInsforge } from "@/lib/insforge"
import bcrypt from "bcryptjs"

export type UserRole = "Administrador" | "Vendedor" | "Distribuidor"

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
  // Solo existe en memoria (no se persiste en localStorage)
  password?: string
}

interface AuthContextType {
  user: Usuario | null
  loading: boolean
  login: (identificacion: string, password: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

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

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem("currentUser")
      if (!storedUser) return

      const parsed: unknown = JSON.parse(storedUser)
      if (!parsed || typeof parsed !== "object") throw new Error("Formato invalido")

      const u = parsed as Record<string, unknown>
      // Validacion minima para evitar crashes aguas abajo.
      if (typeof u.id !== "string" || typeof u.rol !== "string" || typeof u.nombre !== "string") {
        throw new Error("Datos incompletos")
      }

      setUser(parsed as Usuario)
    } catch (err) {
      console.warn("[Auth] currentUser invalido en localStorage, limpiando:", err)
      localStorage.removeItem("currentUser")
    } finally {
      setLoading(false)
    }
  }, [])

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

      // Soporte para contraseñas planas (migración) y bcrypt (nuevas)
      const storedPassword = row.password as string
      let passwordOk = false
      if (storedPassword.startsWith("$2")) {
        passwordOk = await bcrypt.compare(password, storedPassword)
      } else {
        passwordOk = storedPassword === password
      }

      if (!passwordOk) return { success: false, error: "Contraseña incorrecta" }
      if (row.estado !== "Activo") return { success: false, error: "Usuario inactivo. Contacte al administrador." }

      const ultimoAcceso = formatBogotaTimestamp()
      await insforge.database
        .from("usuarios")
        .update({ ultimo_acceso: ultimoAcceso, updated_at: new Date().toISOString() })
        .eq("id", row.id as string)

      const loggedInUser: Usuario = {
        id: row.id as string,
        identificacion: row.identificacion as string,
        nombre: row.nombre as string,
        email: (row.email as string) || "",
        telefono: (row.telefono as string) || "",
        rol: (row.rol as UserRole) || "Vendedor",
        estado: (row.estado as "Activo" | "Inactivo") || "Activo",
        ultimoAcceso,
        foto: row.foto as string | undefined,
        password: storedPassword,
      }

      const userToStore = { ...loggedInUser } as Partial<Usuario>
      delete userToStore.password

      setUser(loggedInUser)
      localStorage.setItem("currentUser", JSON.stringify(userToStore))
      return { success: true }
    } catch (err) {
      console.error("Error during login:", err)
      return { success: false, error: "Error al iniciar sesión. Intente nuevamente." }
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    localStorage.removeItem("currentUser")
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider")
  return context
}
