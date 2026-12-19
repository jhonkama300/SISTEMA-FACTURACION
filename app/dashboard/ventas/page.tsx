"use client"

import { notif } from "@/lib/notifications"
import { ProtectedRoute } from "@/components/protected-route"
import { useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  DollarSign,
  ShoppingCart,
  Search,
  Tag,
  UserCheck,
  X,
  Check,
  Trash2,
  Plus,
  Minus,
} from "lucide-react"

import { DialogFooter } from "@/components/ui/dialog"
import { DialogDescription } from "@/components/ui/dialog"
import { DialogTitle } from "@/components/ui/dialog"
import { DialogHeader } from "@/components/ui/dialog"
import { DialogContent } from "@/components/ui/dialog"
import { Dialog } from "@/components/ui/dialog"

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
import { SelectItem } from "@/components/ui/select"
import { SelectContent } from "@/components/ui/select"
import { SelectValue } from "@/components/ui/select"
import { SelectTrigger } from "@/components/ui/select"
import { Select } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { TableCell } from "@/components/ui/table"
import { TableBody } from "@/components/ui/table"
import { TableHead } from "@/components/ui/table"
import { TableRow } from "@/components/ui/table"
import { TableHeader } from "@/components/ui/table"
import { Table } from "@/components/ui/table"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { CommandItem } from "@/components/ui/command"
import { CommandGroup } from "@/components/ui/command"
import { CommandEmpty } from "@/components/ui/command"
import { CommandList } from "@/components/ui/command"
import { CommandInput } from "@/components/ui/command"
import { Command } from "@/components/ui/command"
import { Button } from "@/components/ui/button"
import { CardContent } from "@/components/ui/card"
import { CardDescription } from "@/components/ui/card"
import { CardTitle } from "@/components/ui/card"
import { CardHeader } from "@/components/ui/card"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { useState, useEffect, useCallback, useRef } from "react"
import { getBackend, selectAll, getNextConsecutivo } from "@/lib/backend"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { useRealtimeData } from "@/hooks/use-realtime-data"
import { useIsMobile } from "@/hooks/use-mobile"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer"
import { Textarea } from "@/components/ui/textarea"
import {
  FileText,
  User,
  ChevronsUpDown,
  Package,
  Percent,
  Calculator,
  Send,
  CheckCircle2,
  Loader2,
} from "lucide-react"

// Types
interface Cliente {
  id: string
  codigo: string
  poblacion: string
  nombre: string
  negocio: string
  direccion: string
  telefono: string
  nit: string
  vendedor: string
  vendedor_id: string
}

interface Producto {
  id: string
  codigo: string
  codigoBarras?: string
  nombre: string
  descripcion: string
  precioVenta: number
  precioVentaOpcion1?: number | null
  precioVentaOpcion2?: number | null
  precioVentaOpcion3?: number | null
  precioVentaOpcion4?: number | null
  precioCompra: number
  stock: number
  categoria: string
}

interface ItemVenta {
  producto: Producto
  cantidad: number
  precioUnitario: number
  descuentoPorcentaje: number
  descuentoBruto: number
  subtotal: number
}

interface Venta {
  id: string
  fecha: string
  cliente?: Cliente
  items: ItemVenta[]
  subtotal: number
  descuentoTotal: number
  total: number
  vendedor: string
  noFactura: string
  estado: "completada" | "pendiente" | "anulada"
  condicionPago?: string
  metodoPago?: string
  noAfectaInventario?: boolean
}

const CONDICIONES_PAGO = ["Contado", "Credito"] as const
const METODOS_PAGO = ["Efectivo", "Tarjeta", "Transferencia", "Nequi", "Daviplata", "Mixto", "Por cobrar", "Otro"] as const

function FloatInput({
  value,
  onChange,
  min,
  max,
  disabled = false,
  readOnly = false,
  className,
}: {
  value: number
  onChange: (val: number) => void
  min?: number
  max?: number
  disabled?: boolean
  readOnly?: boolean
  className?: string
}) {
  const [str, setStr] = useState(String(value))

  useEffect(() => {
    setStr(String(value))
  }, [value])

  const commit = () => {
    const n = parseFloat(str)
    if (isNaN(n)) {
      const fallback = min ?? 0
      setStr(String(fallback))
      onChange(fallback)
    } else {
      let clamped = n
      if (min !== undefined) clamped = Math.max(min, clamped)
      if (max !== undefined) clamped = Math.min(max, clamped)
      if (clamped !== value || str !== String(clamped)) {
        setStr(String(clamped))
        onChange(clamped)
      }
    }
  }

  return (
    <Input
      type="number"
      min={min}
      max={max}
      value={str}
      onChange={(e) => setStr(e.target.value)}
      onBlur={commit}
      disabled={disabled}
      readOnly={readOnly}
      className={className}
    />
  )
}

function QtyInput({
  value,
  onChange,
  max,
  className,
}: {
  value: number
  onChange: (val: number) => void
  max: number
  className?: string
}) {
  const [str, setStr] = useState(String(value))

  useEffect(() => {
    setStr(String(value))
  }, [value])

  const commit = () => {
    const n = parseInt(str, 10)
    if (isNaN(n) || n < 1) {
      setStr("1")
      onChange(1)
    } else if (n > max) {
      setStr(String(max))
      onChange(max)
    } else if (n !== value) {
      onChange(n)
    } else {
      setStr(String(n))
    }
  }

  return (
    <Input
      type="number"
      min={1}
      value={str}
      onChange={(e) => setStr(e.target.value)}
      onBlur={commit}
      onFocus={(e) => e.target.select()}
      className={className}
    />
  )
}

function NativeSelect({ value, onValueChange, placeholder, disabled, children, className }: {
  value: string
  onValueChange: (v: string) => void
  placeholder: string
  disabled?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <select
      value={value || ""}
      onChange={(e) => onValueChange(e.target.value)}
      disabled={disabled}
      className={cn(
        "flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-50",
        !value && "text-muted-foreground",
        className,
      )}
    >
      {!value && <option value="" disabled>{placeholder}</option>}
      {children}
    </select>
  )
}

