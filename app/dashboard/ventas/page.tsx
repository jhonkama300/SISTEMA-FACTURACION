"use client"

import { useState, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { 
  ShoppingCart, 
  Plus, 
  Search, 
  Trash2,
  User,
  Package,
  DollarSign,
  Percent,
  FileText,
  CheckCircle2,
  ChevronsUpDown,
  Check,
  X,
  Calculator,
  Send,
} from "lucide-react"
import { cn } from "@/lib/utils"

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
  precio: number
  stock: number
  categoria: string
}

interface ItemVenta {
  producto: Producto
  cantidad: number
  precioUnitario: number
  descuento: number
  subtotal: number
}

interface Venta {
  id: number
  fecha: string
  cliente: Cliente
  items: ItemVenta[]
  subtotal: number
  descuentoTotal: number
  total: number
  vendedor: string
  noFactura: string
  estado: "completada" | "pendiente" | "anulada"
}

// Mock data
const clientesMock: Cliente[] = [
  { id: 1, codigo: "CLI-001", poblacion: "Bogotá", nombre: "Juan Carlos Rodríguez", negocio: "Supermercado El Ahorro", direccion: "Cra 15 #45-23, Chapinero", telefono: "+57 311 234 5678", nit: "900.123.456-7", vendedor: "María García" },
  { id: 2, codigo: "CLI-002", poblacion: "Medellín", nombre: "Patricia Gómez", negocio: "Tienda La Economía", direccion: "Cll 50 #32-10, El Poblado", telefono: "+57 315 876 5432", nit: "800.234.567-8", vendedor: "Juan Pérez" },
  { id: 3, codigo: "CLI-003", poblacion: "Cali", nombre: "Roberto Sánchez", negocio: "Minimercado Don Robe", direccion: "Av. 6N #25-45, Granada", telefono: "+57 300 123 4567", nit: "901.345.678-9", vendedor: "Ana López" },
  { id: 4, codigo: "CLI-004", poblacion: "Barranquilla", nombre: "Carmen López", negocio: "Droguería Salud Plus", direccion: "Cra 43 #78-12, Alto Prado", telefono: "+57 318 765 4321", nit: "802.456.789-0", vendedor: "María García" },
  { id: 5, codigo: "CLI-005", poblacion: "Cartagena", nombre: "Luis Martínez", negocio: "Ferretería El Constructor", direccion: "Cll 30 #15-67, Manga", telefono: "+57 312 987 6543", nit: "903.567.890-1", vendedor: "Carlos Ruiz" },
  { id: 6, codigo: "CLI-006", poblacion: "EL DIFICIL", nombre: "ROBERTO ANIBAL MONTES", negocio: "EL MEJOR ABASTOS PAISA", direccion: "CARRERA 5 No 4-129 BARRIO CENTRO", telefono: "3246360115", nit: "0", vendedor: "Jair Torres" },
]

const productosMock: Producto[] = [
  { id: 1, codigo: "333", nombre: "Escoba DB Plus X5 Doc", descripcion: "Escoba de alta calidad", precio: 353600, stock: 50, categoria: "Escobas" },
  { id: 2, codigo: "349", nombre: "Escoba DB Colombia X5 Doc", descripcion: "Escoba nacional premium", precio: 353600, stock: 45, categoria: "Escobas" },
  { id: 3, codigo: "140", nombre: "Coca Algodon 160 Color Promoción X 13 Und", descripcion: "Trapero de algodón multicolor", precio: 90000, stock: 100, categoria: "Traperos" },
  { id: 4, codigo: "501", nombre: "Trapero Industrial X12", descripcion: "Trapero para uso industrial", precio: 450000, stock: 30, categoria: "Traperos" },
  { id: 5, codigo: "502", nombre: "Guantes de Latex Caja X100", descripcion: "Guantes desechables", precio: 552500, stock: 200, categoria: "Higiene" },
  { id: 6, codigo: "601", nombre: "Jabón Líquido 1L", descripcion: "Jabón multiusos", precio: 180000, stock: 80, categoria: "Limpieza" },
  { id: 7, codigo: "602", nombre: "Desinfectante Multiusos 500ml", descripcion: "Desinfectante concentrado", precio: 138666, stock: 120, categoria: "Limpieza" },
  { id: 8, codigo: "701", nombre: "Escoba Suave Premium", descripcion: "Escoba para interiores", precio: 195000, stock: 60, categoria: "Escobas" },
  { id: 9, codigo: "801", nombre: "Kit Limpieza Completo", descripcion: "Kit con todos los implementos", precio: 200000, stock: 25, categoria: "Kits" },
  { id: 10, codigo: "802", nombre: "Cepillo Industrial Grande", descripcion: "Cepillo de cerdas duras", precio: 98000, stock: 40, categoria: "Cepillos" },
]

const vendedores = ["María García", "Juan Pérez", "Ana López", "Carlos Ruiz", "Jair Torres", "Laura Sánchez"]

