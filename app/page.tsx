"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Eye, EyeOff, AlertCircle, Loader2 } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { useCompanyConfig } from "@/contexts/company-config-context"
import { resolveImageUrl } from "@/lib/api-client"
import { getBackend } from "@/lib/backend"

export default function LoginPage() {
  const router = useRouter()
  const { login, isAuthenticated, loading: authLoading } = useAuth()
  const { config } = useCompanyConfig()
  const loginMediaUrl = resolveImageUrl((config?.loginMediaUrl || "/images/login-bg.jpg").trim()) || "/images/login-bg.jpg"
  const loginMediaTipo = config?.loginMediaTipo === "video" && !!config?.loginMediaUrl ? "video" : "image"
  const [showPassword, setShowPassword] = useState(false)
  const [identificacion, setIdentificacion] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const [failedLoginId, setFailedLoginId] = useState("")
  const [failedLoginCount, setFailedLoginCount] = useState(0)

  const [loginAlertOpen, setLoginAlertOpen] = useState(false)
  const [loginAlertTitle, setLoginAlertTitle] = useState("")
  const [loginAlertMessage, setLoginAlertMessage] = useState("")
  const [loginAlertMode, setLoginAlertMode] = useState<"ok" | "reset">("ok")

  const showLoginAlert = (title: string, message: string, mode: "ok" | "reset" = "ok") => {
    setLoginAlertTitle(title)
    setLoginAlertMessage(message)
    setLoginAlertMode(mode)
    setLoginAlertOpen(true)
  }

  // Show a one-time message if we were logged out due to inactivity.
  useEffect(() => {
    try {
      const reason = localStorage.getItem("auth:logoutReason")
      if (reason === "idle") {
        localStorage.removeItem("auth:logoutReason")
        localStorage.removeItem("auth:logoutAt")
        setLoginAlertTitle("¿Estas ahi?")
        setLoginAlertMessage("Se ha cerrado la sesion por inactividad. Inicia sesion nuevamente.")
        setLoginAlertMode("ok")
        setLoginAlertOpen(true)
      }
    } catch {
      // ignore
    }
  }, [])

  // Redirect if already authenticated
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.push("/dashboard")
    }
  }, [isAuthenticated, authLoading, router])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setLoginAlertOpen(false)
    
    if (!identificacion.trim() || !password.trim()) {
      showLoginAlert("Campos incompletos", "Por favor complete todos los campos")
      setIsLoading(false)
      return
    }
    
    const result = await login(identificacion.trim(), password)
    
    if (result.success) {
      setFailedLoginId("")
      setFailedLoginCount(0)
      router.push("/dashboard")
    } else {
      const msg = (result.error || "Error al iniciar sesión").trim()
      const msgLower = msg.toLowerCase()

      const invalidCreds =
        msgLower.includes("credenciales") ||
        msgLower.includes("contras") ||
        msgLower.includes("invalid")

      if (invalidCreds) {
        const idTrim = identificacion.trim()
        const nextCount = idTrim && idTrim === failedLoginId ? failedLoginCount + 1 : 1
        setFailedLoginId(idTrim)
        setFailedLoginCount(nextCount)

        if (nextCount >= 3) {
          showLoginAlert(
            "Credenciales inválidas",
            `Has tenido ${nextCount} intentos fallidos. Recomendamos restablecer tu contraseña por correo.`,
            "reset"
          )
        } else {
          showLoginAlert(
            "Credenciales inválidas",
            `La identificación o la contraseña son incorrectas. Intento ${nextCount} de 3.`,
            "ok"
          )
        }
      } else {
        showLoginAlert("No se pudo iniciar sesión", msg)
      }
      setIsLoading(false)
    }
  }

  // Show loading state while checking auth
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <svg className="animate-spin h-10 w-10 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row animate-in fade-in duration-500">
      {/* Media - mitad izquierda (banner superior en móvil) */}
      <div className="relative lg:w-1/2 h-[40vh] lg:h-auto lg:min-h-screen overflow-hidden bg-background">
        {loginMediaTipo === "video" ? (
          <video
            src={loginMediaUrl}
            className="absolute inset-0 h-full w-full object-cover"
            autoPlay
            loop
            muted
            playsInline
          />
        ) : (
          <img
            src={loginMediaUrl}
            alt={`${config?.nombre || "Aseo Colombia"} - Login`}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-transparent" />
      </div>

      {/* Login Form */}
      <div className="flex-1 flex flex-col justify-center px-8 md:px-16 lg:px-24 py-12 bg-background">
        <div className="w-full max-w-md mx-auto animate-in slide-in-from-right-4 duration-500">
          {/* Logo */}
          <div className="flex justify-center mb-8">
            <div className="relative w-48 h-20">
              <Image
                src={config?.logo || "/images/logo.jpeg"}
                alt={`${config?.nombre || "Aseo Colombia"} - Sistema de Gestión`}
                fill
                className="object-contain"
                priority
              />
            </div>
          </div>

          {/* Title */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2 text-balance">
              Iniciar Sesión
            </h1>
            <p className="text-muted-foreground text-sm">
              Sistema de Gestión Empresarial
            </p>
          </div>

          <AlertDialog open={loginAlertOpen} onOpenChange={setLoginAlertOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{loginAlertTitle}</AlertDialogTitle>
                <AlertDialogDescription>{loginAlertMessage}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                {loginAlertMode === "reset" ? (
                  <>
                    <AlertDialogCancel>Intentar de nuevo</AlertDialogCancel>
                    <AlertDialogAction>
                      Contactar al administrador
                    </AlertDialogAction>
                  </>
                ) : (
                  <AlertDialogAction>Aceptar</AlertDialogAction>
                )}
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2 animate-in slide-in-from-bottom-4 duration-500 delay-100">
              <Label htmlFor="identificacion" className="text-foreground font-medium">
                Número de Identificación
              </Label>
              <Input
                id="identificacion"
                type="text"
                placeholder="Número de Identificación"
                value={identificacion}
                onChange={(e) => {
                  setIdentificacion(e.target.value)
                  setLoginAlertOpen(false)
                }}
                required
                disabled={isLoading}
                className="h-12 bg-background border-input focus:border-primary focus:ring-primary transition-all duration-200"
              />
            </div>

            <div className="space-y-2 animate-in slide-in-from-bottom-4 duration-500 delay-200">
              <Label htmlFor="password" className="text-foreground font-medium">
                Contraseña
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setLoginAlertOpen(false)
                  }}
                  required
                  disabled={isLoading}
                  className="h-12 pr-20 bg-background border-input focus:border-primary focus:ring-primary transition-all duration-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors px-2 py-1 text-sm font-medium"
                >
                  {showPassword ? (
                    <span className="flex items-center gap-1">
                      <EyeOff className="h-4 w-4" />
                      Ocultar
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <Eye className="h-4 w-4" />
                      Mostrar
                    </span>
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-base shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02] animate-in slide-in-from-bottom-4 duration-500 delay-400"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Iniciando sesión...
                </span>
              ) : (
                "Iniciar Sesión"
              )}
            </Button>
          </form>

          {/* Footer */}
          <div className="mt-8 text-center animate-in fade-in duration-500 delay-500">
            <p className="text-xs text-muted-foreground">
              {config?.nombre || "Aseo Colombia"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Sistema de Gestión v1.0
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
