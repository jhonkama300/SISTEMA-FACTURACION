"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { resolveImageUrl } from "@/lib/api-client"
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
  FolderTree,
  Table,
  Eye,
  Settings,
  Database,
  Trash2,
  ShoppingCart,
  Archive,
} from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import Image from "next/image"
import { getBackend, nowISO, deleteAllBucketFiles, uploadToStorage, deleteFromStorage, getStorageObjectKey } from "@/lib/backend"
import { createFullBackup, downloadBlob, type BackupProgress } from "@/lib/backup"
import { isSuperUser } from "@/lib/super-user"
import { defaultFacturaConfig, type FacturaConfig, normalizeFacturaConfig } from "@/lib/factura-config"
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
  loginMediaUrl: string
  loginMediaTipo: "image" | "video"
}

interface InventoryConfig {
  stockBajo: number
  stockMedio: number
}

type FacturaToggleKey =
  | "showLogo"
  | "showVendor"
  | "showPaymentMethod"
  | "showClientPhone"
  | "showTerms"
  | "showFooterContact"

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
  loginMediaUrl: "",
  loginMediaTipo: "image",
}

const BRANDING_BUCKET = "empresa-assets"

const FACTURA_TOGGLE_OPTIONS: Array<{
  key: FacturaToggleKey
  label: string
  description: string
}> = [
  { key: "showLogo", label: "Mostrar logo", description: "Incluye el logo en el encabezado del PDF." },
  { key: "showVendor", label: "Mostrar vendedor", description: "Muestra el nombre del vendedor en datos de factura." },
  { key: "showPaymentMethod", label: "Mostrar método de pago", description: "Incluye el método de pago en la factura." },
  { key: "showClientPhone", label: "Mostrar teléfono del cliente", description: "Agrega el teléfono del cliente en su bloque." },
  { key: "showTerms", label: "Mostrar términos", description: "Imprime el bloque final de términos y condiciones." },
  { key: "showFooterContact", label: "Mostrar contacto en el pie", description: "Incluye email, NIT y teléfono en el pie." },
]

