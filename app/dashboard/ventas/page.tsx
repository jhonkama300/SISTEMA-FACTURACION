"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { useMemo } from "react"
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
} from "lucide-react"

import { DialogFooter } from "@/components/ui/dialog"
import { DialogDescription } from "@/components/ui/dialog"
import { DialogTitle } from "@/components/ui/dialog"
import { DialogHeader } from "@/components/ui/dialog"
import { DialogContent } from "@/components/ui/dialog"
import { Dialog } from "@/components/ui/dialog"
import { AlertDialogAction } from "@/components/ui/alert-dialog"
import { AlertDialogCancel } from "@/components/ui/alert-dialog"
import { AlertDialogFooter } from "@/components/ui/alert-dialog"
import { AlertDialogDescription } from "@/components/ui/alert-dialog"
import { AlertDialogTitle } from "@/components/ui/alert-dialog"
import { AlertDialogHeader } from "@/components/ui/alert-dialog"
import { AlertDialogContent } from "@/components/ui/alert-dialog"
import { AlertDialog } from "@/components/ui/alert-dialog"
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
import { PopoverContent } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { PopoverTrigger } from "@/components/ui/popover"
import { Popover } from "@/components/ui/popover"
import { CardContent } from "@/components/ui/card"
import { CardDescription } from "@/components/ui/card"
import { CardTitle } from "@/components/ui/card"
import { CardHeader } from "@/components/ui/card"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { useState, useEffect } from "react"
import { doc, getDoc, updateDoc, collection, addDoc, getDocs, query, where, Timestamp } from "firebase/firestore"
import { getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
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
  id: number
  codigo: string
  poblacion: string
  nombre: string
  negocio: string
  direccion: string
  telefono: string
  nit: string
  vendedor: string
}

interface Producto {
  id: number
  codigo: string
  nombre: string
  descripcion: string
  precioVenta: number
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
  id: number
  fecha: string
  cliente?: Cliente
  items: ItemVenta[]
  subtotal: number
  descuentoTotal: number
  total: number
  vendedor: string
  noFactura: string
  estado: "completada" | "pendiente" | "anulada"
  noAfectaInventario?: boolean
}

// Mock data removed - using Firebase instead

