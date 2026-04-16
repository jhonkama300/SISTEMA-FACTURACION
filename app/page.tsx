"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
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
import { getInsforge } from "@/lib/insforge"

export default function LoginPage() {
  const router = useRouter()
  const { login, isAuthenticated, loading: authLoading } = useAuth()
  const { config } = useCompanyConfig()
  const loginMediaUrl = (config?.loginMediaUrl || "/images/login-bg.jpg").trim() || "/images/login-bg.jpg"
  const loginMediaTipo = config?.loginMediaTipo === "video" && !!config?.loginMediaUrl ? "video" : "image"
  const [showPassword, setShowPassword] = useState(false)
  const [identificacion, setIdentificacion] = useState("")
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const [failedLoginId, setFailedLoginId] = useState("")
  const [failedLoginCount, setFailedLoginCount] = useState(0)

  const [loginAlertOpen, setLoginAlertOpen] = useState(false)
  const [loginAlertTitle, setLoginAlertTitle] = useState("")
  const [loginAlertMessage, setLoginAlertMessage] = useState("")
  const [loginAlertMode, setLoginAlertMode] = useState<"ok" | "reset">("ok")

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

  const [resetOpen, setResetOpen] = useState(false)
  const [resetStep, setResetStep] = useState<"request" | "verify" | "done">("request")
  const [resetIdentificacion, setResetIdentificacion] = useState("")
  const [resetEmail, setResetEmail] = useState("")
  const [resetMaskedEmail, setResetMaskedEmail] = useState("")
  const [resetCode, setResetCode] = useState("")
  const [resetNewPassword, setResetNewPassword] = useState("")
  const [resetConfirmPassword, setResetConfirmPassword] = useState("")
  const [resetLoading, setResetLoading] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)
  const [showResetPassword, setShowResetPassword] = useState(false)

  const maskEmail = (value: string) => {
    const email = String(value || "").trim()
    const at = email.indexOf("@")
    if (at <= 1) return email
    const name = email.slice(0, at)
    const domain = email.slice(at + 1)
    const maskedName = `${name[0]}***${name[name.length - 1]}`
    return `${maskedName}@${domain}`
  }

  const openResetDialog = () => {
    setResetError(null)
    setResetLoading(false)
    setResetStep("request")
    setResetCode("")
    setResetNewPassword("")
    setResetConfirmPassword("")
    setResetEmail("")
    setResetMaskedEmail("")
    setResetIdentificacion(identificacion.trim())
    setShowResetPassword(false)
    setResetOpen(true)
  }

  const showLoginAlert = (title: string, message: string, mode: "ok" | "reset" = "ok") => {
    setLoginAlertTitle(title)
    setLoginAlertMessage(message)
    setLoginAlertMode(mode)
    setLoginAlertOpen(true)
  }

  const handleSendResetCode = async () => {
    try {
      setResetLoading(true)
      setResetError(null)

      const id = resetIdentificacion.trim()
      if (!id) {
        setResetError("Ingresa tu número de identificación")
        return
      }

      const insforge = getInsforge()
      const { data: rows, error: dbError } = await insforge.database
        .from("usuarios")
        .select("email,estado,auth_user_id")
        .eq("identificacion", id)
        .limit(1)

      if (dbError) {
        setResetError("Error de conexión con la base de datos")
        return
      }

      if (!rows || rows.length === 0) {
        setResetError("Usuario no encontrado")
        return
      }

      const row = rows[0] as Record<string, unknown>
      if (row.estado !== "Activo") {
        setResetError("Usuario inactivo. Contacte al administrador.")
        return
      }

      const email = String(row.email || "").trim().toLowerCase()
      if (!email) {
        setResetError("Usuario sin correo configurado. Contacte al administrador.")
        return
      }

      const authUserId = String(row.auth_user_id || "").trim()
      if (!authUserId) {
        setResetError("Usuario no migrado. Contacte al administrador.")
        return
      }

      const { error: sendError } = await insforge.auth.sendResetPasswordEmail({ email })
      if (sendError) {
        setResetError((sendError as any)?.message || "No se pudo enviar el correo de restablecimiento")
        return
      }

      setResetEmail(email)
      setResetMaskedEmail(maskEmail(email))
      setResetStep("verify")
    } catch (err) {
      console.error("[Reset] Failed to send reset email:", err)
      setResetError("No se pudo enviar el correo de restablecimiento")
    } finally {
      setResetLoading(false)
    }
  }

  const handleResetPassword = async () => {
    try {
      setResetLoading(true)
      setResetError(null)

      const code = resetCode.trim()
      if (!/^\d{6}$/.test(code)) {
        setResetError("El código debe tener 6 dígitos")
        return
      }

      const p1 = resetNewPassword.trim()
      const p2 = resetConfirmPassword.trim()
      if (!p1 || p1.length < 6) {
        setResetError("La contraseña debe tener al menos 6 caracteres")
        return
      }
      if (p1 !== p2) {
        setResetError("Las contraseñas no coinciden")
        return
      }

      const insforge = getInsforge()
      const { data: exchangeData, error: exchangeError } = await insforge.auth.exchangeResetPasswordToken({
        email: resetEmail,
        code,
      })

      if (exchangeError) {
        setResetError((exchangeError as any)?.message || "Código inválido")
        return
      }

      const token = (exchangeData as any)?.token as string | undefined
      if (!token) {
        setResetError("No se pudo procesar el restablecimiento")
        return
      }

      const { error: resetErr } = await insforge.auth.resetPassword({
        newPassword: p1,
        otp: token,
      })

      if (resetErr) {
        setResetError((resetErr as any)?.message || "No se pudo restablecer la contraseña")
        return
      }

      setIdentificacion(resetIdentificacion.trim())
      setPassword(p1)
      setResetStep("done")
    } catch (err) {
      console.error("[Reset] Failed to reset password:", err)
      setResetError("No se pudo restablecer la contraseña")
    } finally {
      setResetLoading(false)
    }
  }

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
    <div className="min-h-screen flex animate-in fade-in duration-500">
      {/* Left Side - Image */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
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

      {/* Right Side - Login Form */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 md:px-16 lg:px-24 bg-background">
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
                    <AlertDialogAction
                      onClick={() => {
                        setLoginAlertOpen(false)
                        openResetDialog()
                      }}
                    >
                      Restablecer contraseña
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

            <div className="flex items-center space-x-2 animate-in slide-in-from-bottom-4 duration-500 delay-300">
              <div className="flex w-full items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="remember"
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(checked as boolean)}
                    disabled={isLoading}
                  />
                  <Label
                    htmlFor="remember"
                    className="text-sm text-muted-foreground cursor-pointer select-none"
                  >
                    Mantener sesión iniciada
                  </Label>
                </div>
                <button
                  type="button"
                  onClick={openResetDialog}
                  disabled={isLoading}
                  className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
                >
                  ¿Olvidaste tu contraseña?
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

          <Dialog
            open={resetOpen}
            onOpenChange={(open) => {
              setResetOpen(open)
              if (!open) {
                setResetError(null)
                setResetLoading(false)
              }
            }}
          >
            <DialogContent className="sm:max-w-md" onOpenAutoFocus={(e) => e.preventDefault()}>
              <DialogHeader>
                <DialogTitle>Restablecer contrasena</DialogTitle>
                <DialogDescription>
                  {resetStep === "request" && "Te enviaremos un codigo al correo registrado."}
                  {resetStep === "verify" && `Ingresa el codigo enviado a ${resetMaskedEmail}.`}
                  {resetStep === "done" && "Tu contrasena fue actualizada. Ya puedes iniciar sesion."}
                </DialogDescription>
              </DialogHeader>

              {resetError && (
                <Alert variant="destructive" className="animate-in slide-in-from-top-2 duration-300">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{resetError}</AlertDescription>
                </Alert>
              )}

              {resetStep === "request" && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reset-identificacion">Numero de Identificacion</Label>
                    <Input
                      id="reset-identificacion"
                      placeholder="Numero de Identificacion"
                      value={resetIdentificacion}
                      onChange={(e) => {
                        setResetIdentificacion(e.target.value)
                        setResetError(null)
                      }}
                      disabled={resetLoading}
                    />
                  </div>
                </div>
              )}

              {resetStep === "verify" && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reset-code">Codigo (6 digitos)</Label>
                    <Input
                      id="reset-code"
                      inputMode="numeric"
                      placeholder="123456"
                      value={resetCode}
                      onChange={(e) => {
                        const next = e.target.value.replace(/\D+/g, "").slice(0, 6)
                        setResetCode(next)
                        setResetError(null)
                      }}
                      disabled={resetLoading}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reset-new-password">Nueva contrasena</Label>
                    <div className="relative">
                      <Input
                        id="reset-new-password"
                        type={showResetPassword ? "text" : "password"}
                        placeholder="Nueva contrasena"
                        value={resetNewPassword}
                        onChange={(e) => {
                          setResetNewPassword(e.target.value)
                          setResetError(null)
                        }}
                        disabled={resetLoading}
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                        onClick={() => setShowResetPassword(!showResetPassword)}
                        disabled={resetLoading}
                      >
                        {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reset-confirm-password">Confirmar contrasena</Label>
                    <Input
                      id="reset-confirm-password"
                      type={showResetPassword ? "text" : "password"}
                      placeholder="Confirmar contrasena"
                      value={resetConfirmPassword}
                      onChange={(e) => {
                        setResetConfirmPassword(e.target.value)
                        setResetError(null)
                      }}
                      disabled={resetLoading}
                    />
                  </div>
                </div>
              )}

              <DialogFooter>
                {resetStep === "request" && (
                  <Button onClick={handleSendResetCode} disabled={resetLoading} className="w-full">
                    {resetLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Enviando...
                      </span>
                    ) : (
                      "Enviar codigo"
                    )}
                  </Button>
                )}

                {resetStep === "verify" && (
                  <Button onClick={handleResetPassword} disabled={resetLoading} className="w-full">
                    {resetLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Restableciendo...
                      </span>
                    ) : (
                      "Restablecer contrasena"
                    )}
                  </Button>
                )}

                {resetStep === "done" && (
                  <Button
                    onClick={() => {
                      setResetOpen(false)
                      setResetError(null)
                      setResetLoading(false)
                      setResetStep("request")
                    }}
                    className="w-full"
                  >
                    Volver a iniciar sesion
                  </Button>
                )}
              </DialogFooter>
            </DialogContent>
          </Dialog>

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
