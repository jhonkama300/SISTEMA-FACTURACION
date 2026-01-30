"use client"

import React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Eye, EyeOff } from "lucide-react"

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [identificacion, setIdentificacion] = useState("")
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(false)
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
    <div className="min-h-screen flex animate-in fade-in duration-500">
      {/* Left Side - Image */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <Image
          src="/images/login-bg.jpg"
          alt="Aseo Colombia - Productos de Limpieza"
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-transparent" />
      </div>

      {/* Right Side - Login Form */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 md:px-16 lg:px-24 bg-background">
        <div className="w-full max-w-md mx-auto animate-in slide-in-from-right-4 duration-500">
          {/* Logo */}
          <div className="flex justify-center mb-8">
            <div className="relative w-48 h-20">
              <Image
                src="/images/logo.jpeg"
                alt="Aseo Colombia - Distribuciones y Suministro"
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
                onChange={(e) => setIdentificacion(e.target.value)}
                required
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
                  onChange={(e) => setPassword(e.target.value)}
                  required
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
              <Checkbox
                id="remember"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked as boolean)}
              />
              <Label
                htmlFor="remember"
                className="text-sm text-muted-foreground cursor-pointer select-none"
              >
                Mantener sesión iniciada
              </Label>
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
              Aseo Colombia - Distribuciones y Suministro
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
