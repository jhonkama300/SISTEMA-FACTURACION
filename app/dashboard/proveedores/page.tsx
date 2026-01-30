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
import { Truck, Plus, Search, Phone, Mail, Edit, Trash2, MoreVertical, Building2, CheckCircle2, Clock } from "lucide-react"

const proveedores = [
  {
    id: "PROV-001",
    nombre: "Tech Supplies Inc.",
    contacto: "Roberto Martínez",
    telefono: "+1 555-0123",
    email: "contacto@techsupplies.com",
    categoria: "Electrónica",
    estado: "activo",
    pedidos: 145,
    deuda: "$0.00",
  },
  {
    id: "PROV-002",
    nombre: "Office Depot",
    contacto: "María González",
    telefono: "+1 555-0124",
    email: "ventas@officedepot.com",
    categoria: "Oficina",
    estado: "activo",
    pedidos: 89,
    deuda: "$1,250.00",
  },
  {
    id: "PROV-003",
    nombre: "Gaming World",
    contacto: "Carlos Ruiz",
    telefono: "+1 555-0125",
    email: "info@gamingworld.com",
    categoria: "Gaming",
    estado: "activo",
    pedidos: 62,
    deuda: "$0.00",
  },
  {
    id: "PROV-004",
    nombre: "Network Solutions",
    contacto: "Ana López",
    telefono: "+1 555-0126",
    email: "soporte@networksolutions.com",
    categoria: "Redes",
    estado: "activo",
    pedidos: 38,
    deuda: "$3,450.00",
  },
  {
    id: "PROV-005",
    nombre: "Mobile Tech",
    contacto: "Juan Pérez",
    telefono: "+1 555-0127",
    email: "ventas@mobiletech.com",
    categoria: "Móviles",
    estado: "pendiente",
    pedidos: 12,
    deuda: "$0.00",
  },
  {
    id: "PROV-006",
    nombre: "Print Masters",
    contacto: "Laura Sánchez",
    telefono: "+1 555-0128",
    email: "contacto@printmasters.com",
    categoria: "Impresión",
    estado: "activo",
    pedidos: 74,
    deuda: "$890.00",
  },
]

const estadisticas = [
  {
    titulo: "Proveedores Activos",
    valor: "48",
    descripcion: "En el sistema",
    icono: Building2,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  {
    titulo: "Total Pedidos",
    valor: "1,247",
    descripcion: "Este año",
    icono: Truck,
    color: "text-purple-600",
    bgColor: "bg-purple-50",
  },
  {
    titulo: "Cuentas al Día",
    valor: "42",
    descripcion: "87.5% cumplimiento",
    icono: CheckCircle2,
    color: "text-green-600",
    bgColor: "bg-green-50",
  },
  {
    titulo: "Deuda Total",
    valor: "$18,420",
    descripcion: "6 proveedores",
    icono: Clock,
    color: "text-orange-600",
    bgColor: "bg-orange-50",
  },
]

const getEstadoBadge = (estado: string) => {
  switch (estado) {
    case "activo":
      return <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Activo</Badge>
    case "pendiente":
      return <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100">Pendiente</Badge>
    case "inactivo":
      return <Badge className="bg-gray-100 text-gray-700 hover:bg-gray-100">Inactivo</Badge>
    default:
      return <Badge>{estado}</Badge>
  }
}

export default function ProveedoresPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2 text-balance">Gestión de Proveedores</h1>
          <p className="text-muted-foreground text-pretty">
            Administra tus proveedores, contactos y relaciones comerciales
          </p>
        </div>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Proveedor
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

      {/* Proveedores Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                Lista de Proveedores
              </CardTitle>
              <CardDescription>
                Todos los proveedores registrados en el sistema
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 md:w-64">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Buscar proveedores..."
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
                  <TableHead>Código</TableHead>
                  <TableHead>Empresa</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead>Pedidos</TableHead>
                  <TableHead>Deuda</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {proveedores.map((proveedor) => (
                  <TableRow key={proveedor.id}>
                    <TableCell className="font-medium">{proveedor.id}</TableCell>
                    <TableCell className="font-medium">{proveedor.nombre}</TableCell>
                    <TableCell>{proveedor.contacto}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Phone className="h-3 w-3" />
                        {proveedor.telefono}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Mail className="h-3 w-3" />
                        {proveedor.email}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{proveedor.categoria}</Badge>
                    </TableCell>
                    <TableCell className="text-center">{proveedor.pedidos}</TableCell>
                    <TableCell>
                      <span className={`font-semibold ${
                        proveedor.deuda !== "$0.00" ? "text-orange-600" : "text-green-600"
                      }`}>
                        {proveedor.deuda}
                      </span>
                    </TableCell>
                    <TableCell>{getEstadoBadge(proveedor.estado)}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>
                            <Edit className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-red-600">
                            <Trash2 className="mr-2 h-4 w-4" />
                            Eliminar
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
