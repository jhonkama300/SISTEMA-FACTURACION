"use client"

import { notif } from "@/lib/notifications"
import { ProtectedRoute } from "@/components/protected-route"
import { useState, useCallback, useEffect, useMemo, useRef } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getBackend, generateId, nowISO, getNextConsecutivo, selectAll } from "@/lib/backend"
import { isSuperUser } from "@/lib/super-user"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import jsPDF from "jspdf"
import JSZip from "jszip"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import {
  FileText,
  Search,
  TrendingUp,
  DollarSign,
  Package,
  MapPin,
  Ban,
  User,
  Calendar,
  Hash,
  ShoppingCart,
  Loader2,
  AlertTriangle,
  Building2,
  Printer,
  Download,
  FolderDown,
  Eye,
  Truck,
  Pencil,
  ArrowLeftRight,
  RotateCcw,
  CreditCard,
  CheckCircle2,
  Trash2,
  Plus,
  ChevronsUpDown,
  X,
} from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { defaultFacturaConfig, hexToRgb, normalizeFacturaConfig } from "@/lib/factura-config"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command"

interface ProductoFactura {
  nombre?: string
  descripcion?: string
  codigo?: string
  referencia?: string
  cantidad: number
  precioUnitario?: number
  precio?: number
  vrVenta?: number
  descuentoPorcentaje?: number
  descuentoBruto?: number
  subtotal?: number
  total?: number
}

interface Factura {
  id: string
  ventaId?: string
  noFactura: string
  fecha: string
  nombreCliente: string
  razonSocial: string
  poblacion: string
  direccion?: string
  vrFactura: number
  total: number
  vendedor: string
  noAfectaInventario?: boolean
  anulada?: boolean
  motivoAnulacion?: string
  fechaAnulacion?: any
  anuladaPor?: string
  clienteId?: string
  telefono?: string
  distribuidorId?: string
  productos?: ProductoFactura[]
  descuentoGlobal?: number
  subtotal?: number
  descuentoTotal?: number
  iva?: number
  ivaAplicable?: boolean
  condicionPago?: string
  metodoPago?: string
  devolucionEstado?: string
  devolucionId?: string
  vrDevolucion?: number
  totalDevuelto?: number
  notaCreditoAplicada?: boolean
  fechaNotaCredito?: any
  createdAt?: any
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value)

