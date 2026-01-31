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
import { db } from "@/lib/firebase"

export type UserRole = "Administrador" | "Vendedor"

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
      
      // Update last access
      const userRef = doc(db, "usuarios", userDoc.id)
      const now = new Date()
      const ultimoAcceso = now.toISOString().slice(0, 16).replace("T", " ")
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