export default function VentasPage() {
  // State
  const { user } = useAuth()
  const { toast } = useToast()
  const [clienteSeleccionado, setClienteSeleccionado] = useState<Cliente | null>(null)
  const [clienteOpen, setClienteOpen] = useState(false)
  const [productoOpen, setProductoOpen] = useState(false)
  const [items, setItems] = useState<ItemVenta[]>([])
  const [vendedorSeleccionado, setVendedorSeleccionado] = useState("")
  const [distribuidorSeleccionado, setDistribuidorSeleccionado] = useState("")
  const [descuentoGlobal, setDescuentoGlobal] = useState(0)
  const [busquedaCliente, setBusquedaCliente] = useState("")
  const [busquedaProducto, setBusquedaProducto] = useState("")
  const [confirmVentaOpen, setConfirmVentaOpen] = useState(false)
  const [ventaExitosa, setVentaExitosa] = useState(false)
  const [ultimaVenta, setUltimaVenta] = useState<Venta | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [noAfectaInventario, setNoAfectaInventario] = useState(false)

  // Firebase data
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [vendedores, setVendedores] = useState<string[]>([])
  const [distribuidores, setDistribuidores] = useState<{ id: string, nombre: string }[]>([])
  const [dataLoading, setDataLoading] = useState(true)

  // Auto-fill vendedor if user is Vendedor and disable editing
  useEffect(() => {
    if (user && user.rol === "Vendedor") {
      setVendedorSeleccionado(user.nombre)
    }
  }, [user])

  // Load data from Firebase
  useEffect(() => {
    const loadData = async () => {
      try {
        const db = getDb()

        // Load clientes
        const clientesSnapshot = await getDocs(collection(db, "clientes"))
        const clientesData: Cliente[] = clientesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as unknown as Cliente))
        setClientes(clientesData)

        // Load productos
        const productosSnapshot = await getDocs(collection(db, "productos"))
        const productosData: Producto[] = productosSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as unknown as Producto))
        setProductos(productosData)

        // Load vendedores y distribuidores (unique user names with role Vendedor/Distribuidor)
        const usuariosSnapshot = await getDocs(collection(db, "usuarios"))
        const vendedoresData: string[] = []
        const distribuidoresData: { id: string, nombre: string }[] = []
        usuariosSnapshot.docs.forEach(doc => {
          const userData = doc.data()
          if (userData.rol === "Vendedor" && userData.nombre) {
            if (!vendedoresData.includes(userData.nombre)) {
              vendedoresData.push(userData.nombre)
            }
          }
          if (userData.rol === "Distribuidor" && userData.nombre) {
            distribuidoresData.push({
              id: doc.id,
              nombre: userData.nombre
            })
          }
        })
        setVendedores(vendedoresData)
        setDistribuidores(distribuidoresData)

        setDataLoading(false)
      } catch (error) {
        console.error("Error loading data:", error)
        toast({
          title: "Error",
          description: "No se pudieron cargar los datos",
          variant: "destructive",
        })
        setDataLoading(false)
      }
    }

    loadData()
  }, [])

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
    if (!busquedaCliente) return clientes
    const search = busquedaCliente.toLowerCase()
    return clientes.filter(c =>
      c.nombre.toLowerCase().includes(search) ||
      c.negocio.toLowerCase().includes(search) ||
      c.codigo.toLowerCase().includes(search) ||
      c.nit.toLowerCase().includes(search)
    )
  }, [busquedaCliente, clientes])

  // Filtered products
  const productosFiltrados = useMemo(() => {
    if (!busquedaProducto) return productos
    const search = busquedaProducto.toLowerCase()
    return productos.filter(p =>
      p.nombre.toLowerCase().includes(search) ||
      p.codigo.toLowerCase().includes(search) ||
      p.categoria.toLowerCase().includes(search)
    )
  }, [busquedaProducto, productos])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(value)
  }

  // Handlers
  const handleSelectCliente = (cliente: Cliente) => {
    setClienteSeleccionado(cliente)
    setVendedorSeleccionado(cliente.vendedor)
    setClienteOpen(false)
    setBusquedaCliente("")
  }

  const handleClearCliente = () => {
    setClienteSeleccionado(null)
    setClienteOpen(false)
    setBusquedaCliente("")
  }

  const handleAddProducto = (producto: Producto) => {
    // Validate stock availability
    if (producto.stock <= 0) {
      toast({
        title: "Stock insuficiente",
        description: `${producto.nombre} no tiene disponibilidad en inventario.`,
        variant: "destructive",
      })
      setProductoOpen(false)
      setBusquedaProducto("")
      return
    }

    // Get price from producto, fallback to 0 if undefined
    const precioInicial = producto.precioVenta || 0

    const existingIndex = items.findIndex(item => item.producto.id === producto.id)
    if (existingIndex >= 0) {
      const newItems = [...items]
      const cantidadActual = newItems[existingIndex].cantidad
      const nuevaCantidad = cantidadActual + 1

      // Check if new quantity exceeds available stock
      if (nuevaCantidad > producto.stock) {
        toast({
          title: "Stock insuficiente",
          description: `Solo hay ${producto.stock} unidades disponibles de ${producto.nombre}.`,
          variant: "destructive",
        })
        return
      }

      newItems[existingIndex].cantidad = nuevaCantidad
      const precioBase = newItems[existingIndex].cantidad * newItems[existingIndex].precioUnitario
      newItems[existingIndex].subtotal = precioBase - newItems[existingIndex].descuentoBruto - (precioBase * newItems[existingIndex].descuentoPorcentaje / 100)
      setItems(newItems)
    } else {
      setItems([...items, {
        producto,
        cantidad: 1,
        precioUnitario: precioInicial,
        descuentoPorcentaje: 0,
        descuentoBruto: 0,
        subtotal: precioInicial
      }])
    }
    setProductoOpen(false)
    setBusquedaProducto("")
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

  const handleConfirmVenta = async () => {
    if (items.length === 0 || !user) return

    setIsLoading(true)
    try {
      const db = getDb()
      const noFactura = `FAC-${String(Date.now()).slice(-6)}`

      const nuevaVenta: Venta = {
        id: Date.now(),
        fecha: new Date().toISOString(),
        cliente: clienteSeleccionado || undefined,
        items: items,
        subtotal: subtotal,
        descuentoTotal: descuentoGlobalMonto + descuentoTotalItems,
        total: total,
        vendedor: vendedorSeleccionado,
        noFactura: noFactura,
        estado: "completada"
      }

      // Save sale to Firebase
      const ventaRef = await addDoc(collection(db, "ventas"), {
        ...nuevaVenta,
        vendedorId: user.id,
        vendedorNombre: user.nombre,
        noAfectaInventario: noAfectaInventario,
        createdAt: Timestamp.now(),
      })

      // Create corresponding invoice in facturas collection
      await addDoc(collection(db, "facturas"), {
        ventaId: ventaRef.id,
        noFactura: noFactura,
        fecha: nuevaVenta.fecha,
        poblacion: clienteSeleccionado?.poblacion || "N/A",
        nombreCliente: clienteSeleccionado?.nombre || "Cliente Mostrador",
        razonSocial: clienteSeleccionado?.negocio || "N/A",
        nit: clienteSeleccionado?.nit || "0",
        telefono: clienteSeleccionado?.telefono || "",
        direccion: clienteSeleccionado?.direccion || "",
        vendedor: vendedorSeleccionado,
        vrFactura: nuevaVenta.total,
        estado: "Pendiente",
        vrDevolucion: 0,
        abono: 0,
        total: nuevaVenta.total,
        tipo: "venta",
        noAfectaInventario: noAfectaInventario,
        productos: items.map(item => ({
          referencia: item.producto.codigo,
          cantidad: item.cantidad,
          descripcion: item.producto.nombre,
          vrVenta: item.precioUnitario,
          total: item.subtotal
        })),
        createdAt: Timestamp.now(),
      })

      // Update inventory for each product (only if "No Afecta Inventario" is NOT checked)
      if (!noAfectaInventario) {
        for (const item of items) {
          const productRef = doc(db, "productos", String(item.producto.id))
          const productDoc = await getDoc(productRef)

          if (productDoc.exists()) {
            const currentStock = productDoc.data().stock || 0
            const newStock = Math.max(0, currentStock - item.cantidad)

            await updateDoc(productRef, {
              stock: newStock,
              ultimaActualizacion: Timestamp.now(),
            })
          }
        }
      }

      // Create delivery (entrega) if distribuidor is assigned and there's a client
      if (distribuidorSeleccionado && clienteSeleccionado) {
        const distribuidorData = distribuidores.find(d => d.id === distribuidorSeleccionado)

        const productosList = items.map(item => {
          if (!item.producto?.nombre) {
            throw new Error(`Producto sin nombre en el carrito`)
          }
          return {
            nombre: item.producto.nombre,
            codigo: item.producto.codigo,
            cantidad: item.cantidad,
            precioUnitario: item.precioUnitario,
            subtotal: item.subtotal,
            descuentoPorcentaje: item.descuentoPorcentaje || 0,
          }
        })

        // Get next consecutivo for entrega
        const entregasRef = collection(db, "entregas")
        const allEntregas = await getDocs(entregasRef)
        const existingNumbers = allEntregas.docs
          .map(d => {
            const cons = d.data().consecutivo
            if (!cons) return 0
            const match = cons.match(/ENT-(\d+)/)
            return match ? parseInt(match[1]) : 0
          })
          .sort((a, b) => b - a)
        const nextNumber = (existingNumbers[0] || 0) + 1
        const consecutivo = `ENT-${String(nextNumber).padStart(3, '0')}`

        await addDoc(collection(db, "entregas"), {
          consecutivo: consecutivo,
          ventaId: ventaRef.id,
          clienteId: clienteSeleccionado.id,
          clienteNombre: clienteSeleccionado.nombre,
          clientePoblacion: clienteSeleccionado.poblacion,
          clienteDireccion: clienteSeleccionado.direccion,
          clienteTelefono: clienteSeleccionado.telefono,
          clienteNegocio: clienteSeleccionado.negocio,
          productos: productosList,
          total: total,
          estado: "Pendiente",
          fechaCreacion: Timestamp.now(),
          distribuidorId: distribuidorSeleccionado,
          distribuidorNombre: distribuidorData?.nombre || "No asignado",
        })
      }

      setUltimaVenta(nuevaVenta)
      setConfirmVentaOpen(false)
      setNoAfectaInventario(false)
      setVentaExitosa(true)

      toast({
        title: "Éxito",
        description: noAfectaInventario
          ? "Venta y factura creadas. Inventario no fue modificado."
          : "Venta, inventario e entrega actualizados correctamente",
      })

      // Reset form
      setClienteSeleccionado(null)
      setItems([])
      if (user.rol !== "Vendedor") {
        setVendedorSeleccionado("")
      }
      setDescuentoGlobal(0)
    } catch (error) {
      console.error("Error creating venta:", error)
      toast({
        title: "Error",
        description: "No se pudo crear la venta",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleNuevaVenta = () => {
    setVentaExitosa(false)
    setUltimaVenta(null)
  }

  return (
    <ProtectedRoute requiredRole={["Administrador", "Vendedor"]}>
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
                <Popover open={clienteOpen} onOpenChange={setClienteOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={clienteOpen}
                      className="w-full justify-between bg-transparent h-11"
                    >
                      {clienteSeleccionado
                        ? `${clienteSeleccionado.codigo} - ${clienteSeleccionado.nombre}`
                        : "Buscar cliente por nombre, código o NIT..."
                      }
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0" align="end">
                    <Command>
                      <CommandInput
                        placeholder="Buscar cliente..."
                        value={busquedaCliente}
                        onValueChange={setBusquedaCliente}
                      />
                      <CommandList>
                        <CommandEmpty>No se encontró el cliente.</CommandEmpty>
                        <CommandGroup>
                          <CommandItem
                            onSelect={handleClearCliente}
                            className="cursor-pointer hover:bg-accent/50"
                          >
                            <X
                              className={cn(
                                "mr-2 h-4 w-4",
                                !clienteSeleccionado ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="flex flex-col py-1">
                              <span className="font-medium text-sm text-muted-foreground italic">Sin cliente (Mostrador)</span>
                            </div>
                          </CommandItem>
                          {clientesFiltrados.map((cliente) => (
                            <CommandItem
                              key={cliente.id}
                              value={cliente.nombre}
                              onSelect={() => handleSelectCliente(cliente)}
                              className="cursor-pointer hover:bg-accent/50"
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  clienteSeleccionado?.id === cliente.id ? "opacity-100" : "opacity-0"
                                )}
                              />
                              <div className="flex flex-col py-1">
                                <span className="font-medium text-sm text-foreground">{cliente.codigo} - {cliente.nombre}</span>
                                <span className="text-xs text-muted-foreground mt-0.5">{cliente.negocio} | {cliente.poblacion}</span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>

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
                  <Popover open={productoOpen} onOpenChange={setProductoOpen}>
                    <PopoverTrigger asChild>
                      <Button className="btn-press">
                        <Plus className="h-4 w-4 mr-2" />
                        Agregar Producto
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[400px] p-0" align="end">
                      <Command>
                        <CommandInput
                          placeholder="Buscar producto..."
                          value={busquedaProducto}
                          onValueChange={setBusquedaProducto}
                        />
                        <CommandList>
                          <CommandEmpty>No se encontró el producto.</CommandEmpty>
                          <CommandGroup>
                            {productosFiltrados.map((producto) => (
                              <CommandItem
                                key={producto.id}
                                value={producto.nombre}
                                onSelect={() => handleAddProducto(producto)}
                                className={`cursor-pointer hover:bg-accent/50 ${producto.stock === 0 ? 'opacity-50' : ''}`}
                              >
                                <div className="flex flex-col flex-1 py-1 gap-0.5">
                                  <span className="font-medium text-sm text-foreground">{producto.codigo} - {producto.nombre}</span>
                                  <span className="text-xs text-muted-foreground">
                                    Precio: {formatCurrency(producto.precioVenta)} | Categoría: {producto.categoria}
                                  </span>
                                  <div className="flex items-center gap-2 text-xs">
                                    <Badge variant={producto.stock > 0 ? "default" : "destructive"}>
                                      Stock: {producto.stock}
                                    </Badge>
                                    {producto.stock === 0 && (
                                      <span className="text-destructive font-semibold">Sin disponibilidad</span>
                                    )}
                                  </div>
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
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
                            <TableHead className="text-right w-28">Precio Unit.</TableHead>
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
                                  <Input
                                    type="number"
                                    min={1}
                                    value={item.cantidad}
                                    onChange={(e) => handleUpdateItem(index, 'cantidad', parseInt(e.target.value) || 1)}
                                    className="w-16 text-center"
                                  />
                                </TableCell>
                                <TableCell>
                                  <Input
                                    type="number"
                                    value={item.precioUnitario}
                                    onChange={(e) => handleUpdateItem(index, 'precioUnitario', parseFloat(e.target.value) || 0)}
                                    className="w-24 text-right"
                                  />
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1">
                                    <Input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={item.descuentoPorcentaje}
                                      onChange={(e) => handleUpdateItem(index, 'descuentoPorcentaje', parseFloat(e.target.value) || 0)}
                                      placeholder="0"
                                      className="w-16 text-center h-9 text-sm"
                                    />
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">%</span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1">
                                    <Input
                                      type="number"
                                      min={0}
                                      value={item.descuentoBruto}
                                      onChange={(e) => handleUpdateItem(index, 'descuentoBruto', parseFloat(e.target.value) || 0)}
                                      placeholder="0"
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
                    <div className="md:hidden space-y-3">
                      {items.map((item, index) => {
                        const precioBase = item.cantidad * item.precioUnitario
                        const descuentoNeto = item.descuentoBruto + (precioBase * item.descuentoPorcentaje / 100)

                        return (
                          <div key={item.producto.id} className="border rounded-lg p-3 space-y-3 bg-card">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-semibold text-sm text-foreground truncate">{item.producto.nombre}</p>
                                <p className="text-xs text-muted-foreground font-mono">{item.producto.codigo}</p>
                                <div className={`text-xs font-semibold mt-1 ${item.cantidad >= item.producto.stock ? 'text-destructive' :
                                    item.cantidad > (item.producto.stock * 0.8) ? 'text-amber-600' :
                                      'text-green-600'
                                  }`}>
                                  Stock disp: {item.producto.stock - item.cantidad} / {item.producto.stock}
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleRemoveItem(index)}
                                className="h-7 w-7 text-destructive hover:bg-destructive/10 shrink-0"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <label className="text-xs text-muted-foreground">Cantidad</label>
                                <Input
                                  type="number"
                                  min={1}
                                  value={item.cantidad}
                                  onChange={(e) => handleUpdateItem(index, 'cantidad', parseInt(e.target.value) || 1)}
                                  className="h-8 text-sm font-semibold"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-xs text-muted-foreground">Precio Unit.</label>
                                <Input
                                  type="number"
                                  value={item.precioUnitario}
                                  onChange={(e) => handleUpdateItem(index, 'precioUnitario', parseFloat(e.target.value) || 0)}
                                  className="h-8 text-sm font-semibold"
                                />
                              </div>
                            </div>

                            <div className="border-t pt-2 space-y-2">
                              <p className="text-xs text-muted-foreground font-semibold">Descuentos</p>
                              <div className="space-y-2">
                                <div className="space-y-1">
                                  <label className="text-xs text-muted-foreground">Descuento Porcentaje (%)</label>
                                  <div className="flex items-center gap-1">
                                    <Input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={item.descuentoPorcentaje}
                                      onChange={(e) => handleUpdateItem(index, 'descuentoPorcentaje', parseFloat(e.target.value) || 0)}
                                      placeholder="0"
                                      className="h-8 text-sm flex-1"
                                    />
                                    <span className="text-xs text-muted-foreground font-semibold">%</span>
                                  </div>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-xs text-muted-foreground">Descuento Fijo ($)</label>
                                  <div className="flex items-center gap-1">
                                    <Input
                                      type="number"
                                      min={0}
                                      value={item.descuentoBruto}
                                      onChange={(e) => handleUpdateItem(index, 'descuentoBruto', parseFloat(e.target.value) || 0)}
                                      placeholder="0"
                                      className="h-8 text-sm flex-1"
                                    />
                                    <span className="text-xs text-muted-foreground font-semibold">$</span>
                                  </div>
                                </div>
                                <div className="flex justify-between pt-1 border-t text-xs">
                                  <span className="text-muted-foreground">Total descuento:</span>
                                  <span className="font-semibold text-orange-600">{formatCurrency(descuentoNeto)}</span>
                                </div>
                              </div>
                            </div>

                            <div className="border-t pt-2 flex justify-between items-center">
                              <span className="text-xs text-muted-foreground">Subtotal</span>
                              <span className="font-bold text-base">{formatCurrency(item.subtotal)}</span>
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
            <Card className="card-hover animate-slide-up delay-200 sticky top-4">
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
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={descuentoGlobal}
                        onChange={(e) => setDescuentoGlobal(parseFloat(e.target.value) || 0)}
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
                <Select
                  value={vendedorSeleccionado}
                  onValueChange={setVendedorSeleccionado}
                  disabled={user?.rol === "Vendedor"}
                >
                  <SelectTrigger className="bg-transparent">
                    <SelectValue placeholder="Seleccionar vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {vendedores.map((vendedor) => (
                      <SelectItem key={vendedor} value={vendedor}>
                        {vendedor}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {user?.rol === "Vendedor" && (
                  <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded-md">
                    Vendedor asignado automáticamente
                  </p>
                )}

                <div className="space-y-2">
                  <label className="text-sm font-medium">Distribuidor (opcional)</label>
                  <Select
                    value={distribuidorSeleccionado}
                    onValueChange={setDistribuidorSeleccionado}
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
                  {distribuidorSeleccionado && (
                    <p className="text-xs text-muted-foreground">
                      Se creará una entrega asignada al distribuidor
                    </p>
                  )}
                </div>

                <Button
                  className="w-full h-12 text-base btn-press"
                  size="lg"
                  disabled={items.length === 0 || !vendedorSeleccionado}
                  onClick={() => setConfirmVentaOpen(true)}
                >
                  <Send className="h-5 w-5 mr-2" />
                  Procesar Venta
                </Button>

                {(items.length === 0 || !vendedorSeleccionado) && (
                  <p className="text-xs text-muted-foreground text-center">
                    {items.length === 0 && "Agrega productos. "}
                    {!vendedorSeleccionado && "Selecciona un vendedor."}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Confirm Sale Dialog */}
        <AlertDialog open={confirmVentaOpen} onOpenChange={setConfirmVentaOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary" />
                Confirmar Venta
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-4">
                  <p>¿Deseas confirmar esta venta? Se generará una factura automáticamente.</p>

                  {clienteSeleccionado && (
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-left">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Cliente:</span>
                        <span className="font-medium text-foreground">{clienteSeleccionado.nombre}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Negocio:</span>
                        <span className="font-medium text-foreground">{clienteSeleccionado.negocio}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Productos:</span>
                        <span className="font-medium text-foreground">{items.length} items</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Vendedor:</span>
                        <span className="font-medium text-foreground">{vendedorSeleccionado}</span>
                      </div>
                      <div className="flex justify-between pt-2 border-t">
                        <span className="font-semibold text-foreground">Total:</span>
                        <span className="font-bold text-primary">{formatCurrency(total)}</span>
                      </div>
                    </div>
                  )}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex items-center gap-3 bg-blue-50 p-4 rounded-lg border border-blue-200 mt-4">
              <Checkbox
                id="no-afecta-inventario"
                checked={noAfectaInventario}
                onCheckedChange={(checked) => setNoAfectaInventario(checked as boolean)}
                disabled={isLoading}
              />
              <Label htmlFor="no-afecta-inventario" className="cursor-pointer flex-1 text-sm">
                No afecta inventario (No reducirá stock)
              </Label>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={isLoading}
                onClick={() => setNoAfectaInventario(false)}
              >
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmVenta} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Procesando...
                  </>
                ) : (
                  "Confirmar Venta"
                )}
              </AlertDialogAction>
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
                  <span className="font-medium">{ultimaVenta.cliente.nombre}</span>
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
              <Button onClick={() => window.location.href = '/dashboard/facturacion'} className="flex-1">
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