export default function VentasPage() {
  // State
  const { user } = useAuth()
  const { toast } = useToast()
  const router = useRouter()
  const canEditPrecios = user?.rol === "Administrador"
  const [clienteSeleccionado, setClienteSeleccionado] = useState<Cliente | null>(null)
  const [clienteOpen, setClienteOpen] = useState(false)
  const [productoOpen, setProductoOpen] = useState(false)
  const [items, setItems] = useState<ItemVenta[]>([])
  const [vendedorSeleccionado, setVendedorSeleccionado] = useState("")
  const [vendedorIdSeleccionado, setVendedorIdSeleccionado] = useState("")
  const [distribuidorSeleccionado, setDistribuidorSeleccionado] = useState("")
  const [condicionPago, setCondicionPago] = useState<(typeof CONDICIONES_PAGO)[number]>("Contado")
  const [metodoPago, setMetodoPago] = useState<(typeof METODOS_PAGO)[number]>("Efectivo")
  const [descuentoGlobal, setDescuentoGlobal] = useState(0)
  const [busquedaCliente, setBusquedaCliente] = useState("")
  const [clientesBusqueda, setClientesBusqueda] = useState<Cliente[]>([])
  const [busquedaProducto, setBusquedaProducto] = useState("")
  const [ventaExitosa, setVentaExitosa] = useState(false)
  const [ultimaVenta, setUltimaVenta] = useState<Venta | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const isProcessingRef = useRef(false)
  const [confirmVentaOpen, setConfirmVentaOpen] = useState(false)
  const [noAfectaInventario, setNoAfectaInventario] = useState(false)
  const [codigosRapidos, setCodigosRapidos] = useState("")
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set())
  const clienteSearchRef = useRef<NodeJS.Timeout | undefined>(undefined)
  const lastSearchRef = useRef("")
  const isMobile = useIsMobile()

  // Auto-fill vendedor if user is Vendedor and disable editing
  useEffect(() => {
    if (user && user.rol === "Vendedor") {
      setVendedorSeleccionado(user.nombre)
      setVendedorIdSeleccionado(user.id)
    }
  }, [user])

  // Auto-fill distribuidor if user is Distribuidor
  useEffect(() => {
    if (user && user.rol === "Distribuidor") {
      setDistribuidorSeleccionado(user.id)
    }
  }, [user])

  useEffect(() => {
    if (condicionPago === "Credito" && metodoPago === "Efectivo") {
      setMetodoPago("Por cobrar")
    }
    if (condicionPago === "Contado" && metodoPago === "Por cobrar") {
      setMetodoPago("Efectivo")
    }
  }, [condicionPago, metodoPago])

  // Server-side client search with debounce
  useEffect(() => {
    if (!busquedaCliente.trim()) { setClientesBusqueda([]); lastSearchRef.current = ""; return }
    if (clienteSearchRef.current) clearTimeout(clienteSearchRef.current)

    const currentSearch = busquedaCliente.trim()
    // Clear old results if search changed so we don't show stale matches
    if (currentSearch !== lastSearchRef.current) {
      setClientesBusqueda([])
    }

    clienteSearchRef.current = setTimeout(async () => {
      const backend = getBackend()
      const search = currentSearch
      lastSearchRef.current = search
      const isVendedor = user?.rol === "Vendedor"

      let query = backend.database
        .from("clientes")
        .select("id,codigo,poblacion,nombre,negocio,direccion,telefono,nit,vendedor,vendedor_id")
        .or(`nombre.ilike.%${search}%,codigo.ilike.%${search}%,negocio.ilike.%${search}%,nit.ilike.%${search}%`)
        .limit(50)

      if (isVendedor && user?.id) {
        query = query.eq("vendedor_id", user.id)
      }

      try {
        const { data } = await query
        // Ignore stale response if search changed while request was in flight
        if (lastSearchRef.current !== search) return

        const mapped = (data as any[] || [])
          .filter((d: any) => !isVendedor || !user?.id || d.vendedor_id === user.id)
          .map(d => ({
            id: d.id as string,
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
        setClientesBusqueda(mapped)
      } catch (error) {
        console.error("Error buscando clientes:", error)
      }
    }, 300)
  }, [busquedaCliente, user?.id, user?.rol])

  // Realtime data loading for ventas
  const loadVentasData = useCallback(async () => {
    const usuariosData = await selectAll("usuarios", {
      order: { column: "nombre", ascending: true },
      columns: "id,nombre,rol",
    })

    const vendedoresData: { id: string; nombre: string }[] = []
    const distribuidoresData: { id: string; nombre: string }[] = []
    ;(usuariosData as any[] || []).forEach(u => {
      if (u.rol === "Vendedor" && u.id && u.nombre && !vendedoresData.some(v => v.id === u.id)) {
        vendedoresData.push({ id: u.id, nombre: u.nombre })
      }
      if (u.rol === "Distribuidor" && u.nombre) {
        distribuidoresData.push({ id: u.id, nombre: u.nombre })
      }
    })

    return { clientes: [] as any[], vendedores: vendedoresData, distribuidores: distribuidoresData }
  }, [])

  const { data: ventasData, loading: dataLoading } = useRealtimeData(loadVentasData, ["usuarios"])

  const clientes = ventasData?.clientes || []
  const vendedores: { id: string; nombre: string }[] = ventasData?.vendedores || []
  const distribuidores = ventasData?.distribuidores || []
  const vendedoresOpciones = vendedorIdSeleccionado && vendedorSeleccionado && !vendedores.some(v => v.id === vendedorIdSeleccionado)
    ? [...vendedores, { id: vendedorIdSeleccionado, nombre: vendedorSeleccionado }]
    : vendedores

  // Calculated values
  const precioTotalBase = items.reduce((acc, item) => acc + (item.cantidad * item.precioUnitario), 0)
  const descuentoTotalItems = items.reduce((acc, item) => {
    const precioBase = item.cantidad * item.precioUnitario
    return acc + item.descuentoBruto + (precioBase * item.descuentoPorcentaje / 100)
  }, 0)
  const subtotal = precioTotalBase - descuentoTotalItems
  const descuentoGlobalMonto = subtotal * descuentoGlobal / 100
  const total = subtotal - descuentoGlobalMonto

  // Filtered clients
  const clientesFiltrados = useMemo(() => {
    if (!busquedaCliente) return []

    // Show server results when available (from debounced search)
    if (clientesBusqueda.length > 0) return clientesBusqueda

    // Instant client-side filtering while waiting for server
    const search = busquedaCliente.toLowerCase()
    return clientes.filter(c =>
      c.nombre.toLowerCase().includes(search) ||
      c.codigo.toLowerCase().includes(search) ||
      c.negocio.toLowerCase().includes(search) ||
      c.nit.toLowerCase().includes(search)
    )
  }, [busquedaCliente, clientes, clientesBusqueda])

  // Server-side product search with debounce
  const [productosBusqueda, setProductosBusqueda] = useState<Producto[]>([])
  const productosCacheRef = useRef<Map<string, Producto>>(new Map())
  const productoSearchRef = useRef<NodeJS.Timeout | undefined>(undefined)
  const lastProductoSearchRef = useRef("")

  useEffect(() => {
    if (productoSearchRef.current) clearTimeout(productoSearchRef.current)
    const currentSearch = busquedaProducto.trim()
    if (!currentSearch) {
      setProductosBusqueda([])
      lastProductoSearchRef.current = ""
      return
    }
    if (currentSearch.length < 2) {
      setProductosBusqueda([])
      lastProductoSearchRef.current = ""
      return
    }
    if (currentSearch !== lastProductoSearchRef.current) {
      setProductosBusqueda([])
    }

    productoSearchRef.current = setTimeout(async () => {
      const backend = getBackend()
      const search = currentSearch
      lastProductoSearchRef.current = search
      try {
        const { data } = await backend.database
          .from("productos")
          .select("id,codigo,codigo_barras,nombre,precio_venta,precio_venta_opcion1,precio_venta_opcion2,precio_venta_opcion3,precio_venta_opcion4,stock,categoria")
          .or(`codigo.ilike.%${search}%,nombre.ilike.%${search}%,codigo_barras.ilike.%${search}%`)
          .limit(50)
        if (lastProductoSearchRef.current !== search) return
        const mapped = (data as any[] || []).map(d => ({
          id: d.id,
          codigo: d.codigo || "",
          codigoBarras: d.codigo_barras || "",
          nombre: d.nombre || "",
          descripcion: "",
          precioVenta: d.precio_venta || 0,
          precioVentaOpcion1: d.precio_venta_opcion1 ?? null,
          precioVentaOpcion2: d.precio_venta_opcion2 ?? null,
          precioVentaOpcion3: d.precio_venta_opcion3 ?? null,
          precioVentaOpcion4: d.precio_venta_opcion4 ?? null,
          precioCompra: 0,
          stock: d.stock || 0,
          categoria: d.categoria || "",
        }))
        // Accumulate into cache so selected products persist across searches
        for (const p of mapped) {
          productosCacheRef.current.set(p.id, p)
        }
        setProductosBusqueda(mapped)
      } catch (error) {
        console.error("Error buscando productos:", error)
      }
    }, 300)
  }, [busquedaProducto])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(value)
  }

  const getPrecioOpciones = (producto: Producto): { label: string; precio: number }[] => {
    const base = Number(producto.precioVenta || 0)
    const altsRaw = [
      producto.precioVentaOpcion1,
      producto.precioVentaOpcion2,
      producto.precioVentaOpcion3,
      producto.precioVentaOpcion4,
    ]

    const isAdmin = user?.rol === "Administrador"
    const opciones: { label: string; precio: number }[] = []
    if (base > 0) opciones.push({ label: "Base", precio: base })

    altsRaw.forEach((v, i) => {
      if (!isAdmin && i >= 3) return
      const n = Number(v || 0)
      if (!Number.isFinite(n) || n <= 0) return
      opciones.push({ label: `P${i + 1}`, precio: n })
    })

    return opciones
  }

  // Handlers
  const handleSelectCliente = (cliente: Cliente) => {
    const vendedorAsignado = vendedores.find(v => v.id === cliente.vendedor_id)
      || vendedores.find(v => v.nombre === cliente.vendedor)
    setClienteSeleccionado(cliente)
    setVendedorIdSeleccionado(vendedorAsignado?.id || cliente.vendedor_id || "")
    setVendedorSeleccionado(vendedorAsignado?.nombre || cliente.vendedor || "")
    setClienteOpen(false)
    setBusquedaCliente("")
  }

  const handleClearCliente = () => {
    setClienteSeleccionado(null)
    setClienteOpen(false)
    setBusquedaCliente("")
  }

  const handleVendedorChange = (id: string) => {
    const vendedor = vendedoresOpciones.find(v => v.id === id)
    setVendedorIdSeleccionado(id)
    setVendedorSeleccionado(vendedor?.nombre || "")
  }

  const handleUpdateItem = (index: number, field: keyof ItemVenta, value: number) => {
    const newItems = [...items]
    const item = newItems[index]

    if (field === 'cantidad') {
      // Validate quantity against available stock
      if (value > item.producto.stock) {
        toast({
          title: "Stock insuficiente",
          description: `Solo hay ${item.producto.stock} unidades disponibles de ${item.producto.nombre}.`,
          variant: "destructive",
        })
        return
      }
      item.cantidad = Math.max(1, value)
    } else if (field === 'precioUnitario') {
      item.precioUnitario = Math.max(0, value)
    } else if (field === 'descuentoPorcentaje') {
      item.descuentoPorcentaje = Math.min(100, Math.max(0, value))
    } else if (field === 'descuentoBruto') {
      item.descuentoBruto = Math.max(0, value)
    }

    // Calculate subtotal
    const precioBase = item.cantidad * item.precioUnitario
    item.subtotal = precioBase - item.descuentoBruto - (precioBase * item.descuentoPorcentaje / 100)

    setItems(newItems)
  }

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const handleAgregarMultiples = async () => {
    const codigos = codigosRapidos
      .split(/[\n,;]+/)
      .map(c => c.trim())
      .filter(Boolean)

    if (codigos.length === 0) return

    setIsLoading(true)
    try {
      const backend = getBackend()
      const uniqueCodes = [...new Set(codigos.map(c => c.toLowerCase()))]
      const { data } = await backend.database
        .from("productos")
        .select("id,codigo,codigo_barras,nombre,precio_venta,precio_venta_opcion1,precio_venta_opcion2,precio_venta_opcion3,precio_venta_opcion4,stock,categoria")
        .or(`codigo.in.(${uniqueCodes.map(c => `"${c}"`).join(",")}),codigo_barras.in.(${uniqueCodes.map(c => `"${c}"`).join(",")})`)
      const foundProducts: Producto[] = (data as any[] || []).map(d => ({
        id: d.id,
        codigo: d.codigo || "",
        codigoBarras: d.codigo_barras || "",
        nombre: d.nombre || "",
        descripcion: "",
        precioVenta: d.precio_venta || 0,
        precioVentaOpcion1: d.precio_venta_opcion1 ?? null,
        precioVentaOpcion2: d.precio_venta_opcion2 ?? null,
        precioVentaOpcion3: d.precio_venta_opcion3 ?? null,
        precioVentaOpcion4: d.precio_venta_opcion4 ?? null,
        precioCompra: 0,
        stock: d.stock || 0,
        categoria: d.categoria || "",
      }))

      let currentItems = [...items]
      let agregados = 0
      const noEncontrados: string[] = []
      const errores: string[] = []

      for (const codigo of codigos) {
        const producto = foundProducts.find(p =>
          p.codigo.toLowerCase() === codigo.toLowerCase() ||
          (p.codigoBarras || "").toLowerCase() === codigo.toLowerCase()
        )

        if (!producto) { noEncontrados.push(codigo); continue }
        if (producto.stock <= 0) { errores.push(`${codigo} (sin stock)`); continue }
        if (!producto.precioVenta || producto.precioVenta <= 0) { errores.push(`${codigo} (sin precio)`); continue }

        const existingIndex = currentItems.findIndex(item => item.producto.id === producto.id)
        if (existingIndex >= 0) {
          const nuevaCantidad = currentItems[existingIndex].cantidad + 1
          if (nuevaCantidad > producto.stock) { errores.push(`${codigo} (stock insuficiente)`); continue }
          currentItems[existingIndex] = {
            ...currentItems[existingIndex],
            cantidad: nuevaCantidad,
            subtotal: nuevaCantidad * currentItems[existingIndex].precioUnitario
              - currentItems[existingIndex].descuentoBruto
              - (nuevaCantidad * currentItems[existingIndex].precioUnitario * currentItems[existingIndex].descuentoPorcentaje / 100)
          }
        } else {
          currentItems.push({
            producto,
            cantidad: 1,
            precioUnitario: producto.precioVenta,
            descuentoPorcentaje: 0,
            descuentoBruto: 0,
            subtotal: producto.precioVenta,
          })
        }
        agregados++
      }

      setItems(currentItems)

      if (agregados > 0) {
        toast({ title: "Productos agregados", description: `${agregados} producto(s) agregado(s)` })
      }
      if (noEncontrados.length > 0) {
        toast({ title: "No encontrados", description: noEncontrados.join(", "), variant: "destructive" })
      }
      if (errores.length > 0) {
        toast({ title: "Errores", description: errores.join(", "), variant: "destructive" })
      }
    } catch (error) {
      console.error("Error buscando productos por código:", error)
      toast({ title: "Error", description: "No se pudieron buscar los códigos", variant: "destructive" })
    } finally {
      setIsLoading(false)
    }

    setCodigosRapidos("")
    setProductoOpen(false)
  }

  const toggleProductSelection = (producto: Producto) => {
    if (producto.stock <= 0) return
    setSelectedProductIds(prev => {
      const next = new Set(prev)
      if (next.has(producto.id)) {
        next.delete(producto.id)
      } else {
        next.add(producto.id)
      }
      return next
    })
  }

  const handleAddSelectedProducts = () => {
    if (selectedProductIds.size === 0) return
    const cache = productosCacheRef.current
    if (cache.size === 0) return
    let currentItems = [...items]
    let agregados = 0
    for (const [id, producto] of cache) {
      if (!selectedProductIds.has(id)) continue
      if (producto.stock <= 0) continue
      if (!producto.precioVenta || producto.precioVenta <= 0) continue
      const existingIndex = currentItems.findIndex(item => item.producto.id === producto.id)
      if (existingIndex >= 0) {
        const nuevaCantidad = currentItems[existingIndex].cantidad + 1
        if (nuevaCantidad > producto.stock) continue
        currentItems[existingIndex] = {
          ...currentItems[existingIndex],
          cantidad: nuevaCantidad,
          subtotal: nuevaCantidad * currentItems[existingIndex].precioUnitario
            - currentItems[existingIndex].descuentoBruto
            - (nuevaCantidad * currentItems[existingIndex].precioUnitario * currentItems[existingIndex].descuentoPorcentaje / 100),
        }
      } else {
        currentItems.push({
          producto,
          cantidad: 1,
          precioUnitario: producto.precioVenta,
          descuentoPorcentaje: 0,
          descuentoBruto: 0,
          subtotal: producto.precioVenta,
        })
      }
      agregados++
    }
    setItems(currentItems)
    setSelectedProductIds(new Set())
    setProductoOpen(false)
    setBusquedaProducto("")
    if (agregados > 0) {
      toast({ title: "Productos agregados", description: `${agregados} producto(s) agregado(s)` })
    }
  }

  const handleConfirmVenta = async () => {
    if (items.length === 0 || !user) return
    const vendedorVenta = user.rol === "Vendedor"
      ? { id: user.id, nombre: user.nombre }
      : {
          id: vendedorIdSeleccionado,
          nombre: vendedores.find(v => v.id === vendedorIdSeleccionado)?.nombre || vendedorSeleccionado,
        }
    if (!vendedorVenta.id || !vendedorVenta.nombre) {
      toast({ title: "Vendedor requerido", description: "Selecciona un vendedor o un cliente con vendedor asignado.", variant: "destructive" })
      return
    }
    if (isProcessingRef.current) return
    isProcessingRef.current = true
    setIsLoading(true)
    let ventaCreadaId: string | null = null
    try {
      const backend = getBackend()
      const fechaISO = new Date().toISOString()
      const clienteNombre = clienteSeleccionado?.nombre || "Cliente Mostrador"

      // Obtener siguiente número de factura usando la secuencia atómica del servidor
      const { data: nextNo, error: nextNoError } = await backend.database.rpc("next_factura_no")
      if (nextNoError || !nextNo) {
        throw new Error(`No se pudo generar el consecutivo de factura: ${String(nextNoError ?? "desconocido")}`)
      }
      const noFactura = String(nextNo)

      // Obtener siguiente consecutivo de entrega (si hay distribuidor)
      let consecutivoEntrega = ""
      if (distribuidorSeleccionado && clienteSeleccionado) {
        consecutivoEntrega = await getNextConsecutivo("entregas", "consecutivo", "ENT-", 3)
      }

      // 1. Insertar venta (necesitamos el ID para factura y entrega)
      const { data: ventaInserted, error: ventaInsertError } = await backend.database.from("ventas").insert({
        no_factura: noFactura,
        fecha: fechaISO,
        cliente_id: clienteSeleccionado?.id || "",
        cliente_nombre: clienteNombre,
        poblacion: clienteSeleccionado?.poblacion || "",
        items: items.map(item => ({
          producto_id: item.producto.id,
          codigo: item.producto.codigo,
          nombre: item.producto.nombre,
          cantidad: item.cantidad,
          precio_unitario: item.precioUnitario,
          descuento_porcentaje: item.descuentoPorcentaje || 0,
          descuento_bruto: item.descuentoBruto || 0,
          subtotal: item.subtotal,
        })),
        subtotal,
        descuento_global: descuentoGlobalMonto,
        descuento_total: descuentoGlobalMonto + descuentoTotalItems,
        total,
        vendedor: vendedorVenta.nombre,
        vendedor_id: vendedorVenta.id,
        vendedor_nombre: vendedorVenta.nombre,
        condicion_pago: condicionPago,
        metodo_pago: metodoPago,
        no_afecta_inventario: noAfectaInventario,
        estado: "completada",
        created_at: fechaISO,
      }).select()
      if (ventaInsertError) {
        throw new Error(`No se pudo registrar la venta: ${String(ventaInsertError)}`)
      }
      const ventaId = (ventaInserted && ventaInserted.length > 0) ? (ventaInserted[0] as any).id : `v-${Date.now()}`
      ventaCreadaId = ventaId.startsWith("v-") ? null : ventaId

      // 2. Parallel: factura + stock (no dependen entre sí, solo de ventaId)
      const pendientes: Promise<unknown>[] = [
        backend.database.from("facturas").insert({
          venta_id: ventaId,
          no_factura: noFactura,
          fecha: fechaISO,
          poblacion: clienteSeleccionado?.poblacion || "N/A",
          nombre_cliente: clienteNombre,
          razon_social: clienteSeleccionado?.negocio || "N/A",
          nit: clienteSeleccionado?.nit || "0",
          telefono: clienteSeleccionado?.telefono || "",
          direccion: clienteSeleccionado?.direccion || "",
          vendedor: vendedorVenta.nombre,
          vr_factura: total,
          estado: "Pendiente",
          vr_devolucion: 0,
          abono: 0,
          total,
          condicion_pago: condicionPago,
          metodo_pago: metodoPago,
          tipo: "venta",
          no_afecta_inventario: noAfectaInventario,
          subtotal,
          descuento_global: descuentoGlobalMonto,
          descuento_total: descuentoGlobalMonto + descuentoTotalItems,
          iva_aplicable: false,
          iva: 0,
          productos: items.map(item => ({
            codigo: item.producto.codigo,
            referencia: item.producto.codigo,
            nombre: item.producto.nombre,
            cantidad: item.cantidad,
            descripcion: item.producto.nombre,
            precioUnitario: item.precioUnitario,
            vrVenta: item.precioUnitario,
            descuentoPorcentaje: item.descuentoPorcentaje || 0,
            descuentoBruto: item.descuentoBruto || 0,
            subtotal: item.subtotal,
            total: item.subtotal
          })),
          created_at: fechaISO,
        }).then((res: any) => {
          if (res?.error) {
            throw new Error(`No se pudo guardar la factura: ${String(res.error)}`)
          }
        }),
      ]

      // Stock en paralelo
      if (!noAfectaInventario) {
        pendientes.push(
          ...items.map(async (item) => {
            const { data, error } = await backend.database
              .rpc("decrementar_stock", {
                p_id: item.producto.id,
                p_cantidad: item.cantidad,
              })
            if (error) throw error
            if (!data) return
            const result = Array.isArray(data) ? data[0] : data
            const r = result as { success: boolean; stock_nuevo?: number; stock_minimo?: number; nombre?: string; error?: string; stock_actual?: number }
            if (!r.success) {
              throw new Error(`Stock insuficiente para ${r.nombre || "producto"}: disponible ${r.stock_actual ?? 0}, requerido ${item.cantidad}`)
            }
            if (r.stock_nuevo !== undefined && Number(r.stock_nuevo) <= Number(r.stock_minimo ?? 10)) {
              void notif.stockBajo(r.nombre!, Number(r.stock_nuevo))
            }
          })
        )
      }

      // Entrega en paralelo con factura y stock
      if (distribuidorSeleccionado && clienteSeleccionado) {
        const distribuidorData = distribuidores.find(d => d.id === distribuidorSeleccionado)
        const productosList = items.map(item => ({
          nombre: item.producto.nombre,
          codigo: item.producto.codigo,
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitario,
          subtotal: item.subtotal,
          descuentoPorcentaje: item.descuentoPorcentaje || 0,
        }))
        pendientes.push(
          backend.database.from("entregas").insert({
            consecutivo: consecutivoEntrega,
            venta_id: ventaId,
            no_factura: noFactura,
            cliente_id: clienteSeleccionado.id,
            cliente_nombre: clienteSeleccionado.nombre,
            cliente_poblacion: clienteSeleccionado.poblacion,
            cliente_direccion: clienteSeleccionado.direccion,
            cliente_telefono: clienteSeleccionado.telefono,
            cliente_negocio: clienteSeleccionado.negocio,
            productos: productosList,
            total,
            estado: "Pendiente",
            fecha_creacion: fechaISO,
            distribuidor_id: distribuidorSeleccionado,
            distribuidor_nombre: distribuidorData?.nombre || "No asignado",
          })
        )
      }

      await Promise.all(pendientes)

      // Notificar realtime para que el dashboard del vendedor refresque
      // inmediatamente y muestre la venta recién creada.
      try {
        await backend.realtime.publish("ventas", "INSERT_ventas", { table: "ventas" })
      } catch {
        // best-effort — el polling de 60s del dashboard cubre fallos
      }



      // 3. Mostrar resultado
      const nuevaVenta: Venta = {
        id: String(Date.now()),
        fecha: fechaISO,
        cliente: clienteSeleccionado || undefined,
        items,
        subtotal,
        descuentoTotal: descuentoGlobalMonto + descuentoTotalItems,
        total,
        vendedor: vendedorVenta.nombre,
        noFactura,
        estado: "completada",
        condicionPago,
        metodoPago,
      }

      setVentaExitosa(true)
      setUltimaVenta(nuevaVenta)
      setNoAfectaInventario(false)

      // Reset form
      setClienteSeleccionado(null)
      setItems([])
      if (user.rol !== "Vendedor") {
        setVendedorSeleccionado("")
        setVendedorIdSeleccionado("")
      }
      setDescuentoGlobal(0)
      setCondicionPago("Contado")
      setMetodoPago("Efectivo")
    } catch (error) {
      console.error("Error creating venta:", error)
      if (ventaCreadaId) {
        try {
          await getBackend().database.from("ventas").delete().eq("id", ventaCreadaId)
        } catch {
          // best-effort cleanup
        }
      }
      toast({
        title: "Error",
        description: "No se pudo crear la venta",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
      isProcessingRef.current = false
    }
  }

  const handleNuevaVenta = () => {
    setVentaExitosa(false)
    setUltimaVenta(null)
  }

  return (
    <ProtectedRoute>
      <div className="space-y-6 animate-fade-in">
        {/* Loading Indicator */}
        {dataLoading && (
          <div className="flex items-center justify-center p-8 bg-muted/50 rounded-lg border">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            <p className="text-muted-foreground">Cargando datos...</p>
          </div>
        )}

        {/* Header */}
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1 text-balance">
            Nueva Venta
          </h1>
          <p className="text-muted-foreground text-pretty">
            Registra ventas y gestiona descuentos con cálculo automático.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Client Selection */}
            <Card className="card-hover animate-slide-up">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5 text-primary" />
                  Datos del Cliente
                </CardTitle>
                <CardDescription>Busca y selecciona un cliente para autocompletar los datos.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {isMobile ? (
                  <div className="space-y-1">
                    {clienteSeleccionado ? (
                      <div className="flex items-center justify-between gap-2 p-2 border rounded-md bg-muted/30">
                        <span className="text-sm font-medium truncate">{clienteSeleccionado.codigo} - {clienteSeleccionado.nombre}</span>
                        <button onClick={handleClearCliente} className="text-destructive shrink-0 cursor-pointer">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <Input
                          placeholder="Buscar cliente por nombre, código o NIT..."
                          value={busquedaCliente}
                          onChange={(e) => setBusquedaCliente(e.target.value)}
                          autoFocus
                          className="h-11"
                        />
                        {busquedaCliente && (
                          <div className="border rounded-lg max-h-56 overflow-y-auto divide-y">
                            <button
                              onClick={() => { handleClearCliente(); setBusquedaCliente("") }}
                              className="w-full text-left px-3 py-2.5 text-sm text-muted-foreground italic hover:bg-accent/50 cursor-pointer"
                            >
                              Sin cliente (Mostrador)
                            </button>
                            {clientesFiltrados.length === 0 ? (
                              <p className="text-sm text-muted-foreground p-3 text-center">No se encontró el cliente.</p>
                            ) : (
                              clientesFiltrados.map((cliente) => (
                                <button
                                  key={cliente.id}
                                  className="w-full text-left px-3 py-2.5 hover:bg-accent/50 active:bg-accent/70 cursor-pointer"
                                  onClick={() => handleSelectCliente(cliente)}
                                >
                                  <span className="text-sm font-medium">{cliente.codigo} - {cliente.nombre}</span>
                                  <span className="text-xs text-muted-foreground block">{cliente.negocio} | {cliente.poblacion}</span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {clienteSeleccionado ? (
                      <div className="flex items-center justify-between gap-2 p-2 border rounded-md bg-muted/30">
                        <span className="text-sm font-medium truncate">{clienteSeleccionado.codigo} - {clienteSeleccionado.nombre}</span>
                        <button onClick={handleClearCliente} className="text-destructive shrink-0 cursor-pointer">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <Input
                          placeholder="Buscar cliente por nombre, código o NIT..."
                          value={busquedaCliente}
                          onChange={(e) => setBusquedaCliente(e.target.value)}
                          autoFocus
                          className="h-11"
                        />
                        {busquedaCliente && (
                          <div className="border rounded-lg max-h-56 overflow-y-auto divide-y">
                            <button
                              onClick={() => { handleClearCliente(); setBusquedaCliente("") }}
                              className="w-full text-left px-3 py-2.5 text-sm text-muted-foreground italic hover:bg-accent/50 cursor-pointer"
                            >
                              Sin cliente (Mostrador)
                            </button>
                            {clientesFiltrados.length === 0 ? (
                              <p className="text-sm text-muted-foreground p-3 text-center">No se encontró el cliente.</p>
                            ) : (
                              clientesFiltrados.map((cliente) => (
                                <button
                                  key={cliente.id}
                                  className="w-full text-left px-3 py-2.5 hover:bg-accent/50 active:bg-accent/70 cursor-pointer"
                                  onClick={() => handleSelectCliente(cliente)}
                                >
                                  <span className="text-sm font-medium">{cliente.codigo} - {cliente.nombre}</span>
                                  <span className="text-xs text-muted-foreground block">{cliente.negocio} | {cliente.poblacion}</span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {clienteSeleccionado && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-4 p-2.5 md:p-4 bg-muted/30 rounded-lg border animate-scale-in">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Código</Label>
                        <p className="font-medium text-xs md:text-sm">{clienteSeleccionado.codigo}</p>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">NIT</Label>
                        <p className="font-medium text-xs md:text-sm">{clienteSeleccionado.nit}</p>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Teléfono</Label>
                        <p className="font-medium text-xs md:text-sm truncate">{clienteSeleccionado.telefono}</p>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Negocio</Label>
                        <p className="font-medium text-xs md:text-sm truncate">{clienteSeleccionado.negocio}</p>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Población</Label>
                        <p className="font-medium text-xs md:text-sm truncate">{clienteSeleccionado.poblacion}</p>
                      </div>
                      <div className="space-y-1 col-span-2 md:col-span-1">
                        <Label className="text-xs text-muted-foreground">Dirección</Label>
                        <p className="font-medium text-xs md:text-sm truncate">{clienteSeleccionado.direccion}</p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleClearCliente}
                      className="w-full text-destructive hover:bg-destructive/10"
                    >
                      <X className="h-4 w-4 mr-2" />
                      Limpiar cliente
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Products */}
            <Card className="card-hover animate-slide-up delay-100">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Package className="h-5 w-5 text-primary" />
                      Productos
                    </CardTitle>
                    <CardDescription>Agrega los productos a la venta.</CardDescription>
                  </div>
                  {isMobile ? (
                    <>
                      <Button className="btn-press" onClick={() => setProductoOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Agregar Producto
                      </Button>
                      <Drawer open={productoOpen} onOpenChange={(open) => { setProductoOpen(open); if (!open) { setSelectedProductIds(new Set()); productosCacheRef.current = new Map() } }}>
                          <DrawerContent>
                          <DrawerHeader className="text-left pb-2">
                            <DrawerTitle>Productos</DrawerTitle>
                            <DrawerDescription>Busca, selecciona o ingresa códigos rápidos</DrawerDescription>
                          </DrawerHeader>
                          <div className="px-4 pb-4 flex flex-col flex-1 min-h-0 gap-3">
                            <div className="flex gap-2 items-start shrink-0">
                              <div className="flex-1">
                                <Input
                                  placeholder="Códigos rápidos (separados por coma, espacio o salto de línea)"
                                  value={codigosRapidos}
                                  onChange={(e) => setCodigosRapidos(e.target.value)}
                                  className="h-10 text-sm"
                                />
                              </div>
                              <Button
                                size="sm"
                                className="h-10 shrink-0"
                                onClick={() => { handleAgregarMultiples(); setSelectedProductIds(new Set()) }}
                                disabled={!codigosRapidos.trim()}
                              >
                                Agregar
                              </Button>
                            </div>
                            <div className="flex-1 min-h-0 border rounded-lg overflow-hidden flex flex-col">
                              <div className="relative shrink-0">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  placeholder="Buscar producto por código, nombre o código de barras..."
                                  value={busquedaProducto}
                                  onChange={(e) => setBusquedaProducto(e.target.value)}
                                  className="pl-9 h-11 border-0 border-b rounded-none"
                                />
                              </div>
                              <div className="overflow-y-auto flex-1">
                                {!busquedaProducto || busquedaProducto.length < 2 ? (
                                  <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
                                    <Search className="h-10 w-10 text-muted-foreground/50" />
                                    <p className="text-sm">Escribe al menos 2 caracteres para buscar</p>
                                  </div>
                                ) : productosBusqueda.length === 0 ? (
                                  <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
                                    <Package className="h-10 w-10 text-muted-foreground/50" />
                                    <p className="text-sm">No se encontraron productos</p>
                                  </div>
                                ) : (
                                  productosBusqueda.map((producto) => (
                                    <div
                                      key={producto.id}
                                      onClick={() => toggleProductSelection(producto)}
                                      className={`flex items-start gap-3 px-4 py-3 border-b last:border-0 cursor-pointer transition-colors hover:bg-accent/50 active:bg-accent ${producto.stock === 0 ? 'opacity-50' : ''} ${selectedProductIds.has(producto.id) ? 'bg-primary/5' : ''}`}
                                    >
                                      <Checkbox
                                        checked={selectedProductIds.has(producto.id)}
                                        className="mt-1"
                                      />
                                      <div className="flex flex-col flex-1 min-w-0 gap-0.5">
                                        <div className="flex items-center gap-2">
                                          <span className="font-medium text-sm truncate">{producto.codigo} - {producto.nombre}</span>
                                          <Badge variant={producto.stock > 0 ? "secondary" : "destructive"} className="shrink-0 text-[10px] px-1.5 py-0">
                                            {producto.stock}
                                          </Badge>
                                        </div>
                                        <span className="text-xs text-muted-foreground">
                                          {formatCurrency(producto.precioVenta)}
                                          {(Number(producto.precioVentaOpcion1 || 0) > 0 ||
                                            Number(producto.precioVentaOpcion2 || 0) > 0 ||
                                            Number(producto.precioVentaOpcion3 || 0) > 0 ||
                                            Number(producto.precioVentaOpcion4 || 0) > 0) && " · Precios alternos"}
                                          {" | "}{producto.categoria}
                                        </span>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                            <div className="flex items-center justify-between shrink-0 pt-1">
                              <span className="text-sm text-muted-foreground">
                                {selectedProductIds.size > 0
                                  ? `${selectedProductIds.size} producto(s) seleccionados`
                                  : "Ningún producto seleccionado"}
                              </span>
                              <Button
                                onClick={handleAddSelectedProducts}
                                disabled={selectedProductIds.size === 0}
                              >
                                <Plus className="h-4 w-4 mr-2" />
                                Agregar{selectedProductIds.size > 0 ? ` (${selectedProductIds.size})` : ""}
                              </Button>
                            </div>
                          </div>
                        </DrawerContent>
                      </Drawer>
                    </>
                  ) : (
                    <>
                      <Button className="btn-press" onClick={() => setProductoOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Agregar Producto
                      </Button>
                      <Dialog open={productoOpen} onOpenChange={(open) => { setProductoOpen(open); if (!open) { setSelectedProductIds(new Set()); productosCacheRef.current = new Map() } }}>
                        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0">
                          <DialogHeader className="px-6 pt-6 pb-3 shrink-0">
                            <DialogTitle>Productos</DialogTitle>
                            <DialogDescription>Busca, selecciona o ingresa códigos rápidos</DialogDescription>
                          </DialogHeader>
                          <div className="flex flex-col flex-1 min-h-0 px-6 pb-6 gap-3">
                            <div className="flex gap-2 items-start shrink-0">
                              <div className="flex-1">
                                <Input
                                  placeholder="Códigos rápidos (separados por coma, espacio o salto de línea)"
                                  value={codigosRapidos}
                                  onChange={(e) => setCodigosRapidos(e.target.value)}
                                  className="h-10 text-sm"
                                />
                              </div>
                              <Button
                                size="sm"
                                className="h-10 shrink-0"
                                onClick={() => { handleAgregarMultiples(); setSelectedProductIds(new Set()) }}
                                disabled={!codigosRapidos.trim()}
                              >
                                Agregar
                              </Button>
                            </div>
                            <div className="flex-1 min-h-0 border rounded-lg overflow-hidden flex flex-col">
                              <div className="relative shrink-0">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  placeholder="Buscar producto por código, nombre o código de barras..."
                                  value={busquedaProducto}
                                  onChange={(e) => setBusquedaProducto(e.target.value)}
                                  className="pl-9 h-12 border-0 border-b rounded-none"
                                />
                              </div>
                              <div className="overflow-y-auto flex-1">
                                {!busquedaProducto || busquedaProducto.length < 2 ? (
                                  <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
                                    <Search className="h-10 w-10 text-muted-foreground/50" />
                                    <p className="text-sm">Escribe al menos 2 caracteres para buscar</p>
                                  </div>
                                ) : productosBusqueda.length === 0 ? (
                                  <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
                                    <Package className="h-10 w-10 text-muted-foreground/50" />
                                    <p className="text-sm">No se encontraron productos</p>
                                  </div>
                                ) : (
                                  productosBusqueda.map((producto) => (
                                    <div
                                      key={producto.id}
                                      onClick={() => toggleProductSelection(producto)}
                                      className={`flex items-start gap-3 px-4 py-3 border-b last:border-0 cursor-pointer transition-colors hover:bg-accent/50 active:bg-accent ${producto.stock === 0 ? 'opacity-50' : ''} ${selectedProductIds.has(producto.id) ? 'bg-primary/5' : ''}`}
                                    >
                                      <Checkbox
                                        checked={selectedProductIds.has(producto.id)}
                                        className="mt-1"
                                      />
                                      <div className="flex flex-col flex-1 min-w-0 gap-0.5">
                                        <div className="flex items-center gap-2">
                                          <span className="font-medium text-sm truncate">{producto.codigo} - {producto.nombre}</span>
                                          <Badge variant={producto.stock > 0 ? "secondary" : "destructive"} className="shrink-0 text-[10px] px-1.5 py-0">
                                            {producto.stock}
                                          </Badge>
                                        </div>
                                        <span className="text-xs text-muted-foreground">
                                          {formatCurrency(producto.precioVenta)}
                                          {(Number(producto.precioVentaOpcion1 || 0) > 0 ||
                                            Number(producto.precioVentaOpcion2 || 0) > 0 ||
                                            Number(producto.precioVentaOpcion3 || 0) > 0 ||
                                            Number(producto.precioVentaOpcion4 || 0) > 0) && " · Precios alternos"}
                                          {" | "}{producto.categoria}
                                        </span>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                            <div className="flex items-center justify-between shrink-0 pt-1">
                              <span className="text-sm text-muted-foreground">
                                {selectedProductIds.size > 0
                                  ? `${selectedProductIds.size} producto(s) seleccionados`
                                  : "Ningún producto seleccionado"}
                              </span>
                              <Button
                                onClick={handleAddSelectedProducts}
                                disabled={selectedProductIds.size === 0}
                              >
                                <Plus className="h-4 w-4 mr-2" />
                                Agregar{selectedProductIds.size > 0 ? ` (${selectedProductIds.size})` : ""}
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {items.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No hay productos agregados</p>
                    <p className="text-sm">Usa el botón "Agregar Producto" para comenzar</p>
                  </div>
                ) : (
                  <div className="space-y-3 md:space-y-4">
                    {/* Desktop table - hidden on mobile */}
                    <div className="hidden md:block border rounded-lg overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead>Producto</TableHead>
                            <TableHead className="text-center w-20">Cant.</TableHead>
                            <TableHead className="text-right w-36">Precio Unit.</TableHead>
                            <TableHead className="text-center">Desc. %</TableHead>
                            <TableHead className="text-center">Desc. $</TableHead>
                            <TableHead className="text-center">Total Desc.</TableHead>
                            <TableHead className="text-right w-32">Subtotal</TableHead>
                            <TableHead className="w-10"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item, index) => {
                            const precioBase = item.cantidad * item.precioUnitario
                            const descuentoNeto = item.descuentoBruto + (precioBase * item.descuentoPorcentaje / 100)
                            const precioOpciones = getPrecioOpciones(item.producto)

                            return (
                              <TableRow key={item.producto.id} className="animate-fade-in">
                                <TableCell>
                                  <div className="font-medium">{item.producto.nombre}</div>
                                  <div className="text-xs text-muted-foreground">{item.producto.codigo}</div>
                                  <div className={`text-xs font-semibold mt-1 ${item.cantidad >= item.producto.stock ? 'text-destructive' :
                                      item.cantidad > (item.producto.stock * 0.8) ? 'text-amber-600' :
                                        'text-green-600'
                                    }`}>
                                    Stock disponible: {item.producto.stock - item.cantidad}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <QtyInput
                                    value={item.cantidad}
                                    onChange={(v) => handleUpdateItem(index, 'cantidad', v)}
                                    max={item.producto.stock}
                                    className="w-16 text-center"
                                  />
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-col items-end gap-1">
                                    <FloatInput
                                      value={item.precioUnitario}
                                      onChange={(v) => handleUpdateItem(index, 'precioUnitario', v)}
                                      disabled={!canEditPrecios}
                                      readOnly={!canEditPrecios}
                                    className="w-32 text-right"
                                  />
                                  {precioOpciones.length > 1 && (
                                      <div className="flex flex-col gap-1 w-36">
                                        {precioOpciones.map((op) => (
                                          <Button
                                            key={op.label}
                                            type="button"
                                            size="sm"
                                            variant={item.precioUnitario === op.precio ? "default" : "outline"}
                                            className={cn(
                                              "h-7 px-2 text-[11px] w-full justify-center gap-1",
                                              item.precioUnitario === op.precio ? "" : "bg-transparent"
                                            )}
                                            onClick={() => handleUpdateItem(index, "precioUnitario", op.precio)}
                                          >
                                            <span className="font-semibold">{op.label}</span>
                                            <span>{formatCurrency(op.precio)}</span>
                                          </Button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1">
                                    <FloatInput
                                      value={item.descuentoPorcentaje}
                                      onChange={(v) => handleUpdateItem(index, 'descuentoPorcentaje', v)}
                                      min={0}
                                      max={100}
                                    className="w-16 text-center h-9 text-sm"
                                    />
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">%</span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1">
                                    <FloatInput
                                      value={item.descuentoBruto}
                                      onChange={(v) => handleUpdateItem(index, 'descuentoBruto', v)}
                                      min={0}
                                    className="w-16 text-center h-9 text-sm"
                                    />
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">$</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-center font-semibold">
                                  {formatCurrency(descuentoNeto)}
                                </TableCell>
                                <TableCell className="text-right font-semibold">
                                  {formatCurrency(item.subtotal)}
                                </TableCell>
                                <TableCell>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleRemoveItem(index)}
                                    className="h-8 w-8 text-destructive hover:bg-destructive/10"
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </div>

                    {/* Mobile cards - visible only on mobile */}
                    <div className="md:hidden space-y-2">
                      {items.map((item, index) => {
                        const precioBase = item.cantidad * item.precioUnitario
                        const descuentoNeto = item.descuentoBruto + (precioBase * item.descuentoPorcentaje / 100)
                        const precioOpciones = getPrecioOpciones(item.producto)

                        return (
                          <div key={item.producto.id} className="border rounded-lg p-2.5 space-y-1.5 bg-card shadow-sm">
                            {/* Header: Product info + Remove */}
                            <div className="flex items-start justify-between gap-1">
                              <div className="flex-1 min-w-0">
                                <p className="font-semibold text-sm text-foreground truncate leading-tight">{item.producto.nombre}</p>
                                <p className="text-[11px] text-muted-foreground font-mono mt-0.5">{item.producto.codigo} · Stock disp: {item.producto.stock - item.cantidad}</p>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleRemoveItem(index)}
                                className="h-7 w-7 text-destructive hover:bg-destructive/10 shrink-0 -mr-1 -mt-0.5"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>

                            {/* Quantity + Price in one row */}
                            <div className="flex items-center gap-2">
                              <div className="flex items-center gap-0.5 shrink-0">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon-sm"
                                  className="h-8 w-8 shrink-0 rounded-md"
                                  onClick={() => handleUpdateItem(index, 'cantidad', Math.max(1, item.cantidad - 1))}
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </Button>
                                <QtyInput
                                  value={item.cantidad}
                                  onChange={(v) => handleUpdateItem(index, 'cantidad', v)}
                                  max={item.producto.stock}
                                  className="h-8 w-10 text-center font-bold text-sm"
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon-sm"
                                  className="h-8 w-8 shrink-0 rounded-md"
                                  disabled={item.cantidad >= item.producto.stock}
                                  onClick={() => {
                                    if (item.cantidad < item.producto.stock) {
                                      handleUpdateItem(index, 'cantidad', item.cantidad + 1)
                                    }
                                  }}
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                              <FloatInput
                                value={item.precioUnitario}
                                onChange={(v) => handleUpdateItem(index, 'precioUnitario', v)}
                                disabled={!canEditPrecios}
                                readOnly={!canEditPrecios}
                                className="h-8 text-sm font-semibold flex-1 min-w-0"
                              />
                            </div>

                            {/* Alt price options */}
                            {precioOpciones.length > 1 && (
                              <div className="flex flex-wrap gap-1">
                                {precioOpciones.map((op) => (
                                  <button
                                    key={op.label}
                                    type="button"
                                    onClick={() => handleUpdateItem(index, "precioUnitario", op.precio)}
                                    className={cn(
                                      "px-2 py-0.5 text-[11px] rounded-md border transition-colors cursor-pointer",
                                      item.precioUnitario === op.precio
                                        ? "bg-primary text-primary-foreground border-primary"
                                        : "bg-transparent text-muted-foreground border-border hover:border-primary/50"
                                    )}
                                  >
                                    <span className="font-semibold">{op.label}</span> {formatCurrency(op.precio)}
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Discounts */}
                            <div className="bg-muted/30 rounded-md p-2 space-y-1.5">
                              <div className="grid grid-cols-2 gap-2">
                                <div className="flex items-center gap-1">
                                  <FloatInput
                                    value={item.descuentoPorcentaje}
                                    onChange={(v) => handleUpdateItem(index, 'descuentoPorcentaje', v)}
                                    min={0} max={100}
                                    className="h-7 text-xs flex-1"
                                  />
                                  <span className="text-[11px] text-muted-foreground font-semibold shrink-0">%</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <FloatInput
                                    value={item.descuentoBruto}
                                    onChange={(v) => handleUpdateItem(index, 'descuentoBruto', v)}
                                    min={0}
                                    className="h-7 text-xs flex-1"
                                  />
                                  <span className="text-[11px] text-muted-foreground font-semibold shrink-0">$</span>
                                </div>
                              </div>
                              {descuentoNeto > 0 && (
                                <div className="flex justify-between text-[11px] pt-1 border-t border-border/50">
                                  <span className="text-muted-foreground">Total desc:</span>
                                  <span className="font-semibold text-orange-600">-{formatCurrency(descuentoNeto)}</span>
                                </div>
                              )}
                            </div>

                            {/* Subtotal */}
                            <div className="flex justify-between items-center pt-0.5">
                              <span className="text-xs text-muted-foreground">Subtotal</span>
                              <span className="font-semibold text-sm text-foreground">{formatCurrency(item.subtotal)}</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Summary - Right Side */}
          <div className="space-y-6">
            <Card className="card-hover animate-slide-up delay-200 lg:sticky lg:top-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-primary" />
                  Resumen
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Precio Total ({items.length} items)</span>
                    <span className="font-medium">{formatCurrency(precioTotalBase)}</span>
                  </div>

                  {descuentoTotalItems > 0 && (
                    <div className="flex justify-between text-sm text-orange-600 dark:text-orange-400">
                      <span>Descuentos por producto</span>
                      <span className="font-semibold">-{formatCurrency(descuentoTotalItems)}</span>
                    </div>
                  )}

                  <div className="bg-muted/50 rounded-md p-3">
                    <div className="flex justify-between text-sm font-semibold">
                      <span>Subtotal después de descuentos</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <Label className="text-sm text-muted-foreground flex-1">Descuento global</Label>
                    <div className="flex items-center gap-1 w-24">
                      <FloatInput
                        value={descuentoGlobal}
                        onChange={setDescuentoGlobal}
                        min={0}
                        max={100}
                        className="w-16 text-center h-8"
                      />
                      <Percent className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>

                  {descuentoGlobal > 0 && (
                    <div className="flex justify-between text-sm text-orange-600 dark:text-orange-400">
                      <span>Descuento global ({descuentoGlobal}%)</span>
                      <span className="font-semibold">-{formatCurrency(descuentoGlobalMonto)}</span>
                    </div>
                  )}

                  <div className="border-t pt-3 mt-4">
                    <div className="flex justify-between text-lg font-bold">
                      <span>TOTAL A PAGAR</span>
                      <span className="text-primary text-xl">{formatCurrency(total)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Vendor Selection and Action Button */}
            <Card className="card-hover animate-slide-up delay-300">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-primary" />
                  Vendedor
                </CardTitle>
                <CardDescription>Asigna el vendedor responsable de la venta.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {isMobile ? (
                  <NativeSelect
                    value={vendedorIdSeleccionado}
                    onValueChange={handleVendedorChange}
                    placeholder="Seleccionar vendedor"
                    disabled={user?.rol === "Vendedor"}
                  >
                    {vendedoresOpciones.map((vendedor) => (
                      <option key={vendedor.id} value={vendedor.id}>{vendedor.nombre}</option>
                    ))}
                  </NativeSelect>
                ) : (
                  <Select
                    value={vendedorIdSeleccionado}
                    onValueChange={handleVendedorChange}
                    disabled={user?.rol === "Vendedor"}
                  >
                    <SelectTrigger className="bg-transparent">
                      <SelectValue placeholder="Seleccionar vendedor" />
                    </SelectTrigger>
                    <SelectContent>
                      {vendedoresOpciones.map((vendedor) => (
                        <SelectItem key={vendedor.id} value={vendedor.id}>
                          {vendedor.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {user?.rol === "Vendedor" && (
                  <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded-md">
                    Vendedor asignado automáticamente
                  </p>
                )}

                <div className="space-y-2">
                  <label className="text-sm font-medium">Distribuidor {user?.rol !== "Distribuidor" ? "(opcional)" : ""}</label>
                  {isMobile ? (
                    <NativeSelect
                      value={distribuidorSeleccionado}
                      onValueChange={setDistribuidorSeleccionado}
                      placeholder="Seleccionar distribuidor para entrega"
                      disabled={user?.rol === "Distribuidor"}
                    >
                      {distribuidores.map((distribuidor) => (
                        <option key={distribuidor.id} value={distribuidor.id}>{distribuidor.nombre}</option>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Select
                      value={distribuidorSeleccionado}
                      onValueChange={setDistribuidorSeleccionado}
                      disabled={user?.rol === "Distribuidor"}
                    >
                      <SelectTrigger className="bg-transparent">
                        <SelectValue placeholder="Seleccionar distribuidor para entrega" />
                      </SelectTrigger>
                      <SelectContent>
                        {distribuidores.map((distribuidor) => (
                          <SelectItem key={distribuidor.id} value={distribuidor.id}>
                            {distribuidor.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {user?.rol === "Distribuidor" && (
                    <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded-md">
                      Distribuidor asignado automáticamente
                    </p>
                  )}
                  {user?.rol !== "Distribuidor" && distribuidorSeleccionado && (
                    <p className="text-xs text-muted-foreground">
                      Se creará una entrega asignada al distribuidor
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Condicion de pago</label>
                  {isMobile ? (
                    <NativeSelect
                      value={condicionPago}
                      onValueChange={(v) => setCondicionPago(v as (typeof CONDICIONES_PAGO)[number])}
                      placeholder="Seleccionar condicion"
                    >
                      {CONDICIONES_PAGO.map((condicion) => (
                        <option key={condicion} value={condicion}>{condicion}</option>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Select
                      value={condicionPago}
                      onValueChange={(value) => setCondicionPago(value as (typeof CONDICIONES_PAGO)[number])}
                    >
                      <SelectTrigger className="bg-transparent">
                        <SelectValue placeholder="Seleccionar condicion" />
                      </SelectTrigger>
                      <SelectContent>
                        {CONDICIONES_PAGO.map((condicion) => (
                          <SelectItem key={condicion} value={condicion}>
                            {condicion}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Metodo de pago</label>
                  {isMobile ? (
                    <NativeSelect
                      value={metodoPago}
                      onValueChange={(v) => setMetodoPago(v as (typeof METODOS_PAGO)[number])}
                      placeholder="Seleccionar metodo de pago"
                    >
                      {METODOS_PAGO.map((metodo) => (
                        <option key={metodo} value={metodo}>{metodo}</option>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Select
                      value={metodoPago}
                      onValueChange={(value) => setMetodoPago(value as (typeof METODOS_PAGO)[number])}
                    >
                      <SelectTrigger className="bg-transparent">
                        <SelectValue placeholder="Seleccionar metodo de pago" />
                      </SelectTrigger>
                      <SelectContent>
                        {METODOS_PAGO.map((metodo) => (
                          <SelectItem key={metodo} value={metodo}>
                            {metodo}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {condicionPago === "Credito"
                      ? "Para ventas a credito puedes dejar 'Por cobrar' o registrar el medio usado."
                      : "Selecciona como se recibió el pago de esta venta."}
                  </p>
                </div>

                <div className="flex items-center gap-3 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 rounded-lg border border-blue-200 dark:border-blue-800">
                  <Checkbox
                    id="no-afecta-inventario-btn"
                    checked={noAfectaInventario}
                    onCheckedChange={(checked) => setNoAfectaInventario(checked as boolean)}
                    disabled={isLoading}
                  />
                  <Label htmlFor="no-afecta-inventario-btn" className="cursor-pointer text-sm flex-1">
                    No afecta inventario
                  </Label>
                </div>

                <Button
                  className="w-full h-12 text-base btn-press"
                  size="lg"
                  disabled={items.length === 0 || !vendedorIdSeleccionado || !vendedorSeleccionado || isLoading}
                  onClick={() => setConfirmVentaOpen(true)}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Procesando...
                    </>
                  ) : (
                    <>
                      <Send className="h-5 w-5 mr-2" />
                      Procesar Venta
                    </>
                  )}
                </Button>

                {!isLoading && (items.length === 0 || !vendedorIdSeleccionado || !vendedorSeleccionado) && (
                  <p className="text-xs text-muted-foreground text-center">
                    {items.length === 0 && "Agrega productos. "}
                    {!vendedorSeleccionado && "Selecciona un vendedor."}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Confirmación de Venta */}
        <AlertDialog open={confirmVentaOpen} onOpenChange={setConfirmVentaOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar Venta</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de registrar esta venta con {items.length} producto{items.length !== 1 ? "s" : ""} por {formatCurrency(total)}?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Productos</span>
                <span className="font-medium">{items.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cliente</span>
                <span className="font-medium">{clienteSeleccionado?.nombre || "Cliente Mostrador"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Condición</span>
                <span className="font-medium">{condicionPago}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5 mt-1.5">
                <span className="text-muted-foreground">Total</span>
                <span className="font-bold text-primary">{formatCurrency(total)}</span>
              </div>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent">Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmVenta}>Confirmar Venta</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Success Dialog */}
        <Dialog open={ventaExitosa} onOpenChange={setVentaExitosa}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-4">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              </div>
              <DialogTitle className="text-center text-xl">Venta Registrada Exitosamente</DialogTitle>
              <DialogDescription className="text-center">
                La factura ha sido generada y guardada en el módulo de Facturación.
              </DialogDescription>
            </DialogHeader>

            {ultimaVenta && (
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">No. Factura:</span>
                  <span className="font-mono font-medium">{ultimaVenta.noFactura}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cliente:</span>
                  <span className="font-medium">{ultimaVenta.cliente?.nombre}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Condicion:</span>
                  <span className="font-medium">{ultimaVenta.condicionPago}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Metodo:</span>
                  <span className="font-medium">{ultimaVenta.metodoPago}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total:</span>
                  <span className="font-bold text-primary">{formatCurrency(ultimaVenta.total)}</span>
                </div>
              </div>
            )}

            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={handleNuevaVenta} className="flex-1 bg-transparent">
                Nueva Venta
              </Button>
              <Button onClick={() => router.push('/dashboard/facturacion')} className="flex-1">
                <FileText className="h-4 w-4 mr-2" />
                Ir a Facturación
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  )
}
