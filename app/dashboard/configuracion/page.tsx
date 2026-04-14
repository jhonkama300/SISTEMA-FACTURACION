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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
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
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Users,
  Package,
  Truck,
  Table,
  Eye,
  Settings,
} from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Image from "next/image"
import { getInsforge, nowISO } from "@/lib/insforge"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import * as XLSX from "xlsx"
import { useRealtimeData } from "@/hooks/use-realtime-data"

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
  const { toast } = useToast()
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

  // ─── Tabs & Importacion Masiva State ───────────────────────────────────────
  const [mainTab, setMainTab] = useState("config")
  const [importTab, setImportTab] = useState("clientes")
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importPreview, setImportPreview] = useState<any[]>([])
  const [importPreviewHeaders, setImportPreviewHeaders] = useState<string[]>([])
  const [importLoading, setImportLoading] = useState(false)
  const [importResult, setImportResult] = useState<{ success: number; errors: string[] } | null>(null)
  const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null)
  const [showPreviewModal, setShowPreviewModal] = useState(false)

  // Load config data function for realtime
  const loadConfigData = useCallback(async () => {
    const insforge = getInsforge()
    const { data: configData } = await insforge.database.from("configuracion").select().limit(1)
    if (configData && configData.length > 0) {
      const data = configData[0] as Record<string, unknown>
      const companyData: CompanyData = {
        nombre: (data.nombre as string) || "",
        nit: (data.nit as string) || "",
        direccion: (data.direccion as string) || "",
        telefono: (data.telefono as string) || "",
        email: (data.email as string) || "",
        sitioWeb: (data.sitio_web as string) || "",
        ciudad: (data.ciudad as string) || "",
        pais: (data.pais as string) || "Colombia",
        codigoPostal: (data.codigo_postal as string) || "",
        descripcion: (data.descripcion as string) || "",
        logo: (data.logo as string) || "",
      }
      const stockBajo = Number(data.stock_bajo ?? data.stockBajo) || 10
      const stockMedio = Number(data.stock_medio ?? data.stockMedio) || 50
      return { companyData, inventoryConfig: { stockBajo, stockMedio } }
    }
    return { companyData: initialData, inventoryConfig: { stockBajo: 10, stockMedio: 50 } }
  }, [])

  // Realtime subscription
  const { data: realtimeData, loading: realtimeLoading } = useRealtimeData(loadConfigData, ["configuracion"])

  // Sync realtime data to local state
  useEffect(() => {
    if (realtimeData) {
      setFormData(realtimeData.companyData)
      setOriginalData(realtimeData.companyData)
      setInventoryConfig(realtimeData.inventoryConfig)
      setOriginalInventoryConfig(realtimeData.inventoryConfig)
    }
  }, [realtimeData])

  // Sync loading state from realtime hook
  useEffect(() => {
    if (!realtimeLoading && loading) {
      setLoading(false)
    }
  }, [realtimeLoading, loading])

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

      const insforge = getInsforge()

      // Update company config - check if row exists
      const { data: existingData } = await insforge.database.from("configuracion").select("id").limit(1)

      const configPayload = {
        nombre: formData.nombre,
        nit: formData.nit,
        direccion: formData.direccion,
        telefono: formData.telefono,
        email: formData.email,
        sitio_web: formData.sitioWeb,
        ciudad: formData.ciudad,
        pais: formData.pais,
        codigo_postal: formData.codigoPostal,
        descripcion: formData.descripcion,
        logo: formData.logo,
        stock_bajo: inventoryConfig.stockBajo,
        stock_medio: inventoryConfig.stockMedio,
        updated_at: nowISO(),
      }

      if (existingData && existingData.length > 0) {
        await insforge.database.from("configuracion").update(configPayload).eq("id", existingData[0].id as string)
      } else {
        await insforge.database.from("configuracion").insert(configPayload)
      }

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
  }, [formData, inventoryConfig])

  const handleReset = useCallback(() => {
    setFormData(originalData)
    setInventoryConfig(originalInventoryConfig)
    setConfirmResetOpen(false)
    setSuccessMessage(null)
    setErrorMessage(null)
  }, [originalData, originalInventoryConfig])

  // ─── Importacion Masiva Functions (XLSX) ───────────────────────────────────

  const getTemplateData = (type: string) => {
    const templates: Record<string, { headers: string[]; example: string[] }> = {
      clientes: {
        headers: ["nombre", "negocio", "direccion", "telefono", "nit", "poblacion", "vendedor", "codigo"],
        example: ["Juan Perez", "Mi Negocio SAS", "Calle 123 #45-67", "3001234567", "900123456-7", "Valledupar", "Vendedor 1", "CLI-001"],
      },
      productos: {
        headers: ["codigo", "nombre", "descripcion", "categoria", "proveedor", "stock", "precio_compra", "precio_venta", "stock_minimo"],
        example: ["PROD-001", "Producto Ejemplo", "Descripcion del producto", "Categoria 1", "Proveedor SAS", "100", "5000", "8000", "10"],
      },
      proveedores: {
        headers: ["nombre", "empresa", "nit", "telefono", "email", "direccion", "contacto", "categoria", "codigo"],
        example: ["Pedro Gomez", "Distribuidora ABC SAS", "800123456-1", "3109876543", "pedro@abc.com", "Av Principal #10", "Pedro Gomez", "Alimentos", "PROV-001"],
      },
    }
    return templates[type] || templates.clientes
  }

  const downloadTemplate = (type: string) => {
    const template = getTemplateData(type)
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet([
      [`Plantilla de importacion - ${type}`],
      [`Campos obligatorios: ${type === "clientes" ? "nombre" : type === "productos" ? "codigo, nombre, stock, precio_compra, precio_venta, stock_minimo" : "nombre"}`],
      [],
      template.headers,
      template.example,
    ])
    ws["!cols"] = template.headers.map(() => ({ wch: 20 }))
    XLSX.utils.book_append_sheet(wb, ws, "Plantilla")
    XLSX.writeFile(wb, `plantilla_${type}.xlsx`)
  }

  const parseXLSX = (file: File): Promise<{ headers: string[]; rows: Record<string, string>[] }> => {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: "array" })
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
        const jsonData: string[][] = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "" })

        // Skip comment rows (first 2 rows are title and instructions)
        const dataRows = jsonData.filter((row, idx) => idx >= 3 && row.some((cell) => cell !== ""))
        if (dataRows.length === 0) {
          resolve({ headers: [], rows: [] })
          return
        }

        const headers = dataRows[0].map((h) => String(h).trim().toLowerCase())
        const rows: Record<string, string>[] = []
        for (let i = 1; i < dataRows.length; i++) {
          const row: Record<string, string> = {}
          headers.forEach((h, idx) => {
            row[h] = String(dataRows[i][idx] || "").trim()
          })
          rows.push(row)
        }
        resolve({ headers, rows })
      }
      reader.readAsArrayBuffer(file)
    })
  }

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setImportFile(file)
    setImportResult(null)
    setImportProgress(null)

    const parsed = await parseXLSX(file)
    setImportPreviewHeaders(parsed.headers)
    setImportPreview(parsed.rows.slice(0, 20)) // Preview up to 20 rows
  }

  const handleImport = async () => {
    if (!importFile) return

    setImportLoading(true)
    setImportResult(null)

    try {
      const insforge = getInsforge()
      const { rows } = await parseXLSX(importFile)

      if (rows.length === 0) {
        setImportResult({ success: 0, errors: ["El archivo Excel esta vacio o no tiene datos validos"] })
        setImportLoading(false)
        return
      }

      setImportProgress({ current: 0, total: rows.length })

      const errors: string[] = []
      let successCount = 0

      // Process in batches of 10
      const batchSize = 10
      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize)

        for (const row of batch) {
          try {
            if (importTab === "clientes") {
              if (!row.nombre) {
                errors.push(`Fila ${i + 1}: El campo 'nombre' es obligatorio`)
                continue
              }
              await insforge.database.from("clientes").insert({
                nombre: row.nombre,
                negocio: row.negocio || "",
                direccion: row.direccion || "",
                telefono: row.telefono || "",
                nit: row.nit || "",
                poblacion: row.poblacion || "",
                vendedor: row.vendedor || "",
                codigo: row.codigo || `CLI-${String(successCount + 1).padStart(3, "0")}`,
                estado: "activo",
                created_at: nowISO(),
                created_by: user?.email || "Sistema",
              })
            } else if (importTab === "productos") {
              if (!row.codigo || !row.nombre) {
                errors.push(`Fila ${i + 1}: Los campos 'codigo' y 'nombre' son obligatorios`)
                continue
              }
              await insforge.database.from("productos").insert({
                codigo: row.codigo,
                nombre: row.nombre,
                descripcion: row.descripcion || "",
                categoria: row.categoria || "",
                proveedor: row.proveedor || "",
                stock: Number(row.stock) || 0,
                precio_compra: Number(row.precio_compra) || 0,
                precio_venta: Number(row.precio_venta) || 0,
                stock_minimo: Number(row.stock_minimo) || 10,
                created_at: nowISO(),
              })
            } else if (importTab === "proveedores") {
              if (!row.nombre) {
                errors.push(`Fila ${i + 1}: El campo 'nombre' es obligatorio`)
                continue
              }
              await insforge.database.from("proveedores").insert({
                nombre: row.nombre,
                empresa: row.empresa || "",
                nit: row.nit || "",
                telefono: row.telefono || "",
                email: row.email || "",
                direccion: row.direccion || "",
                contacto: row.contacto || "",
                categoria: row.categoria || "",
                codigo: row.codigo || `PROV-${String(successCount + 1).padStart(3, "0")}`,
                estado: "activo",
                created_at: nowISO(),
              })
            }
            successCount++
          } catch (err: any) {
            errors.push(`Fila ${i + 1}: ${err.message || "Error desconocido"}`)
          }
        }

        setImportProgress({ current: Math.min(i + batchSize, rows.length), total: rows.length })
      }

      setImportResult({ success: successCount, errors })
      setImportFile(null)
      setImportPreview([])

      if (successCount > 0) {
        toast({
          title: "Importacion completada",
          description: `${successCount} registros importados correctamente${errors.length > 0 ? `, ${errors.length} errores` : ""}`,
        })
      }
    } catch (err: any) {
      setImportResult({ success: 0, errors: [`Error general: ${err.message}`] })
    } finally {
      setImportLoading(false)
      setImportProgress(null)
    }
  }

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
              Configuracion
            </h1>
            <p className="text-muted-foreground text-pretty">
              Administra la informacion de tu empresa e importa datos masivamente.
            </p>
          </div>
        </div>

        {/* Main Tabs: Configuracion | Importacion Masiva */}
        <Tabs value={mainTab} onValueChange={setMainTab} className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2 h-11">
            <TabsTrigger value="config" className="gap-2 text-sm">
              <Settings className="h-4 w-4" />
              Configuracion
            </TabsTrigger>
            <TabsTrigger value="import" className="gap-2 text-sm">
              <FileSpreadsheet className="h-4 w-4" />
              Importacion Masiva
            </TabsTrigger>
          </TabsList>

          {/* ─── TAB: Configuracion ─────────────────────────────────────── */}
          <TabsContent value="config" className="space-y-6">
            <div className="flex justify-end gap-2">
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
      </TabsContent>

      {/* ─── TAB: Importacion Masiva ──────────────────────────────────── */}
          <TabsContent value="import" className="space-y-6">
            <Card className="border-0 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-3">
                  <FileSpreadsheet className="h-6 w-6" />
                  Importacion Masiva de Datos
                </CardTitle>
                <CardDescription className="text-purple-100">
                  Carga multiples registros desde un archivo Excel (.xlsx)
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <Tabs value={importTab} onValueChange={setImportTab}>
                  <TabsList className="grid w-full grid-cols-3 mb-6">
                    <TabsTrigger value="clientes" className="gap-2">
                      <Users className="h-4 w-4" />
                      Clientes
                    </TabsTrigger>
                    <TabsTrigger value="productos" className="gap-2">
                      <Package className="h-4 w-4" />
                      Productos
                    </TabsTrigger>
                    <TabsTrigger value="proveedores" className="gap-2">
                      <Truck className="h-4 w-4" />
                      Proveedores
                    </TabsTrigger>
                  </TabsList>

                  {["clientes", "productos", "proveedores"].map((tab) => (
                    <TabsContent key={tab} value={tab} className="space-y-6">
                      {/* Download Template */}
                      <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                        <div>
                          <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <Download className="h-4 w-4 text-blue-600" />
                            Plantilla Excel
                          </h4>
                          <p className="text-sm text-slate-500 mt-1">
                            Descarga la plantilla con el formato correcto para importar {tab}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => downloadTemplate(tab)}
                          className="gap-2"
                        >
                          <Download className="h-4 w-4" />
                          Descargar Plantilla
                        </Button>
                      </div>

                      {/* Upload File */}
                      <div className="space-y-4">
                        <div className="p-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg">
                          <input
                            type="file"
                            accept=".xlsx,.xls"
                            onChange={handleImportFileChange}
                            className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100"
                          />
                          {importFile && (
                            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                              Archivo: <span className="font-medium">{importFile.name}</span> ({importPreview.length} registros)
                            </p>
                          )}
                        </div>

                        {/* Preview Button */}
                        {importPreview.length > 0 && (
                          <Button
                            variant="outline"
                            onClick={() => setShowPreviewModal(true)}
                            className="w-full gap-2"
                          >
                            <Eye className="h-4 w-4" />
                            Ver Vista Previa ({importPreview.length} registros)
                          </Button>
                        )}

                        {/* Progress */}
                        {importProgress && (
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-slate-600 dark:text-slate-400">Progreso...</span>
                              <span className="font-medium">{importProgress.current} / {importProgress.total}</span>
                            </div>
                            <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-purple-600 transition-all duration-300"
                                style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Result */}
                        {importResult && (
                          <div className={`p-4 rounded-lg border ${
                            importResult.success > 0
                              ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800"
                              : "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800"
                          }`}>
                            <div className="flex items-center gap-2 mb-2">
                              {importResult.success > 0 ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                              ) : (
                                <X className="h-5 w-5 text-red-600" />
                              )}
                              <span className={`font-semibold ${
                                importResult.success > 0 ? "text-emerald-800 dark:text-emerald-400" : "text-red-800 dark:text-red-400"
                              }`}>
                                {importResult.success > 0
                                  ? `${importResult.success} registros importados`
                                  : "Error en la importacion"}
                              </span>
                            </div>
                            {importResult.errors.length > 0 && (
                              <div className="mt-2 max-h-32 overflow-y-auto">
                                {importResult.errors.slice(0, 10).map((err, i) => (
                                  <p key={i} className="text-xs text-red-600 dark:text-red-400">{err}</p>
                                ))}
                                {importResult.errors.length > 10 && (
                                  <p className="text-xs text-red-500">... y {importResult.errors.length - 10} errores mas</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Import Button */}
                        <Button
                          onClick={handleImport}
                          disabled={!importFile || importLoading}
                          className="w-full gap-2 bg-purple-600 hover:bg-purple-700 text-white"
                        >
                          {importLoading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Importando...
                            </>
                          ) : (
                            <>
                              <Upload className="h-4 w-4" />
                              Importar {tab.charAt(0).toUpperCase() + tab.slice(1)}
                            </>
                          )}
                        </Button>
                      </div>
                    </TabsContent>
                  ))}
                </Tabs>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* ─── Preview Modal ─────────────────────────────────────────────── */}
        <Dialog open={showPreviewModal} onOpenChange={setShowPreviewModal}>
          <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5 text-purple-600" />
                Vista Previa - {importTab.charAt(0).toUpperCase() + importTab.slice(1)}
              </DialogTitle>
              <DialogDescription>
                {importPreview.length} registros encontrados en el archivo
              </DialogDescription>
            </DialogHeader>

            <div className="flex-1 overflow-auto min-h-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-slate-600 dark:text-slate-400 w-10">#</th>
                      {importPreviewHeaders.map((key) => (
                        <th key={key} className="px-3 py-2 text-left font-medium text-slate-600 dark:text-slate-400 capitalize whitespace-nowrap">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {importPreview.map((row, idx) => (
                      <tr key={idx} className="border-t border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-3 py-2 text-slate-400 text-xs">{idx + 1}</td>
                        {importPreviewHeaders.map((key) => (
                          <td key={key} className="px-3 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap max-w-[200px] truncate">
                            {row[key] || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowPreviewModal(false)}>Cerrar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  )
}
