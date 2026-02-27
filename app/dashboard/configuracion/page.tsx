"use client"

import { ProtectedRoute } from "@/components/protected-route"
import React, { useState, useRef, useCallback, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
  Building2, 
  Mail, 
  Phone, 
  MapPin, 
  FileText, 
  Globe, 
  Upload, 
  X,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  AlertTriangle // Import AlertTriangle
} from "lucide-react"
import Image from "next/image"
import { doc, getDoc, setDoc } from "firebase/firestore"
import { db, getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"

interface CompanyData {
  nombre: string
  nit: string
  direccion: string
  telefono: string
  email: string
  sitioWeb: string
  ciudad: string
  pais: string
  codigoPostal: string
  descripcion: string
  logo: string
}

interface InventoryConfig {
  stockBajo: number
  stockMedio: number
}

const initialData: CompanyData = {
  nombre: "",
  nit: "",
  direccion: "",
  telefono: "",
  email: "",
  sitioWeb: "",
  ciudad: "",
  pais: "Colombia",
  codigoPostal: "",
  descripcion: "",
  logo: "",
}

export default function ConfiguracionPage() {
  const { user } = useAuth()
  const [formData, setFormData] = useState<CompanyData>(initialData)
  const [originalData, setOriginalData] = useState<CompanyData>(initialData)
  const [inventoryConfig, setInventoryConfig] = useState<InventoryConfig>({ stockBajo: 10, stockMedio: 50 })
  const [originalInventoryConfig, setOriginalInventoryConfig] = useState<InventoryConfig>({ stockBajo: 10, stockMedio: 50 })
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)

  // Load company data from Firestore
  useEffect(() => {
    const loadCompanyData = async () => {
      try {
        setLoading(true)
        if (!db) {
          setErrorMessage("Error de conexión con la base de datos")
          setLoading(false)
          return
        }
        const docRef = doc(getDb(), "configuracion", "empresa")
        const docSnap = await getDoc(docRef)
        
        if (docSnap.exists()) {
          const data = docSnap.data() as CompanyData
          setFormData(data)
          setOriginalData(data)
        }

        // Load inventory configuration
        const inventoryDocRef = doc(getDb(), "configuracion", "inventario")
        const inventoryDocSnap = await getDoc(inventoryDocRef)
        
        if (inventoryDocSnap.exists()) {
          const invData = inventoryDocSnap.data() as InventoryConfig
          setInventoryConfig(invData)
          setOriginalInventoryConfig(invData)
        }
      } catch (error) {
        console.error("Error loading company data:", error)
        setErrorMessage("Error al cargar la configuración de la empresa")
      } finally {
        setLoading(false)
      }
    }
    
    loadCompanyData()
  }, [])

  const handleInputChange = useCallback((field: keyof CompanyData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setSuccessMessage(null)
    setErrorMessage(null)
  }, [])

  const handleLogoUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validate file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        setErrorMessage("El archivo es demasiado grande. Máximo 2MB")
        return
      }
      
      const reader = new FileReader()
      reader.onloadend = () => {
        setFormData((prev) => ({ ...prev, logo: reader.result as string }))
        setSuccessMessage(null)
        setErrorMessage(null)
      }
      reader.readAsDataURL(file)
    }
  }, [])

  const removeLogo = useCallback(() => {
    setFormData((prev) => ({ ...prev, logo: "" }))
    if (logoInputRef.current) {
      logoInputRef.current.value = ""
    }
  }, [])

  const handleSave = useCallback(async () => {
    try {
      setSaving(true)
      setErrorMessage(null)
      
      if (!db) {
        setErrorMessage("Error de conexión con la base de datos")
        setSaving(false)
        return
      }
      
      const docRef = doc(getDb(), "configuracion", "empresa")
      await setDoc(docRef, {
        ...formData,
        updatedAt: new Date().toISOString(),
        updatedBy: user?.id || "unknown"
      })

      // Save inventory configuration
      const inventoryDocRef = doc(getDb(), "configuracion", "inventario")
      await setDoc(inventoryDocRef, {
        ...inventoryConfig,
        updatedAt: new Date().toISOString(),
        updatedBy: user?.id || "unknown"
      })
      
      setOriginalData(formData)
      setOriginalInventoryConfig(inventoryConfig)
      setSuccessMessage("Configuración guardada exitosamente")
      setConfirmSaveOpen(false)
    } catch (error) {
      console.error("Error saving company data:", error)
      setErrorMessage("Error al guardar la configuración")
    } finally {
      setSaving(false)
    }
  }, [formData, inventoryConfig, user?.id])

  const handleReset = useCallback(() => {
    setFormData(originalData)
    setInventoryConfig(originalInventoryConfig)
    setConfirmResetOpen(false)
    setSuccessMessage(null)
    setErrorMessage(null)
  }, [originalData, originalInventoryConfig])

  const hasChanges = 
    JSON.stringify(formData) !== JSON.stringify(originalData) ||
    JSON.stringify(inventoryConfig) !== JSON.stringify(originalInventoryConfig)

  const StatCard = ({ icon: Icon, title, value }: {
    icon: React.ElementType
    title: string
    value: string
  }) => (
    <Card className="bg-card border-border shadow-sm hover:shadow-md transition-all duration-300">
      <CardContent className="pt-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-primary/10">
            <Icon className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-lg font-semibold text-foreground truncate">{value || "-"}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={["Administrador"]}>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-10 w-10 text-primary animate-spin" />
            <p className="text-muted-foreground">Cargando configuración...</p>
          </div>
        </div>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute requiredRole="Administrador">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1 text-balance">
              Configuración de Empresa
            </h1>
            <p className="text-muted-foreground text-pretty">
              Administra la información y configuración de tu empresa.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="bg-transparent"
              onClick={() => setConfirmResetOpen(true)}
              disabled={!hasChanges || saving}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Restablecer
            </Button>
            <Button
              className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all"
              onClick={() => setConfirmSaveOpen(true)}
              disabled={!hasChanges || saving}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Guardar Cambios
            </Button>
          </div>
        </div>

        {/* Success/Error Messages */}
        {successMessage && (
          <Alert className="bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>{successMessage}</AlertDescription>
          </Alert>
        )}
        
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {/* Quick Stats */}
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={Building2} title="Empresa" value={formData.nombre?.split(" ")[0] || ""} />
          <StatCard icon={FileText} title="NIT" value={formData.nit} />
          <StatCard icon={MapPin} title="Ciudad" value={formData.ciudad} />
          <StatCard icon={Phone} title="Teléfono" value={formData.telefono} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Logo Section */}
          <Card className="border-border shadow-sm lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-xl font-semibold">Logo de la Empresa</CardTitle>
              <CardDescription>Sube el logo de tu empresa</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center gap-4 p-6 border-2 border-dashed border-border rounded-xl bg-muted/30">
                <div className="relative w-48 h-48 bg-background rounded-lg overflow-hidden border-4 border-background shadow-lg">
                  {formData.logo ? (
                    <>
                      {formData.logo.startsWith('data:') ? (
                        <img
                          src={formData.logo}
                          alt="Logo de la empresa"
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <Image
                          src={formData.logo}
                          alt="Logo de la empresa"
                          fill
                          className="object-contain p-2"
                        />
                      )}
                      <button
                        type="button"
                        onClick={removeLogo}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-destructive text-destructive-foreground shadow-md hover:bg-destructive/90 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Building2 className="h-16 w-16 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                    id="logo-upload"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="bg-transparent"
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    {formData.logo ? "Cambiar logo" : "Subir logo"}
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    JPG, PNG o SVG. Máx 2MB
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Company Information */}
          <Card className="border-border shadow-sm lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-xl font-semibold">Información de la Empresa</CardTitle>
              <CardDescription>Datos básicos de la empresa</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="nombre" className="flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    Nombre de la Empresa
                  </Label>
                  <Input
                    id="nombre"
                    value={formData.nombre}
                    onChange={(e) => handleInputChange("nombre", e.target.value)}
                    placeholder="Nombre completo"
                    className="bg-background border-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nit" className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    NIT
                  </Label>
                  <Input
                    id="nit"
                    value={formData.nit}
                    onChange={(e) => handleInputChange("nit", e.target.value)}
                    placeholder="000.000.000-0"
                    className="bg-background border-input"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="direccion" className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Dirección
                </Label>
                <Input
                  id="direccion"
                  value={formData.direccion}
                  onChange={(e) => handleInputChange("direccion", e.target.value)}
                  placeholder="Calle, número, etc."
                  className="bg-background border-input"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="ciudad">Ciudad</Label>
                  <Input
                    id="ciudad"
                    value={formData.ciudad}
                    onChange={(e) => handleInputChange("ciudad", e.target.value)}
                    placeholder="Ciudad"
                    className="bg-background border-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pais">País</Label>
                  <Input
                    id="pais"
                    value={formData.pais}
                    onChange={(e) => handleInputChange("pais", e.target.value)}
                    placeholder="País"
                    className="bg-background border-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="codigoPostal">Código Postal</Label>
                  <Input
                    id="codigoPostal"
                    value={formData.codigoPostal}
                    onChange={(e) => handleInputChange("codigoPostal", e.target.value)}
                    placeholder="000000"
                    className="bg-background border-input"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="descripcion">Descripción</Label>
                <Textarea
                  id="descripcion"
                  value={formData.descripcion}
                  onChange={(e) => handleInputChange("descripcion", e.target.value)}
                  placeholder="Breve descripción de la empresa"
                  rows={3}
                  className="bg-background border-input resize-none"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Contact Information */}
        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Información de Contacto</CardTitle>
            <CardDescription>Datos de contacto y comunicación</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="telefono" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Teléfono
                </Label>
                <Input
                  id="telefono"
                  value={formData.telefono}
                  onChange={(e) => handleInputChange("telefono", e.target.value)}
                  placeholder="+57 1 234 5678"
                  className="bg-background border-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  placeholder="contacto@empresa.com"
                  className="bg-background border-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sitioWeb" className="flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Sitio Web
                </Label>
                <Input
                  id="sitioWeb"
                  value={formData.sitioWeb}
                  onChange={(e) => handleInputChange("sitioWeb", e.target.value)}
                  placeholder="www.empresa.com"
                  className="bg-background border-input"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Inventory Configuration */}
        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Configuración de Inventario</CardTitle>
            <CardDescription>Establece los niveles de stock para alertas</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="stockBajo" className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Stock Bajo (unidades)
                </Label>
                <Input
                  id="stockBajo"
                  type="number"
                  value={inventoryConfig.stockBajo}
                  onChange={(e) => setInventoryConfig(prev => ({ ...prev, stockBajo: Number.parseInt(e.target.value) || 0 }))}
                  placeholder="10"
                  min="0"
                  className="bg-background border-input"
                />
                <p className="text-xs text-muted-foreground">
                  Productos con stock igual o menor a este valor mostrarán alerta de stock bajo
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="stockMedio" className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Stock Medio (unidades)
                </Label>
                <Input
                  id="stockMedio"
                  type="number"
                  value={inventoryConfig.stockMedio}
                  onChange={(e) => setInventoryConfig(prev => ({ ...prev, stockMedio: Number.parseInt(e.target.value) || 0 }))}
                  placeholder="50"
                  min="0"
                  className="bg-background border-input"
                />
                <p className="text-xs text-muted-foreground">
                  Nivel recomendado de stock para operación normal
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Save Confirmation Dialog */}
        <AlertDialog open={confirmSaveOpen} onOpenChange={setConfirmSaveOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar Cambios</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de que deseas guardar los cambios en la configuración de la empresa?
                Esta información se actualizará en todo el sistema.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleSave} 
                className="bg-primary text-primary-foreground"
                disabled={saving}
              >
                {saving ? "Guardando..." : "Guardar Cambios"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Reset Confirmation Dialog */}
        <AlertDialog open={confirmResetOpen} onOpenChange={setConfirmResetOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Restablecer Configuración</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de que deseas restablecer toda la configuración a los valores guardados?
                Todos los cambios no guardados se perderán.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleReset} className="bg-destructive text-destructive-foreground">
                Restablecer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
