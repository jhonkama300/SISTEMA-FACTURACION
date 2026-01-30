"use client"

import React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Eye, EyeOff } from "lucide-react"

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    
    // Simular autenticación
    await new Promise(resolve => setTimeout(resolve, 800))
    
    // Redirigir al dashboard
    router.push("/dashboard")
  }

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden bg-primary p-4">
      {/* Formas decorativas del fondo */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -left-20 -top-20 w-96 h-96 bg-accent/30 rounded-full blur-3xl" />
        <div className="absolute -right-40 top-40 w-[500px] h-[500px] bg-primary-foreground/10 rounded-full blur-3xl" />
        <div className="absolute left-1/4 -bottom-40 w-[600px] h-[600px] bg-accent/20 rounded-full blur-3xl" />
        <div className="absolute right-1/3 top-20 w-64 h-64 bg-primary-foreground/5 rounded-3xl rotate-45 blur-2xl" />
        <div className="absolute left-1/2 bottom-1/4 w-80 h-80 bg-accent/15 rounded-3xl -rotate-12 blur-3xl" />
      </div>

      {/* Contenedor del formulario */}
      <div className="relative w-full max-w-md">
        {/* Tarjeta blanca con el formulario */}
        <div className="bg-card rounded-2xl shadow-2xl p-8 md:p-10">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">Iniciar Sesión</h1>
            <p className="text-muted-foreground text-sm">
              ¿Nuevo en la plataforma? <span className="text-primary font-medium cursor-pointer hover:underline">Regístrate gratis</span>
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="username" className="text-foreground font-medium">
                Nombre de Usuario
              </Label>
              <Input
                id="username"
                type="text"
                placeholder="Ingresa tu nombre de usuario"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="h-12 bg-muted/50 border-border focus:border-primary focus:ring-primary"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-foreground font-medium">
                Contraseña
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Ingresa tu contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-12 pr-12 bg-muted/50 border-border focus:border-primary focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                className="text-sm text-primary hover:underline font-medium"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-base shadow-lg hover:shadow-xl transition-all"
            >
              {isLoading ? "Iniciando sesión..." : "Iniciar Sesión"}
            </Button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">o</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full h-12 border-2 border-border hover:bg-muted/50 font-semibold text-foreground bg-transparent"
            >
              Iniciar sesión con otro método
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
