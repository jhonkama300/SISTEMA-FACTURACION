"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  updateDoc,
  Timestamp 
} from "firebase/firestore"
import { db, getDb } from "@/lib/firebase"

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
  password: string
}

interface AuthContextType {
  user: Usuario | null
  loading: boolean
  login: (identificacion: string, password: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null)
  const [loading, setLoading] = useState(true)

  // Check for existing session on mount
  useEffect(() => {
    const storedUser = localStorage.getItem("currentUser")
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser)
        setUser(parsedUser)
      } catch {
        localStorage.removeItem("currentUser")
      }
    }
    setLoading(false)
  }, [])

  const login = useCallback(async (identificacion: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      setLoading(true)
      
      // Check if running on client side
      if (typeof window === "undefined" || !db) {
        return { success: false, error: "Error de conexión con la base de datos" }
      }
      
      // Query Firestore for user with matching identification
      const usersRef = collection(db, "usuarios")
      const q = query(usersRef, where("identificacion", "==", identificacion))
      const querySnapshot = await getDocs(q)
      
      if (querySnapshot.empty) {
        return { success: false, error: "Usuario no encontrado" }
      }
      
      const userDoc = querySnapshot.docs[0]
      const userData = userDoc.data() as Omit<Usuario, "id">
      
      // Check password (plain text comparison)
      if (userData.password !== password) {
        return { success: false, error: "Contraseña incorrecta" }
      }
      
      // Check if user is active
      if (userData.estado !== "Activo") {
        return { success: false, error: "Usuario inactivo. Contacte al administrador." }
      }
      
      // Update last access with UTC-5 Bogotá timezone format
      const userRef = doc(getDb(), "usuarios", userDoc.id)
      const now = new Date()
      
      // Format: "31 de enero de 2026 a las 9:43:15 a.m. UTC-5"
      const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
      
      // Convert to UTC-5 (Bogotá)
      const utcMinus5 = new Date(now.getTime() - (5 * 60 * 60 * 1000))
      const day = utcMinus5.getUTCDate()
      const month = months[utcMinus5.getUTCMonth()]
      const year = utcMinus5.getUTCFullYear()
      const hours = utcMinus5.getUTCHours()
      const minutes = String(utcMinus5.getUTCMinutes()).padStart(2, '0')
      const seconds = String(utcMinus5.getUTCSeconds()).padStart(2, '0')
      const period = hours >= 12 ? 'p.m.' : 'a.m.'
      const hours12 = hours % 12 || 12
      
      const ultimoAcceso = `${day} de ${month} de ${year} a las ${hours12}:${minutes}:${seconds} ${period} UTC-5`
      
      await updateDoc(userRef, { 
        ultimoAcceso,
        lastLoginAt: Timestamp.now()
      })
      
      const loggedInUser: Usuario = {
        id: userDoc.id,
        ...userData,
        ultimoAcceso
      }
      
      // Store user in state and localStorage (without password)
      const userToStore = { ...loggedInUser }
      delete (userToStore as Partial<Usuario>).password
      
      setUser(loggedInUser)
      localStorage.setItem("currentUser", JSON.stringify(userToStore))
      
      return { success: true }
    } catch (error) {
      console.error("Error during login:", error)
      return { success: false, error: "Error al iniciar sesión. Intente nuevamente." }
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    localStorage.removeItem("currentUser")
  }, [])

  const value: AuthContextType = {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
