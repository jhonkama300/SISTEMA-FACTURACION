"use client"

import React, { useState, useEffect, useCallback } from "react"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PageHeader } from "@/components/ui/page-header"
import { ShoppingBag, Plus, Search, Package, DollarSign, Calendar, Building2, Loader2, Receipt } from "lucide-react"
import { 
  collection, 
  addDoc, 
  query,
  orderBy,
  Timestamp,
  onSnapshot,
  getDocs
} from "firebase/firestore"
import { db } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { ProtectedRoute } from "@/components/protected-route"

interface Proveedor {
  id: string
  nombre: string
  empresa: string
  nit: string
}

interface CompraItem {
  producto: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

interface Compra {
  id: string
  numeroCompra: string
  proveedorId: string
  proveedorNombre: string
  proveedorEmpresa: string
  items: CompraItem[]
  subtotal: number
  iva: number
  total: number
  fecha: Date
  estado: "Pendiente" | "Recibida" | "Cancelada"
  createdBy: string
  createdAt: Date
}

export default function ComprasPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [compras, setCompras] = useState<Compra[]>([])
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  
  // Form state
  const [selectedProveedor, setSelectedProveedor] = useState("")
  const [items, setItems] = useState<CompraItem[]>([{ producto: "", cantidad: 1, precioUnitario: 0, subtotal: 0 }])
  
  // Real-time data listeners
  useEffect(() => {
    if (typeof window === "undefined" || !db) return

    setLoading(true)

    // Real-time listener for proveedores
    const proveedoresRef = collection(db, "proveedores")
    const unsubscribeProveedores = onSnapshot(proveedoresRef, (snapshot) => {
      const proveedoresData: Proveedor[] = []
      snapshot.forEach((doc) => {
        const data = doc.data()
        proveedoresData.push({
          id: doc.id,
          nombre: data.nombre || "",
          empresa: data.empresa || "",
          nit: data.nit || ""
        })
      })
      setProveedores(proveedoresData)
    }, (error) => {
      console.error("Error loading proveedores:", error)
    })

    // Real-time listener for compras
    const comprasRef = collection(db, "compras")
    const q = query(comprasRef, orderBy("createdAt", "desc"))
    const unsubscribeCompras = onSnapshot(q, (snapshot) => {
      const comprasData: Compra[] = []
      snapshot.forEach((doc) => {
        const data = doc.data()
        comprasData.push({
          id: doc.id,
          numeroCompra: data.numeroCompra || "",
          proveedorId: data.proveedorId || "",
          proveedorNombre: data.proveedorNombre || "",
          proveedorEmpresa: data.proveedorEmpresa || "",
          items: data.items || [],
          subtotal: data.subtotal || 0,
          iva: data.iva || 0,
          total: data.total || 0,
          fecha: data.fecha?.toDate() || new Date(),
          estado: data.estado || "Pendiente",
          createdBy: data.createdBy || "",
          createdAt: data.createdAt?.toDate() || new Date()
        })
      })
      setCompras(comprasData)
      setLoading(false)
    }, (error) => {
      console.error("Error loading compras:", error)
      toast({
        title: "Error",
        description: "Error al cargar las compras",
        variant: "destructive"
      })
      setLoading(false)
    })

    // Cleanup subscriptions on unmount
    return () => {
      unsubscribeProveedores()
      unsubscribeCompras()
    }
  }, [toast])

  const calculateItemSubtotal = (cantidad: number, precioUnitario: number) => {
    return cantidad * precioUnitario
  }

  const handleItemChange = (index: number, field: keyof CompraItem, value: string | number) => {
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }
    
    if (field === "cantidad" || field === "precioUnitario") {
      newItems[index].subtotal = calculateItemSubtotal(
        newItems[index].cantidad,
        newItems[index].precioUnitario
      )
    }
    
