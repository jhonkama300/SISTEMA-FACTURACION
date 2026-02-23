"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { collection, query, orderBy, onSnapshot } from "firebase/firestore"
import { getDb } from "@/lib/firebase"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { FileText, Search, TrendingUp, DollarSign, Package, Eye } from "lucide-react"

interface Factura {
  id: string
  noFactura: string
  fecha: string
  nombreCliente: string
  razonSocial: string
  poblacion: string
  vrFactura: number
  total: number
  vendedor: string
  noAfectaInventario?: boolean
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
  }).format(value)
}

export default function FacturacionPage() {
  const { toast } = useToast()
  const [facturas, setFacturas] = useState<Factura[]>([])
  const [loading, setLoading] = useState(true)
  const [searchText, setSearchText] = useState("")

  useEffect(() => {
    const db = getDb()
    if (!db) return

    const facturasRef = collection(db, "facturas")
    const q = query(facturasRef, orderBy("createdAt", "desc"))
    
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const facturasData = snapshot.docs.map((doc) => {
          const data = doc.data()
          return {
            id: doc.id,
            noFactura: data.noFactura || "",
            fecha: data.fecha || "",
            nombreCliente: data.nombreCliente || "",
            razonSocial: data.razonSocial || "",
            poblacion: data.poblacion || "",
            vrFactura: data.vrFactura || 0,
            total: data.total || 0,
            vendedor: data.vendedor || "",
            noAfectaInventario: data.noAfectaInventario || false
          } as Factura
        })
        setFacturas(facturasData)
        setLoading(false)
      },
      (error) => {
        console.error("Error loading facturas:", error)
        toast({
          title: "Error",
          description: "No se pudieron cargar las facturas",
          variant: "destructive"
        })
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [toast])

  const facturasConAfecto = facturas.filter(f => !f.noAfectaInventario).length
  const facturasFinAfecto = facturas.filter(f => f.noAfectaInventario).length
  const totalFacturado = facturas.reduce((sum, f) => sum + f.vrFactura, 0)

  const filtradas = facturas.filter(f =>
    f.nombreCliente.toLowerCase().includes(searchText.toLowerCase()) ||
    f.razonSocial.toLowerCase().includes(searchText.toLowerCase()) ||
    f.noFactura.toLowerCase().includes(searchText.toLowerCase()) ||
    f.vendedor.toLowerCase().includes(searchText.toLowerCase())
  )

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-foreground mb-2">Facturas de Ventas</h1>
        <p className="text-muted-foreground">Gestiona y visualiza todas tus facturas de ventas</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-50 to-blue-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-blue-900 flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-blue-600" />
              Total Facturado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{formatCurrency(totalFacturado)}</div>
            <p className="text-xs text-blue-700 mt-2">{facturas.length} facturas</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-emerald-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-emerald-900 flex items-center gap-2">
              <Package className="h-4 w-4 text-emerald-600" />
              Afectan Inventario
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-900">{facturasConAfecto}</div>
            <p className="text-xs text-emerald-700 mt-2">
              {formatCurrency(facturas.filter(f => !f.noAfectaInventario).reduce((s, f) => s + f.vrFactura, 0))}
            </p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-gradient-to-br from-orange-50 to-orange-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-orange-900 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-orange-600" />
              Fuera de Inventario
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-900">{facturasFinAfecto}</div>
            <p className="text-xs text-orange-700 mt-2">
              {formatCurrency(facturas.filter(f => f.noAfectaInventario).reduce((s, f) => s + f.vrFactura, 0))}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por cliente, empresa, factura o vendedor..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Table */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-4 border-b">
          <CardTitle className="text-lg">Listado de Facturas</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-muted-foreground">Cargando facturas...</div>
          ) : filtradas.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No hay facturas para mostrar</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b bg-slate-50 hover:bg-slate-50">
                    <TableHead className="font-semibold">No. Factura</TableHead>
                    <TableHead className="font-semibold">Cliente</TableHead>
                    <TableHead className="font-semibold">Empresa</TableHead>
                    <TableHead className="font-semibold">Vendedor</TableHead>
                    <TableHead className="font-semibold">Fecha</TableHead>
                    <TableHead className="font-semibold text-right">Total</TableHead>
                    <TableHead className="font-semibold text-center">Inventario</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtradas.map((factura, idx) => (
                    <TableRow 
                      key={factura.id}
                      className={idx % 2 === 0 ? "bg-white hover:bg-slate-50" : "bg-slate-50 hover:bg-slate-100"}
                    >
                      <TableCell className="font-mono text-sm font-semibold text-blue-600">
                        {factura.noFactura}
                      </TableCell>
                      <TableCell className="font-medium text-slate-900">
                        {factura.nombreCliente}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {factura.razonSocial}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {factura.vendedor}
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">
                        {new Date(factura.fecha).toLocaleDateString("es-CO")}
                      </TableCell>
                      <TableCell className="font-semibold text-right text-slate-900">
                        {formatCurrency(factura.total)}
                      </TableCell>
                      <TableCell className="text-center">
                        {factura.noAfectaInventario ? (
                          <Badge variant="secondary" className="bg-orange-100 text-orange-800 border-orange-300 hover:bg-orange-100">
                            Fuera
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-100">
                            Afecta
                          </Badge>
                        )}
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
  )
}