export default function FacturacionPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const router = useRouter()
  const autoOpenRef = useRef<string | null>(searchParams.get("preview"))

  const [facturas, setFacturas] = useState<Factura[]>([])
  const [searchText, setSearchText] = useState("")
  const [filterVendedor, setFilterVendedor] = useState("todos")
  const [filterEstado, setFilterEstado] = useState("todos")
  const [filterMetodoPago, setFilterMetodoPago] = useState("todos")
  const [filterCondicion, setFilterCondicion] = useState("todos")
  const [filterDesde, setFilterDesde] = useState("")
  const [filterHasta, setFilterHasta] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const PAGE_SIZE = 20

  // Detail dialog
  const [selectedFactura, setSelectedFactura] = useState<Factura | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  // Anulación dialog
  const [anulacionOpen, setAnulacionOpen] = useState(false)
  const [facturaToAnular, setFacturaToAnular] = useState<Factura | null>(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState("")
  const [anulando, setAnulando] = useState(false)

  // Factura PDF dialog
  const [facturaOpen, setFacturaOpen] = useState(false)
  const [selectedFacturaDescarga, setSelectedFacturaDescarga] = useState<Factura | null>(null)
  const [descargandoPdf, setDescargandoPdf] = useState(false)
  const [cargandoVistaPrevia, setCargandoVistaPrevia] = useState(false)
  const [facturaPreviewUrl, setFacturaPreviewUrl] = useState("")
  const [companyData, setCompanyData] = useState<any>(null)

  // Asignar distribuidor dialog
  const [asignarDistribuidorOpen, setAsignarDistribuidorOpen] = useState(false)
  const [facturaParaEntrega, setFacturaParaEntrega] = useState<Factura | null>(null)
  const [distribuidores, setDistribuidores] = useState<{ id: string; nombre: string }[]>([])
  const [distribuidorSeleccionado, setDistribuidorSeleccionado] = useState("")
  const [creandoEntrega, setCreandoEntrega] = useState(false)
  const [ventasConEntrega, setVentasConEntrega] = useState<Set<string>>(new Set())

  // Edit factura dialog
  const [editOpen, setEditOpen] = useState(false)
  const [facturaToEdit, setFacturaToEdit] = useState<Factura | null>(null)
  const [editFormData, setEditFormData] = useState<Partial<Factura>>({})
  const [editando, setEditando] = useState(false)
  const [productosInventario, setProductosInventario] = useState<any[]>([])
  const [editPickerOpen, setEditPickerOpen] = useState(false)
  const [editProductSearch, setEditProductSearch] = useState("")
  const [editClienteSearch, setEditClienteSearch] = useState("")
  const [editClienteOpen, setEditClienteOpen] = useState(false)
  const [editClientesIniciales, setEditClientesIniciales] = useState<any[]>([])
  const [editClientesBusqueda, setEditClientesBusqueda] = useState<any[]>([])
  const editClienteSearchRef = useRef<any>(null)
  const [vendedoresLista, setVendedoresLista] = useState<string[]>([])
  const [editDescGlobalPct, setEditDescGlobalPct] = useState(0)
  
  // Confirmation dialogs
  const [showEditConfirm, setShowEditConfirm] = useState(false)
  const [showEntregaConfirm, setShowEntregaConfirm] = useState(false)

  // Devolucion dialog
  const [devolucionOpen, setDevolucionOpen] = useState(false)
  const [facturaParaDevolucion, setFacturaParaDevolucion] = useState<Factura | null>(null)
  const [devolucionProductos, setDevolucionProductos] = useState<{ productoIdx: number; nombre: string; codigo: string; cantidadOriginal: number; cantidadDevuelta: number; motivo: string }[]>([])
  const [devolucionMotivoGeneral, setDevolucionMotivoGeneral] = useState("")
  const [creandoDevolucion, setCreandoDevolucion] = useState(false)

  // Descarga masiva dialog
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkDesde, setBulkDesde] = useState("")
  const [bulkHasta, setBulkHasta] = useState("")
  const [bulkDescargando, setBulkDescargando] = useState(false)
  const [bulkProgreso, setBulkProgreso] = useState(0)

  // Nota de Credito PDF dialog
  const [notaCreditoOpen, setNotaCreditoOpen] = useState(false)
  const [facturaParaNC, setFacturaParaNC] = useState<Factura | null>(null)
  const [descargandoNC, setDescargandoNC] = useState(false)

  // Devolucion data for detail dialog
  const [detalleDevProductos, setDetalleDevProductos] = useState<{ nombre: string; codigo: string; cantidadDevuelta: number; subtotal: number }[]>([])

  const loadFacturasData = useCallback(async () => {
    const facturasData = await selectAll("facturas", {
      columns:
        "id,venta_id,no_factura,fecha,nombre_cliente,razon_social,poblacion,direccion,vr_factura,total,vendedor,no_afecta_inventario,anulada,motivo_anulacion,fecha_anulacion,anulada_por,cliente_id,telefono,distribuidor_id,descuento_global,subtotal,descuento_total,iva,iva_aplicable,condicion_pago,metodo_pago,devolucion_estado,devolucion_id,vr_devolucion,total_devuelto,nota_credito_aplicada,fecha_nota_credito,created_at",
    })
    const mappedFacturas = (facturasData || []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      ventaId: (row.venta_id as string) || "",
      noFactura: (row.no_factura as string) || "",
      fecha: (row.fecha as string) || "",
      nombreCliente: (row.nombre_cliente as string) || "",
      razonSocial: (row.razon_social as string) || "",
      poblacion: (row.poblacion as string) || "",
      direccion: (row.direccion as string) || "",
      vrFactura: Number(row.vr_factura || 0),
      total: Number(row.total || 0),
      vendedor: (row.vendedor as string) || "",
      noAfectaInventario: Boolean(row.no_afecta_inventario || false),
      anulada: Boolean(row.anulada || false),
      motivoAnulacion: (row.motivo_anulacion as string) || "",
      fechaAnulacion: row.fecha_anulacion || null,
      anuladaPor: (row.anulada_por as string) || "",
      clienteId: (row.cliente_id as string) || "",
      telefono: (row.telefono as string) || "",
      distribuidorId: (row.distribuidor_id as string) || "",
      productos: [] as any[],
      descuentoGlobal: Number(row.descuento_global || 0),
      subtotal: Number(row.subtotal || 0),
      descuentoTotal: Number(row.descuento_total || 0),
      iva: Number(row.iva || 0),
      ivaAplicable: Boolean(row.iva_aplicable || false),
      condicionPago: (row.condicion_pago as string) || "Contado",
      metodoPago: (row.metodo_pago as string) || "Efectivo",
      devolucionEstado: (row.devolucion_estado as string) || "Ninguna",
      devolucionId: (row.devolucion_id as string) || null,
      vrDevolucion: Number(row.vr_devolucion || 0),
      totalDevuelto: Number(row.total_devuelto || 0),
      notaCreditoAplicada: Boolean(row.nota_credito_aplicada || false),
      fechaNotaCredito: row.fecha_nota_credito || null,
      createdAt: row.created_at || null,
    })) as unknown as Factura[]

    const sortedFacturas = mappedFacturas.sort((a, b) => {
      const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return bDate - aDate
    })

    const entregasData = await selectAll("entregas", { columns: "venta_id" })
    const ids = new Set<string>()
    ;(entregasData || []).forEach((row: Record<string, unknown>) => {
      const v = row.venta_id as string
      if (v) ids.add(v)
    })

    return { facturas: sortedFacturas, ventasConEntrega: ids }
  }, [])

  const fetchFacturaProductos = useCallback(async (factura: Factura): Promise<Factura> => {
    if (factura.productos && factura.productos.length > 0) return factura
    try {
      const backend = getBackend()
      const { data } = await backend.database
        .from("facturas")
        .select("productos")
        .eq("id", factura.id)
        .limit(1)
      const productos = ((data as any[])?.[0]?.productos as ProductoFactura[]) || []
      return { ...factura, productos }
    } catch (err) {
      console.warn("[Facturacion] No se pudieron cargar los productos de la factura:", err)
      return factura
    }
  }, [])

  const { data: realtimeData, loading, refetch } = useRealtimeData(loadFacturasData, ["facturas", "entregas"])

  useEffect(() => {
    if (realtimeData) {
      setFacturas(realtimeData.facturas)
      setVentasConEntrega(realtimeData.ventasConEntrega)
    }
  }, [realtimeData])

  // Auto-open preview when navigated from a notification link (?preview=FAC-XXXX)
  useEffect(() => {
    const noFactura = autoOpenRef.current
    if (!noFactura || !facturas.length) return
    const target = facturas.find(
      (f) => f.noFactura === noFactura || f.noFactura === decodeURIComponent(noFactura)
    )
    if (!target) return
    autoOpenRef.current = null // only open once
    handleOpenFactura(target)
    // Remove query param from URL without reloading
    router.replace("/dashboard/facturacion", { scroll: false })
  }, [facturas])

  useEffect(() => {
    if (facturaOpen) return
    if (!facturaPreviewUrl) return

    URL.revokeObjectURL(facturaPreviewUrl)
    setFacturaPreviewUrl("")
  }, [facturaOpen, facturaPreviewUrl])

  // Load productos and usuarios once
  useEffect(() => {
    const backend = getBackend()
    ;(async () => {
      try {
        const [productosData, usuariosResp] = await Promise.all([
          selectAll("productos", { columns: "id,codigo,nombre,precio_venta,precio_unitario,stock,stock_minimo,codigo_barras" }),
          backend.database.from("usuarios").select("id,identificacion,nombre,rol"),
        ])
        setProductosInventario(productosData as any[])
        const usuariosData = (usuariosResp as any)?.data || usuariosResp
        if (Array.isArray(usuariosData)) {
          const vendedores: string[] = []
          usuariosData.forEach((u: any) => {
            if (isSuperUser(u.identificacion)) return
            if (u.rol === "Vendedor" && u.nombre && !vendedores.includes(u.nombre)) vendedores.push(u.nombre)
          })
          setVendedoresLista(vendedores)
        }
      } catch (err) {
        console.error("[Facturacion] Error cargando productos/usuarios:", err)
      }
    })()
  }, [])

  // Load initial 50 clientes for the edit popover
  useEffect(() => {
    const backend = getBackend()
    const isVendedor = user?.rol === "Vendedor"
    let query = backend.database
      .from("clientes")
      .select("id,codigo,poblacion,nombre,negocio,direccion,telefono,nit,vendedor,vendedor_id")
      .order("created_at", { ascending: false })
      .limit(50)
    if (isVendedor && user?.id) query = query.eq("vendedor_id", user.id) as any
    query.then(({ data }) => {
      if (data) setEditClientesIniciales(data as any[])
    })
  }, [user?.id, user?.rol])

  // Debounced server-side search for edit popover
  useEffect(() => {
    if (!editClienteSearch.trim()) { setEditClientesBusqueda([]); return }
    if (editClienteSearchRef.current) clearTimeout(editClienteSearchRef.current)
    editClienteSearchRef.current = setTimeout(async () => {
      const backend = getBackend()
      const search = editClienteSearch.trim()
      const isVendedor = user?.rol === "Vendedor"
      let query = backend.database
        .from("clientes")
        .select("id,codigo,poblacion,nombre,negocio,direccion,telefono,nit,vendedor,vendedor_id")
        .or(`nombre.ilike.%${search}%,codigo.ilike.%${search}%,negocio.ilike.%${search}%,nit.ilike.%${search}%`)
        .limit(50)
      if (isVendedor && user?.id) query = query.eq("vendedor_id", user.id)
      const { data } = await query
      const mapped = (data as any[] || [])
        .filter((d: any) => !isVendedor || !user?.id || d.vendedor_id === user.id)
        .map(d => ({
          id: d.id,
          codigo: d.codigo || "",
          poblacion: d.poblacion || "",
          nombre: d.nombre || "",
          negocio: d.negocio || "",
          direccion: d.direccion || "",
          telefono: d.telefono || "",
          nit: d.nit || "",
          vendedor: d.vendedor || "",
          vendedor_id: d.vendedor_id || "",
        }))
      setEditClientesBusqueda(mapped)
    }, 300)
  }, [editClienteSearch, user?.id, user?.rol])

  const facturasActivas = facturas.filter((f) => !f.anulada)
  const facturasAnuladas = facturas.filter((f) => f.anulada)
  const totalFacturado = facturasActivas.reduce((s, f) => s + (f.vrFactura || f.total || 0), 0)
  const facturasConAfecto = facturasActivas.filter((f) => !f.noAfectaInventario).length

  const vendedoresUnicos = Array.from(new Set(facturas.map((f) => f.vendedor).filter((v): v is string => !!v))).sort()
  const metodosPagoUnicos = Array.from(new Set(facturas.map((f) => f.metodoPago).filter((v): v is string => !!v))).sort()
  const condicionesUnicas = Array.from(new Set(facturas.map((f) => f.condicionPago).filter((v): v is string => !!v))).sort()

  const filtradas = facturas.filter((f) => {
    if (searchText) {
      const s = searchText.toLowerCase()
      const matchSearch =
        f.nombreCliente.toLowerCase().includes(s) ||
        f.razonSocial.toLowerCase().includes(s) ||
        f.noFactura.toLowerCase().includes(s) ||
        f.vendedor.toLowerCase().includes(s) ||
        (f.poblacion || "").toLowerCase().includes(s)
      if (!matchSearch) return false
    }
    if (filterVendedor !== "todos" && f.vendedor !== filterVendedor) return false
    if (filterMetodoPago !== "todos" && f.metodoPago !== filterMetodoPago) return false
    if (filterCondicion !== "todos" && f.condicionPago !== filterCondicion) return false
    if (filterEstado === "activas" && f.anulada) return false
    if (filterEstado === "anuladas" && !f.anulada) return false
    if (filterEstado === "afecta" && (f.anulada || f.noAfectaInventario)) return false
    if (filterEstado === "fuera" && (f.anulada || !f.noAfectaInventario)) return false
    if (filterDesde) {
      const fechaF = new Date(f.fecha)
      const [y, m, d] = filterDesde.split("-").map(Number)
      const desde = new Date(y, m - 1, d)
      if (fechaF < desde) return false
    }
    if (filterHasta) {
      const fechaF = new Date(f.fecha)
      const [y, m, d] = filterHasta.split("-").map(Number)
      const hasta = new Date(y, m - 1, d, 23, 59, 59)
      if (fechaF > hasta) return false
    }
    return true
  })

  const totalPages = Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE))
  const paginatedFacturas = filtradas.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [searchText, filterVendedor, filterEstado, filterMetodoPago, filterCondicion, filterDesde, filterHasta])

  const handleOpenDetail = async (factura: Factura) => {
    setSelectedFactura(factura)
    setDetailOpen(true)
    try {
      const backend = getBackend()
      const fullFactura = await fetchFacturaProductos(factura)
      setSelectedFactura((prev) => (prev && prev.id === factura.id ? fullFactura : prev))
      const { data } = await backend.database.from("configuracion").select().limit(1)
      if (data && data.length > 0) setCompanyData(data[0])
      // Fetch devolucion data for this factura
      const { data: devData } = await backend.database
        .from("devoluciones")
        .select("productos")
        .eq("factura_id", factura.id)
      const merged: { nombre: string; codigo: string; cantidadDevuelta: number; subtotal: number }[] = []
      if (devData) {
        for (const dev of devData as any[]) {
          const prods = (dev.productos || []).filter((p: any) => (p.cantidadDevuelta || 0) > 0)
          for (const p of prods) {
            const existing = merged.find((m) => m.codigo === (p.codigo || "") && m.nombre === (p.nombre || ""))
            if (existing) {
              existing.cantidadDevuelta += Number(p.cantidadDevuelta || 0)
              existing.subtotal += Number(p.subtotal || 0)
            } else {
              merged.push({
                nombre: p.nombre || "",
                codigo: p.codigo || "",
                cantidadDevuelta: Number(p.cantidadDevuelta || 0),
                subtotal: Number(p.subtotal || 0),
              })
            }
          }
        }
      }
      setDetalleDevProductos(merged)
    } catch (error) {
      console.error("Error loading company data:", error)
      setDetalleDevProductos([])
    }
  }

  const handleOpenEdit = async (factura: Factura) => {
    setFacturaToEdit(factura)
    setEditFormData({
      nombreCliente: factura.nombreCliente,
      razonSocial: factura.razonSocial,
      poblacion: factura.poblacion,
      direccion: factura.direccion,
      telefono: factura.telefono,
      vendedor: factura.vendedor,
      productos: factura.productos && factura.productos.length > 0 ? factura.productos : [],
      descuentoGlobal: factura.descuentoGlobal,
      ivaAplicable: factura.ivaAplicable,
      metodoPago: factura.metodoPago,
      condicionPago: factura.condicionPago,
    } as any)
    // Inicializar % del descuento global si ya existe un valor en $
    const bruto = (factura.productos as any[] || []).reduce((s: number, p: any) => {
      return s + (p.cantidad || 0) * (p.precioUnitario || p.precio || p.vrVenta || 0)
    }, 0)
    const globalMonto = factura.descuentoGlobal || 0
    setEditDescGlobalPct(bruto > 0 && globalMonto > 0 ? Math.round((globalMonto / bruto) * 100 * 100) / 100 : 0)
    setEditOpen(true)

    // Si la factura en memoria no trae productos, re-fetch directo para garantizar
    // que la lista se muestre aunque el snapshot del realtime esté incompleto.
    if (!factura.productos || factura.productos.length === 0) {
      try {
        const backend = getBackend()
        const { data } = await backend.database
          .from("facturas")
          .select("id,no_factura,productos,nombre_cliente,razon_social,poblacion,direccion,telefono,vendedor,descuento_global,iva_aplicable,metodo_pago,condicion_pago,subtotal,descuento_total,iva,vr_factura,total,no_afecta_inventario,cliente_id,venta_id,anulada")
          .eq("id", factura.id)
          .limit(1)
        if (data && data.length > 0) {
          const fresh = data[0] as Record<string, unknown>
          const freshProductos = (fresh.productos as Record<string, unknown>[]) || []
          if (freshProductos.length > 0) {
            const mappedProductos: ProductoFactura[] = freshProductos.map((p: any) => ({
              codigo: p.codigo || p.referencia || "",
              referencia: p.referencia || p.codigo || "",
              nombre: p.nombre || p.descripcion || "",
              descripcion: p.descripcion || p.nombre || "",
              cantidad: Number(p.cantidad || 0),
              precioUnitario: Number(p.precioUnitario || p.precio || p.vrVenta || 0),
              precio: Number(p.precio || 0),
              vrVenta: Number(p.vrVenta || p.precioUnitario || 0),
              descuentoPorcentaje: Number(p.descuentoPorcentaje || 0),
              descuentoBruto: Number(p.descuentoBruto || 0),
              subtotal: Number(p.subtotal || 0),
              total: Number(p.total || 0),
            }))
            setFacturaToEdit((prev) => prev && prev.id === factura.id ? { ...prev, productos: mappedProductos as any } : prev)
            setEditFormData((prev) => ({ ...prev, productos: mappedProductos as any }))
          }
        }
      } catch (err) {
        console.warn("[Edit Factura] No se pudo re-fetch la factura:", err)
      }
    }
  }

  const handleEditAddProducto = (prod: any) => {
    const precioUnitario = prod.precio_venta || prod.precioVenta || prod.precio || 0
    const newProd = {
      codigo: prod.codigo || "",
      referencia: prod.codigo || "",
      nombre: prod.nombre || "",
      descripcion: prod.nombre || "",
      cantidad: 1,
      precioUnitario,
      vrVenta: precioUnitario,
      descuentoPorcentaje: 0,
      descuentoBruto: 0,
      subtotal: precioUnitario,
      total: precioUnitario,
    }
    setEditFormData(prev => ({ ...prev, productos: [...((prev.productos as any[]) || []), newProd] }))
    setEditPickerOpen(false)
    setEditProductSearch("")
  }

  const handleEditRemoveProducto = (idx: number) => {
    setEditFormData(prev => {
      const up = [...((prev.productos as any[]) || [])]
      up.splice(idx, 1)
      return { ...prev, productos: up }
    })
  }

  const handleEditUpdateProducto = (idx: number, field: string, value: any) => {
    setEditFormData(prev => {
      const up = [...((prev.productos as any[]) || [])]
      const p = { ...up[idx], [field]: value }

      const qty = field === "cantidad" ? value : (p.cantidad || 0)
      const price = field === "precioUnitario" ? value : (p.precioUnitario || p.precio || p.vrVenta || 0)
      const bruto = qty * price

      if (field === "precioUnitario") p.vrVenta = value

      if (field === "descuentoPorcentaje") {
        const pct = Math.max(0, Math.min(100, value))
        p.descuentoPorcentaje = pct
        p.descuentoBruto = Math.round(bruto * pct / 100)
      } else if (field === "descuentoBruto") {
        const monto = Math.max(0, value)
        p.descuentoBruto = monto
        p.descuentoPorcentaje = bruto > 0 ? Math.round((monto / bruto) * 100 * 100) / 100 : 0
      } else if (field === "cantidad" || field === "precioUnitario") {
        const pct = p.descuentoPorcentaje || 0
        p.descuentoBruto = Math.round(bruto * pct / 100)
      }

      const desc = p.descuentoBruto || 0
      p.subtotal = bruto - desc
      p.total = bruto - desc

      up[idx] = p
      return { ...prev, productos: up }
    })
  }

  const handleOpenAnulacion = async (factura: Factura) => {
    const fullFactura = await fetchFacturaProductos(factura)
    setFacturaToAnular(fullFactura)
    setMotivoAnulacion("")
    setAnulacionOpen(true)
  }

  const handleEditFactura = () => {
    if (!facturaToEdit || !editFormData.nombreCliente) return
    setShowEditConfirm(true)
  }

  const confirmEditFactura = async () => {
    if (!facturaToEdit || !editFormData.nombreCliente) return
    setEditando(true)
    try {
      const backend = getBackend()

      // ─── 1. Calculate new totals from products ─────────────────────────
      const nuevosProductos = editFormData.productos || []
      let nuevoSubtotal = 0
      let nuevoDescuentoTotal = 0

      nuevosProductos.forEach((p: any) => {
        const cantidad = p.cantidad || 0
        const precio = p.precioUnitario || p.precio || p.vrVenta || 0
        const descPorcentaje = p.descuentoPorcentaje || 0
        const lineTotal = cantidad * precio
        const descuento = lineTotal * (descPorcentaje / 100)
        nuevoSubtotal += lineTotal
        nuevoDescuentoTotal += descuento
      })

      const subtotalAfterDiscount = nuevoSubtotal - nuevoDescuentoTotal
      const nuevoIva = editFormData.ivaAplicable ? subtotalAfterDiscount * 0.19 : 0
      const nuevoDescuentoGlobal = editFormData.descuentoGlobal || 0
      const nuevoTotal = subtotalAfterDiscount - nuevoDescuentoGlobal + nuevoIva

      // ─── 2. Inventory adjustment logic ─────────────────────────────────
      // Only adjust inventory if the invoice affects inventory
      if (!facturaToEdit.noAfectaInventario) {
        const productosOriginales = facturaToEdit.productos || []

        // Build a map of original quantities by product code/id
        const originalQtyMap: Record<string, number> = {}
        productosOriginales.forEach((p: any) => {
          const key = p.codigo || p.nombre || p.id
          if (key) originalQtyMap[key] = p.cantidad || 0
        })

        // Build a map of new quantities
        const newQtyMap: Record<string, number> = {}
        nuevosProductos.forEach((p: any) => {
          const key = p.codigo || p.nombre || p.id
          if (key) newQtyMap[key] = p.cantidad || 0
        })

        // Find all unique product keys
        const allKeys = new Set([...Object.keys(originalQtyMap), ...Object.keys(newQtyMap)])

        for (const key of allKeys) {
          const originalQty = originalQtyMap[key] || 0
          const newQty = newQtyMap[key] || 0
          const diff = newQty - originalQty // positive = more, negative = less

          if (diff === 0) continue // No change

          // Find the product in inventory by codigo or nombre
          const { data: productoData } = await backend.database
            .from("productos")
            .select("id,stock,codigo,nombre,stock_minimo")
            .or(`codigo.eq.${key},nombre.eq.${key}`)
            .limit(1)

          if (productoData && productoData.length > 0) {
            const producto = productoData[0] as any
            const currentStock = Number(producto.stock) || 0

            if (diff < 0) {
              // Quantity was REDUCED in invoice → RETURN stock to inventory
              // e.g., was 30, now 25 → return 5 to inventory
              const returnQty = Math.abs(diff)
              const newStock = currentStock + returnQty

              await backend.database.from("productos").update({
                stock: newStock,
                updated_at: nowISO(),
              }).eq("id", producto.id)

              console.log(`[Edit Factura] Stock returned: ${producto.nombre} +${returnQty} (was ${currentStock}, now ${newStock})`)
            } else if (diff > 0) {
              // Quantity was INCREASED in invoice → DEDUCT stock from inventory
              // e.g., was 25, now 30 → deduct 5 from inventory
              const deductQty = diff
              const newStock = currentStock - deductQty

              if (newStock < 0) {
                console.warn(`[Edit Factura] WARNING: Insufficient stock for ${producto.nombre}. Current: ${currentStock}, requested: ${deductQty}`)
              }

              await backend.database.from("productos").update({
                stock: newStock,
                updated_at: nowISO(),
              }).eq("id", producto.id)

              console.log(`[Edit Factura] Stock deducted: ${producto.nombre} -${deductQty} (was ${currentStock}, now ${newStock})`)
              const minimo = producto.stock_minimo ?? 10
              if (newStock <= minimo) {
                void notif.stockBajo(producto.nombre, newStock)
              }
            }
          } else {
            console.warn(`[Edit Factura] Product not found in inventory: ${key}`)
          }
        }
      }

      // ─── 3. Update factura in database ─────────────────────────────────
      await backend.database.from("facturas").update({
        nombre_cliente: editFormData.nombreCliente,
        razon_social: editFormData.razonSocial || "",
        poblacion: editFormData.poblacion || "",
        direccion: editFormData.direccion || "",
        telefono: editFormData.telefono || "",
        vendedor: editFormData.vendedor || "",
        metodo_pago: (editFormData as any).metodoPago || "",
        condicion_pago: (editFormData as any).condicionPago || "",
        productos: nuevosProductos,
        descuento_global: nuevoDescuentoGlobal,
        iva_aplicable: editFormData.ivaAplicable || false,
        subtotal: nuevoSubtotal,
        descuento_total: nuevoDescuentoTotal,
        iva: nuevoIva,
        vr_factura: nuevoTotal,
        total: nuevoTotal,
        updated_at: nowISO(),
      }).eq("id", facturaToEdit.id)

      // ─── 4. Update delivery products if exists ─────────────────────────
      if (facturaToEdit.ventaId) {
        const { data: entregasExistentes } = await backend.database
          .from("entregas")
          .select("id")
          .eq("venta_id", facturaToEdit.ventaId)
        if (entregasExistentes && entregasExistentes.length > 0) {
          const deliveryProductos = nuevosProductos.map((p: any) => ({
            nombre: p.nombre || p.descripcion || "",
            codigo: p.codigo || p.referencia || "",
            cantidad: p.cantidad || 1,
            precioUnitario: p.vrVenta || p.precio || p.precioUnitario || 0,
            subtotal: p.total || 0,
          }))
          for (const entrega of entregasExistentes) {
            await backend.database.from("entregas").update({
              productos: deliveryProductos,
              total: nuevoTotal,
              updated_at: nowISO(),
            }).eq("id", entrega.id)
          }
        }
      }

      // ─── 5. Update local state ─────────────────────────────────────────
      const facturaActualizada = {
        ...facturaToEdit,
        nombreCliente: editFormData.nombreCliente || facturaToEdit.nombreCliente,
        razonSocial: editFormData.razonSocial || facturaToEdit.razonSocial,
        poblacion: editFormData.poblacion || facturaToEdit.poblacion,
        direccion: editFormData.direccion || facturaToEdit.direccion,
        telefono: editFormData.telefono || facturaToEdit.telefono,
        vendedor: editFormData.vendedor || facturaToEdit.vendedor,
        metodoPago: (editFormData as any).metodoPago || facturaToEdit.metodoPago,
        condicionPago: (editFormData as any).condicionPago || facturaToEdit.condicionPago,
        productos: nuevosProductos,
        descuentoGlobal: nuevoDescuentoGlobal,
        ivaAplicable: editFormData.ivaAplicable !== undefined ? editFormData.ivaAplicable : facturaToEdit.ivaAplicable,
        subtotal: nuevoSubtotal,
        descuentoTotal: nuevoDescuentoTotal,
        iva: nuevoIva,
        vrFactura: nuevoTotal,
        total: nuevoTotal,
      }

      setFacturas((prev) =>
        prev.map((f) =>
          f.id === facturaToEdit.id ? { ...f, ...facturaActualizada } : f
        )
      )

      if (selectedFacturaDescarga?.id === facturaToEdit.id) {
        setSelectedFacturaDescarga(facturaActualizada as any)
        if (facturaOpen) {
          setFacturaPreviewUrl("")
          setCargandoVistaPrevia(true)
          handleDescargarFacturaPDF("preview", facturaActualizada as any, companyData)
        }
      }

      toast({
        title: "Factura actualizada",
        description: `La factura ${facturaToEdit.noFactura} fue actualizada correctamente.${!facturaToEdit.noAfectaInventario ? " Inventario ajustado automaticamente." : ""}`,
      })

      setShowEditConfirm(false)
      setEditOpen(false)
      setFacturaToEdit(null)
      setEditFormData({})
      refetch()
    } catch (error) {
      console.error("Error actualizando factura:", error)
      toast({ title: "Error", description: "No se pudo actualizar la factura", variant: "destructive" })
    } finally {
      setEditando(false)
    }
  }

  const handleOpenFactura = async (factura: Factura) => {
    const fullFactura = await fetchFacturaProductos(factura)
    setSelectedFacturaDescarga(fullFactura)
    setFacturaOpen(true)
    setFacturaPreviewUrl("")
    setCargandoVistaPrevia(true)
    try {
      const backend = getBackend()
      const { data } = await backend.database.from("configuracion").select().limit(1)
      const configData = data && data.length > 0 ? data[0] : companyData
      if (data && data.length > 0) setCompanyData(data[0])
      await handleDescargarFacturaPDF("preview", fullFactura, configData)
    } catch (error) {
      console.error("Error loading company data:", error)
      setCargandoVistaPrevia(false)
    }
  }

  const handleAnular = async () => {
    if (!facturaToAnular) return
    if (!motivoAnulacion.trim()) {
      toast({ title: "Campo requerido", description: "Debes ingresar el motivo de la anulación", variant: "destructive" })
      return
    }
    setAnulando(true)
    try {
      const backend = getBackend()

      // ─── 1. Restaurar inventario si la factura lo afectaba ────────────────
      if (!facturaToAnular.noAfectaInventario && facturaToAnular.productos) {
        for (const producto of facturaToAnular.productos) {
          const codigo = producto.codigo || producto.referencia || ""
          const nombre = producto.nombre || producto.descripcion || ""
          if (!codigo && !nombre) continue

          const cantidadDevolver = Number(producto.cantidad || 0)
          if (!Number.isFinite(cantidadDevolver) || cantidadDevolver <= 0) continue

          // Buscar por codigo primero (mas estable), luego por nombre.
          let prodData: any[] | null = null

          if (codigo) {
            const { data } = await backend.database
              .from("productos")
              .select("id,stock,codigo,nombre")
              .eq("codigo", codigo)
              .limit(1)
            prodData = (data as any[]) || null
          }

          if ((!prodData || prodData.length === 0) && nombre) {
            const { data } = await backend.database
              .from("productos")
              .select("id,stock,codigo,nombre")
              .eq("nombre", nombre)
              .limit(1)
            prodData = (data as any[]) || null
          }

          if (prodData && prodData.length > 0) {
            const prod = prodData[0] as any
            const newStock = (prod.stock || 0) + cantidadDevolver
            await backend.database.from("productos").update({
              stock: newStock,
              updated_at: nowISO(),
            }).eq("id", prod.id)
            console.log(`[Anular Factura] Stock restaurado: ${prod.nombre} +${cantidadDevolver} (era ${prod.stock}, ahora ${newStock})`)
          } else {
            console.warn(`[Anular Factura] Producto no encontrado para restaurar: ${codigo || nombre}`)
          }
        }
      }

      // ─── 2. Actualizar factura como anulada ───────────────────────────────
      await backend.database.from("facturas").update({
        anulada: true,
        motivo_anulacion: motivoAnulacion.trim(),
        fecha_anulacion: nowISO(),
        anulada_por: user?.email || "Sistema",
        updated_at: nowISO(),
      }).eq("id", facturaToAnular.id)

      // ─── 3. Cancelar entregas asociadas ───────────────────────────────────
      if (facturaToAnular.ventaId) {
        const { data: entregasData } = await backend.database.from("entregas").select("id").eq("venta_id", facturaToAnular.ventaId)
        for (const entrega of (entregasData || [])) {
          await backend.database.from("entregas").update({
            estado: "Cancelada",
            fecha_cancelacion: nowISO(),
            motivo_cancelacion: `Factura anulada: ${motivoAnulacion.trim()}`,
            updated_at: nowISO(),
          }).eq("id", entrega.id as string)
        }
      }

      setFacturas((prev) =>
        prev.map((f) =>
          f.id === facturaToAnular.id ? { ...f, anulada: true, motivoAnulacion: motivoAnulacion.trim() } : f
        )
      )

      const stockMsg = !facturaToAnular.noAfectaInventario ? " El inventario fue restaurado." : ""
      toast({
        title: "Factura anulada",
        description: `La factura ${facturaToAnular.noFactura} fue anulada correctamente${facturaToAnular.ventaId ? " y su entrega fue cancelada." : "."}${stockMsg}`,
      })

      setAnulacionOpen(false)
      setFacturaToAnular(null)
      setMotivoAnulacion("")
    } catch (error) {
      console.error("Error anulando factura:", error)
      toast({ title: "Error", description: "No se pudo anular la factura", variant: "destructive" })
    } finally {
      setAnulando(false)
    }
  }

  const handleOpenAsignarDistribuidor = async (factura: Factura) => {
    const fullFactura = await fetchFacturaProductos(factura)
    setFacturaParaEntrega(fullFactura)
    setDistribuidorSeleccionado("")
    if (distribuidores.length === 0) {
      try {
        const backend = getBackend()
        const { data } = await backend.database.from("usuarios").select("id,identificacion,nombre").eq("rol", "Distribuidor")
        setDistribuidores(
          ((data as any[]) || [])
            .filter((d) => !isSuperUser(d.identificacion))
            .map((d) => ({ id: d.id as string, nombre: (d.nombre as string) || "" }))
        )
      } catch {}
    }
    setAsignarDistribuidorOpen(true)
  }

  const handleCrearEntrega = () => {
    if (!facturaParaEntrega || !distribuidorSeleccionado) return
    setShowEntregaConfirm(true)
  }

  const confirmCrearEntrega = async () => {
    if (!facturaParaEntrega || !distribuidorSeleccionado) return
    setCreandoEntrega(true)
    try {
      const backend = getBackend()
      const dist = distribuidores.find((d) => d.id === distribuidorSeleccionado)

      let telefono = facturaParaEntrega.telefono || ""
      if (facturaParaEntrega.clienteId) {
        const { data: clienteData } = await backend.database.from("clientes").select().eq("id", facturaParaEntrega.clienteId).limit(1)
        if (clienteData && clienteData.length > 0) {
          const c = clienteData[0] as Record<string, unknown>
          telefono = (c.telefono as string) || (c.celular as string) || telefono
        }
      }

      const consecutivo = await getNextConsecutivo("entregas", "consecutivo", "ENT-", 3)

      const { error: entregaError } = await backend.database.from("entregas").insert({
        consecutivo,
        venta_id: facturaParaEntrega.ventaId || "",
        cliente_id: facturaParaEntrega.clienteId || "",
        cliente_nombre: facturaParaEntrega.nombreCliente || "Cliente Mostrador",
        cliente_poblacion: facturaParaEntrega.poblacion || "",
        cliente_direccion: facturaParaEntrega.direccion || "",
        cliente_telefono: telefono,
        cliente_negocio: facturaParaEntrega.razonSocial || "",
        productos: (facturaParaEntrega.productos || []).map((p) => ({
          nombre: p.nombre || p.descripcion || "",
          codigo: p.codigo || p.referencia || "",
          cantidad: p.cantidad || 1,
          precioUnitario: p.vrVenta || p.precio || 0,
          subtotal: p.total || 0,
        })),
        total: facturaParaEntrega.vrFactura || facturaParaEntrega.total || 0,
        estado: "Pendiente",
        fecha_creacion: nowISO(),
        distribuidor_id: distribuidorSeleccionado,
        distribuidor_nombre: dist?.nombre || "No asignado",
        no_factura: facturaParaEntrega.noFactura,
      })
      if (entregaError) throw new Error(String((entregaError as any)?.message || entregaError))

      backend.realtime.publish("entregas", "INSERT_entregas", { table: "entregas" }).catch(() => {})

      toast({ title: "Entrega creada", description: `Entrega ${consecutivo} asignada a ${dist?.nombre}` })
      setShowEntregaConfirm(false)
      setAsignarDistribuidorOpen(false)
      setFacturaParaEntrega(null)
      setDistribuidorSeleccionado("")
    } catch (error) {
      console.error(error)
      toast({ title: "Error", description: "No se pudo crear la entrega", variant: "destructive" })
    } finally {
      setCreandoEntrega(false)
    }
  }

  const handleOpenDevolucion = async (factura: Factura) => {
    const fullFactura = await fetchFacturaProductos(factura)
    setFacturaParaDevolucion(fullFactura)
    setDevolucionMotivoGeneral("")

    // Initialize devolucion products
    const productos = fullFactura.productos || []
    const devProds = productos.map((p: any, idx: number) => ({
      productoIdx: idx,
      nombre: p.nombre || p.descripcion || `Producto ${idx + 1}`,
      codigo: p.codigo || "",
      cantidadOriginal: p.cantidad || 0,
      cantidadDevuelta: 0,
      motivo: "",
    }))
    setDevolucionProductos(devProds)
    setDevolucionOpen(true)
  }

  const handleCrearDevolucion = async () => {
    if (!facturaParaDevolucion) return

    // Check that at least one product has a return quantity
    const productosConDevolucion = devolucionProductos.filter((p) => p.cantidadDevuelta > 0)
    if (productosConDevolucion.length === 0) {
      toast({
        title: "Error",
        description: "Debes indicar al menos un producto a devolver",
        variant: "destructive",
      })
      return
    }

    setCreandoDevolucion(true)
    try {
      const backend = getBackend()

      // Calculate total devolucion value
      let totalDevolucion = 0
      const productosDevolucion = productosConDevolucion.map((p) => {
        const productoOriginal = (facturaParaDevolucion.productos || [])[p.productoIdx] as any
        const precio = productoOriginal?.precioUnitario || productoOriginal?.precio || productoOriginal?.vrVenta || 0
        const subtotal = p.cantidadDevuelta * precio
        totalDevolucion += subtotal
        return {
          productoId: productoOriginal?.id || "",
          nombre: p.nombre,
          codigo: p.codigo,
          cantidadOriginal: p.cantidadOriginal,
          cantidadDevuelta: p.cantidadDevuelta,
          precioUnitario: precio,
          subtotal,
          motivo: p.motivo || "",
        }
      })

      // Check if a devolucion already exists for this factura
      const { data: existingDevoluciones } = await backend.database
        .from("devoluciones")
        .select("id,consecutivo,productos,total")
        .eq("factura_id", facturaParaDevolucion.id)
        .limit(1)
      const existingDev = existingDevoluciones && existingDevoluciones.length > 0
        ? (existingDevoluciones[0] as any)
        : null

      let consecutivo: string
      let nuevoTotalDevuelto = totalDevolucion

      if (existingDev) {
        // UPDATE existing devolucion
        consecutivo = existingDev.consecutivo
        const existingProductos: any[] = existingDev.productos || []
        const mergedProductos = [...existingProductos]

        for (const nuevo of productosDevolucion) {
          const idx = mergedProductos.findIndex(
            (ep: any) => ep.codigo === nuevo.codigo && ep.nombre === nuevo.nombre
          )
          if (idx >= 0) {
            const ep = mergedProductos[idx]
            const nuevaCant = (Number(ep.cantidadDevuelta) || 0) + nuevo.cantidadDevuelta
            mergedProductos[idx] = {
              ...ep,
              cantidadDevuelta: nuevaCant,
              subtotal: nuevaCant * (Number(ep.precioUnitario) || 0),
            }
          } else {
            mergedProductos.push(nuevo)
          }
        }

        nuevoTotalDevuelto = (Number(existingDev.total) || 0) + totalDevolucion

        await backend.database.from("devoluciones").update({
          productos: mergedProductos,
          total: nuevoTotalDevuelto,
          motivo: devolucionMotivoGeneral || existingDev.motivo,
          fecha_aprobacion: nowISO(),
          updated_at: nowISO(),
        }).eq("id", existingDev.id)
      } else {
        // CREATE new devolucion
        consecutivo = await getNextConsecutivo("devoluciones", "consecutivo", "DEV-", 3)

        await backend.database.from("devoluciones").insert({
          consecutivo,
          factura_id: facturaParaDevolucion.id,
          no_factura: facturaParaDevolucion.noFactura,
          cliente_id: facturaParaDevolucion.clienteId || "",
          cliente_nombre: facturaParaDevolucion.nombreCliente || "Cliente Mostrador",
          vendedor: facturaParaDevolucion.vendedor || "",
          productos: productosDevolucion,
          total: totalDevolucion,
          motivo: devolucionMotivoGeneral || "",
          estado: "Aprobada",
          creada_por: user ? `${user.nombre || user.email} (${user.rol})` : "Sistema",
          fecha_creacion: nowISO(),
          stock_restaurado: false,
          fecha_aprobacion: nowISO(),
          aprobada_por: user?.email || "Sistema",
        })
      }

      // Restore stock automatically
      for (const prod of productosDevolucion) {
        if (prod.cantidadDevuelta <= 0) continue
        const { data: productoData } = await backend.database
          .from("productos")
          .select("id,stock")
          .or(`codigo.eq.${prod.codigo},nombre.eq.${prod.nombre}`)
          .limit(1)
        if (productoData && productoData.length > 0) {
          const p = productoData[0] as any
          const newStock = (Number(p.stock) || 0) + prod.cantidadDevuelta
          await backend.database.from("productos").update({ stock: newStock, updated_at: nowISO() }).eq("id", p.id)
        }
      }
      if (!existingDev) {
        await backend.database.from("devoluciones").update({ stock_restaurado: true }).eq("consecutivo", consecutivo)
      }

      // Update factura's devolucion fields
      await backend.database.from("facturas").update({
        devolucion_estado: "Aprobada",
        devolucion_id: consecutivo,
        vr_devolucion: nuevoTotalDevuelto,
        total_devuelto: nuevoTotalDevuelto,
        updated_at: nowISO(),
      }).eq("id", facturaParaDevolucion.id)

      try {
        await backend.realtime.publish("devoluciones", "INSERT_devoluciones", { table: "devoluciones" })
      } catch {
        // best-effort
      }

      toast({
        title: existingDev ? "Devolucion actualizada" : "Devolucion creada",
        description: existingDev
          ? `${consecutivo} actualizada - ${facturaParaDevolucion.noFactura} (Total devuelto: $${nuevoTotalDevuelto.toLocaleString()})`
          : `La devolucion ${consecutivo} fue creada para la factura ${facturaParaDevolucion.noFactura}`,
      })

      setDevolucionOpen(false)
      setFacturaParaDevolucion(null)
      setDevolucionProductos([])
      setDevolucionMotivoGeneral("")
    } catch (error) {
      console.error("Error creando devolucion:", error)
      toast({
        title: "Error",
        description: "No se pudo crear la devolucion",
        variant: "destructive",
      })
    } finally {
      setCreandoDevolucion(false)
    }
  }

  const handleOpenNotaCredito = async (factura: Factura) => {
    const fullFactura = await fetchFacturaProductos(factura)
    setFacturaParaNC(fullFactura)
    setNotaCreditoOpen(true)
  }

  const handleDescargarNotaCreditoPDF = async () => {
    if (!facturaParaNC) return
    try {
      setDescargandoNC(true)
      const backend = getBackend()

      // Fetch ALL devoluciones for this factura and merge them
      let devProductos: any[] = []
      let devTotal = facturaParaNC.vrDevolucion || 0
      const { data: devData } = await backend.database
        .from("devoluciones")
        .select("productos,total")
        .eq("factura_id", facturaParaNC.id)
      if (devData && devData.length > 0) {
        devTotal = 0
        const mergedProductos: any[] = []
        for (const dev of devData as any[]) {
          devTotal += Number(dev.total || 0)
          const prods = (dev.productos || []).filter((p: any) => (p.cantidadDevuelta || 0) > 0)
          for (const prod of prods) {
            const existing = mergedProductos.find(
              (ep: any) => ep.codigo === prod.codigo && ep.nombre === prod.nombre
            )
            if (existing) {
              existing.cantidadDevuelta = (existing.cantidadDevuelta || 0) + (prod.cantidadDevuelta || 0)
              existing.subtotal = (existing.subtotal || 0) + (prod.subtotal || 0)
            } else {
              mergedProductos.push({ ...prod })
            }
          }
        }
        devProductos = mergedProductos
      }

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" })
      const pw = pdf.internal.pageSize.getWidth()
      const margin = 15
      const contentW = pw - margin * 2

      const PRIMARY: [number, number, number] = [30, 64, 125]
      const WHITE: [number, number, number] = [255, 255, 255]
      const GRAY: [number, number, number] = [107, 114, 128]
      const DARK: [number, number, number] = [31, 41, 55]
      const RED: [number, number, number] = [220, 38, 38]
      const GREEN: [number, number, number] = [16, 185, 129]

      let y = margin

      // Header band
      pdf.setFillColor(...PRIMARY)
      pdf.rect(0, 0, pw, 5, "F")

      y = 14
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(16)
      pdf.setTextColor(...PRIMARY)
      pdf.text("NOTA DE CREDITO", margin, y)

      pdf.setFontSize(10)
      pdf.setTextColor(...GRAY)
      pdf.text(`Generada: ${new Date().toLocaleDateString("es-CO")}`, pw - margin, y, { align: "right" })

      y += 8
      pdf.setDrawColor(...PRIMARY)
      pdf.setLineWidth(0.5)
      pdf.line(margin, y, pw - margin, y)
      y += 8

      // Devolucion info
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(9)
      pdf.setTextColor(...DARK)
      pdf.text("DATOS DE LA DEVOLUCION", margin, y)
      y += 6

      pdf.setFont("helvetica", "normal")
      pdf.setFontSize(8)
      pdf.setTextColor(...GRAY)

      const devolucionData = [
        ["Factura Original", facturaParaNC.noFactura],
        ["Cliente", facturaParaNC.nombreCliente],
        ["Razon Social", facturaParaNC.razonSocial || "—"],
        ["Vendedor", facturaParaNC.vendedor],
        ["Fecha Nota Credito", facturaParaNC.fechaNotaCredito ? new Date(facturaParaNC.fechaNotaCredito).toLocaleDateString("es-CO") : "—"],
        ["Total Devolucion", formatCurrency(devTotal)],
      ]

      devolucionData.forEach(([label, value]) => {
        pdf.setFont("helvetica", "bold")
        pdf.setFontSize(7)
        pdf.setTextColor(...GRAY)
        pdf.text(label + ":", margin, y)
        pdf.setFont("helvetica", "normal")
        pdf.setFontSize(8)
        pdf.setTextColor(...DARK)
        pdf.text(String(value), margin + 40, y)
        y += 5
      })

      y += 4
      pdf.setDrawColor(...PRIMARY)
      pdf.setLineWidth(0.3)
      pdf.line(margin, y, pw - margin, y)
      y += 6

      // Products table
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(9)
      pdf.setTextColor(...DARK)
      pdf.text("PRODUCTOS DEVUELTOS", margin, y)
      y += 5

      // Table header
      const colW = { num: 10, nombre: 80, cant: 20, precio: 30, subtotal: contentW - 140 }
      pdf.setFillColor(...PRIMARY)
      pdf.rect(margin, y, contentW, 6, "F")
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(7)
      pdf.setTextColor(...WHITE)
      pdf.text("#", margin + 2, y + 4.5)
      pdf.text("DESCRIPCION", margin + colW.num + 2, y + 4.5)
      pdf.text("CANT.", margin + colW.num + colW.nombre + 2, y + 4.5, { align: "center" })
      pdf.text("P. UNIT.", margin + colW.num + colW.nombre + colW.cant + 2, y + 4.5, { align: "right" })
      pdf.text("SUBTOTAL", pw - margin - 2, y + 4.5, { align: "right" })
      y += 6

      // Table rows - use devolucion productos (only returned items)
      const productos = devProductos.length > 0 ? devProductos : (facturaParaNC.productos || [])
      let totalCalculado = 0
      for (let i = 0; i < productos.length; i++) {
        const p = productos[i] as any
        const cant = p.cantidadDevuelta || p.cantidad || 0
        const precio = p.precioUnitario || p.precio || p.vrVenta || 0
        const sub = cant * precio
        totalCalculado += sub

        if (i % 2 === 1) {
          pdf.setFillColor(249, 250, 251)
          pdf.rect(margin, y, contentW, 5.5, "F")
        }

        pdf.setFont("helvetica", "normal")
        pdf.setFontSize(7)
        pdf.setTextColor(...DARK)
        pdf.text(String(i + 1), margin + 2, y + 4, { align: "center" })

        const nombre = (p.nombre || p.descripcion || `Producto ${i + 1}`).slice(0, 45)
        pdf.text(nombre, margin + colW.num + 2, y + 4)
        pdf.text(String(cant), margin + colW.num + colW.nombre + 2, y + 4, { align: "center" })
        pdf.text(formatCurrency(precio), margin + colW.num + colW.nombre + colW.cant + 2, y + 4, { align: "right" })
        pdf.setFont("helvetica", "bold")
        pdf.text(formatCurrency(sub), pw - margin - 2, y + 4, { align: "right" })

        y += 5.5
      }

      // Total box
      y += 3
      pdf.setFillColor(...GREEN)
      pdf.roundedRect(margin, y, contentW, 8, 2, 2, "F")
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(10)
      pdf.setTextColor(...WHITE)
      pdf.text("TOTAL NOTA DE CREDITO:", margin + 4, y + 5.5)
      pdf.text(formatCurrency(devTotal), pw - margin - 4, y + 5.5, { align: "right" })
      y += 14

      // Footer
      pdf.setFont("helvetica", "italic")
      pdf.setFontSize(7)
      pdf.setTextColor(...GRAY)
      pdf.text("Esta nota de credito respalda la devolucion de mercancia y puede usarse como comprobante contable.", margin, y)
      y += 4
      pdf.text("El valor devuelto queda registrado como credito a favor del cliente para futuras compras.", margin, y)

      // Bottom band
      const footerY = pdf.internal.pageSize.getHeight() - 10
      pdf.setFillColor(...PRIMARY)
      pdf.rect(0, footerY, pw, 5, "F")

      // Save
      const ncName = `Nota_Credito_${facturaParaNC.noFactura}.pdf`
      pdf.save(ncName)

      toast({
        title: "Nota de Credito generada",
        description: `El PDF de la nota de credito se descargo correctamente.`,
      })
    } catch (error) {
      console.error("Error generating NC PDF:", error)
      toast({
        title: "Error",
        description: "No se pudo generar la nota de credito",
        variant: "destructive",
      })
    } finally {
      setDescargandoNC(false)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PDF GENERACIÓN – Diseño profesional con soporte multi-página
  // ─────────────────────────────────────────────────────────────────────────────
  const handleDescargarFacturaPDF = async (
    mode: "download" | "preview" | "blob" = "download",
    facturaSource: Factura | null = selectedFacturaDescarga,
    companyConfig: any = companyData,
  ) => {
    if (!facturaSource) return
    const facturaConProductos = facturaSource.productos && facturaSource.productos.length > 0
      ? facturaSource
      : await fetchFacturaProductos(facturaSource)

    try {
      if (mode === "download") {
        setDescargandoPdf(true)
      } else if (mode === "preview") {
        setCargandoVistaPrevia(true)
      }

      const facturaDesign = normalizeFacturaConfig(companyConfig?.factura_config)
      const factura = {
        ...facturaConProductos,
        telefono: facturaDesign.showClientPhone ? facturaConProductos.telefono : "",
        vendedor: facturaDesign.showVendor ? facturaConProductos.vendedor : "",
        metodoPago: facturaDesign.showPaymentMethod ? facturaConProductos.metodoPago : "",
      }
      const customTerms = facturaDesign.showTerms
        ? (facturaDesign.legalNotes || defaultFacturaConfig.legalNotes)
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
        : []
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" })

      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const margin = 10
      const contentWidth = pageWidth - margin * 2

      // Paleta de colores
      const PRIMARY: [number, number, number] = hexToRgb(facturaDesign.primaryColor, [30, 64, 125])
      const DARK: [number, number, number] = [31, 41, 55]
      const GRAY: [number, number, number] = [107, 114, 128]
      const LIGHT: [number, number, number] = [229, 231, 235]
      const ROW_ALT: [number, number, number] = [249, 250, 251]
      const ACCENT: [number, number, number] = [245, 158, 11]
      const WHITE: [number, number, number] = [255, 255, 255]
      const SUCCESS: [number, number, number] = hexToRgb(facturaDesign.accentColor, [16, 185, 129])
      const RED: [number, number, number] = [220, 38, 38]

      let productos = factura.productos || []
      let totalDevuelto = 0
      const pdfBackend = getBackend()
      if (factura.devolucionEstado === "Aprobada" && factura.id) {
        try {
          // Get fresh devolucion data from DB
          const { data: devData } = await pdfBackend.database
            .from("devoluciones")
            .select("productos,total")
            .eq("factura_id", factura.id)
          if (devData && devData.length > 0) {
            const devQtyMap = new Map<string, number>()
            for (const dev of devData as any[]) {
              totalDevuelto += Number(dev.total || 0)
              for (const p of (dev.productos || []) as any[]) {
                const k = `${p.codigo || ""}|${p.nombre || ""}`
                devQtyMap.set(k, (devQtyMap.get(k) || 0) + Number(p.cantidadDevuelta || 0))
              }
            }
            if (totalDevuelto > 0) {
              productos = productos.map((p: any) => {
                const k = `${p.codigo || ""}|${p.nombre || ""}`
                const qty = devQtyMap.get(k) || 0
                return qty ? { ...p, cantidad: Math.max(0, (p.cantidad || 0) - qty), cantidadDevuelta: qty } : { ...p, cantidadDevuelta: 0 }
              })
            }
          }
        } catch (e) {
          console.error("Error fetching dev data for PDF:", e)
        }
      }

      // ─── Usar datos del cliente almacenados en la factura (snapshot) ───
      const clienteNombre = factura.nombreCliente || ""
      const clienteTelefono = factura.telefono || ""
      const clienteRazonSocial = factura.razonSocial || ""
      const clientePoblacion = factura.poblacion || ""
      const clienteDireccion = factura.direccion || ""

      // ─── Footer para todas las páginas ───
      const ivaNotaText = factura.ivaAplicable && (factura.iva || 0) > 0
        ? `* Incluye IVA del 19% por valor de ${formatCurrency(factura.iva || 0)}`
        : "* Factura sin IVA aplicable"

      const footerTermsLines = customTerms.length > 0 ? customTerms : [
        "• Esta factura es válida como comprobante de pago.",
        "• Los productos vendidos no tienen devolución después de 30 días.",
        "• Para garantías, conservar esta factura original.",
        "• Precios expresados en Pesos Colombianos (COP).",
      ]

      // Páginas intermedias: solo separador + paginado (5+5=10mm) + 10mm padding
      // Última página: separador + paginado + gracias + IVA + términos
      const INTERMEDIATE_SAFE = 20
      const LAST_PAGE_MIDDLE_H = 6
      const LAST_PAGE_THANKS_H = 3
      const LAST_PAGE_TERMS_H = 3 + 3 + footerTermsLines.length * 2.8
      const LAST_PAGE_FOOTER_H = LAST_PAGE_MIDDLE_H + LAST_PAGE_THANKS_H + LAST_PAGE_TERMS_H
      const LAST_PAGE_SAFE = LAST_PAGE_FOOTER_H + 12
      let lastPageFooterY0 = pageHeight - 8 - LAST_PAGE_FOOTER_H

      const drawFooter = () => {
        const totalPages = pdf.getNumberOfPages()

        for (let i = 1; i <= totalPages; i++) {
          pdf.setPage(i)
          const isLast = i === totalPages
          const fyBase = isLast ? lastPageFooterY0 : pageHeight - 8 - LAST_PAGE_MIDDLE_H

          pdf.setDrawColor(...LIGHT)
          pdf.setLineWidth(0.3)
          pdf.line(margin, fyBase, pageWidth - margin, fyBase)
          let fy = fyBase + 3.5

          pdf.setFont("helvetica", "normal")
          pdf.setFontSize(5.5)
          pdf.setTextColor(...GRAY)
          pdf.text(`Página ${i} de ${totalPages}`, pageWidth - margin, fy, { align: "right" })

          if (isLast) {
            fy += 3.5

            pdf.setFont("helvetica", "bold")
            pdf.setFontSize(6.5)
            pdf.setTextColor(...PRIMARY)
            pdf.text(facturaDesign.footerMessage || defaultFacturaConfig.footerMessage, pageWidth / 2, fy, { align: "center" })
            fy += 3.5

            pdf.setFont("helvetica", "italic")
            pdf.setFontSize(5.5)
            pdf.setTextColor(...GRAY)
            pdf.text(ivaNotaText, margin, fy)
            fy += 3

            pdf.setFont("helvetica", "bold")
            pdf.setFontSize(6)
            pdf.setTextColor(...PRIMARY)
            pdf.text("TÉRMINOS Y CONDICIONES", margin, fy)
            fy += 3
            pdf.setFont("helvetica", "normal")
            pdf.setFontSize(5.5)
            pdf.setTextColor(...GRAY)
            footerTermsLines.forEach((term) => {
              pdf.text(term, margin, fy)
              fy += 2.8
            })
          }
        }
      }

      // ─── Cabecera de tabla (para páginas adicionales) ───
      const drawTableHeader = (yPos: number): number => {
        const COLS = {
          num: { x: margin, w: 7 },
          codigo: { x: margin + 7, w: 22 },
          nombre: { x: margin + 29, w: 60 },
          cantidad: { x: margin + 89, w: 11 },
          precio: { x: margin + 100, w: 22 },
          descuentoPct: { x: margin + 122, w: 13 },
          descuentoVal: { x: margin + 135, w: 22 },
          total: { x: margin + 157, w: contentWidth - 157 }
        }
      const rowH = 6.0
        pdf.setFillColor(...PRIMARY)
        pdf.rect(margin, yPos, contentWidth, rowH, "F")
        pdf.setFont("helvetica", "bold")
        pdf.setFontSize(5.5)
        pdf.setTextColor(...WHITE)
        pdf.text("#", COLS.num.x + COLS.num.w / 2, yPos + 4.4, { align: "center" })
        pdf.text("CÓDIGO", COLS.codigo.x + 0.5, yPos + 4)
        pdf.text("DESCRIPCIÓN", COLS.nombre.x + 0.5, yPos + 4)
        pdf.text("CANT.", COLS.cantidad.x + COLS.cantidad.w / 2, yPos + 4.4, { align: "center" })
        pdf.text("P. UNIT.", COLS.precio.x + COLS.precio.w - 0.5, yPos + 4.4, { align: "right" })
        pdf.text("DESC.%", COLS.descuentoPct.x + COLS.descuentoPct.w / 2, yPos + 4.4, { align: "center" })
        pdf.text("VLR.DESC.", COLS.descuentoVal.x + COLS.descuentoVal.w - 0.5, yPos + 4.4, { align: "right" })
        pdf.text("TOTAL", COLS.total.x + COLS.total.w - 0.5, yPos + 4.4, { align: "right" })
        return yPos + rowH
      }

      // ═══════════════════════════════════════════════════════
      // PÁGINA 1: ENCABEZADO EMPRESA
      // ═══════════════════════════════════════════════════════

      // Banda superior decorativa
      pdf.setFillColor(...PRIMARY)
      pdf.rect(0, 0, pageWidth, 4, "F")

      let y = 10

      // Logo
      if (facturaDesign.showLogo && companyConfig?.logo) {
        try { pdf.addImage(companyConfig.logo, "PNG", margin, y, 18, 9, undefined, "FAST") } catch {}
      }

      // Datos empresa
      const companyX = margin + 21
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(12)
      pdf.setTextColor(...PRIMARY)
      pdf.text(companyConfig?.nombre || companyConfig?.razonSocial || "EMPRESA", companyX, y + 2.5)

      pdf.setFont("helvetica", "normal")
      pdf.setFontSize(6.5)
      pdf.setTextColor(...GRAY)

      const empInfo: string[] = []
      if (companyConfig?.nit) empInfo.push(`NIT: ${companyConfig.nit}`)
      if (companyConfig?.direccion) empInfo.push(companyConfig.direccion)
      if (companyConfig?.telefono) empInfo.push(`Tel: ${companyConfig.telefono}`)
      if (companyConfig?.email) empInfo.push(companyConfig.email)
      empInfo.forEach((line, i) => { pdf.text(line, companyX, y + 5.5 + (i * 2.8)) })

      // Número de factura (caja derecha)
      const numBoxW = 50
      const numBoxH = 12
      const numBoxX = pageWidth - margin - numBoxW
      const numBoxY = y - 1
      pdf.setFillColor(...PRIMARY)
      pdf.roundedRect(numBoxX, numBoxY, numBoxW, numBoxH, 2, 2, "F")
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(6)
      pdf.setTextColor(...WHITE)
      pdf.text(facturaDesign.headerTitle || defaultFacturaConfig.headerTitle, numBoxX + numBoxW / 2, numBoxY + 4, { align: "center" })
      pdf.setFontSize(10)
      pdf.text(`Nº ${factura.noFactura}`, numBoxX + numBoxW / 2, numBoxY + 9.5, { align: "center" })

      // Calcular la posición inferior correcta de la info de empresa
      const lastLineY = y + 5.5 + (empInfo.length * 2.8)
      const separatorY = Math.max(y + 13, lastLineY + 1.5)

      // Línea separadora azul
      pdf.setDrawColor(...PRIMARY)
      pdf.setLineWidth(0.5)
      pdf.line(margin, separatorY, pageWidth - margin, separatorY)

      y = separatorY + 1.5

      // ═══════════════════════════════════════════════════════
      // SECCIÓN COMPACTA: CLIENTE + FACTURA (2 columnas)
      // ═══════════════════════════════════════════════════════

      const headerH2 = 5
      const boxPad2 = 2
      const fieldH2 = 3.8

      // Columna izquierda: datos del cliente (fresh desde BD si está disponible)
      const colLeft: [string, string][] = [["CLIENTE", clienteNombre || "—"]]
      if (clienteTelefono) colLeft.push(["TELÉFONO", clienteTelefono])
      if (clienteRazonSocial) colLeft.push(["RAZÓN SOCIAL", clienteRazonSocial])
      if (clientePoblacion) colLeft.push(["POBLACIÓN", clientePoblacion])
      if (clienteDireccion) colLeft.push(["DIRECCIÓN", clienteDireccion])

      // Columna derecha: datos de la factura
      const colRight: [string, string][] = []
      const fechaFormateada = factura.fecha
        ? new Date(factura.fecha).toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" })
        : "—"
      colRight.push(["FECHA", fechaFormateada])
      colRight.push(["VENDEDOR", factura.vendedor || "—"])
      if (factura.metodoPago) colRight.push(["MÉTODO PAGO", factura.metodoPago])
      if ((factura as any).condicionPago) colRight.push(["CONDIC. PAGO", (factura as any).condicionPago])

      const maxRows = Math.max(colLeft.length, colRight.length)
      const contentH = maxRows * fieldH2 + 1
      const unifiedH = headerH2 + boxPad2 + contentH + boxPad2
      const midX = margin + contentWidth / 2

      // Fondo caja unificada
      pdf.setFillColor(248, 250, 252)
      pdf.roundedRect(margin, y, contentWidth, unifiedH, 3, 3, "F")
      pdf.setDrawColor(...LIGHT)
      pdf.setLineWidth(0.4)
      pdf.roundedRect(margin, y, contentWidth, unifiedH, 3, 3, "S")

      // Header full-width con ambos títulos
      pdf.setFillColor(...PRIMARY)
      pdf.roundedRect(margin, y, contentWidth, headerH2, 3, 3, "F")
      pdf.rect(margin, y + headerH2 / 2, contentWidth, headerH2 / 2, "F")

      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(6)
      pdf.setTextColor(...WHITE)
      pdf.text("INFORMACIÓN DEL CLIENTE", margin + boxPad2 + 0.5, y + 3.5)
      pdf.text("DATOS DE FACTURA", midX + boxPad2 + 0.5, y + 3.5)

      // Línea vertical divisoria entre secciones
      pdf.setDrawColor(...LIGHT)
      pdf.setLineWidth(0.3)
      pdf.line(midX, y + headerH2, midX, y + unifiedH)

      // Render filas: "LABEL: valor" en la misma línea
      const cw = contentWidth / 2 - boxPad2 - 2
      let ry = y + headerH2 + boxPad2 + 0.5
      for (let i = 0; i < maxRows; i++) {
        for (const side of ["left", "right"] as const) {
          const data = side === "left" ? colLeft : colRight
          if (i >= data.length) continue
          const x = side === "left" ? margin + boxPad2 : midX + boxPad2
          const [label, value] = data[i]

          pdf.setFont("helvetica", "bold")
          pdf.setFontSize(6)
          pdf.setTextColor(...PRIMARY)
          const labelStr = `${label}: `
          pdf.text(labelStr, x, ry)
          const labelW = pdf.getTextWidth(labelStr)

          pdf.setFont("helvetica", "normal")
          pdf.setFontSize(7)
          pdf.setTextColor(...DARK)
          const remainingW = cw - labelW
          const valStr = value || "—"
          if (remainingW > 10) {
            const lines = pdf.splitTextToSize(valStr, remainingW) as string[]
            pdf.text(lines[0], x + labelW, ry)
            for (let li = 1; li < lines.length; li++) {
              pdf.text(lines[li], x, ry + li * 3.2)
            }
          } else {
            const lines = pdf.splitTextToSize(valStr, cw) as string[]
            lines.forEach((line, li) => pdf.text(line, x, ry + 3.4 + li * 3.2))
          }
        }
        ry += fieldH2
      }

      y += unifiedH + 3

      // ═══════════════════════════════════════════════════════
      // TABLA DE PRODUCTOS (multi-página, 28 filas por página)
      // ═══════════════════════════════════════════════════════

      const COLS = {
        num: { x: margin, w: 7 },
        codigo: { x: margin + 7, w: 22 },
        nombre: { x: margin + 29, w: 60 },
        cantidad: { x: margin + 89, w: 11 },
        precio: { x: margin + 100, w: 22 },
        descuentoPct: { x: margin + 122, w: 13 },
        descuentoVal: { x: margin + 135, w: 22 },
        total: { x: margin + 157, w: contentWidth - 157 }
      }

      const rowH = productos.some((p: any) => (p.cantidadDevuelta || 0) > 0) ? 8.0 : 6.0

      // Pre-calcular bruto total para distribuir descuento global proporcionalmente
      // usa la cantidad ORIGINAL (cantidad pendiente + devuelta) para que el
      // subtotal represente la factura tal como se facturó originalmente
      const totalBrutoProductos = productos.reduce((s: number, p: any) => {
        return s + ((p.cantidad || 0) + (p.cantidadDevuelta || 0)) * (p.precioUnitario || p.precio || p.vrVenta || 0)
      }, 0)
      const descuentoGlobalTotal = factura.descuentoGlobal || 0

      const checkPageBreak = (needed: number) => {
        if (y + needed > pageHeight - INTERMEDIATE_SAFE) {
          pdf.addPage()
          y = margin + 6
          y = drawTableHeader(y)
          return true
        }
        return false
      }

      // Cabecera página 1
      y = drawTableHeader(y)

      // Filas de productos
      for (let idx = 0; idx < productos.length; idx++) {
        const isLastProductRow = idx === productos.length - 1

        // En la última fila, usar safe zone de última página (permite que los totales quepan).
        // En páginas intermedias, usar safe zone normal.
        const safeZone = isLastProductRow ? LAST_PAGE_SAFE : INTERMEDIATE_SAFE
        if (idx > 0 && y + rowH > pageHeight - safeZone) {
          pdf.addPage()
          y = margin + 6
          y = drawTableHeader(y)
        }

        const p = productos[idx] as any
        const nombre = p.nombre || p.descripcion || `Producto ${idx + 1}`
        const codigo = p.codigo || "—"
        const cantidad = p.cantidad || 0
        const precio = p.precioUnitario || p.precio || p.vrVenta || 0
        const bruto = cantidad * precio

        // Descuento por ítem: explícito o inferido de (bruto - total guardado)
        const storedTotal = p.total || p.subtotal || 0
        const descItemInferido = storedTotal > 0 && storedTotal < bruto ? bruto - storedTotal : 0
        const descItemExplicito = p.descuentoBruto != null && p.descuentoBruto > 0
          ? p.descuentoBruto
          : (p.descuentoPorcentaje || 0) > 0
            ? bruto * ((p.descuentoPorcentaje || 0) / 100)
            : descItemInferido

        // Descuento global distribuido proporcionalmente
        const proporcion = totalBrutoProductos > 0 ? bruto / totalBrutoProductos : 0
        const descGlobalItem = descuentoGlobalTotal * proporcion

        const descuentoValor = descItemExplicito + descGlobalItem
        const descPct = bruto > 0 ? (descuentoValor / bruto) * 100 : 0
        const totalLinea = bruto - descuentoValor
        const codigoVisibleFinal = p.codigo || p.referencia || p.sku || codigo

        // Fondo alterno
        if (idx % 2 === 1) {
          pdf.setFillColor(...ROW_ALT)
          pdf.rect(margin, y, contentWidth, rowH, "F")
        }

        pdf.setDrawColor(...LIGHT)
        pdf.setLineWidth(0.15)
        pdf.line(margin, y + rowH, margin + contentWidth, y + rowH)

        pdf.setFont("helvetica", "normal")
        pdf.setFontSize(6)
        pdf.setTextColor(...DARK)
        pdf.text(String(idx + 1), COLS.num.x + COLS.num.w / 2, y + 4.4, { align: "center" })

        const codigoText = codigo.length > 8 ? codigo.slice(0, 8) + "…" : codigo
        const codigoTextVisible = codigoVisibleFinal.length > 14 ? `${codigoVisibleFinal.slice(0, 14)}...` : codigoVisibleFinal
        pdf.text(codigoTextVisible, COLS.codigo.x + 0.5, y + 4.4)

        const nombreText = nombre.length > 28 ? nombre.slice(0, 28) + "…" : nombre
        const nombreTextVisible = nombre.length > 34 ? `${nombre.slice(0, 34)}...` : nombre
        pdf.text(nombreTextVisible, COLS.nombre.x + 0.5, y + 4.4)

        const cantText = p.cantidadDevuelta ? `${cantidad}` : String(cantidad)
        pdf.text(cantText, COLS.cantidad.x + COLS.cantidad.w / 2, y + 4.4, { align: "center" })
        if (p.cantidadDevuelta) {
          pdf.setFontSize(4.5)
          pdf.setTextColor(220, 120, 0)
          pdf.text(`dev:${p.cantidadDevuelta}`, COLS.cantidad.x + COLS.cantidad.w / 2, y + 6, { align: "center" })
          pdf.setFontSize(6)
          pdf.setTextColor(...DARK)
        }
        pdf.text(formatCurrency(precio), COLS.precio.x + COLS.precio.w - 0.5, y + 4.4, { align: "right" })

        // Descuento %
        pdf.setTextColor(descuentoValor > 0 ? ACCENT[0] : GRAY[0], descuentoValor > 0 ? ACCENT[1] : GRAY[1], descuentoValor > 0 ? ACCENT[2] : GRAY[2])
        pdf.setFont("helvetica", "bold")
        pdf.text(descuentoValor > 0 ? `${descPct.toFixed(1)}%` : "—", COLS.descuentoPct.x + COLS.descuentoPct.w / 2, y + 4.4, { align: "center" })

        // Descuento valor
        pdf.setTextColor(descuentoValor > 0 ? ACCENT[0] : GRAY[0], descuentoValor > 0 ? ACCENT[1] : GRAY[1], descuentoValor > 0 ? ACCENT[2] : GRAY[2])
        pdf.text(descuentoValor > 0 ? formatCurrency(descuentoValor) : "—", COLS.descuentoVal.x + COLS.descuentoVal.w - 0.5, y + 4.4, { align: "right" })

        // Total línea
        pdf.setTextColor(...DARK)
        pdf.setFont("helvetica", "normal")
        pdf.text(formatCurrency(totalLinea), COLS.total.x + COLS.total.w - 0.5, y + 4.4, { align: "right" })

        y += rowH
      }

      // Línea cierre tabla
      pdf.setDrawColor(...PRIMARY)
      pdf.setLineWidth(0.5)
      pdf.line(margin, y, pageWidth - margin, y)
      y += 3

      // ═══════════════════════════════════════════════════════
      // TOTALES
      // ═══════════════════════════════════════════════════════

      const totalsW = 85
      const totalsX = pageWidth - margin - totalsW
      const lineH = 5.5

      const drawTotalRow = (
        label: string,
        value: number,
        bold = false,
        color: [number, number, number] = DARK,
        isNegative = false
      ) => {
        pdf.setFont("helvetica", bold ? "bold" : "normal")
        pdf.setFontSize(bold ? 9 : 7.5)
        pdf.setTextColor(...color)
        pdf.text(label, totalsX + 2, y)
        pdf.text(
          isNegative ? `-${formatCurrency(Math.abs(value))}` : formatCurrency(value),
          pageWidth - margin - 2,
          y,
          { align: "right" }
        )
        y += lineH
      }

      // Subtotal: sumar el bruto real de las líneas impresas para no duplicar descuentos
      const subtotalBruto = totalBrutoProductos
      if (subtotalBruto > 0) {
        drawTotalRow("SUBTOTAL:", subtotalBruto)
      }

      // Nota Credito (justo debajo del subtotal)
      if (totalDevuelto > 0) {
        drawTotalRow("NOTA CRÉDITO DE:", totalDevuelto, true, [220, 120, 0], true)
      }

      // Descuento total (incluye global + por producto)
      const descuentoTotal = factura.descuentoTotal || (factura.descuentoGlobal || 0)
      if (descuentoTotal > 0) {
        drawTotalRow("DESCUENTO:", descuentoTotal, false, GRAY, true)
      }

      // IVA
      if (factura.ivaAplicable && (factura.iva || 0) > 0) {
        drawTotalRow("IVA (19%):", factura.iva || 0)
      }

      // Separador
      y += 0.5
      pdf.setDrawColor(180, 180, 180)
      pdf.setLineWidth(0.3)
      pdf.line(totalsX, y, pageWidth - margin, y)
      y += 2

      // Total final = original - nota credito (devoluciones)
      const totalFinal = Math.max(0, (factura.total || 0) - totalDevuelto)
      const totalBoxH = 9

      pdf.setFillColor(...SUCCESS)
      pdf.roundedRect(totalsX, y, totalsW, totalBoxH, 2, 2, "F")

      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(9)
      pdf.setTextColor(...WHITE)
      pdf.text("TOTAL:", totalsX + 2, y + 6.5)
      pdf.text(formatCurrency(totalFinal), pageWidth - margin - 2, y + 6.5, { align: "right" })

      y += totalBoxH + 4

      // Nota anulada
      if (factura.anulada && factura.motivoAnulacion) {
        pdf.setFillColor(254, 242, 242)
        pdf.setDrawColor(...RED)
        pdf.setLineWidth(0.4)
        pdf.roundedRect(margin, y - 1, contentWidth, 7, 2, 2, "FD")
        pdf.setFont("helvetica", "bold")
        pdf.setFontSize(6.5)
        pdf.setTextColor(...RED)
        pdf.text(`FACTURA ANULADA: ${factura.motivoAnulacion}`, margin + 2, y + 2.5)
        y += 9
      }

      // Footer dinámico: posicionar justo después de los totales
      const footerTotalH = LAST_PAGE_FOOTER_H + 4
      if (y + footerTotalH > pageHeight) {
        pdf.addPage()
        y = margin + 5
      } else {
        lastPageFooterY0 = y + 2
      }

      drawFooter()

      // Guardar
      if (mode === "blob") {
        return pdf
      }
      if (mode === "preview") {
        if (facturaPreviewUrl) {
          URL.revokeObjectURL(facturaPreviewUrl)
        }
        const pdfBlob = pdf.output("blob")
        const nextPreviewUrl = URL.createObjectURL(pdfBlob)
        setFacturaPreviewUrl(nextPreviewUrl)
      } else {
        pdf.save(`${factura.noFactura}.pdf`)
      }

      if (mode !== "download") return

      toast({
        title: "PDF generado exitosamente",
        description: `La factura ${factura.noFactura} se descargó correctamente.`,
      })
    } catch (error) {
      console.error(mode === "preview" ? "Error generando vista previa PDF:" : "Error descargando PDF:", error)
      toast({
        title: "Error",
        description: mode === "preview" ? "No se pudo generar la vista previa de la factura" : "No se pudo descargar la factura",
        variant: "destructive",
      })
    } finally {
      if (mode === "download") {
        setDescargandoPdf(false)
      } else if (mode === "preview") {
        setCargandoVistaPrevia(false)
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Descarga masiva de facturas por rango de números (ZIP)
  // ─────────────────────────────────────────────────────────────────────────────
  const parseNoFacturaNum = (s: string): number | null => {
    const m = s.trim().match(/(\d+)\s*$/)
    return m ? Number(m[1]) : null
  }

  const handleDescargaMasiva = async () => {
    const desdeNum = parseNoFacturaNum(bulkDesde)
    const hastaNum = parseNoFacturaNum(bulkHasta)
    if (desdeNum === null || hastaNum === null) {
      toast({ title: "Campos requeridos", description: "Ingresa el rango de números de factura (desde y hasta)", variant: "destructive" })
      return
    }
    const desde = Math.min(desdeNum, hastaNum)
    const hasta = Math.max(desdeNum, hastaNum)

    const enRango = facturas.filter((f) => {
      const n = parseNoFacturaNum(f.noFactura)
      return n !== null && n >= desde && n <= hasta
    })

    if (enRango.length === 0) {
      toast({ title: "Sin resultados", description: `No se encontraron facturas entre ${desde} y ${hasta}`, variant: "destructive" })
      return
    }

    setBulkDescargando(true)
    setBulkProgreso(0)
    try {
      const zip = new JSZip()
      let errores = 0
      for (let i = 0; i < enRango.length; i++) {
        const f = enRango[i]
        try {
          const pdf = await handleDescargarFacturaPDF("blob", f, companyData)
          if (pdf) {
            const buffer = await pdf.output("arraybuffer")
            zip.file(`${f.noFactura}.pdf`, buffer)
          }
        } catch (err) {
          console.error(`[Descarga masiva] Error en ${f.noFactura}:`, err)
          errores++
        }
        setBulkProgreso(Math.round(((i + 1) / enRango.length) * 100))
      }

      if (zip.file(/\.pdf$/).length === 0) {
        throw new Error("No se pudo generar ningún PDF")
      }

      const zipBlob = await zip.generateAsync({ type: "blob" })
      const url = URL.createObjectURL(zipBlob)
      const a = document.createElement("a")
      a.href = url
      a.download = `Facturas_${desde}_a_${hasta}.zip`
      a.click()
      URL.revokeObjectURL(url)

      toast({
        title: "Descarga masiva completada",
        description: `${zip.file(/\.pdf$/).length} facturas descargadas en el ZIP${errores > 0 ? ` (${errores} con error)` : ""}.`,
      })
      setBulkOpen(false)
      setBulkDesde("")
      setBulkHasta("")
    } catch (error) {
      console.error("Error en descarga masiva:", error)
      toast({ title: "Error", description: "No se pudo generar el archivo ZIP de facturas", variant: "destructive" })
    } finally {
      setBulkDescargando(false)
      setBulkProgreso(0)
    }
  }

  // ── Datos pre-computados para el dialog de detalle ──────────────────────────
  // ── Edit dialog computed values ────────────────────────────────────────
  const editProds = (editFormData.productos as any[]) || []
  const editSubtotalBruto = editProds.reduce((s: number, p: any) => {
    const qty = p.cantidad || 0
    const price = p.precioUnitario || p.precio || p.vrVenta || 0
    return s + qty * price
  }, 0)
  const editDescuentoItems = editProds.reduce((s: number, p: any) => {
    const qty = p.cantidad || 0
    const price = p.precioUnitario || p.precio || p.vrVenta || 0
    const bruto = qty * price
    const pct = p.descuentoPorcentaje || 0
    const desc = p.descuentoBruto != null ? p.descuentoBruto : bruto * (pct / 100)
    return s + desc
  }, 0)
  const editDescuentoGlobalVal = editFormData.descuentoGlobal || 0
  const editDescuentoTotal = editDescuentoItems + editDescuentoGlobalVal
  const editIva = (editFormData.ivaAplicable ? (editSubtotalBruto - editDescuentoTotal) * 0.19 : 0)
  const editTotal = editSubtotalBruto - editDescuentoTotal + editIva

  const editProductosFiltrados = editProductSearch
    ? productosInventario.filter((p: any) => {
        const s = editProductSearch.toLowerCase()
        return (p.nombre || "").toLowerCase().includes(s) || (p.codigo || "").toLowerCase().includes(s) || (p.codigo_barras || "").toLowerCase().includes(s)
      })
    : productosInventario

  const editClientesFiltrados = editClienteSearch
    ? editClientesBusqueda
    : editClientesIniciales

  const detailProds = (selectedFactura?.productos as any[]) || []
  // Adjust quantities by subtracting returned amounts
  const devProdMap = new Map(detalleDevProductos.map((d) => [`${d.codigo}|${d.nombre}`, d.cantidadDevuelta]))
  const detailProdsAdjusted = detailProds.map((p: any) => {
    const key = `${p.codigo || ""}|${p.nombre || ""}`
    const devQty = devProdMap.get(key) || 0
    return { ...p, cantidadDevuelta: devQty, cantidadRestante: Math.max(0, (p.cantidad || 0) - devQty) }
  })
  const detailTotalBruto = detailProdsAdjusted.reduce(
    (s: number, p: any) => s + (p.cantidadRestante || 0) * (p.precioUnitario || p.precio || p.vrVenta || 0), 0
  )
  const detailDescGlobal = selectedFactura?.descuentoGlobal || 0
  const detailSubtotal = selectedFactura?.subtotal || detailTotalBruto || 0

  const detailRows = detailProdsAdjusted.map((producto: any, idx: number) => {
    const cantidad = producto.cantidadRestante || 0
    const cantidadDevuelta = producto.cantidadDevuelta || 0
    const precio = producto.precioUnitario || producto.precio || producto.vrVenta || 0
    const bruto = cantidad * precio
    const storedItemTotal = producto.total || producto.subtotal || 0
    const diffBruto = bruto - storedItemTotal
    const descItemInferido = storedItemTotal && diffBruto > 0 ? diffBruto : 0
    const descBruto = producto.descuentoBruto || 0
    const descPorcentaje = producto.descuentoPorcentaje || 0
    const descItemExplicito = descBruto
      ? descBruto
      : descPorcentaje
        ? bruto * (descPorcentaje / 100)
        : descItemInferido
    const proporcion = detailTotalBruto ? bruto / detailTotalBruto : 0
    const descuentoValor = descItemExplicito + detailDescGlobal * proporcion
    const descPct = bruto ? (descuentoValor / bruto) * 100 : 0
    const totalLinea = bruto - descuentoValor
    const hasDiscount = descuentoValor > 0
    return {
      idx,
      productName: producto.nombre || producto.descripcion || `Producto ${idx + 1}`,
      codigoVisibleFinal: producto.codigo || producto.referencia || producto.sku || "-",
      cantidad, cantidadDevuelta, precio, totalLinea,
      descPctStr: hasDiscount ? `${descPct.toFixed(1)}%` : "-",
      descValStr: hasDiscount ? `-${formatCurrency(descuentoValor)}` : "-",
    }
  })

  return (
    <ProtectedRoute>
      <div className="space-y-4 pt-5">
        <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-start 2xl:justify-between">
          <div className="shrink-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Facturas de Ventas
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Gestiona, consulta, crea devoluciones y anula las facturas de ventas
            </p>
          </div>

          {/* ── Tarjetas resumen ── */}
          <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-4">
            <div className="flex min-w-0 items-center gap-2.5 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700 px-3 py-2.5 text-white shadow-sm">
              <DollarSign className="h-5 w-5 shrink-0 text-blue-200" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-blue-100">Total Facturado</p>
                <p className="truncate text-base font-bold leading-tight">{formatCurrency(totalFacturado)}</p>
                <p className="text-[11px] leading-tight text-blue-200">{facturasActivas.length} activas</p>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2.5 rounded-lg bg-gradient-to-br from-emerald-600 to-emerald-700 px-3 py-2.5 text-white shadow-sm">
              <Package className="h-5 w-5 shrink-0 text-emerald-200" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-emerald-100">Afectan Inventario</p>
                <p className="text-base font-bold leading-tight">{facturasConAfecto}</p>
                <p className="truncate text-[11px] leading-tight text-emerald-200">{formatCurrency(facturasActivas.filter((f) => !f.noAfectaInventario).reduce((s, f) => s + (f.vrFactura || 0), 0))}</p>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2.5 rounded-lg bg-gradient-to-br from-orange-600 to-orange-700 px-3 py-2.5 text-white shadow-sm">
              <TrendingUp className="h-5 w-5 shrink-0 text-orange-200" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-orange-100">Fuera de Inventario</p>
                <p className="text-base font-bold leading-tight">{facturasActivas.filter((f) => f.noAfectaInventario).length}</p>
                <p className="truncate text-[11px] leading-tight text-orange-200">{formatCurrency(facturasActivas.filter((f) => f.noAfectaInventario).reduce((s, f) => s + (f.vrFactura || 0), 0))}</p>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2.5 rounded-lg bg-gradient-to-br from-red-600 to-red-700 px-3 py-2.5 text-white shadow-sm">
              <Ban className="h-5 w-5 shrink-0 text-red-200" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-red-100">Anuladas</p>
                <p className="text-base font-bold leading-tight">{facturasAnuladas.length}</p>
                <p className="truncate text-[11px] leading-tight text-red-200">{formatCurrency(facturasAnuladas.reduce((s, f) => s + (f.vrFactura || 0), 0))}</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Búsqueda + Filtros ── */}
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Buscar por cliente, empresa, factura, vendedor o población..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="h-9 rounded-lg border-slate-200 bg-white pl-9 text-sm text-slate-700 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {/* Vendedor */}
          <Select value={filterVendedor} onValueChange={setFilterVendedor}>
            <SelectTrigger className="h-9 w-40 bg-white text-xs dark:bg-slate-900">
              <SelectValue placeholder="Vendedor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los vendedores</SelectItem>
              {vendedoresUnicos.map((v) => (
                <SelectItem key={v} value={v}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Estado */}
          <Select value={filterEstado} onValueChange={setFilterEstado}>
            <SelectTrigger className="h-9 w-40 bg-white text-xs dark:bg-slate-900">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los estados</SelectItem>
              <SelectItem value="activas">Activas</SelectItem>
              <SelectItem value="afecta">Afecta inventario</SelectItem>
              <SelectItem value="fuera">Fuera de inventario</SelectItem>
              <SelectItem value="anuladas">Anuladas</SelectItem>
            </SelectContent>
          </Select>

          {/* Método pago */}
          <Select value={filterMetodoPago} onValueChange={setFilterMetodoPago}>
            <SelectTrigger className="h-9 w-40 bg-white text-xs dark:bg-slate-900">
              <SelectValue placeholder="Método pago" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los métodos</SelectItem>
              {metodosPagoUnicos.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Condición */}
          <Select value={filterCondicion} onValueChange={setFilterCondicion}>
            <SelectTrigger className="h-9 w-44 bg-white text-xs dark:bg-slate-900">
              <SelectValue placeholder="Condición" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas las condiciones</SelectItem>
              {condicionesUnicas.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Fecha desde */}
          <div className="flex items-center gap-1">
            <span className="whitespace-nowrap text-xs text-slate-500">Desde</span>
            <Input
              type="date"
              value={filterDesde}
              onChange={(e) => setFilterDesde(e.target.value)}
              className="h-9 w-[140px] bg-white text-xs dark:bg-slate-900"
            />
          </div>

          {/* Fecha hasta */}
          <div className="flex items-center gap-1">
            <span className="whitespace-nowrap text-xs text-slate-500">Hasta</span>
            <Input
              type="date"
              value={filterHasta}
              onChange={(e) => setFilterHasta(e.target.value)}
              className="h-9 w-[140px] bg-white text-xs dark:bg-slate-900"
            />
          </div>

          {/* Limpiar filtros */}
          {(filterVendedor !== "todos" || filterEstado !== "todos" || filterMetodoPago !== "todos" || filterCondicion !== "todos" || filterDesde || filterHasta) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9 gap-1 text-xs text-slate-500 hover:text-slate-700"
              onClick={() => {
                setFilterVendedor("todos")
                setFilterEstado("todos")
                setFilterMetodoPago("todos")
                setFilterCondicion("todos")
                setFilterDesde("")
                setFilterHasta("")
              }}
            >
              <X className="h-3 w-3" />
              Limpiar
            </Button>
          )}

          {/* Descarga masiva */}
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-1 border-blue-300 text-xs text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-400 dark:hover:bg-blue-950"
            onClick={() => setBulkOpen(true)}
          >
            <FolderDown className="h-4 w-4" />
            Descarga masiva
          </Button>
        </div>

        {/* ── Dialog Descarga Masiva ── */}
        <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FolderDown className="h-5 w-5 text-blue-600" />
                Descargar facturas en masivo
              </DialogTitle>
              <DialogDescription>
                Descarga todas las facturas dentro de un rango de números en un archivo ZIP comprimido.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label className="text-xs text-slate-500">Desde No.</Label>
                  <Input
                    placeholder="Ej: FAC-0001"
                    value={bulkDesde}
                    onChange={(e) => setBulkDesde(e.target.value)}
                    disabled={bulkDescargando}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs text-slate-500">Hasta No.</Label>
                  <Input
                    placeholder="Ej: FAC-0050"
                    value={bulkHasta}
                    onChange={(e) => setBulkHasta(e.target.value)}
                    disabled={bulkDescargando}
                  />
                </div>
              </div>

              {bulkDescargando && (
                <div className="grid gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generando PDFs... {bulkProgreso}%
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-200"
                      style={{ width: `${bulkProgreso}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setBulkOpen(false)} disabled={bulkDescargando}>
                Cancelar
              </Button>
              <Button onClick={handleDescargaMasiva} disabled={bulkDescargando || !bulkDesde.trim() || !bulkHasta.trim()}>
                {bulkDescargando ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Descargando...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    Descargar ZIP
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ── Tabla ── */}
        <Card className="gap-0 overflow-hidden rounded-lg border border-slate-200 py-0 shadow-sm dark:border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-700 dark:bg-slate-900">
            <CardTitle className="flex items-center gap-2 text-base text-slate-900 dark:text-white">
              <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Listado de Facturas
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {filtradas.length} facturas encontradas
            </p>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <div className="p-12 flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span>Cargando facturas...</span>
              </div>
            ) : filtradas.length === 0 ? (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400">
                No hay facturas para mostrar
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-slate-300 bg-slate-100 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-800">
                      <TableHead className="h-auto px-6 py-2.5 font-bold text-slate-900 dark:text-white">No. Factura</TableHead>
                      <TableHead className="h-auto px-6 py-2.5 font-bold text-slate-900 dark:text-white">Cliente</TableHead>
                      <TableHead className="hidden h-auto px-6 py-2.5 font-bold text-slate-900 dark:text-white lg:table-cell">Empresa</TableHead>
                      <TableHead className="hidden h-auto px-6 py-2.5 font-bold text-slate-900 dark:text-white xl:table-cell">Población</TableHead>
                      <TableHead className="hidden h-auto px-6 py-2.5 font-bold text-slate-900 dark:text-white md:table-cell">Vendedor</TableHead>
                      <TableHead className="h-auto px-6 py-2.5 font-bold text-slate-900 dark:text-white">Fecha</TableHead>
                      <TableHead className="hidden h-auto px-6 py-2.5 font-bold text-slate-900 dark:text-white xl:table-cell">Método Pago</TableHead>
                      <TableHead className="h-auto px-6 py-2.5 text-right font-bold text-slate-900 dark:text-white">Total</TableHead>
                      <TableHead className="h-auto px-6 py-2.5 text-center font-bold text-slate-900 dark:text-white">Estado</TableHead>
                      <TableHead className="hidden h-auto px-6 py-2.5 text-center font-bold text-slate-900 dark:text-white lg:table-cell">Devolucion</TableHead>
                      <TableHead className="sticky right-0 z-10 h-auto bg-slate-100 px-6 py-2.5 text-center font-bold text-slate-900 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.1)] dark:bg-slate-800 dark:text-white">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {paginatedFacturas.map((factura) => (
                      <TableRow
                        key={factura.id}
                        className={`border-b border-slate-200 dark:border-slate-700 transition-colors animate-fade-in ${
                          factura.anulada
                            ? "bg-red-50/40 dark:bg-red-950/20 hover:bg-red-50 dark:hover:bg-red-950/30"
                            : factura.devolucionEstado === "Aprobada"
                            ? "bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border-l-4 border-l-emerald-500"
                            : factura.devolucionEstado && factura.devolucionEstado !== "Ninguna"
                            ? "bg-purple-50/50 dark:bg-purple-950/20 hover:bg-purple-50 dark:hover:bg-purple-950/30"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        }`}
                      >
                        <TableCell className="px-6 py-2.5">
                          <span
                            className={`font-mono font-bold text-sm ${
                              factura.anulada
                                ? "line-through text-slate-400 dark:text-slate-600"
                                : factura.devolucionEstado === "Aprobada"
                                ? "line-through text-emerald-700 dark:text-emerald-400"
                                : "text-blue-600 dark:text-blue-400"
                            }`}
                          >
                            {factura.noFactura}
                          </span>
                        </TableCell>

                        <TableCell className={`font-semibold px-4 py-2.5 max-w-[220px] whitespace-normal break-words ${
                          factura.devolucionEstado === "Aprobada" ? "line-through text-slate-500 dark:text-slate-400" : "text-slate-900 dark:text-white"
                        }`}>
                          <span className="line-clamp-2">{factura.nombreCliente}</span>
                        </TableCell>

                        <TableCell className="text-slate-700 dark:text-slate-300 px-4 py-2.5 hidden lg:table-cell text-sm max-w-[180px] whitespace-normal break-words">
                          <span className="line-clamp-2">{factura.razonSocial}</span>
                        </TableCell>

                        <TableCell className="px-6 py-2.5 hidden xl:table-cell">
                          <span className="flex items-center gap-1 text-sm text-slate-700 dark:text-slate-300">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {factura.poblacion}
                          </span>
                        </TableCell>

                        <TableCell className="text-slate-700 dark:text-slate-300 px-6 py-2.5 hidden md:table-cell text-sm">
                          {factura.vendedor}
                        </TableCell>

                        <TableCell className="text-slate-600 dark:text-slate-400 px-6 py-2.5 text-sm">
                          {factura.fecha ? new Date(factura.fecha).toLocaleDateString("es-CO") : "—"}
                        </TableCell>

                        <TableCell className="px-6 py-2.5 hidden xl:table-cell">
                          <span className="flex items-center gap-1 text-sm text-slate-700 dark:text-slate-300">
                            <CreditCard className="h-3.5 w-3.5 text-slate-400" />
                            {factura.metodoPago || "—"}
                          </span>
                        </TableCell>

                        <TableCell className="text-right px-6 py-2.5">
                          {factura.devolucionEstado === "Aprobada" ? (
                            <div className="text-right">
                              <p className="text-sm text-slate-400 line-through">
                                {formatCurrency(factura.vrFactura || factura.subtotal || 0)}
                              </p>
                              <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                                {formatCurrency(
                                  Math.max(0, (factura.vrFactura || factura.total || 0) - (factura.totalDevuelto || 0))
                                )}
                              </p>
                              <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                                NOTA CRÉDITO - {formatCurrency(factura.totalDevuelto || 0)}
                              </p>
                            </div>
                          ) : (
                            <span
                              className={`font-bold text-lg ${
                                factura.anulada ? "text-slate-400 line-through" : "text-slate-900 dark:text-white"
                              }`}
                            >
                              {formatCurrency(factura.vrFactura || factura.total || 0)}
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="text-center px-6 py-2.5">
                          {factura.anulada ? (
                            <Badge className="bg-red-600 hover:bg-red-700 text-white border-0">Anulada</Badge>
                          ) : factura.noAfectaInventario ? (
                            <Badge className="bg-orange-600 hover:bg-orange-700 text-white border-0">Fuera</Badge>
                          ) : (
                            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white border-0">Afecta</Badge>
                          )}
                        </TableCell>

                        <TableCell className="text-center px-6 py-2.5 hidden lg:table-cell">
                          {factura.devolucionEstado === "Aprobada" ? (
                            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white border-0 text-xs">
                              <CreditCard className="h-3 w-3 mr-1" />
                              Nota Credito
                            </Badge>
                          ) : factura.devolucionEstado && factura.devolucionEstado !== "Ninguna" ? (
                            <Badge className={`${
                              factura.devolucionEstado === "Pendiente" ? "bg-amber-600 hover:bg-amber-700" :
                              factura.devolucionEstado === "Rechazada" ? "bg-red-600 hover:bg-red-700" :
                              factura.devolucionEstado === "Completada" ? "bg-blue-600 hover:bg-blue-700" :
                              "bg-slate-500 hover:bg-slate-600"
                            } text-white border-0 text-xs`}>
                              <RotateCcw className="h-3 w-3 mr-1" />
                              {factura.devolucionEstado}
                            </Badge>
                          ) : (
                            <span className="text-slate-400 text-xs">Sin devolucion</span>
                          )}
                        </TableCell>

                        <TableCell className="text-center px-2 py-2 sticky right-0 bg-white dark:bg-slate-900 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.1)] z-10">
                          <div className="flex items-center justify-center gap-0.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenDetail(factura)}
                              className="h-7 w-7 p-0 text-green-600 hover:bg-green-50 dark:hover:bg-green-950"
                              title="Ver detalle de la factura"
                            >
                              <FileText className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenFactura(factura)}
                              className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
                              title="Vista previa de factura"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>

                            {!factura.anulada && factura.devolucionEstado !== "Aprobada" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenEdit(factura)}
                                className="h-7 w-7 p-0 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950"
                                title="Editar factura"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {!factura.anulada && factura.devolucionEstado !== "Aprobada" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenDevolucion(factura)}
                                className="h-7 w-7 p-0 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950"
                                title="Crear devolucion"
                              >
                                <ArrowLeftRight className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {factura.devolucionEstado === "Aprobada" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenNotaCredito(factura)}
                                className="h-7 w-7 p-0 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                                title="Descargar Nota de Credito"
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {!factura.anulada && factura.ventaId && !ventasConEntrega.has(factura.ventaId) && factura.devolucionEstado !== "Aprobada" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenAsignarDistribuidor(factura)}
                                className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
                                title="Asignar distribuidor / crear entrega"
                              >
                                <Truck className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {!factura.anulada && factura.devolucionEstado !== "Aprobada" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenAnulacion(factura)}
                                className="h-7 w-7 p-0 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                                title="Anular factura"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {filtradas.length > PAGE_SIZE && (
              <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 dark:border-slate-700">
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  {filtradas.length} facturas — Página {currentPage} de {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                  >
                    ← Anterior
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                  >
                    Siguiente →
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Dialog detalle ── */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="w-[96vw] max-w-[96vw] sm:w-[1280px] sm:max-w-[1280px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
                <FileText className="h-5 w-5 text-blue-600" />
                Detalle de Factura
              </DialogTitle>
              <DialogDescription className="text-slate-500 dark:text-slate-400">
                Información completa de la factura seleccionada
              </DialogDescription>
            </DialogHeader>

            {selectedFactura && (
              <div className="space-y-5 mt-2">
                {selectedFactura.anulada && (
                  <div className="flex items-start gap-3 p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                    <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-800 dark:text-red-400">Factura Anulada</p>
                      <p className="text-sm text-red-700 dark:text-red-500 mt-1">{selectedFactura.motivoAnulacion}</p>
                      {selectedFactura.anuladaPor && (
                        <p className="text-xs text-red-600 dark:text-red-600 mt-1">Por: {selectedFactura.anuladaPor}</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase flex items-center gap-1">
                      <Hash className="h-3 w-3" /> No. Factura
                    </p>
                    <p className="font-mono font-bold text-blue-600 dark:text-blue-400 mt-1 text-lg">
                      {selectedFactura.noFactura}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> Fecha
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-1">
                      {selectedFactura.fecha ? new Date(selectedFactura.fecha).toLocaleDateString("es-CO") : "—"}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">
                      Condicion de pago
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-1">
                      {selectedFactura.condicionPago || "Contado"}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">
                      Metodo de pago
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-1">
                      {selectedFactura.metodoPago || "Efectivo"}
                    </p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-slate-600" /> Información del Cliente
                  </h4>
                  <div className="space-y-2 text-sm p-4 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div><p className="text-xs text-slate-500 font-semibold">Nombre</p><p className="font-medium">{selectedFactura.nombreCliente}</p></div>
                    {selectedFactura.razonSocial && <div><p className="text-xs text-slate-500 font-semibold">Razón Social</p><p className="font-medium">{selectedFactura.razonSocial}</p></div>}
                    {selectedFactura.poblacion && <div><p className="text-xs text-slate-500 font-semibold">Población</p><p className="font-medium">{selectedFactura.poblacion}</p></div>}
                    {selectedFactura.direccion && <div><p className="text-xs text-slate-500 font-semibold">Dirección</p><p className="font-medium">{selectedFactura.direccion}</p></div>}
                    <div><p className="text-xs text-slate-500 font-semibold">Vendedor</p><p className="font-medium">{selectedFactura.vendedor}</p></div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShoppingCart className="h-4 w-4 text-emerald-600" /> Productos ({selectedFactura.productos?.length || 0})
                  </h4>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-100 dark:bg-slate-800">
                          <TableHead className="font-bold text-xs py-3 px-4">#</TableHead>
                          <TableHead className="font-bold text-xs py-2 px-3">Código</TableHead>
                          <TableHead className="font-bold text-xs py-2 px-3">Descripción</TableHead>
                          <TableHead className="font-bold text-xs py-2 px-3 text-center">Cant.</TableHead>
                          <TableHead className="font-bold text-xs py-2 px-3 text-center text-amber-600">Dev.</TableHead>
                          <TableHead className="font-bold text-xs py-2 px-3 text-right">P. Unit.</TableHead>
                          <TableHead className="font-bold text-xs py-2 px-3 text-center">Desc.%</TableHead>
                          <TableHead className="font-bold text-xs py-2 px-3 text-right">Valor Desc.</TableHead>
                          <TableHead className="font-bold text-xs py-2 px-3 text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailRows.map((row) => (
                          <TableRow key={row.idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <TableCell className="py-3 px-4 text-sm text-center text-slate-600 dark:text-slate-400">{row.idx + 1}</TableCell>
                            <TableCell className="py-3 px-4 text-sm font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{row.codigoVisibleFinal}</TableCell>
                            <TableCell className="py-3 px-4 text-sm font-medium text-slate-900 dark:text-white max-w-[240px] truncate">{row.productName}</TableCell>
                            <TableCell className="py-3 px-4 text-sm text-center text-slate-700 dark:text-slate-300">{row.cantidad}</TableCell>
                            <TableCell className="py-3 px-4 text-sm text-center text-amber-600 dark:text-amber-400 font-semibold">{row.cantidadDevuelta || "—"}</TableCell>
                            <TableCell className="py-3 px-4 text-sm text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">{formatCurrency(row.precio)}</TableCell>
                            <TableCell className="py-3 px-4 text-sm text-center text-orange-600 font-semibold">{row.descPctStr}</TableCell>
                            <TableCell className="py-3 px-4 text-sm text-right text-red-600 font-semibold whitespace-nowrap">{row.descValStr}</TableCell>
                            <TableCell className="py-3 px-4 text-sm text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">{formatCurrency(row.totalLinea)}</TableCell>
                          </TableRow>
                        ))}
                        {detailRows.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={8} className="py-4 text-center text-sm text-slate-500">Sin productos</TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Productos Devueltos (Nota Credito) */}
                {detalleDevProductos.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-2">
                      <RotateCcw className="h-4 w-4" /> Productos Devueltos ({detalleDevProductos.length})
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-amber-200 dark:border-amber-800">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-amber-50 dark:bg-amber-950/30">
                            <TableHead className="font-bold text-xs py-2 px-3 text-amber-800 dark:text-amber-300">#</TableHead>
                            <TableHead className="font-bold text-xs py-2 px-3 text-amber-800 dark:text-amber-300">Código</TableHead>
                            <TableHead className="font-bold text-xs py-2 px-3 text-amber-800 dark:text-amber-300">Descripción</TableHead>
                            <TableHead className="font-bold text-xs py-2 px-3 text-center text-amber-800 dark:text-amber-300">Devueltos</TableHead>
                            <TableHead className="font-bold text-xs py-2 px-3 text-right text-amber-800 dark:text-amber-300">Subtotal</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detalleDevProductos.map((prod, idx) => (
                            <TableRow key={idx} className="hover:bg-amber-50/50 dark:hover:bg-amber-950/20">
                              <TableCell className="py-2 px-3 text-sm text-center text-slate-600">{idx + 1}</TableCell>
                              <TableCell className="py-2 px-3 text-sm font-mono text-slate-700 dark:text-slate-300">{prod.codigo || "—"}</TableCell>
                              <TableCell className="py-2 px-3 text-sm font-medium text-slate-900 dark:text-white">{prod.nombre}</TableCell>
                              <TableCell className="py-2 px-3 text-sm text-center font-semibold text-amber-700 dark:text-amber-400">{prod.cantidadDevuelta}</TableCell>
                              <TableCell className="py-2 px-3 text-sm text-right font-bold text-amber-700 dark:text-amber-400">{formatCurrency(prod.subtotal)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}

                <Separator />

                {/* ── TOTALES ── */}
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm">
                  {detailSubtotal ? (
                    <div className="flex justify-between items-center px-4 py-3 bg-slate-50 dark:bg-slate-800/60">
                      <div className="flex items-center gap-2">
                        <div className="w-1 h-4 rounded-full bg-slate-400 dark:bg-slate-500" />
                        <span className="text-sm font-semibold text-slate-600 dark:text-slate-400 tracking-wide uppercase">Subtotal</span>
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-white tabular-nums">{formatCurrency(detailSubtotal)}</span>
                    </div>
                  ) : null}

                  {(selectedFactura.descuentoTotal || selectedFactura.descuentoGlobal) ? (
                    <div className="flex justify-between items-center px-4 py-3 bg-red-50 dark:bg-red-950/30 border-t border-red-100 dark:border-red-900/40">
                      <div className="flex items-center gap-2">
                        <div className="w-1 h-4 rounded-full bg-red-400" />
                        <span className="text-sm font-semibold text-red-600 dark:text-red-400 tracking-wide uppercase">Descuento</span>
                      </div>
                      <span className="font-bold text-red-600 dark:text-red-400 tabular-nums">
                        -{formatCurrency(selectedFactura.descuentoTotal || selectedFactura.descuentoGlobal || 0)}
                      </span>
                    </div>
                  ) : null}

                  {(selectedFactura.ivaAplicable && selectedFactura.iva) ? (
                    <div className="flex justify-between items-center px-4 py-3 bg-purple-50 dark:bg-purple-950/20 border-t border-purple-100 dark:border-purple-900/40">
                      <div className="flex items-center gap-2">
                        <div className="w-1 h-4 rounded-full bg-purple-400" />
                        <span className="text-sm font-semibold text-purple-600 dark:text-purple-400 tracking-wide uppercase">IVA (19%)</span>
                      </div>
                      <span className="font-semibold text-purple-700 dark:text-purple-400 tabular-nums">
                        {formatCurrency(selectedFactura.iva || 0)}
                      </span>
                    </div>
                  ) : null}

                  {/* Nota Credito */}
                  {selectedFactura.devolucionEstado === "Aprobada" && (
                    <div className="flex justify-between items-center px-4 py-2 bg-amber-50 dark:bg-amber-950/30 border-t border-amber-200 dark:border-amber-800">
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-amber-600" />
                        <span className="font-semibold text-amber-700 dark:text-amber-400 text-sm tracking-wide">NOTA CRÉDITO</span>
                      </div>
                      <span className="font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                        - {formatCurrency(selectedFactura.totalDevuelto || 0)}
                      </span>
                    </div>
                  )}

                  {/* Total Final */}
                  <div className="flex justify-between items-center px-4 py-4 bg-blue-600 dark:bg-blue-700">
                    <div className="flex items-center gap-2">
                      <div className="w-1 h-5 rounded-full bg-blue-300" />
                      <span className="font-bold text-white text-sm tracking-widest uppercase">Total Factura</span>
                    </div>
                    <span className="font-extrabold text-white text-xl tabular-nums">
                      {formatCurrency(
                        Math.max(0, (selectedFactura.vrFactura || selectedFactura.total || 0) - (selectedFactura.totalDevuelto || 0))
                      )}
                    </span>
                  </div>
                </div>

                <Separator />

              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ── Dialog anulación ── */}
        <AlertDialog open={anulacionOpen} onOpenChange={setAnulacionOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-red-700 dark:text-red-400">
                <Ban className="h-5 w-5" />
                Anular Factura
              </AlertDialogTitle>

              <AlertDialogDescription asChild>
      <div className="space-y-4 pt-4">
                  {facturaToAnular && (
                    <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                      <p className="text-sm text-slate-700 dark:text-slate-300">
                        Estás por anular la factura{" "}
                        <span className="font-bold text-blue-600 dark:text-blue-400">{facturaToAnular.noFactura}</span>{" "}
                        de <span className="font-semibold text-slate-900 dark:text-white">{facturaToAnular.nombreCliente}</span>{" "}
                        por un valor de{" "}
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(facturaToAnular.vrFactura || facturaToAnular.total || 0)}
                        </span>.
                      </p>
                    </div>
                  )}

                  <div className="bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg border border-amber-200 dark:border-amber-800 flex gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-800 dark:text-amber-400 font-medium">
                      Esta acción no se puede deshacer. La factura quedará marcada como anulada permanentemente.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Motivo de anulación <span className="text-red-500">*</span>
                    </Label>
                    <Textarea
                      value={motivoAnulacion}
                      onChange={(e) => setMotivoAnulacion(e.target.value)}
                      placeholder="Ingresa la razón por la cual se anula esta factura..."
                      rows={3}
                      className="resize-none border-slate-300 dark:border-slate-600"
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400">{motivoAnulacion.length}/200 caracteres</p>
                  </div>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={anulando} className="bg-transparent">Cancelar</AlertDialogCancel>
              <Button
                onClick={handleAnular}
                disabled={anulando || !motivoAnulacion.trim()}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {anulando ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Anulando...</>
                ) : (
                  <><Ban className="h-4 w-4 mr-2" />Anular Factura</>
                )}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ── Dialog descarga PDF ── */}
        <Dialog open={facturaOpen && !!selectedFacturaDescarga} onOpenChange={setFacturaOpen}>
          <DialogContent className="w-[94vw] max-w-[94vw] sm:w-[1020px] sm:max-w-[1020px] max-h-[90vh] overflow-y-auto">
            {selectedFacturaDescarga && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-blue-600" />
                    Vista previa de factura
                  </DialogTitle>
                  <DialogDescription>
                    Factura Nº {selectedFacturaDescarga.noFactura} — {selectedFacturaDescarga.nombreCliente}
                  </DialogDescription>
                </DialogHeader>

                <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm bg-slate-100 dark:bg-slate-900" style={{ height: "78vh" }}>
                  {cargandoVistaPrevia ? (
                    <div className="h-full flex items-center justify-center">
                      <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span className="text-sm font-medium">Generando vista previa...</span>
                      </div>
                    </div>
                  ) : facturaPreviewUrl ? (
                    <embed
                      src={facturaPreviewUrl + "#toolbar=1&navpanes=0&scrollbar=1&zoom=page-fit"}
                      type="application/pdf"
                      className="h-full w-full"
                    />
                  ) : (
                    <div className="h-full flex items-center justify-center px-6 text-center text-sm text-slate-500 dark:text-slate-400">
                      No se pudo generar la vista previa del PDF.
                    </div>
                  )}
                </div>

                {/* Vista previa compacta */}
                <div className="hidden rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                  {/* Mini header azul */}
                  <div className="bg-blue-600 px-4 py-3 flex justify-between items-center">
                    <span className="text-white font-bold text-sm">FACTURA</span>
                    <span className="text-blue-100 font-mono text-sm">{selectedFacturaDescarga.noFactura}</span>
                  </div>

                  <div className="p-5 space-y-4 bg-white dark:bg-slate-900">
                    {/* Cliente */}
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-slate-500 font-semibold uppercase">Cliente</p>
                        <p className="font-semibold text-slate-900 dark:text-white">{selectedFacturaDescarga.nombreCliente}</p>
                        {selectedFacturaDescarga.poblacion && (
                          <p className="text-slate-500 text-xs">{selectedFacturaDescarga.poblacion}</p>
                        )}
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 font-semibold uppercase">Fecha</p>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {selectedFacturaDescarga.fecha
                            ? new Date(selectedFacturaDescarga.fecha).toLocaleDateString("es-CO")
                            : "—"}
                        </p>
                        <p className="text-xs text-slate-500">Vendedor: {selectedFacturaDescarga.vendedor}</p>
                      </div>
                    </div>

                    <Separator />

                    {/* Productos resumido */}
                    <div>
                      <p className="text-xs text-slate-500 font-semibold uppercase mb-3">
                        Productos ({selectedFacturaDescarga.productos?.length || 0})
                      </p>
                      <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                        {(selectedFacturaDescarga.productos || []).slice(0, 4).map((p: any, i) => (
                          <div key={i} className="flex items-start justify-between gap-4 rounded-md bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
                            <div className="min-w-0 space-y-1">
                              <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                {p.codigo || p.referencia || p.sku || "—"}
                              </p>
                              <p className="truncate max-w-[320px] font-medium text-slate-900 dark:text-white">
                                {p.nombre || p.descripcion || `Producto ${i + 1}`}
                              </p>
                            </div>
                            <span className="font-mono whitespace-nowrap">
                              {p.cantidad}× {formatCurrency(p.precioUnitario || p.precio || p.vrVenta || 0)}
                            </span>
                          </div>
                        ))}
                        {(selectedFacturaDescarga.productos?.length || 0) > 4 && (
                          <p className="text-xs text-slate-400">
                            +{(selectedFacturaDescarga.productos?.length || 0) - 4} productos más...
                          </p>
                        )}
                      </div>
                    </div>

                    <Separator />

                    {/* Total */}
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        {selectedFacturaDescarga.ivaAplicable ? "Total con IVA:" : "Total:"}
                      </span>
                      <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
                        {formatCurrency(selectedFacturaDescarga.vrFactura || selectedFacturaDescarga.total || 0)}
                      </span>
                    </div>
                  </div>
                </div>

                <DialogFooter className="mt-2">
                  <Button variant="outline" onClick={() => setFacturaOpen(false)}>Cerrar</Button>
                  {facturaPreviewUrl && (
                    <Button
                      variant="outline"
                      onClick={() => window.open(facturaPreviewUrl, "_blank")}
                      className="gap-2"
                    >
                      <Eye className="h-4 w-4" />
                      Abrir en nueva pestaña
                    </Button>
                  )}
                  <Button
                    onClick={() => handleDescargarFacturaPDF("download")}
                    disabled={descargandoPdf}
                    className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {descargandoPdf ? (
                      <><Loader2 className="h-4 w-4 animate-spin" />Generando PDF...</>
                    ) : (
                      <><Download className="h-4 w-4" />Descargar PDF</>
                    )}
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* ── Dialog asignar distribuidor ── */}
        <Dialog open={asignarDistribuidorOpen} onOpenChange={setAsignarDistribuidorOpen}>
          <DialogContent className="sm:max-w-[440px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-blue-600" />
                Crear entrega y asignar distribuidor
              </DialogTitle>
              <DialogDescription>
                Se creará una nueva entrega para la factura{" "}
                <span className="font-semibold">{facturaParaEntrega?.noFactura}</span> de{" "}
                <span className="font-semibold">{facturaParaEntrega?.nombreCliente}</span>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Distribuidor *</Label>
                <Select value={distribuidorSeleccionado} onValueChange={setDistribuidorSeleccionado}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Selecciona un distribuidor..." />
                  </SelectTrigger>
                  <SelectContent>
                    {distribuidores.length === 0 ? (
                      <SelectItem value="none" disabled>No hay distribuidores registrados</SelectItem>
                    ) : (
                      distribuidores.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.nombre}</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setAsignarDistribuidorOpen(false)} disabled={creandoEntrega}>Cancelar</Button>
              <Button
                onClick={handleCrearEntrega}
                disabled={creandoEntrega || !distribuidorSeleccionado}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {creandoEntrega ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creando...</>
                ) : (
                  <><Truck className="h-4 w-4 mr-2" />Crear entrega</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ── Dialog editar factura ── */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="w-[98vw] max-w-[1400px] sm:max-w-[1400px] max-h-[92vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
                <Pencil className="h-5 w-5 text-blue-600" />
                Editar Factura — {facturaToEdit?.noFactura}
              </DialogTitle>
              <DialogDescription className="text-slate-500 dark:text-slate-400 sr-only">
                Editor de factura
              </DialogDescription>
            </DialogHeader>

            {facturaToEdit && (
              <div className="space-y-5 mt-1">

                {/* ── SECCIÓN: Cliente + Vendedor ───────────────────── */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 dark:bg-blue-950/30 border-b border-blue-100 dark:border-blue-900/40">
                    <Building2 className="h-4 w-4 text-blue-600" />
                    <span className="text-sm font-semibold text-blue-800 dark:text-blue-300">Cliente y Vendedor</span>
                  </div>
                  <div className="p-4 grid grid-cols-2 gap-4">
                    {/* Cliente combobox — ocupa fila completa */}
                    <div className="space-y-1.5 col-span-2">
                      <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                        Cliente <span className="text-red-500">*</span>
                      </Label>
                      <Popover open={editClienteOpen} onOpenChange={setEditClienteOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            role="combobox"
                            className="w-full justify-between border-slate-200 dark:border-slate-700 font-normal h-9"
                          >
                            <span className="truncate text-sm">
                              {editFormData.nombreCliente || "Seleccionar cliente..."}
                            </span>
                            <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[520px] p-0" align="start">
                          <Command>
                            <CommandInput
                              placeholder="Buscar por nombre o negocio..."
                              value={editClienteSearch}
                              onValueChange={setEditClienteSearch}
                            />
                            <CommandList className="max-h-60">
                              <CommandGroup>
                                {editClientesFiltrados.length === 0 ? (
                                  <div className="py-6 text-center text-sm text-muted-foreground">
                                    {editClienteSearch ? "Sin resultados." : "Escribe para buscar clientes..."}
                                  </div>
                                ) : (
                                  editClientesFiltrados.map((c: any) => (
                                    <CommandItem
                                      key={c.id}
                                      value={`${c.nombre} ${c.codigo || ""} ${c.negocio || ""} ${c.nit || ""}`}
                                      onSelect={() => {
                                        setEditFormData({
                                          ...editFormData,
                                          nombreCliente: c.nombre,
                                          razonSocial: c.negocio || c.nombre,
                                          poblacion: c.poblacion || "",
                                          direccion: c.direccion || "",
                                          telefono: c.telefono || "",
                                        })
                                        setEditClienteOpen(false)
                                        setEditClienteSearch("")
                                      }}
                                      className="cursor-pointer"
                                    >
                                      <div className="flex flex-col py-0.5 min-w-0">
                                        <span className="font-medium text-sm truncate">{c.nombre}</span>
                                        <span className="text-xs text-muted-foreground truncate">
                                          {c.codigo ? `${c.codigo} · ` : ""}
                                          {c.negocio && c.negocio !== c.nombre ? `${c.negocio} · ` : ""}
                                          {c.poblacion}
                                        </span>
                                      </div>
                                      {c.nit && (
                                        <span className="ml-auto text-[11px] text-muted-foreground/60 shrink-0">
                                          NIT: {c.nit}
                                        </span>
                                      )}
                                    </CommandItem>
                                  ))
                                )}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>

                    {/* Info del cliente — solo lectura */}
                    {editFormData.nombreCliente && (
                      <div className="col-span-2 grid grid-cols-3 gap-2">
                        {[
                          { label: "Razón Social", value: editFormData.razonSocial },
                          { label: "Población", value: editFormData.poblacion },
                          { label: "Dirección", value: editFormData.direccion },
                          { label: "Teléfono", value: editFormData.telefono },
                        ].filter(f => f.value).map(f => (
                          <div key={f.label} className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 px-3 py-2">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-0.5">{f.label}</p>
                            <p className="text-sm font-medium text-slate-800 dark:text-white truncate">{f.value}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Vendedor */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Vendedor</Label>
                      <Select
                        value={editFormData.vendedor || ""}
                        onValueChange={(v) => setEditFormData({ ...editFormData, vendedor: v })}
                      >
                        <SelectTrigger className="border-slate-200 dark:border-slate-700 h-9 text-sm">
                          <SelectValue placeholder="Seleccionar vendedor..." />
                        </SelectTrigger>
                        <SelectContent>
                          {vendedoresLista.map((v) => (
                            <SelectItem key={v} value={v}>{v}</SelectItem>
                          ))}
                          {editFormData.vendedor && !vendedoresLista.includes(editFormData.vendedor || "") && (
                            <SelectItem value={editFormData.vendedor}>{editFormData.vendedor}</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* ── SECCIÓN: Pago ─────────────────────────────────── */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-purple-50 dark:bg-purple-950/30 border-b border-purple-100 dark:border-purple-900/40">
                    <CreditCard className="h-4 w-4 text-purple-600" />
                    <span className="text-sm font-semibold text-purple-800 dark:text-purple-300">Pago y Condiciones</span>
                  </div>
                  <div className="p-4 grid grid-cols-5 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Condición de Pago</Label>
                      <Select
                        value={(editFormData as any).condicionPago || ""}
                        onValueChange={(v) => setEditFormData({ ...editFormData, condicionPago: v } as any)}
                      >
                        <SelectTrigger className="border-slate-200 dark:border-slate-700 h-9 text-sm">
                          <SelectValue placeholder="Seleccionar..." />
                        </SelectTrigger>
                        <SelectContent>
                          {["Contado", "Credito"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Método de Pago</Label>
                      <Select
                        value={(editFormData as any).metodoPago || ""}
                        onValueChange={(v) => setEditFormData({ ...editFormData, metodoPago: v } as any)}
                      >
                        <SelectTrigger className="border-slate-200 dark:border-slate-700 h-9 text-sm">
                          <SelectValue placeholder="Seleccionar..." />
                        </SelectTrigger>
                        <SelectContent>
                          {["Efectivo","Tarjeta","Transferencia","Nequi","Daviplata","Mixto","Por cobrar","Otro"].map(v => (
                            <SelectItem key={v} value={v}>{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Descuento global — % y $ sincronizados */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Desc. Global (%)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={editDescGlobalPct}
                        onChange={(e) => {
                          const pct = Number(e.target.value)
                          setEditDescGlobalPct(pct)
                          setEditFormData({ ...editFormData, descuentoGlobal: Math.round(editSubtotalBruto * pct / 100) })
                        }}
                        className="border-slate-200 dark:border-slate-700 h-9 text-sm"
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Desc. Global ($)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={editFormData.descuentoGlobal || 0}
                        onChange={(e) => {
                          const monto = Number(e.target.value)
                          setEditFormData({ ...editFormData, descuentoGlobal: monto })
                          setEditDescGlobalPct(editSubtotalBruto > 0 ? Math.round((monto / editSubtotalBruto) * 10000) / 100 : 0)
                        }}
                        className="border-slate-200 dark:border-slate-700 h-9 text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">IVA</Label>
                      <div className="h-9 flex items-center gap-2 px-3 rounded-md border border-slate-200 dark:border-slate-700 cursor-pointer"
                        onClick={() => setEditFormData({ ...editFormData, ivaAplicable: !editFormData.ivaAplicable })}>
                        <input
                          type="checkbox"
                          checked={editFormData.ivaAplicable || false}
                          onChange={(e) => setEditFormData({ ...editFormData, ivaAplicable: e.target.checked })}
                          className="h-4 w-4 accent-blue-600"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <span className="text-sm text-slate-700 dark:text-slate-300">
                          {editFormData.ivaAplicable ? "Con IVA (19%)" : "Sin IVA"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── SECCIÓN: Productos ────────────────────────────── */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/30 border-b border-emerald-100 dark:border-emerald-900/40">
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="h-4 w-4 text-emerald-600" />
                      <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                        Productos {editProds.length > 0 && <span className="font-normal text-emerald-600">({editProds.length})</span>}
                      </span>
                    </div>
                    <Popover open={editPickerOpen} onOpenChange={setEditPickerOpen}>
                      <PopoverTrigger asChild>
                        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 h-7 text-xs">
                          <Plus className="h-3 w-3" />
                          Agregar
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[420px] p-0" align="end">
                        <Command shouldFilter={false}>
                          <CommandInput
                            placeholder="Buscar por nombre o código..."
                            value={editProductSearch}
                            onValueChange={setEditProductSearch}
                          />
                          <CommandList className="max-h-64">
                            <CommandEmpty>Sin resultados.</CommandEmpty>
                            <CommandGroup>
                              {editProductosFiltrados.slice(0, 50).map((p: any) => (
                                <CommandItem
                                  key={p.id}
                                  value={p.nombre}
                                  onSelect={() => handleEditAddProducto(p)}
                                  className="cursor-pointer"
                                >
                                  <div className="flex flex-col flex-1 py-0.5 gap-0.5">
                                    <span className="font-medium text-sm">{p.codigo} — {p.nombre}</span>
                                    <span className="text-xs text-muted-foreground">
                                      Precio: {formatCurrency(p.precio_venta || p.precioVenta || p.precio || 0)} · Stock: {p.stock ?? "—"}
                                    </span>
                                  </div>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>

                  {editProds.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                      <Package className="h-8 w-8 mb-2 opacity-40" />
                      <p className="text-sm">Sin productos. Usa "Agregar".</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-50">
                          <TableHead className="text-xs font-semibold pl-4">Cód.</TableHead>
                          <TableHead className="text-xs font-semibold">Producto</TableHead>
                          <TableHead className="text-xs font-semibold text-center w-20">Cant.</TableHead>
                          <TableHead className="text-xs font-semibold text-right w-32">Precio Unit.</TableHead>
                          <TableHead className="text-xs font-semibold text-center w-20">Desc. %</TableHead>
                          <TableHead className="text-xs font-semibold text-right w-28">Desc. $</TableHead>
                          <TableHead className="text-xs font-semibold text-right w-32">Subtotal</TableHead>
                          <TableHead className="w-9" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {editProds.map((p: any, idx: number) => {
                          const qty = p.cantidad || 0
                          const price = p.precioUnitario || p.precio || p.vrVenta || 0
                          const pct = p.descuentoPorcentaje || 0
                          const descValorCalc = qty * price * (pct / 100)
                          const descValor = p.descuentoBruto != null ? p.descuentoBruto : descValorCalc
                          const lineTotal = qty * price - descValor
                          return (
                            <TableRow key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                              <TableCell className="py-1.5 pl-4 text-xs text-slate-500 w-24">{p.codigo || "—"}</TableCell>
                              <TableCell className="py-1.5">
                                <Input
                                  value={p.nombre || p.descripcion || ""}
                                  onChange={(e) => handleEditUpdateProducto(idx, "nombre", e.target.value)}
                                  className="h-7 text-xs border-slate-200 dark:border-slate-700"
                                />
                              </TableCell>
                              <TableCell className="py-1.5 text-center">
                                <Input
                                  type="number"
                                  min={1}
                                  value={qty}
                                  onChange={(e) => handleEditUpdateProducto(idx, "cantidad", Number(e.target.value))}
                                  className="h-7 text-xs text-center border-slate-200 dark:border-slate-700 w-16 mx-auto"
                                />
                              </TableCell>
                              <TableCell className="py-1.5">
                                <Input
                                  type="number"
                                  min={0}
                                  value={price}
                                  onChange={(e) => handleEditUpdateProducto(idx, "precioUnitario", Number(e.target.value))}
                                  className="h-7 text-xs text-right border-slate-200 dark:border-slate-700"
                                />
                              </TableCell>
                              <TableCell className="py-1.5 text-center">
                                <Input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={pct}
                                  onChange={(e) => handleEditUpdateProducto(idx, "descuentoPorcentaje", Number(e.target.value))}
                                  className="h-7 text-xs text-center border-slate-200 dark:border-slate-700 w-16 mx-auto"
                                />
                              </TableCell>
                              <TableCell className="py-1.5">
                                <Input
                                  type="number"
                                  min={0}
                                  value={descValor}
                                  onChange={(e) => handleEditUpdateProducto(idx, "descuentoBruto", Number(e.target.value))}
                                  className="h-7 text-xs text-right border-slate-200 dark:border-slate-700 text-amber-600 font-semibold"
                                />
                              </TableCell>
                              <TableCell className="py-1.5 text-right text-sm font-semibold text-slate-900 dark:text-white tabular-nums pr-3">
                                {formatCurrency(lineTotal)}
                              </TableCell>
                              <TableCell className="py-1.5 pr-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleEditRemoveProducto(idx)}
                                  className="h-7 w-7 p-0 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  )}

                  {/* Totales live */}
                  {editProds.length > 0 && (
                    <div className="border-t border-slate-200 dark:border-slate-700">
                      <div className="flex justify-end">
                        <div className="w-72">
                          <div className="flex justify-between items-center px-4 py-2 bg-slate-50 dark:bg-slate-800/60">
                            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Subtotal</span>
                            <span className="text-sm font-semibold tabular-nums">{formatCurrency(editSubtotalBruto)}</span>
                          </div>
                          {editDescuentoTotal > 0 && (
                            <div className="flex justify-between items-center px-4 py-2 bg-red-50 dark:bg-red-950/20">
                              <span className="text-xs font-semibold text-red-500 uppercase tracking-wide">Descuento</span>
                              <span className="text-sm font-semibold text-red-600 tabular-nums">-{formatCurrency(editDescuentoTotal)}</span>
                            </div>
                          )}
                          {editFormData.ivaAplicable && editIva > 0 && (
                            <div className="flex justify-between items-center px-4 py-2 bg-purple-50 dark:bg-purple-950/20">
                              <span className="text-xs font-semibold text-purple-500 uppercase tracking-wide">IVA (19%)</span>
                              <span className="text-sm font-semibold text-purple-600 tabular-nums">{formatCurrency(editIva)}</span>
                            </div>
                          )}
                          <div className="flex justify-between items-center px-4 py-3 bg-blue-600 dark:bg-blue-700">
                            <span className="text-xs font-bold text-white uppercase tracking-widest">Total</span>
                            <span className="text-base font-extrabold text-white tabular-nums">{formatCurrency(editTotal)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <DialogFooter className="pt-2">
                  <Button
                    variant="outline"
                    onClick={() => { setEditOpen(false); setFacturaToEdit(null); setEditFormData({}) }}
                    disabled={editando}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleEditFactura}
                    disabled={editando || !editFormData.nombreCliente}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {editando ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Guardando...</>
                    ) : (
                      <><Pencil className="h-4 w-4 mr-2" />Guardar Cambios</>
                    )}
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ── Dialog crear devolucion ── */}
        <Dialog open={devolucionOpen} onOpenChange={setDevolucionOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
                <ArrowLeftRight className="h-5 w-5 text-amber-600" />
                Crear Devolucion
              </DialogTitle>
              <DialogDescription className="text-slate-500 dark:text-slate-400">
                Factura Nº {facturaParaDevolucion?.noFactura} — {facturaParaDevolucion?.nombreCliente}
              </DialogDescription>
            </DialogHeader>

            {facturaParaDevolucion && (
              <div className="space-y-6 mt-2">
                {/* Motivo general */}
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Motivo de la Devolucion
                  </Label>
                  <Textarea
                    value={devolucionMotivoGeneral}
                    onChange={(e) => setDevolucionMotivoGeneral(e.target.value)}
                    placeholder="Describe el motivo general de la devolucion..."
                    rows={2}
                    className="border-slate-300 dark:border-slate-600"
                  />
                </div>

                <Separator />

                {/* Productos a devolver */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Package className="h-4 w-4 text-emerald-600" />
                    Productos a Devolver
                  </h4>
                  <div className="space-y-3">
                    {devolucionProductos.map((prod, idx) => (
                      <div key={idx} className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                        <div className="grid grid-cols-2 gap-3 items-end">
                          <div className="col-span-2">
                            <p className="font-medium text-slate-900 dark:text-white">{prod.nombre}</p>
                            {prod.codigo && <p className="text-xs text-slate-500">Codigo: {prod.codigo}</p>}
                          </div>
                          <div className="space-y-2">
                            <Label className="text-xs text-slate-600 dark:text-slate-400">Cantidad Facturada</Label>
                            <Input value={prod.cantidadOriginal} disabled className="bg-slate-100 dark:bg-slate-900" />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Cantidad a Devolver</Label>
                            <Input
                              type="number"
                              min={0}
                              max={prod.cantidadOriginal}
                              value={prod.cantidadDevuelta}
                              onChange={(e) => {
                                const updated = [...devolucionProductos]
                                updated[idx] = { ...updated[idx], cantidadDevuelta: Math.min(Number(e.target.value), prod.cantidadOriginal) }
                                setDevolucionProductos(updated)
                              }}
                              className="border-slate-300 dark:border-slate-600"
                            />
                          </div>
                          <div className="col-span-2 space-y-2">
                            <Label className="text-xs text-slate-600 dark:text-slate-400">Motivo (opcional)</Label>
                            <Input
                              value={prod.motivo}
                              onChange={(e) => {
                                const updated = [...devolucionProductos]
                                updated[idx] = { ...updated[idx], motivo: e.target.value }
                                setDevolucionProductos(updated)
                              }}
                              placeholder="Motivo especifico para este producto..."
                              className="border-slate-300 dark:border-slate-600"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Resumen */}
                <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <p className="font-semibold text-amber-800 dark:text-amber-400 text-sm">Informacion</p>
                  </div>
                  <ul className="text-xs text-amber-700 dark:text-amber-500 space-y-1">
                    <li>• Los productos devueltos no podran exceder la cantidad facturada</li>
                  </ul>
                </div>

                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => { setDevolucionOpen(false); setFacturaParaDevolucion(null) }}
                    disabled={creandoDevolucion}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleCrearDevolucion}
                    disabled={creandoDevolucion || devolucionProductos.filter((p) => p.cantidadDevuelta > 0).length === 0}
                    className="bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    {creandoDevolucion ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creando...</>
                    ) : (
                      <><RotateCcw className="h-4 w-4 mr-2" />Crear Devolucion</>
                    )}
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ── Dialog Nota de Credito ── */}
        <Dialog open={notaCreditoOpen} onOpenChange={setNotaCreditoOpen}>
          <DialogContent className="sm:max-w-[440px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
                <CreditCard className="h-5 w-5 text-emerald-600" />
                Descargar Nota de Credito
              </DialogTitle>
              <DialogDescription>
                Factura Nº {facturaParaNC?.noFactura} — {facturaParaNC?.nombreCliente}
              </DialogDescription>
            </DialogHeader>

            {facturaParaNC && (
              <div className="space-y-4 mt-2">
                <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <p className="font-semibold text-emerald-800 dark:text-emerald-400">Devolucion Aprobada</p>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-emerald-700 dark:text-emerald-500">Factura Original:</span>
                      <span className="font-mono font-bold text-emerald-900 dark:text-emerald-300">{facturaParaNC.noFactura}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-emerald-700 dark:text-emerald-500">Cliente:</span>
                      <span className="font-medium text-emerald-900 dark:text-emerald-300">{facturaParaNC.nombreCliente}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-emerald-700 dark:text-emerald-500">Total Devolucion:</span>
                      <span className="font-bold text-lg text-emerald-900 dark:text-emerald-300">{formatCurrency(facturaParaNC.vrDevolucion || facturaParaNC.total || 0)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    La nota de credito es un comprobante legal que respalda la devolucion de mercancia y puede usarse para fines contables.
                  </p>
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setNotaCreditoOpen(false)}>Cerrar</Button>
                  <Button
                    onClick={handleDescargarNotaCreditoPDF}
                    disabled={descargandoNC}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {descargandoNC ? (
                      <><Loader2 className="h-4 w-4 animate-spin" />Generando...</>
                    ) : (
                      <><Download className="h-4 w-4" />Descargar PDF</>
                    )}
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* AlertDialog - Confirmar Edición de Factura */}
        <AlertDialog open={showEditConfirm} onOpenChange={setShowEditConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Pencil className="h-5 w-5 text-blue-600" />
                ¿Confirmar cambios?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {facturaToEdit && (
                  <div className="space-y-3 mt-3">
                    <p>Estás por actualizar la factura <span className="font-semibold text-slate-900">{facturaToEdit.noFactura}</span></p>
                    <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Cliente:</span>
                        <span className="font-semibold">{editFormData.nombreCliente || facturaToEdit.nombreCliente}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Productos:</span>
                        <span className="font-semibold">{(editFormData.productos || facturaToEdit.productos || []).length} items</span>
                      </div>
                    </div>
                    {!facturaToEdit.noAfectaInventario && (
                      <p className="text-sm text-amber-700 dark:text-amber-400">
                        El inventario se ajustará automáticamente según los cambios en productos.
                      </p>
                    )}
                  </div>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent">Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmEditFactura}
                disabled={editando}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {editando ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirmar Cambios
                  </>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* AlertDialog - Confirmar Creación de Entrega */}
        <AlertDialog open={showEntregaConfirm} onOpenChange={setShowEntregaConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-blue-600" />
                ¿Crear Entrega?
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                {facturaParaEntrega && (
                  <div className="space-y-3 mt-3">
                    <p className="text-muted-foreground text-sm">Estás por crear una entrega para la factura <span className="font-semibold text-slate-900 dark:text-slate-100">{facturaParaEntrega.noFactura}</span></p>
                    <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Cliente:</span>
                        <span className="font-semibold">{facturaParaEntrega.nombreCliente}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Distribuidor:</span>
                        <span className="font-semibold">{distribuidores.find(d => d.id === distribuidorSeleccionado)?.nombre}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Total:</span>
                        <span className="font-bold text-blue-600 dark:text-blue-400">{formatCurrency(facturaParaEntrega.vrFactura || facturaParaEntrega.total || 0)}</span>
                      </div>
                    </div>
                    <p className="text-sm text-blue-700 dark:text-blue-400">
                      Se creará un consecutivo de entrega y se asignará al distribuidor seleccionado.
                    </p>
                  </div>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent">Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmCrearEntrega}
                disabled={creandoEntrega}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {creandoEntrega ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirmar Entrega
                  </>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ProtectedRoute>
  )
}