    setItems(newItems)
  }

  const addItem = () => {
    setItems([...items, { producto: "", cantidad: 1, precioUnitario: 0, subtotal: 0 }])
  }

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const calculateTotals = () => {
    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0)
    const iva = subtotal * 0.19
    const total = subtotal + iva
    return { subtotal, iva, total }
  }

  const resetForm = () => {
    setSelectedProveedor("")
    setItems([{ producto: "", cantidad: 1, precioUnitario: 0, subtotal: 0 }])
  }

  const handleCreate = async () => {
    try {
      if (!selectedProveedor || items.some(i => !i.producto || i.cantidad <= 0 || i.precioUnitario <= 0)) {
        toast({
          title: "Error",
          description: "Complete todos los campos requeridos",
          variant: "destructive"
        })
        return
      }

      const proveedor = proveedores.find(p => p.id === selectedProveedor)
      if (!proveedor) return

      const { subtotal, iva, total } = calculateTotals()
      const numeroCompra = `COM-${Date.now().toString().slice(-8)}`

      await addDoc(collection(db, "compras"), {
        numeroCompra,
        proveedorId: proveedor.id,
        proveedorNombre: proveedor.nombre,
        proveedorEmpresa: proveedor.empresa,
        items,
        subtotal,
        iva,
        total,
        fecha: Timestamp.now(),
        estado: "Pendiente",
        createdBy: user?.id || "unknown",
        createdAt: Timestamp.now()
      })

      toast({
        title: "Compra creada",
        description: `Compra ${numeroCompra} registrada exitosamente`
      })

      setIsCreateOpen(false)
      resetForm()
    } catch (error) {
      console.error("Error creating compra:", error)
      toast({
        title: "Error",
        description: "Error al crear la compra",
        variant: "destructive"
      })
    }
  }

  const filteredCompras = compras.filter(compra =>
    compra.numeroCompra.toLowerCase().includes(searchTerm.toLowerCase()) ||
    compra.proveedorNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    compra.proveedorEmpresa.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const totalCompras = compras.length
  const totalMonto = compras.reduce((sum, c) => sum + c.total, 0)
  const comprasPendientes = compras.filter(c => c.estado === "Pendiente").length

  const { subtotal, iva, total } = calculateTotals()

  return (
    <ProtectedRoute allowedRoles={["Administrador", "Vendedor"]}>
      <div className="container mx-auto p-6 space-y-6 animate-in fade-in duration-500">
        <PageHeader
          title="Gestión de Compras"
          description="Administra las compras a proveedores"
        />

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="hover:shadow-lg transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Total Compras</CardTitle>
              <ShoppingBag className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalCompras}</div>
              <p className="text-xs text-muted-foreground">Compras registradas</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Monto Total</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${totalMonto.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">En todas las compras</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Pendientes</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{comprasPendientes}</div>
              <p className="text-xs text-muted-foreground">Compras por recibir</p>
            </CardContent>
          </Card>
        </div>

        {/* Actions Bar */}
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Listado de Compras</CardTitle>
                <CardDescription>{filteredCompras.length} compras encontradas</CardDescription>
              </div>
              <Button onClick={() => setIsCreateOpen(true)} className="gap-2 transition-transform hover:scale-105">
                <Plus className="h-4 w-4" />
                Nueva Compra
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 mb-4">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por número, proveedor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="max-w-sm"
              />
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Número</TableHead>
                      <TableHead>Proveedor</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCompras.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No se encontraron compras
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredCompras.map((compra) => (
                        <TableRow key={compra.id} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="font-medium">{compra.numeroCompra}</TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium">{compra.proveedorNombre}</span>
                              <span className="text-xs text-muted-foreground">{compra.proveedorEmpresa}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-muted-foreground" />
                              {compra.fecha.toLocaleDateString()}
                            </div>
                          </TableCell>
                          <TableCell>{compra.items.length} items</TableCell>
                          <TableCell className="font-bold">${compra.total.toLocaleString()}</TableCell>
                          <TableCell>
                            <Badge variant={compra.estado === "Recibida" ? "default" : compra.estado === "Pendiente" ? "secondary" : "destructive"}>
                              {compra.estado}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-primary" />
                Nueva Compra
              </DialogTitle>
              <DialogDescription>
                Registra una nueva compra a proveedor
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Proveedor */}
              <div>
                <Label>Proveedor *</Label>
                <Select value={selectedProveedor} onValueChange={setSelectedProveedor}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccione un proveedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {proveedores.map((prov) => (
                      <SelectItem key={prov.id} value={prov.id}>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4" />
                          <span>{prov.nombre} - {prov.empresa}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Items */}
              <div>
                <Label>Items de Compra</Label>
                <div className="space-y-2 mt-2">
                  {items.map((item, index) => (
                    <Card key={index} className="p-3">
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-5">
                          <Input
                            placeholder="Producto"
                            value={item.producto}
                            onChange={(e) => handleItemChange(index, "producto", e.target.value)}
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            placeholder="Cant."
                            value={item.cantidad}
                            onChange={(e) => handleItemChange(index, "cantidad", Number.parseInt(e.target.value) || 0)}
                          />
                        </div>
                        <div className="col-span-3">
                          <Input
                            type="number"
                            placeholder="Precio"
                            value={item.precioUnitario}
                            onChange={(e) => handleItemChange(index, "precioUnitario", Number.parseFloat(e.target.value) || 0)}
                          />
                        </div>
                        <div className="col-span-2 flex items-center gap-2">
                          <span className="text-sm font-medium">${item.subtotal.toLocaleString()}</span>
                          {items.length > 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItem(index)}
                              className="h-8 w-8 p-0 hover:bg-destructive hover:text-destructive-foreground"
                            >
                              ×
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                  <Button variant="outline" onClick={addItem} className="w-full gap-2 bg-transparent">
                    <Plus className="h-4 w-4" />
                    Agregar Item
                  </Button>
                </div>
              </div>

              {/* Totals */}
              <Card className="bg-muted/50">
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span className="font-medium">${subtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>IVA (19%):</span>
                      <span className="font-medium">${iva.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-lg font-bold border-t pt-2">
                      <span>Total:</span>
                      <span>${total.toLocaleString()}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateOpen(false); resetForm() }}>
                Cancelar
              </Button>
              <Button onClick={handleCreate} className="transition-transform hover:scale-105">
                Registrar Compra
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  )
}