export default function VentasPage() {
  // State
  const [clienteSeleccionado, setClienteSeleccionado] = useState<Cliente | null>(null)
  const [clienteOpen, setClienteOpen] = useState(false)
  const [productoOpen, setProductoOpen] = useState(false)
  const [items, setItems] = useState<ItemVenta[]>([])
  const [vendedorSeleccionado, setVendedorSeleccionado] = useState("")
  const [descuentoGlobal, setDescuentoGlobal] = useState(0)
  const [busquedaCliente, setBusquedaCliente] = useState("")
  const [busquedaProducto, setBusquedaProducto] = useState("")
  const [confirmVentaOpen, setConfirmVentaOpen] = useState(false)
  const [ventaExitosa, setVentaExitosa] = useState(false)
  const [ultimaVenta, setUltimaVenta] = useState<Venta | null>(null)

  // Calculated values
  const subtotal = useMemo(() => items.reduce((acc, item) => acc + item.subtotal, 0), [items])
  const descuentoTotalItems = useMemo(() => items.reduce((acc, item) => acc + (item.precioUnitario * item.cantidad * item.descuento / 100), 0), [items])
  const descuentoGlobalMonto = useMemo(() => subtotal * descuentoGlobal / 100, [subtotal, descuentoGlobal])
  const total = useMemo(() => subtotal - descuentoGlobalMonto, [subtotal, descuentoGlobalMonto])

  // Filtered clients
  const clientesFiltrados = useMemo(() => {
    if (!busquedaCliente) return clientesMock
    const search = busquedaCliente.toLowerCase()
    return clientesMock.filter(c => 
      c.nombre.toLowerCase().includes(search) ||
      c.negocio.toLowerCase().includes(search) ||
      c.codigo.toLowerCase().includes(search) ||
      c.nit.toLowerCase().includes(search)
    )
  }, [busquedaCliente])

  // Filtered products
  const productosFiltrados = useMemo(() => {
    if (!busquedaProducto) return productosMock
    const search = busquedaProducto.toLowerCase()
    return productosMock.filter(p => 
      p.nombre.toLowerCase().includes(search) ||
      p.codigo.toLowerCase().includes(search) ||
      p.categoria.toLowerCase().includes(search)
    )
  }, [busquedaProducto])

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

  const handleAddProducto = (producto: Producto) => {
    const existingIndex = items.findIndex(item => item.producto.id === producto.id)
    if (existingIndex >= 0) {
      const newItems = [...items]
      newItems[existingIndex].cantidad += 1
      newItems[existingIndex].subtotal = newItems[existingIndex].cantidad * newItems[existingIndex].precioUnitario * (1 - newItems[existingIndex].descuento / 100)
      setItems(newItems)
    } else {
      setItems([...items, {
        producto,
        cantidad: 1,
        precioUnitario: producto.precio,
        descuento: 0,
        subtotal: producto.precio
      }])
    }
    setProductoOpen(false)
    setBusquedaProducto("")
  }

  const handleUpdateItem = (index: number, field: keyof ItemVenta, value: number) => {
    const newItems = [...items]
    if (field === 'cantidad') {
      newItems[index].cantidad = value
    } else if (field === 'precioUnitario') {
      newItems[index].precioUnitario = value
    } else if (field === 'descuento') {
      newItems[index].descuento = Math.min(100, Math.max(0, value))
    }
    newItems[index].subtotal = newItems[index].cantidad * newItems[index].precioUnitario * (1 - newItems[index].descuento / 100)
    setItems(newItems)
  }

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const handleConfirmVenta = () => {
    if (!clienteSeleccionado || items.length === 0) return

    const nuevaVenta: Venta = {
      id: Date.now(),
      fecha: new Date().toISOString(),
      cliente: clienteSeleccionado,
      items: items,
      subtotal: subtotal,
      descuentoTotal: descuentoGlobalMonto + descuentoTotalItems,
      total: total,
      vendedor: vendedorSeleccionado,
      noFactura: `FAC-${String(Date.now()).slice(-6)}`,
      estado: "completada"
    }

    setUltimaVenta(nuevaVenta)
    setConfirmVentaOpen(false)
    setVentaExitosa(true)
    
    // Reset form
    setClienteSeleccionado(null)
    setItems([])
    setVendedorSeleccionado("")
    setDescuentoGlobal(0)
  }

  const handleNuevaVenta = () => {
    setVentaExitosa(false)
    setUltimaVenta(null)
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1 text-balance">Nueva Venta</h1>
          <p className="text-muted-foreground text-pretty">Registra ventas y genera facturas automáticamente.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-sm py-1.5 px-3">
            <FileText className="w-4 h-4 mr-2" />
            Las ventas se guardan en Facturación
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Form - Left Side */}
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
                <PopoverContent className="w-full p-0" align="start">
                  <Command>
                    <CommandInput 
                      placeholder="Buscar cliente..." 
                      value={busquedaCliente}
                      onValueChange={setBusquedaCliente}
                    />
                    <CommandList>
                      <CommandEmpty>No se encontró el cliente.</CommandEmpty>
                      <CommandGroup>
                        {clientesFiltrados.map((cliente) => (
                          <CommandItem
                            key={cliente.id}
                            value={cliente.nombre}
                            onSelect={() => handleSelectCliente(cliente)}
                            className="cursor-pointer"
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                clienteSeleccionado?.id === cliente.id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="flex flex-col">
                              <span className="font-medium">{cliente.codigo} - {cliente.nombre}</span>
                              <span className="text-xs text-muted-foreground">{cliente.negocio} | {cliente.poblacion}</span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {clienteSeleccionado && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted/30 rounded-lg border animate-scale-in">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Código</Label>
                    <p className="font-medium text-sm">{clienteSeleccionado.codigo}</p>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">NIT</Label>
                    <p className="font-medium text-sm">{clienteSeleccionado.nit}</p>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Teléfono</Label>
                    <p className="font-medium text-sm">{clienteSeleccionado.telefono}</p>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Negocio</Label>
                    <p className="font-medium text-sm">{clienteSeleccionado.negocio}</p>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Población</Label>
                    <p className="font-medium text-sm">{clienteSeleccionado.poblacion}</p>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Dirección</Label>
                    <p className="font-medium text-sm truncate">{clienteSeleccionado.direccion}</p>
                  </div>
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
                        placeholder="Buscar producto por nombre o código..." 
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
                              className="cursor-pointer"
                            >
                              <div className="flex flex-col flex-1">
                                <span className="font-medium">{producto.codigo} - {producto.nombre}</span>
                                <span className="text-xs text-muted-foreground">
                                  {formatCurrency(producto.precio)} | Stock: {producto.stock} | {producto.categoria}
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
            </CardHeader>
            <CardContent>
              {items.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No hay productos agregados</p>
                  <p className="text-sm">Usa el botón "Agregar Producto" para comenzar</p>
                </div>
              ) : (
                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Código</TableHead>
                        <TableHead>Producto</TableHead>
                        <TableHead className="text-center w-24">Cant.</TableHead>
                        <TableHead className="text-right">Precio Unit.</TableHead>
                        <TableHead className="text-center w-24">Desc. %</TableHead>
                        <TableHead className="text-right">Subtotal</TableHead>
                        <TableHead className="w-10"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item, index) => (
                        <TableRow key={item.producto.id} className="animate-fade-in">
                          <TableCell className="font-mono text-sm">{item.producto.codigo}</TableCell>
                          <TableCell>
                            <div className="font-medium">{item.producto.nombre}</div>
                            <div className="text-xs text-muted-foreground">{item.producto.categoria}</div>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min={1}
                              max={item.producto.stock}
                              value={item.cantidad}
                              onChange={(e) => handleUpdateItem(index, 'cantidad', parseInt(e.target.value) || 1)}
                              className="w-20 text-center"
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              value={item.precioUnitario}
                              onChange={(e) => handleUpdateItem(index, 'precioUnitario', parseFloat(e.target.value) || 0)}
                              className="w-32 text-right"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                value={item.descuento}
                                onChange={(e) => handleUpdateItem(index, 'descuento', parseFloat(e.target.value) || 0)}
                                className="w-16 text-center"
                              />
                              <Percent className="h-4 w-4 text-muted-foreground" />
                            </div>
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
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Summary - Right Side */}
        <div className="space-y-6">
          {/* Vendor Selection */}
          <Card className="card-hover animate-slide-up delay-150">
            <CardHeader>
              <CardTitle className="text-base">Vendedor</CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={vendedorSeleccionado} onValueChange={setVendedorSeleccionado}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar vendedor" />
                </SelectTrigger>
                <SelectContent>
                  {vendedores.map((v) => (
                    <SelectItem key={v} value={v}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Totals */}
          <Card className="card-hover animate-slide-up delay-200 sticky top-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-primary" />
                Resumen de Venta
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal ({items.length} items)</span>
                  <span className="font-medium">{formatCurrency(subtotal)}</span>
                </div>
                
                {descuentoTotalItems > 0 && (
                  <div className="flex justify-between text-sm text-orange-600 dark:text-orange-400">
                    <span>Descuentos por producto</span>
                    <span>-{formatCurrency(descuentoTotalItems)}</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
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
                    <span>-{formatCurrency(descuentoGlobalMonto)}</span>
                  </div>
                )}

                <div className="border-t pt-3">
                  <div className="flex justify-between text-lg font-bold">
                    <span>TOTAL</span>
                    <span className="text-primary">{formatCurrency(total)}</span>
                  </div>
                </div>
              </div>

              <Button 
                className="w-full h-12 text-base btn-press" 
                size="lg"
                disabled={!clienteSeleccionado || items.length === 0 || !vendedorSeleccionado}
                onClick={() => setConfirmVentaOpen(true)}
              >
                <Send className="h-5 w-5 mr-2" />
                Procesar Venta
              </Button>

              {(!clienteSeleccionado || items.length === 0 || !vendedorSeleccionado) && (
                <p className="text-xs text-muted-foreground text-center">
                  {!clienteSeleccionado && "Selecciona un cliente. "}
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
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmVenta}>
              Confirmar Venta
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
  )
}