export default function ConfiguracionPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [formData, setFormData] = useState<CompanyData>(initialData)
  const [originalData, setOriginalData] = useState<CompanyData>(initialData)
  const [inventoryConfig, setInventoryConfig] = useState<InventoryConfig>({ stockBajo: 10, stockMedio: 50 })
  const [originalInventoryConfig, setOriginalInventoryConfig] = useState<InventoryConfig>({ stockBajo: 10, stockMedio: 50 })
  const [facturaConfig, setFacturaConfig] = useState<FacturaConfig>(defaultFacturaConfig)
  const [originalFacturaConfig, setOriginalFacturaConfig] = useState<FacturaConfig>(defaultFacturaConfig)
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [globalConfirmSaveOpen, setGlobalConfirmSaveOpen] = useState(false)
  const [globalConfirmResetOpen, setGlobalConfirmResetOpen] = useState(false)
  const [confirmRemoveLogoOpen, setConfirmRemoveLogoOpen] = useState(false)
  const [confirmRemoveLoginMediaOpen, setConfirmRemoveLoginMediaOpen] = useState(false)
  const [confirmImportOpen, setConfirmImportOpen] = useState(false)
  const [importTotalRows, setImportTotalRows] = useState(0)
  const [alertModalOpen, setAlertModalOpen] = useState(false)
  const [alertModalTitle, setAlertModalTitle] = useState("")
  const [alertModalDescription, setAlertModalDescription] = useState("")
  const [alertModalVariant, setAlertModalVariant] = useState<"success" | "destructive" | "info">("info")
  const [alertModalDetails, setAlertModalDetails] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const loginImageInputRef = useRef<HTMLInputElement>(null)
  const loginVideoInputRef = useRef<HTMLInputElement>(null)
  const [uploadingLoginMedia, setUploadingLoginMedia] = useState(false)

  const showAlertModal = useCallback((opts: {
    title: string
    description?: string
    variant?: "success" | "destructive" | "info"
    details?: string[]
  }) => {
    setAlertModalTitle(opts.title)
    setAlertModalDescription(opts.description || "")
    setAlertModalVariant(opts.variant || "info")
    setAlertModalDetails(opts.details || [])
    setAlertModalOpen(true)
  }, [])

  useEffect(() => {
    if (!successMessage) return
    showAlertModal({ title: "Éxito", description: successMessage, variant: "success" })
    setSuccessMessage(null)
  }, [successMessage, showAlertModal])

  useEffect(() => {
    if (!errorMessage) return
    showAlertModal({ title: "Error", description: errorMessage, variant: "destructive" })
    setErrorMessage(null)
  }, [errorMessage, showAlertModal])

  // ─── Tabs & Importacion Masiva State ───────────────────────────────────────
  const [mainTab, setMainTab] = useState("config")
  const [importTab, setImportTab] = useState("clientes")
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importPreview, setImportPreview] = useState<any[]>([])
  const [importPreviewHeaders, setImportPreviewHeaders] = useState<string[]>([])
  const [importLoading, setImportLoading] = useState(false)
  const [importResult, setImportResult] = useState<{ success: number; errors: string[]; sinCambios?: number } | null>(null)
  const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null)
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [importExportLoading, setImportExportLoading] = useState(false)

  // ─── Database Management State ───────────────────────────────────────
  const [dbTables, setDbTables] = useState<{ name: string; count: number }[]>([])
  const [dbLoading, setDbLoading] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [tableToDelete, setTableToDelete] = useState<string>("")
  const [deleting, setDeleting] = useState(false)
  const [dbResult, setDbResult] = useState<{ success: boolean; message: string; deletedCount: number; deletedFiles: number } | null>(null)
  const [backupLoading, setBackupLoading] = useState(false)
  const [backupProgress, setBackupProgress] = useState<BackupProgress | null>(null)
  const [backupResult, setBackupResult] = useState<{ success: boolean; message: string } | null>(null)

  // Load config data function for realtime
  const loadConfigData = useCallback(async () => {
    const backend = getBackend()
    const { data: configData } = await backend.database.from("configuracion").select().limit(1)
    if (configData && configData.length > 0) {
      const data = configData[0] as Record<string, unknown>
      const tipoRaw = (data.login_media_tipo ?? data.login_media_type) as string | undefined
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
        loginMediaUrl: (data.login_media_url as string) || (data.login_media as string) || "",
        loginMediaTipo: tipoRaw === "video" ? "video" : "image",
      }
      const stockBajo = Number(data.stock_bajo ?? data.stockBajo) || 10
      const stockMedio = Number(data.stock_medio ?? data.stockMedio) || 50
      const facturaConfig = normalizeFacturaConfig(data.factura_config)
      return { companyData, inventoryConfig: { stockBajo, stockMedio }, facturaConfig }
    }
    return { companyData: initialData, inventoryConfig: { stockBajo: 10, stockMedio: 50 }, facturaConfig: defaultFacturaConfig }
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
      setFacturaConfig(realtimeData.facturaConfig || defaultFacturaConfig)
      setOriginalFacturaConfig(realtimeData.facturaConfig || defaultFacturaConfig)
    }
  }, [realtimeData])

  // Sync loading state from realtime hook
  useEffect(() => {
    if (!realtimeLoading && loading) {
      setLoading(false)
    }
  }, [realtimeLoading, loading])

  // Load database tables when database tab is active
  useEffect(() => {
    if (mainTab === "database") {
      loadDbTables()
    }
  }, [mainTab])

  const handleInputChange = useCallback((field: keyof CompanyData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setSuccessMessage(null)
    setErrorMessage(null)
  }, [])

  const handleFacturaConfigChange = useCallback(<K extends keyof FacturaConfig>(field: K, value: FacturaConfig[K]) => {
    setFacturaConfig((prev) => ({ ...prev, [field]: value }))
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

  const handleLoginMediaUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>, tipo: "image" | "video") => {
    const file = e.target.files?.[0]
    if (!file) return

    const previousUrl = formData.loginMediaUrl
    const savedUrl = originalData.loginMediaUrl

    const maxBytes = tipo === "image" ? 10 * 1024 * 1024 : 50 * 1024 * 1024
    const expectedPrefix = tipo === "image" ? "image/" : "video/"
    if (!file.type.startsWith(expectedPrefix)) {
      setErrorMessage(tipo === "image" ? "Selecciona un archivo de imagen" : "Selecciona un archivo de video")
      e.target.value = ""
      return
    }
    if (file.size > maxBytes) {
      setErrorMessage(tipo === "image" ? "El archivo es demasiado grande. Máximo 10MB" : "El archivo es demasiado grande. Máximo 50MB")
      e.target.value = ""
      return
    }

    try {
      setUploadingLoginMedia(true)
      setErrorMessage(null)

      const url = await uploadToStorage(file, BRANDING_BUCKET, "login")
      setFormData((prev) => ({ ...prev, loginMediaUrl: url, loginMediaTipo: tipo }))

      // If user is replacing an unsaved upload, cleanup the previous temp object.
      if (previousUrl && previousUrl !== savedUrl) {
        const key = getStorageObjectKey(previousUrl, BRANDING_BUCKET)
        if (key) {
          try {
            await deleteFromStorage(BRANDING_BUCKET, key)
            console.log("[Storage] Deleted previous temp login media:", key)
          } catch (delErr) {
            console.warn("[Storage] Failed to delete previous temp login media:", delErr)
          }
        }
      }

      toast({
        title: "Archivo cargado",
        description: "Guarda cambios para aplicarlo en el login.",
      })
      // Mostrar modal de alerta (además del toast) para mantener consistencia en esta vista.
      showAlertModal({
        title: "Archivo cargado",
        description: "Guarda cambios para aplicarlo en el login.",
        variant: "success",
      })
    } catch (err) {
      console.error("Error uploading login media:", err)
      setErrorMessage("No se pudo subir el archivo. Verifica el bucket en backend.")
      toast({
        title: "Error al subir",
        description: "No se pudo subir el archivo. Verifica el bucket en backend.",
        variant: "destructive",
      })
    } finally {
      setUploadingLoginMedia(false)
      e.target.value = ""
    }
  }, [formData.loginMediaUrl, originalData.loginMediaUrl, toast, showAlertModal])

  const removeLoginMedia = useCallback(async () => {
    const currentUrl = formData.loginMediaUrl
    const savedUrl = originalData.loginMediaUrl

    // If removing an unsaved upload, delete it immediately.
    if (currentUrl && currentUrl !== savedUrl) {
      const key = getStorageObjectKey(currentUrl, BRANDING_BUCKET)
      if (key) {
        try {
          await deleteFromStorage(BRANDING_BUCKET, key)
          console.log("[Storage] Deleted temp login media:", key)
        } catch (delErr) {
          console.warn("[Storage] Failed to delete temp login media:", delErr)
        }
      }
    }

    setFormData((prev) => ({ ...prev, loginMediaUrl: "", loginMediaTipo: "image" }))
    if (loginImageInputRef.current) loginImageInputRef.current.value = ""
    if (loginVideoInputRef.current) loginVideoInputRef.current.value = ""
  }, [formData.loginMediaUrl, originalData.loginMediaUrl])

  const handleSave = useCallback(async () => {
    try {
      setSaving(true)
      setErrorMessage(null)

      const previousLoginMediaUrl = originalData.loginMediaUrl
      const nextLoginMediaUrl = formData.loginMediaUrl

      const backend = getBackend()

      // Update company config - check if row exists
      const { data: existingData } = await backend.database.from("configuracion").select("id").limit(1)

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
        login_media_url: formData.loginMediaUrl,
        login_media_tipo: formData.loginMediaTipo,
        stock_bajo: inventoryConfig.stockBajo,
        stock_medio: inventoryConfig.stockMedio,
        factura_config: facturaConfig,
        updated_at: nowISO(),
      }

      if (existingData && existingData.length > 0) {
        await backend.database.from("configuracion").update(configPayload).eq("id", existingData[0].id as string)
      } else {
        await backend.database.from("configuracion").insert(configPayload)
      }

      setOriginalData(formData)
      setOriginalInventoryConfig(inventoryConfig)
      setOriginalFacturaConfig(facturaConfig)
      setSuccessMessage("Configuración guardada exitosamente")
      setConfirmSaveOpen(false)

      // Cleanup old login media if it was replaced/removed.
      if (previousLoginMediaUrl && previousLoginMediaUrl !== nextLoginMediaUrl) {
        const key = getStorageObjectKey(previousLoginMediaUrl, BRANDING_BUCKET)
        if (key) {
          try {
            await deleteFromStorage(BRANDING_BUCKET, key)
            console.log("[Storage] Deleted replaced login media:", key)
          } catch (delErr) {
            console.warn("[Storage] Failed to delete replaced login media:", delErr)
          }
        }
      }
    } catch (error) {
      console.error("Error saving company data:", error)
      setErrorMessage("Error al guardar la configuración")
    } finally {
      setSaving(false)
    }
  }, [facturaConfig, formData, inventoryConfig, originalData.loginMediaUrl])

  const handleReset = useCallback(() => {
    setFormData(originalData)
    setInventoryConfig(originalInventoryConfig)
    setFacturaConfig(originalFacturaConfig)
    setConfirmResetOpen(false)
    setSuccessMessage(null)
    setErrorMessage(null)
  }, [originalData, originalFacturaConfig, originalInventoryConfig])

  // ─── Importacion Masiva Functions (XLSX) ───────────────────────────────────

  const getTemplateData = (type: string) => {
    const templates: Record<string, { headers: string[]; example: string[] }> = {
      clientes: {
        headers: ["nombre", "negocio", "direccion", "telefono", "nit", "poblacion", "vendedor", "codigo"],
        example: ["Juan Perez", "Mi Negocio SAS", "Calle 123 #45-67", "3001234567", "900123456-7", "Valledupar", "Vendedor 1", "CLI-001"],
      },
      productos: {
        headers: [
          "codigo",
          "nombre",
          "descripcion",
          "categoria",
          "proveedor",
          "stock",
          "precio_compra",
          "precio_venta",
          "precio_venta_opcion1",
          "precio_venta_opcion2",
          "precio_venta_opcion3",
          "precio_venta_opcion4",
          "stock_minimo",
          "porcentaje_comision",
        ],
        example: ["PROD-001", "Producto Ejemplo", "Descripcion del producto", "Categoria 1", "Proveedor SAS", "100", "5000", "8000", "2500", "3500", "3200", "2800", "10", "5"],
      },
      proveedores: {
        headers: ["nombre", "empresa", "nit", "telefono", "email", "direccion", "contacto", "categoria", "codigo"],
        example: ["Pedro Gomez", "Distribuidora ABC SAS", "800123456-1", "3109876543", "pedro@abc.com", "Av Principal #10", "Pedro Gomez", "Alimentos", "PROV-001"],
      },
      categorias: {
        headers: ["nombre", "descripcion", "color"],
        example: ["Bebidas", "Productos liquidos y refrescos", "blue"],
      },
    }
    return templates[type] || templates.clientes
  }

  const downloadTemplate = (type: string) => {
    const template = getTemplateData(type)
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet([
      [`Plantilla de importacion - ${type}`],
      [`Instrucciones: Complete los datos debajo de los encabezados. No modifique los nombres de las columnas.`],
      [],
      template.headers,
    ])
    ws["!cols"] = template.headers.map(() => ({ wch: 20 }))
    XLSX.utils.book_append_sheet(wb, ws, "Plantilla")
    XLSX.writeFile(wb, `plantilla_${type}.xlsx`)
  }

  const downloadExistingData = useCallback(async (tab: string) => {
    setImportExportLoading(true)
    try {
      const backend = getBackend()
      const fetchAll = async (table: string, select = "*") => {
        let all: any[] = []
        let off = 0
        while (true) {
          const { data } = await backend.database.from(table).select(select).range(off, off + 999)
          if (!data || data.length === 0) break
          all = all.concat(data as any[])
          off += 1000
          if (data.length < 1000) break
        }
        return all
      }
      const tableMap: Record<string, string> = {
        clientes: "clientes",
        productos: "productos",
        proveedores: "proveedores",
        categorias: "categorias",
      }
      const table = tableMap[tab] || tab
      const records = await fetchAll(table)
      if (records.length === 0) {
        toast({ title: "Sin datos", description: `No hay ${tab} para exportar` })
        setImportExportLoading(false)
        return
      }
      const template = getTemplateData(tab)
      const wsData: any[][] = [
        [`Plantilla de importacion - ${tab}`],
        ["Instrucciones: Complete los datos debajo de los encabezados. No modifique los nombres de las columnas."],
        [],
        template.headers,
      ]
      const fieldExtractors: Record<string, (r: any) => any[]> = {
        clientes: (r) => [r.nombre || "", r.negocio || "", r.direccion || "", r.telefono || "", r.nit || "", r.poblacion || "", r.vendedor || "", r.codigo || ""],
        productos: (r) => [r.codigo || "", r.nombre || "", r.descripcion || "", r.categoria || "", r.proveedor || "", r.stock ?? 0, r.precio_compra ?? 0, r.precio_venta ?? 0, r.precio_venta_opcion1 ?? "", r.precio_venta_opcion2 ?? "", r.precio_venta_opcion3 ?? "", r.precio_venta_opcion4 ?? "", r.stock_minimo ?? 10, r.porcentaje_comision ?? ""],
        proveedores: (r) => [r.nombre || "", r.empresa || "", r.nit || "", r.telefono || "", r.email || "", r.direccion || "", r.contacto || "", r.categoria || "", r.codigo || ""],
        categorias: (r) => [r.nombre || "", r.descripcion || "", r.color || ""],
      }
      const extract = fieldExtractors[tab]
      for (const r of records) {
        wsData.push(extract(r))
      }
      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.aoa_to_sheet(wsData)
      ws["!cols"] = template.headers.map(() => ({ wch: 20 }))
      const sheetName = tab.charAt(0).toUpperCase() + tab.slice(1)
      XLSX.utils.book_append_sheet(wb, ws, sheetName)
      XLSX.writeFile(wb, `${tab}_existentes.xlsx`)
    } catch (err) {
      console.error(`Error al descargar ${tab}:`, err)
      toast({ title: "Error", description: `No se pudieron descargar los ${tab}`, variant: "destructive" })
    } finally {
      setImportExportLoading(false)
    }
  }, [toast])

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
    setImportTotalRows(parsed.rows.length)
  }

  const handleImportTabChange = (tab: string) => {
    setImportTab(tab)
    setImportFile(null)
    setImportPreview([])
    setImportPreviewHeaders([])
    setImportTotalRows(0)
    setImportResult(null)
    setImportProgress(null)
  }

  const handleImport = async () => {
    if (!importFile) return

    setImportLoading(true)
    setImportResult(null)

    try {
      const backend = getBackend()
      const { rows } = await parseXLSX(importFile)

      if (rows.length === 0) {
        setImportResult({ success: 0, errors: ["El archivo Excel esta vacio o no tiene datos validos"] })
        setImportLoading(false)
        return
      }

      setImportProgress({ current: 0, total: rows.length })

      const errors: string[] = []
      let successCount = 0
      let updateCount = 0
      let sinCambios = 0

      // Pre-cargar vendedores para lookup por nombre (solo clientes)
      let vendedoresMap: Map<string, { id: string; nombre: string }> = new Map()
      let existingClientCount = 0
      if (importTab === "clientes") {
        const [{ data: usuariosData }, { data: clientesCount }] = await Promise.all([
          backend.database.from("usuarios").select(),
          backend.database.from("clientes").select("id"),
        ])
        const vendedoresList = (usuariosData as any[] || [])
          .filter(u => !isSuperUser(u.identificacion) && u.rol === "Vendedor")
        vendedoresList.forEach(v => {
          vendedoresMap.set(v.nombre.toLowerCase().trim(), { id: v.id, nombre: v.nombre })
        })
        existingClientCount = (clientesCount as any[] || []).length
      }

      // Helper: fetch all rows with pagination
      const fetchAll = async (table: string, select = "*") => {
        let all: any[] = []
        let off = 0
        while (true) {
          const { data } = await backend.database.from(table).select(select).range(off, off + 999)
          if (!data || data.length === 0) break
          all = all.concat(data as any[])
          off += 1000
          if (data.length < 1000) break
        }
        return all
      }

      // Pre-cargar categorias (paginado)
      let categoriasMap: Map<string, { id: string; nombre: string }> = new Map()
      if (importTab === "productos" || importTab === "proveedores") {
        const cats = await fetchAll("categorias")
        cats.forEach((c: any) => categoriasMap.set(c.nombre.toLowerCase().trim(), { id: c.id, nombre: c.nombre }))
      }

      // Pre-cargar productos existentes (paginado)
      let dbByCodigoProd = new Map<string, any>()
      let dbByNombreProd = new Map<string, any>()
      if (importTab === "productos") {
        const prods = await fetchAll("productos", "id,codigo,nombre,precio_venta,precio_compra,stock,stock_minimo")
        for (const p of prods) {
          const k = (p.codigo || "").toString().trim(); if (k) dbByCodigoProd.set(k, p)
          const n = (p.nombre || "").toString().trim().toLowerCase(); if (n) dbByNombreProd.set(n, p)
        }
      }

      // Pre-cargar proveedores existentes (paginado)
      let dbByCodigoProv = new Map<string, any>()
      let dbByNombreProv = new Map<string, any>()
      if (importTab === "proveedores") {
        const provs = await fetchAll("proveedores", "id,codigo,nombre")
        for (const p of provs) {
          const k = (p.codigo || "").toString().trim(); if (k) dbByCodigoProv.set(k, p)
          const n = (p.nombre || "").toString().trim().toLowerCase(); if (n) dbByNombreProv.set(n, p)
        }
      }

      // Pre-cargar categorias existentes (paginado)
      let dbByNombreCat = new Map<string, any>()
      if (importTab === "categorias") {
        const cats = await fetchAll("categorias")
        for (const c of cats) {
          const n = (c.nombre || "").toString().trim().toLowerCase(); if (n) dbByNombreCat.set(n, c)
        }
      }

      if (importTab === "clientes") {
        // Traer TODOS los clientes existentes (paginado) para upsert por codigo
        let clientesDB: any[] = []
        let cOffset = 0
        while (true) {
          const { data } = await backend.database.from("clientes").select("id,codigo,nombre,negocio,direccion,telefono,nit,poblacion,vendedor,vendedor_id").range(cOffset, cOffset + 999)
          if (!data || data.length === 0) break
          clientesDB = clientesDB.concat(data as any[])
          cOffset += 1000
          if (data.length < 1000) break
        }
        const dbByCodigo = new Map<string, any>()
        const dbByNombre = new Map<string, any>()
        for (const c of clientesDB) {
          const key = (c.codigo || "").toString().trim()
          if (key) dbByCodigo.set(key, c)
          const nk = (c.nombre || "").toString().trim().toLowerCase()
          if (nk) dbByNombre.set(nk, c)
        }

        const toInsert: any[] = []
        const toUpdate: { id: string; changes: Record<string, string> }[] = []
        const procesados = new Set<string>()

        for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
          const row = rows[rowIdx]
          const rowNum = rowIdx + 1
          const codigo = row.codigo ? row.codigo.toString().trim() : `CLI-${String(clientesDB.length + rowIdx + 1).padStart(3, "0")}`
          if (!codigo) {
            errors.push(`Fila ${rowNum}: El campo 'codigo' es obligatorio`)
            continue
          }
          if (procesados.has(codigo)) {
            errors.push(`Fila ${rowNum}: El código '${codigo}' está repetido en el archivo`)
            continue
          }
          procesados.add(codigo)

          if (!row.nombre || !row.nombre.toString().trim()) {
            errors.push(`Fila ${rowNum}: El campo 'nombre' es obligatorio`)
            continue
          }
          const nombreVendedor = (row.vendedor || "").toString().toLowerCase().trim()
          const vendedorMatch = nombreVendedor ? vendedoresMap.get(nombreVendedor) : undefined

          const nombreVal = row.nombre.toString().trim()
          const negocioVal = (row.negocio || "").toString().trim()
          const direccionVal = (row.direccion || "").toString().trim()
          const telefonoVal = (row.telefono || "").toString().trim()
          const nitVal = row.nit && row.nit.toString().trim() ? row.nit.toString().trim() : ""
          const poblacionVal = (row.poblacion || "").toString().trim()

          // Buscar por codigo primero, luego por nombre
          let existente = dbByCodigo.get(codigo)
          if (!existente) existente = dbByNombre.get(nombreVal.toLowerCase())
          if (existente) {
            const changes: Record<string, string> = {}
            if (negocioVal) changes.negocio = negocioVal
            if (direccionVal) changes.direccion = direccionVal
            if (telefonoVal) changes.telefono = telefonoVal
            if (nitVal) changes.nit = nitVal
            if (poblacionVal) changes.poblacion = poblacionVal
            if (nombreVal) changes.nombre = nombreVal
            if (vendedorMatch?.nombre) changes.vendedor = vendedorMatch.nombre
            if (vendedorMatch?.id) changes.vendedor_id = vendedorMatch.id
            if (Object.keys(changes).length > 0) {
              toUpdate.push({ id: existente.id, changes })
            } else {
              sinCambios++
            }
          } else {
            toInsert.push({
              nombre: nombreVal,
              negocio: negocioVal,
              direccion: direccionVal,
              telefono: telefonoVal,
              nit: nitVal,
              poblacion: poblacionVal,
              vendedor: vendedorMatch?.nombre || "",
              vendedor_id: vendedorMatch?.id || "",
              codigo,
              estado: "activo",
              created_at: nowISO(),
              created_by: user?.email || "Sistema",
            })
          }
        }

        // INSERTs en lotes de 50
        const batchSize = 200
        for (let i = 0; i < toInsert.length; i += batchSize) {
          const batch = toInsert.slice(i, i + batchSize)
          try {
            const { error: insertError } = await backend.database.from("clientes").insert(batch)
            if (insertError) {
              const msg = typeof insertError === "string" ? insertError : (insertError as any)?.message || (insertError as any)?.error || JSON.stringify(insertError)
              errors.push(`Insert lote ${Math.floor(i / batchSize) + 1}: ${msg}`)
            } else {
              successCount += batch.length
            }
          } catch (err: any) {
            errors.push(`Insert lote ${Math.floor(i / batchSize) + 1}: ${err.message || "Error desconocido"}`)
          }
          setImportProgress({ current: Math.min(i + batchSize, toInsert.length), total: rows.length })
        }

        // Updates en paralelo (lotes de 10)
        for (let i = 0; i < toUpdate.length; i += 10) {
          const batch = toUpdate.slice(i, i + 10)
          await Promise.all(batch.map(async (item) => {
            try {
              const { error: updateError } = await backend.database.from("clientes").update(item.changes).eq("id", item.id)
              if (updateError) {
                const msg = typeof updateError === "string" ? updateError : (updateError as any)?.message || JSON.stringify(updateError)
                errors.push(`Error actualizando ${item.id}: ${msg}`)
              } else {
                updateCount++
              }
            } catch (err: any) {
              errors.push(`Error actualizando ${item.id}: ${err.message || "Error desconocido"}`)
            }
          }))
          setImportProgress({ current: i + 10, total: toUpdate.length })
        }
      } else {
        // Productos, proveedores, categorias — upsert por codigo/nombre
        const toInsert2: any[] = []
        const toUpdate2: { id: string; changes: Record<string, any> }[] = []
        const procesados2 = new Set<string>()

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i]
          const rowNum = i + 1

          if (importTab === "productos") {
            const codigo = (row.codigo || "").toString().trim()
            if (!codigo || !row.nombre) { errors.push(`Fila ${rowNum}: codigo y nombre obligatorios`); continue }
            if (procesados2.has(codigo)) { errors.push(`Fila ${rowNum}: codigo '${codigo}' repetido`); continue }
            procesados2.add(codigo)
            const nombreVal = row.nombre.toString().trim()
            let existente = dbByCodigoProd.get(codigo) || dbByNombreProd.get(nombreVal.toLowerCase())
            const catName = (row.categoria || "").toString().toLowerCase().trim()
            const catMatch = catName ? categoriasMap.get(catName) : undefined
            const record = {
              codigo, nombre: nombreVal, descripcion: (row.descripcion || "").toString().trim(),
              categoria: catMatch?.nombre || row.categoria || "", categoria_id: catMatch?.id || "",
              proveedor: (row.proveedor || "").toString().trim(),
              stock: Number(row.stock) || 0, precio_compra: Number(row.precio_compra) || 0,
              precio_venta: Number(row.precio_venta) || 0,
              precio_venta_opcion1: Number(row.precio_venta_opcion1) > 0 ? Number(row.precio_venta_opcion1) : null,
              precio_venta_opcion2: Number(row.precio_venta_opcion2) > 0 ? Number(row.precio_venta_opcion2) : null,
              precio_venta_opcion3: Number(row.precio_venta_opcion3) > 0 ? Number(row.precio_venta_opcion3) : null,
              precio_venta_opcion4: Number(row.precio_venta_opcion4) > 0 ? Number(row.precio_venta_opcion4) : null,
              stock_minimo: Number(row.stock_minimo) || 10,
              porcentaje_comision: (row.porcentaje_comision || "").toString().trim() !== ""
                ? Number(row.porcentaje_comision) || 0
                : undefined,
            }
            if (existente) {
              const changes: any = {}
              for (const k of ["codigo", "nombre", "descripcion", "categoria", "categoria_id", "proveedor", "stock", "precio_compra", "precio_venta", "precio_venta_opcion1", "precio_venta_opcion2", "precio_venta_opcion3", "precio_venta_opcion4", "stock_minimo", "porcentaje_comision"] as const) {
                const hasValue = record[k] !== undefined && record[k] !== null && record[k] !== ""
                if (!hasValue) continue
                const isPriceField = ["stock", "precio_compra", "precio_venta", "precio_venta_opcion1", "precio_venta_opcion2", "precio_venta_opcion3", "precio_venta_opcion4", "stock_minimo", "porcentaje_comision"].includes(k)
                if (isPriceField) {
                  if ((row[k] || "").toString().trim() !== "") changes[k] = record[k]
                } else {
                  if (!existente[k]) changes[k] = record[k]
                }
              }
              if (Object.keys(changes).length > 0) toUpdate2.push({ id: existente.id, changes })
              else sinCambios++
            } else {
              toInsert2.push({ ...record, created_at: nowISO() })
            }

          } else if (importTab === "proveedores") {
            if (!row.nombre) { errors.push(`Fila ${rowNum}: nombre obligatorio`); continue }
            const provCodigo = (row.codigo || `PROV-${String(rowNum).padStart(3, "0")}`).toString().trim()
            if (procesados2.has(provCodigo)) { errors.push(`Fila ${rowNum}: codigo '${provCodigo}' repetido`); continue }
            procesados2.add(provCodigo)
            const nombreVal = row.nombre.toString().trim()
            let existente = dbByCodigoProv.get(provCodigo) || dbByNombreProv.get(nombreVal.toLowerCase())
            const provCatName = (row.categoria || "").toString().toLowerCase().trim()
            const provCatMatch = provCatName ? categoriasMap.get(provCatName) : undefined
            const record = {
              nombre: nombreVal, empresa: (row.empresa || "").toString().trim(),
              nit: (row.nit || "").toString().trim(), telefono: (row.telefono || "").toString().trim(),
              email: (row.email || "").toString().trim(), direccion: (row.direccion || "").toString().trim(),
              contacto: (row.contacto || "").toString().trim(),
              categoria: provCatMatch?.nombre || row.categoria || "",
              categoria_id: provCatMatch?.id || "",
              codigo: provCodigo, estado: "activo",
            }
            if (existente) {
              const changes: any = {}
              for (const k of ["nombre", "empresa", "nit", "telefono", "email", "direccion", "contacto", "categoria", "categoria_id"] as const) {
                if (record[k] !== undefined && record[k] !== null && record[k] !== "" && (row[k] || "").toString().trim() !== "") changes[k] = record[k]
              }
              if (Object.keys(changes).length > 0) toUpdate2.push({ id: existente.id, changes })
              else sinCambios++
            } else {
              toInsert2.push({ ...record, created_at: nowISO() })
            }

          } else if (importTab === "categorias") {
            if (!row.nombre) { errors.push(`Fila ${rowNum}: nombre obligatorio`); continue }
            const catNombre = row.nombre.toString().trim()
            const catNombreLower = catNombre.toLowerCase()
            if (procesados2.has(catNombreLower)) { errors.push(`Fila ${rowNum}: '${catNombre}' repetida`); continue }
            procesados2.add(catNombreLower)
            const existente = dbByNombreCat.get(catNombreLower)
            const record = { nombre: catNombre, descripcion: (row.descripcion || "").toString().trim(), color: (row.color || "blue").toString().trim() }
            if (existente) {
              const changes: any = {}
              if (record.descripcion && (row.descripcion || "").toString().trim() !== "") changes.descripcion = record.descripcion
              if (record.color && record.color !== "blue" && (row.color || "").toString().trim() !== "") changes.color = record.color
              if (Object.keys(changes).length > 0) toUpdate2.push({ id: existente.id, changes })
              else sinCambios++
            } else {
              toInsert2.push({ ...record, created_at: nowISO() })
            }
          }
        }

        // INSERTs batch
        const batchSize = 200
        for (let i = 0; i < toInsert2.length; i += batchSize) {
          const batch = toInsert2.slice(i, i + batchSize)
          try {
            const { error: e } = await backend.database.from(importTab).insert(batch)
            if (e) errors.push(`Insert lote ${Math.floor(i / batchSize) + 1}: ${e.message || JSON.stringify(e)}`)
            else successCount += batch.length
          } catch (err: any) { errors.push(`Insert lote ${Math.floor(i / batchSize) + 1}: ${err.message}`) }
          setImportProgress({ current: Math.min(i + batchSize, toInsert2.length), total: rows.length })
        }

        // Updates en paralelo (lotes de 10)
        for (let i = 0; i < toUpdate2.length; i += 10) {
          const batch = toUpdate2.slice(i, i + 10)
          await Promise.all(batch.map(async (u) => {
            try {
              const { error: e } = await backend.database.from(importTab).update(u.changes).eq("id", u.id)
              if (e) errors.push(`Error actualizando: ${e.message || JSON.stringify(e)}`)
              else updateCount++
            } catch (err: any) { errors.push(`Error actualizando: ${err.message}`) }
          }))
          setImportProgress({ current: i + 10, total: toUpdate2.length })
        }
      }

        setImportResult({ success: successCount, errors, sinCambios })
      setImportFile(null)
      setImportPreview([])
      setImportTotalRows(0)

      if (successCount > 0 || updateCount > 0) {
        showAlertModal({
          title: "Importación completada",
          description: `${successCount} nuevos, ${updateCount} actualizados${errors.length > 0 ? `, ${errors.length} errores` : ""}.`,
          variant: errors.length > 0 ? "info" : "success",
          details: errors.slice(0, 50),
        })
      } else if (errors.length > 0) {
        showAlertModal({
          title: "Importación con errores",
          description: `No se importaron registros. Se encontraron ${errors.length} error(es).`,
          variant: "destructive",
          details: errors.slice(0, 50),
        })
      } else {
        showAlertModal({
          title: "Sin cambios necesarios",
          description: `Los ${sinCambios} registros ya estaban completos. No se realizaron cambios.`,
          variant: "info",
        })
      }
    } catch (err: any) {
      const errMsg = err?.message || err?.toString?.() || "Error desconocido"
      setImportResult({ success: 0, errors: [errMsg] })
      showAlertModal({
        title: "Error en importación",
        description: errMsg,
        variant: "destructive",
        details: [errMsg],
      })
    } finally {
      setImportLoading(false)
      setImportProgress(null)
    }
  }

  // ─── Database Management Functions ───────────────────────────────────

  // Tables that CAN be deleted (excluding usuarios and system tables)
  // Each table maps to its associated storage bucket (if any)
  const DELETABLE_TABLES = [
    { name: "clientes", label: "Clientes", icon: Users, bucket: null as string | null },
    { name: "productos", label: "Productos", icon: Package, bucket: "inventario-fotos" as string | null },
    { name: "proveedores", label: "Proveedores", icon: Truck, bucket: null as string | null },
    { name: "compras", label: "Compras", icon: ShoppingCart, bucket: null as string | null },
    { name: "facturas", label: "Facturas", icon: FileText, bucket: null as string | null },
    { name: "ventas", label: "Ventas", icon: FileSpreadsheet, bucket: null as string | null },
    { name: "entregas", label: "Entregas", icon: Truck, bucket: null as string | null },
    { name: "devoluciones", label: "Devoluciones", icon: RotateCcw, bucket: null as string | null },
    { name: "gastos", label: "Gastos / Deudas", icon: FileText, bucket: "comprobantes-pago" as string | null },
    { name: "configuracion", label: "Configuracion", icon: Settings, bucket: null as string | null },
  ]

  const loadDbTables = useCallback(async () => {
    setDbLoading(true)
    try {
      const backend = getBackend()
      const tables = await Promise.all(
        DELETABLE_TABLES.map(async (t) => {
          try {
            const { data } = await backend.database.from(t.name).select("id")
            return { name: t.name, count: data?.length || 0 }
          } catch (err) {
            // Table doesn't exist or error - show 0
            console.warn(`[DB Management] Table "${t.name}" not found or error:`, err)
            return { name: t.name, count: 0 }
          }
        })
      )
      setDbTables(tables)
    } catch (error) {
      console.error("Error loading tables:", error)
    } finally {
      setDbLoading(false)
    }
  }, [])

  const handleDeleteTable = async () => {
    if (!tableToDelete) return
    setDeleting(true)
    setDbResult(null)
    try {
      const backend = getBackend()
      const tableInfo = DELETABLE_TABLES.find((t) => t.name === tableToDelete)
      const bucket = tableInfo?.bucket

      // Step 1: Count records
      const { data } = await backend.database.from(tableToDelete).select("id")
      const count = data?.length || 0

      // Step 2: Delete files from associated bucket (if any)
      let deletedFiles = 0
      if (bucket) {
        deletedFiles = await deleteAllBucketFiles(bucket)
      }

      // Step 3: Delete all records in the table
      if (count === 0 && deletedFiles === 0) {
        setDbResult({ success: true, message: `La tabla "${tableToDelete}" y su bucket ya estan vacios`, deletedCount: 0, deletedFiles: 0 })
        setDeleteConfirmOpen(false)
        setTableToDelete("")
        setDeleting(false)
        return
      }

      if (count > 0) {
        await backend.database.from(tableToDelete).delete().neq("id", "00000000-0000-0000-0000-000000000000")
      }

      let message = `Se eliminaron ${count} registros de "${tableToDelete}" exitosamente`
      if (deletedFiles > 0) {
        message += ` y ${deletedFiles} archivos del bucket "${bucket}"`
      }

      setDbResult({
        success: true,
        message,
        deletedCount: count,
        deletedFiles,
      })
      setDeleteConfirmOpen(false)
      setTableToDelete("")
      await loadDbTables()

      showAlertModal({
        title: "Eliminación completada",
        description: message,
        variant: "success",
      })
    } catch (error: any) {
      setDbResult({
        success: false,
        message: `Error al eliminar: ${error.message || "Error desconocido"}`,
        deletedCount: 0,
        deletedFiles: 0,
      })
      showAlertModal({
        title: "Error en la eliminación",
        description: `No se pudo completar la operación: ${error.message || "Error desconocido"}`,
        variant: "destructive",
      })
    } finally {
      setDeleting(false)
    }
  }

  const handleFullBackup = async () => {
    if (backupLoading) return
    setBackupLoading(true)
    setBackupResult(null)
    setBackupProgress({ message: "Preparando copia de seguridad...", percent: 0 })
    try {
      const { blob, filename, summary } = await createFullBackup((p) => setBackupProgress(p))
      downloadBlob(blob, filename)

      const totalRows = summary.tables.reduce((acc, t) => acc + t.rows, 0)
      const totalFiles = summary.storage.reduce((acc, s) => acc + s.files, 0)
      const sizeMb = (summary.bytes / (1024 * 1024)).toFixed(2)
      const errorCount =
        summary.tables.filter((t) => t.error).length + summary.storage.filter((s) => s.error).length

      setBackupResult({
        success: errorCount === 0,
        message:
          `Respaldo generado (${sizeMb} MB): ${summary.tables.length} tablas, ${totalRows} registros, ` +
          `${summary.authUsers} usuarios de autenticación y ${totalFiles} archivos.` +
          (errorCount > 0 ? ` ${errorCount} elemento(s) no se pudieron exportar; revisa los archivos .ERROR.txt dentro del ZIP.` : ""),
      })

      showAlertModal({
        title: errorCount === 0 ? "Copia de seguridad generada" : "Copia generada con advertencias",
        description: `Se descargó el archivo ${filename}.`,
        variant: errorCount === 0 ? "success" : "destructive",
      })
    } catch (error: any) {
      const message = error?.message || "No se pudo generar el respaldo."
      setBackupResult({ success: false, message })
      showAlertModal({
        title: "Error al generar el respaldo",
        description: message,
        variant: "destructive",
      })
    } finally {
      setBackupLoading(false)
      setBackupProgress(null)
    }
  }

  const hasChanges = 
    JSON.stringify(formData) !== JSON.stringify(originalData) ||
    JSON.stringify(inventoryConfig) !== JSON.stringify(originalInventoryConfig) ||
    JSON.stringify(facturaConfig) !== JSON.stringify(originalFacturaConfig)

  const renderSettingsActions = () => (
    <div className="flex justify-end gap-2">
      <Button
        variant="outline"
        className="bg-transparent"
        onClick={() => setGlobalConfirmResetOpen(true)}
        disabled={!hasChanges || saving}
      >
        <RotateCcw className="h-4 w-4 mr-2" />
        Restablecer
      </Button>
      <Button
        className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all"
        onClick={() => setGlobalConfirmSaveOpen(true)}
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
  )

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
      <ProtectedRoute>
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
    <ProtectedRoute>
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
          <TabsList className="grid w-full max-w-4xl grid-cols-5 h-11">
            <TabsTrigger value="config" className="gap-2 text-sm">
              <Settings className="h-4 w-4" />
              Configuracion
            </TabsTrigger>
            <TabsTrigger value="invoice" className="gap-2 text-sm">
              <FileText className="h-4 w-4" />
              Factura
            </TabsTrigger>
            <TabsTrigger value="import" className="gap-2 text-sm">
              <FileSpreadsheet className="h-4 w-4" />
              Importacion Masiva
            </TabsTrigger>
            <TabsTrigger value="database" className="gap-2 text-sm">
              <Database className="h-4 w-4" />
              Gestion BD
            </TabsTrigger>
            <TabsTrigger value="backup" className="gap-2 text-sm">
              <Archive className="h-4 w-4" />
              Respaldos
            </TabsTrigger>
          </TabsList>

          {/* ─── TAB: Configuracion ─────────────────────────────────────── */}
          <TabsContent value="config" className="space-y-6">
            {renderSettingsActions()}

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
                        onClick={() => setConfirmRemoveLogoOpen(true)}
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

        {/* Login Media */}
        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Apariencia del Login</CardTitle>
            <CardDescription>Configura la imagen o video que acompaña al formulario de inicio de sesión</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-muted/30">
                {formData.loginMediaTipo === "video" && formData.loginMediaUrl ? (
                  <video
                    src={resolveImageUrl(formData.loginMediaUrl)}
                    className="absolute inset-0 h-full w-full object-cover"
                    muted
                    loop
                    playsInline
                    autoPlay
                    controls
                  />
                ) : (
                  <img
                    src={resolveImageUrl(formData.loginMediaUrl) || "/images/login-bg.jpg"}
                    alt="Media del login"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-transparent pointer-events-none" />
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Media actual</p>
                  <p className="text-xs text-muted-foreground">
                    {formData.loginMediaUrl
                      ? formData.loginMediaTipo === "video"
                        ? "Video configurado"
                        : "Imagen configurada"
                      : "Usando imagen por defecto"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    ref={loginImageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleLoginMediaUpload(e, "image")}
                    disabled={uploadingLoginMedia}
                  />
                  <input
                    ref={loginVideoInputRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => handleLoginMediaUpload(e, "video")}
                    disabled={uploadingLoginMedia}
                  />

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="bg-transparent"
                    onClick={() => loginImageInputRef.current?.click()}
                    disabled={uploadingLoginMedia}
                  >
                    {uploadingLoginMedia ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    Subir imagen
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="bg-transparent"
                    onClick={() => loginVideoInputRef.current?.click()}
                    disabled={uploadingLoginMedia}
                  >
                    {uploadingLoginMedia ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    Subir video
                  </Button>

                  {formData.loginMediaUrl && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setConfirmRemoveLoginMediaOpen(true)}
                      disabled={uploadingLoginMedia}
                      className="gap-2"
                    >
                      <X className="h-4 w-4" />
                      Quitar
                    </Button>
                  )}
                </div>

                <p className="text-xs text-muted-foreground">
                  Imagen: JPG/PNG/SVG (máx 10MB). Video: MP4/WebM (máx 50MB). Recuerda guardar cambios.
                </p>
                <p className="text-xs text-muted-foreground">
                  Bucket requerido: <span className="font-mono">{BRANDING_BUCKET}</span> (público).
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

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
      <TabsContent value="invoice" className="space-y-6">
        {renderSettingsActions()}

        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="border-border shadow-sm lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-xl font-semibold">Diseñador de Factura</CardTitle>
              <CardDescription>Define colores, bloques visibles y textos del PDF para ajustarlo a tu marca.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="factura-primary-color">Color principal</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="factura-primary-color"
                      type="color"
                      value={facturaConfig.primaryColor}
                      onChange={(e) => handleFacturaConfigChange("primaryColor", e.target.value)}
                      className="h-11 w-16 p-1"
                    />
                    <Input
                      value={facturaConfig.primaryColor}
                      onChange={(e) => handleFacturaConfigChange("primaryColor", e.target.value)}
                      placeholder="#1e407d"
                      className="bg-background border-input"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="factura-accent-color">Color de acento</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="factura-accent-color"
                      type="color"
                      value={facturaConfig.accentColor}
                      onChange={(e) => handleFacturaConfigChange("accentColor", e.target.value)}
                      className="h-11 w-16 p-1"
                    />
                    <Input
                      value={facturaConfig.accentColor}
                      onChange={(e) => handleFacturaConfigChange("accentColor", e.target.value)}
                      placeholder="#10b981"
                      className="bg-background border-input"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="factura-header-title">Título del encabezado</Label>
                <Input
                  id="factura-header-title"
                  value={facturaConfig.headerTitle}
                  onChange={(e) => handleFacturaConfigChange("headerTitle", e.target.value)}
                  placeholder="FACTURA DE VENTA"
                  className="bg-background border-input"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="factura-footer-message">Mensaje de cierre</Label>
                <Input
                  id="factura-footer-message"
                  value={facturaConfig.footerMessage}
                  onChange={(e) => handleFacturaConfigChange("footerMessage", e.target.value)}
                  placeholder="Gracias por su confianza y preferencia."
                  className="bg-background border-input"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="factura-legal-notes">Términos y condiciones</Label>
                <Textarea
                  id="factura-legal-notes"
                  value={facturaConfig.legalNotes}
                  onChange={(e) => handleFacturaConfigChange("legalNotes", e.target.value)}
                  placeholder="Escribe una línea por condición..."
                  rows={6}
                  className="bg-background border-input resize-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {FACTURA_TOGGLE_OPTIONS.map((item) => (
                  <div key={item.key} className="flex items-start justify-between gap-4 rounded-xl border border-border bg-muted/20 p-4">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-foreground">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    </div>
                    <Switch
                      checked={facturaConfig[item.key]}
                      onCheckedChange={(checked) => handleFacturaConfigChange(item.key, checked)}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-xl font-semibold">Vista previa</CardTitle>
              <CardDescription>Una referencia rápida del estilo que tendrá la factura.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
                <div className="h-3 w-full" style={{ backgroundColor: facturaConfig.primaryColor }} />
                <div className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2">
                      {facturaConfig.showLogo ? (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500">
                          <Building2 className="h-6 w-6" />
                        </div>
                      ) : null}
                      <div>
                        <p className="text-lg font-bold" style={{ color: facturaConfig.primaryColor }}>
                          {formData.nombre || "Tu empresa"}
                        </p>
                        <p className="text-xs text-slate-500">{formData.nit || "NIT"} · {formData.telefono || "Teléfono"}</p>
                      </div>
                    </div>

                    <div className="rounded-xl px-4 py-3 text-right text-white" style={{ backgroundColor: facturaConfig.primaryColor }}>
                      <p className="text-[10px] font-semibold uppercase tracking-wide">{facturaConfig.headerTitle || "FACTURA DE VENTA"}</p>
                      <p className="mt-1 text-lg font-bold">Nº FAC-001</p>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold text-slate-500">CLIENTE</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">Cliente ejemplo</p>
                      {facturaConfig.showClientPhone ? <p className="text-xs text-slate-500">300 000 0000</p> : null}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold text-slate-500">DATOS DE FACTURA</p>
                      <p className="mt-1 text-xs text-slate-700">Fecha: 16/04/2026</p>
                      {facturaConfig.showVendor ? <p className="text-xs text-slate-700">Vendedor: Equipo comercial</p> : null}
                      {facturaConfig.showPaymentMethod ? <p className="text-xs text-slate-700">Pago: Transferencia</p> : null}
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="grid grid-cols-[1fr_auto] px-3 py-2 text-xs font-semibold text-white" style={{ backgroundColor: facturaConfig.primaryColor }}>
                      <span>Producto</span>
                      <span>Total</span>
                    </div>
                    <div className="grid grid-cols-[1fr_auto] px-3 py-3 text-sm">
                      <span className="text-slate-700">Escoba industrial x 5</span>
                      <span className="font-semibold text-slate-900">$25.000</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl px-4 py-3 text-white" style={{ backgroundColor: facturaConfig.accentColor }}>
                    <span className="text-sm font-semibold">TOTAL</span>
                    <span className="text-lg font-bold">$25.000</span>
                  </div>

                  {facturaConfig.showTerms ? (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: facturaConfig.primaryColor }}>
                        Términos y condiciones
                      </p>
                      <p className="whitespace-pre-line text-xs text-slate-600">
                        {facturaConfig.legalNotes || "Sin términos configurados."}
                      </p>
                    </div>
                  ) : null}

                  <div className="border-t border-slate-200 pt-3 text-center">
                    <p className="text-sm font-semibold" style={{ color: facturaConfig.primaryColor }}>
                      {facturaConfig.footerMessage || "Gracias por su confianza y preferencia."}
                    </p>
                    {facturaConfig.showFooterContact ? (
                      <p className="mt-1 text-xs text-slate-500">
                        {formData.email || "correo@empresa.com"} · {formData.telefono || "Teléfono"} · {formData.nit || "NIT"}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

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
                <Tabs value={importTab} onValueChange={handleImportTabChange}>
                  <TabsList className="grid w-full grid-cols-4 mb-6">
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
                    <TabsTrigger value="categorias" className="gap-2">
                      <FolderTree className="h-4 w-4" />
                      Categorias
                    </TabsTrigger>
                  </TabsList>

                  {["clientes", "productos", "proveedores", "categorias"].map((tab) => (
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
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => downloadTemplate(tab)}
                            className="gap-2"
                          >
                            <Download className="h-4 w-4" />
                            Descargar Plantilla
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => downloadExistingData(tab)}
                            disabled={importExportLoading}
                            className="gap-2"
                          >
                            {importExportLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Download className="h-4 w-4" />
                            )}
                            Descargar Existentes
                          </Button>
                        </div>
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
                              : importResult.sinCambios
                                ? "bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800"
                                : "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800"
                          }`}>
                            <div className="flex items-center gap-2 mb-2">
                              {importResult.success > 0 ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                              ) : importResult.sinCambios ? (
                                <AlertCircle className="h-5 w-5 text-blue-600" />
                              ) : (
                                <X className="h-5 w-5 text-red-600" />
                              )}
                              <span className={`font-semibold ${
                                importResult.success > 0 ? "text-emerald-800 dark:text-emerald-400" : importResult.sinCambios ? "text-blue-800 dark:text-blue-400" : "text-red-800 dark:text-red-400"
                              }`}>
                                {importResult.success > 0
                                  ? `${importResult.success} registros importados`
                                  : importResult.sinCambios
                                    ? `${importResult.sinCambios} registros ya estaban completos`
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
                          onClick={() => setConfirmImportOpen(true)}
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

          {/* ─── TAB: Respaldos ────────────────────────────────────────── */}
          <TabsContent value="backup" className="space-y-6">
            <Card className="border-0 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-3">
                  <Archive className="h-6 w-6" />
                  Copia de seguridad completa
                </CardTitle>
                <CardDescription className="text-emerald-100">
                  Descarga un archivo ZIP con todas las tablas, las cuentas de autenticación y los archivos de Storage.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                <Alert className="bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <AlertDescription className="text-amber-800 dark:text-amber-400 text-sm">
                    <strong>Información sensible:</strong> el respaldo incluye las cuentas de autenticación (con hashes de contraseña) y todos los archivos de Storage. Guárdalo en un lugar seguro y no lo compartas.
                  </AlertDescription>
                </Alert>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wide">
                      <Table className="h-4 w-4" />
                      Tablas
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">16</p>
                    <p className="text-xs text-slate-500">Un JSON por cada tabla</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wide">
                      <Users className="h-4 w-4" />
                      Autenticación
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">auth.users</p>
                    <p className="text-xs text-slate-500">Incluye hashes de contraseña</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wide">
                      <Database className="h-4 w-4" />
                      Storage
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">4</p>
                    <p className="text-xs text-slate-500">Buckets de archivos</p>
                  </div>
                </div>

                {backupResult && (
                  <Alert className={
                    backupResult.success
                      ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800"
                      : "bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800"
                  }>
                    {backupResult.success ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-600" />
                    )}
                    <AlertDescription className={backupResult.success ? "text-emerald-800 dark:text-emerald-400" : "text-red-800 dark:text-red-400"}>
                      {backupResult.message}
                    </AlertDescription>
                  </Alert>
                )}

                {backupLoading && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {backupProgress?.message || "Generando respaldo..."}
                      </span>
                      <span>{backupProgress?.percent ?? 0}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${backupProgress?.percent ?? 0}%` }}
                      />
                    </div>
                  </div>
                )}

                <Button
                  onClick={handleFullBackup}
                  disabled={backupLoading}
                  className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {backupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {backupLoading ? "Generando respaldo..." : "Generar y descargar copia de seguridad"}
                </Button>

                <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                  <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Contenido del ZIP</h4>
                  <ul className="space-y-1 font-mono text-xs text-slate-600 dark:text-slate-400">
                    <li>manifest.json — metadatos, conteos y errores</li>
                    <li>data/&lt;tabla&gt;.json — una tabla por archivo</li>
                    <li>auth/users.json — cuentas de autenticación</li>
                    <li>storage/&lt;bucket&gt;/... — archivos por bucket</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── TAB: Gestion de Base de Datos ────────────────────────── */}
          <TabsContent value="database" className="space-y-6">
            <Card className="border-0 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-red-600 to-red-700 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-3">
                  <Database className="h-6 w-6" />
                  Gestion de Base de Datos
                </CardTitle>
                <CardDescription className="text-red-100">
                  Elimina registros de las tablas de la base de datos. La tabla de usuarios no puede ser eliminada.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                {/* Warning */}
                <Alert className="mb-6 bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <AlertDescription className="text-amber-800 dark:text-amber-400 text-sm">
                    <strong>Advertencia:</strong> Esta accion eliminara permanentemente todos los registros de la tabla seleccionada. Esta accion no se puede deshacer.
                  </AlertDescription>
                </Alert>

                {/* Result Message */}
                {dbResult && (
                  <Alert className={`mb-6 ${
                    dbResult.success
                      ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800"
                      : "bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800"
                  }`}>
                    {dbResult.success ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <X className="h-4 w-4 text-red-600" />
                    )}
                    <AlertDescription className={dbResult.success ? "text-emerald-800 dark:text-emerald-400" : "text-red-800 dark:text-red-400"}>
                      {dbResult.message}
                    </AlertDescription>
                  </Alert>
                )}

                {/* Tables Grid */}
                {dbLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 text-primary animate-spin" />
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {DELETABLE_TABLES.map((table) => {
                      const tableData = dbTables.find((t) => t.name === table.name)
                      const count = tableData?.count || 0
                      const Icon = table.icon
                      const hasBucket = !!table.bucket
                      return (
                        <Card key={table.name} className={`border hover:shadow-md transition-all ${
                          hasBucket
                            ? "border-amber-200 dark:border-amber-800"
                            : "border-slate-200 dark:border-slate-700"
                        }`}>
                          <CardContent className="pt-6">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
                                  <Icon className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                                </div>
                                <div>
                                  <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{table.label}</h4>
                                  <p className="text-xs text-slate-500">{table.name}</p>
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-1">
                                <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                  count === 0
                                    ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                                    : "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400"
                                }`}>
                                  {count} registros
                                </span>
                                {hasBucket && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 flex items-center gap-1">
                                    <Database className="h-3 w-3" />
                                    {table.bucket}
                                  </span>
                                )}
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setTableToDelete(table.name)
                                setDeleteConfirmOpen(true)
                              }}
                              disabled={count === 0}
                              className="w-full gap-2 text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-950/30 dark:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                              {count === 0 ? "Vacia" : "Eliminar todo"}
                            </Button>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                )}

                {/* Protected Tables Info */}
                <div className="mt-8 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
                    <Users className="h-4 w-4 text-blue-600" />
                    Tablas Protegidas
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    La tabla de <strong>usuarios</strong> esta protegida y no puede ser eliminada desde esta interfaz para evitar perdidas accidentales de datos del sistema.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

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

        {/* ─── Preview Modal ─────────────────────────────────────────────── */}
        <AlertDialog open={globalConfirmSaveOpen} onOpenChange={setGlobalConfirmSaveOpen}>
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

        <AlertDialog open={globalConfirmResetOpen} onOpenChange={setGlobalConfirmResetOpen}>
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

        {/* ─── Alerts Modal ─────────────────────────────────────────────── */}
        <AlertDialog open={alertModalOpen} onOpenChange={setAlertModalOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle
                className={
                  alertModalVariant === "destructive"
                    ? "text-red-700 dark:text-red-400"
                    : alertModalVariant === "success"
                      ? "text-emerald-700 dark:text-emerald-400"
                      : ""
                }
              >
                {alertModalTitle}
              </AlertDialogTitle>
              {alertModalDescription && (
                <AlertDialogDescription>
                  {alertModalDescription}
                </AlertDialogDescription>
              )}
            </AlertDialogHeader>

            {alertModalDetails.length > 0 && (
              <div className="mt-2 max-h-56 overflow-y-auto rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                {alertModalDetails.map((line, idx) => (
                  <p key={idx} className="leading-relaxed">{line}</p>
                ))}
              </div>
            )}

            <AlertDialogFooter>
              <AlertDialogAction
                className={
                  alertModalVariant === "destructive"
                    ? "bg-red-600 hover:bg-red-700 text-white"
                    : alertModalVariant === "success"
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : ""
                }
              >
                Aceptar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ─── Confirm Remove Logo ─────────────────────────────────────── */}
        <AlertDialog open={confirmRemoveLogoOpen} onOpenChange={setConfirmRemoveLogoOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                Quitar logo
              </AlertDialogTitle>
              <AlertDialogDescription>
                Se quitará el logo de la empresa. Este cambio no se aplicará hasta que guardes la configuración.
                ¿Deseas continuar?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  removeLogo()
                  setConfirmRemoveLogoOpen(false)
                }}
                className="bg-destructive text-destructive-foreground"
              >
                Quitar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ─── Confirm Remove Login Media ─────────────────────────────── */}
        <AlertDialog open={confirmRemoveLoginMediaOpen} onOpenChange={setConfirmRemoveLoginMediaOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                Quitar media del login
              </AlertDialogTitle>
              <AlertDialogDescription>
                Se quitará la imagen/video del login. Este cambio no se aplicará hasta que guardes la configuración.
                ¿Deseas continuar?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={uploadingLoginMedia}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={async () => {
                  await removeLoginMedia()
                  setConfirmRemoveLoginMediaOpen(false)
                }}
                disabled={uploadingLoginMedia}
                className="bg-destructive text-destructive-foreground"
              >
                Quitar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ─── Confirm Import ─────────────────────────────────────────── */}
        <AlertDialog open={confirmImportOpen} onOpenChange={setConfirmImportOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-purple-700 dark:text-purple-400">
                <Upload className="h-5 w-5" />
                Confirmar importación
              </AlertDialogTitle>
              <AlertDialogDescription>
                Vas a importar registros a <strong>{importTab}</strong>
                {importTotalRows > 0 ? ` (${importTotalRows} fila(s)).` : "."}
                <br /><br />
                Esta acción puede crear datos duplicados y no se puede deshacer fácilmente.
                ¿Deseas continuar?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={importLoading}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={async () => {
                  setConfirmImportOpen(false)
                  await handleImport()
                }}
                disabled={!importFile || importLoading}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                {importLoading ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Importando...</>
                ) : (
                  <>Importar</>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ─── Delete Confirmation Dialog ─────────────────────────────── */}
        <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-red-700 dark:text-red-400">
                <Trash2 className="h-5 w-5" />
                ¿Eliminar todos los registros?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Estas a punto de eliminar <strong>TODOS</strong> los registros de la tabla{" "}
                <span className="font-mono font-bold text-red-600 dark:text-red-400">"{tableToDelete}"</span>.
                {(() => {
                  const tableInfo = DELETABLE_TABLES.find((t) => t.name === tableToDelete)
                  if (tableInfo?.bucket) {
                    return (
                      <>
                        <br /><br />
                        <span className="text-amber-600 dark:text-amber-400">
                          Tambien se eliminaran todos los archivos del bucket{" "}
                          <span className="font-mono">"{tableInfo.bucket}"</span>.
                        </span>
                      </>
                    )
                  }
                  return null
                })()}
                <br /><br />
                Esta accion no se puede deshacer. ¿Deseas continuar?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteTable}
                disabled={deleting}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {deleting ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Eliminando...</>
                ) : (
                  <><Trash2 className="h-4 w-4 mr-2" />Eliminar Todo</>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
