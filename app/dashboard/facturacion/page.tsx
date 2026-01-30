import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FileText, Plus, Search, Download, Eye, MoreVertical, DollarSign, Clock, CheckCircle2, XCircle } from "lucide-react"

const facturas = [
  {
    id: "FAC-00342",
    cliente: "Comercial López S.A.",
    fecha: "2026-01-28",
    monto: "$3,450.00",
    estado: "pagada",
    items: 5,
  },
  {
    id: "FAC-00341",
    cliente: "Distribuidora Norte",
    fecha: "2026-01-27",
    monto: "$8,920.00",
    estado: "pagada",
    items: 12,
  },
  {
    id: "FAC-00340",
    cliente: "Supermercado Central",
    fecha: "2026-01-26",
    monto: "$5,680.00",
    estado: "pendiente",
    items: 8,
  },
  {
    id: "FAC-00339",
    cliente: "Tienda El Ahorro",
    fecha: "2026-01-25",
    monto: "$2,340.00",
    estado: "pagada",
    items: 4,
  },
  {
    id: "FAC-00338",
    cliente: "Mayorista García",
    fecha: "2026-01-24",
    monto: "$12,450.00",
    estado: "vencida",
    items: 18,
  },
  {
    id: "FAC-00337",
    cliente: "Comercial López S.A.",
    fecha: "2026-01-23",
    monto: "$4,780.00",
    estado: "pagada",
    items: 6,
  },
  {
    id: "FAC-00336",
    cliente: "Minimarket San José",
    fecha: "2026-01-22",
    monto: "$1,890.00",
    estado: "pendiente",
    items: 3,
  },
]

const estadisticas = [
  {
    titulo: "Total Facturado",
    valor: "$124,580",
    descripcion: "En el mes actual",
    icono: DollarSign,
    color: "text-emerald-600",
    bgColor: "bg-emerald-50",
  },
  {
    titulo: "Facturas Pagadas",
    valor: "268",
    descripcion: "78% del total",
    icono: CheckCircle2,
    color: "text-green-600",
    bgColor: "bg-green-50",
  },
  {
    titulo: "Facturas Pendientes",
    valor: "23",
    descripcion: "$18,420 por cobrar",
    icono: Clock,
    color: "text-orange-600",
    bgColor: "bg-orange-50",
  },
  {
    titulo: "Facturas Vencidas",
    valor: "8",
    descripcion: "$5,680 en mora",
    icono: XCircle,
    color: "text-red-600",
    bgColor: "bg-red-50",
  },
]

const getEstadoBadge = (estado: string) => {
  switch (estado) {
    case "pagada":
      return <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Pagada</Badge>
    case "pendiente":
      return <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100">Pendiente</Badge>
    case "vencida":
      return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Vencida</Badge>
    default:
      return <Badge>{estado}</Badge>
  }
}

export default function FacturacionPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2 text-balance">Facturación</h1>
          <p className="text-muted-foreground text-pretty">
            Gestiona tus facturas, pagos y estados de cuenta
          </p>
        </div>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" />
          Nueva Factura
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {estadisticas.map((stat) => {
          const Icon = stat.icono
          return (
            <Card key={stat.titulo} className="hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.titulo}
                </CardTitle>
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <Icon className={`h-4 w-4 ${stat.color}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stat.valor}</div>
                <p className="text-xs text-muted-foreground mt-1">{stat.descripcion}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Facturas Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                Lista de Facturas
              </CardTitle>
              <CardDescription>
                Todas las facturas registradas en el sistema
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 md:w-64">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Buscar facturas..."
                  className="pl-9"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Monto</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {facturas.map((factura) => (
                  <TableRow key={factura.id}>
                    <TableCell className="font-medium">{factura.id}</TableCell>
                    <TableCell>{factura.cliente}</TableCell>
                    <TableCell>{new Date(factura.fecha).toLocaleDateString('es-ES')}</TableCell>
                    <TableCell className="font-semibold">{factura.monto}</TableCell>
                    <TableCell>{factura.items}</TableCell>
                    <TableCell>{getEstadoBadge(factura.estado)}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>
                            <Eye className="mr-2 h-4 w-4" />
                            Ver Detalle
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Download className="mr-2 h-4 w-4" />
                            Descargar PDF
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
