import { ProtectedRoute } from "@/components/protected-route"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Download, FileText, TrendingUp, Calendar } from "lucide-react"

const reports = [
  {
    id: 1,
    name: "Reporte de Facturación Mensual",
    date: "Enero 2026",
    type: "Facturación",
    status: "completed",
    size: "2.4 MB"
  },
  {
    id: 2,
    name: "Análisis de Inventario",
    date: "Enero 2026",
    type: "Inventario",
    status: "completed",
    size: "1.8 MB"
  },
  {
    id: 3,
    name: "Estado de Cuentas Proveedores",
    date: "Enero 2026",
    type: "Proveedores",
    status: "processing",
    size: "3.2 MB"
  },
  {
    id: 4,
    name: "Productos Más Vendidos",
    date: "Diciembre 2025",
    type: "Ventas",
    status: "completed",
    size: "1.5 MB"
  },
  {
    id: 5,
    name: "Flujo de Caja Mensual",
    date: "Diciembre 2025",
    type: "Financiero",
    status: "completed",
    size: "2.1 MB"
  },
  {
    id: 6,
    name: "Rotación de Inventario",
    date: "Diciembre 2025",
    type: "Inventario",
    status: "completed",
    size: "1.9 MB"
  },
]

const getStatusBadge = (status: string) => {
  switch (status) {
    case "completed":
      return <Badge className="bg-green-100 text-green-700 border-green-200">Completado</Badge>
    case "processing":
      return <Badge className="bg-blue-100 text-blue-700 border-blue-200">Procesando</Badge>
    case "failed":
      return <Badge className="bg-red-100 text-red-700 border-red-200">Fallido</Badge>
    default:
      return null
  }
}

export default function ReportesPage() {
  return (
    <ProtectedRoute requiredRole="Administrador">
      <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2 text-balance">Reportes</h1>
          <p className="text-muted-foreground text-pretty">
            Genera y descarga reportes del sistema
          </p>
        </div>
        <Button className="bg-primary hover:bg-primary/90 text-primary-foreground">
          <FileText className="h-4 w-4 mr-2" />
          Generar Reporte
        </Button>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Reportes Generados
            </CardTitle>
            <FileText className="h-5 w-5 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">247</div>
            <p className="text-sm text-muted-foreground mt-1">
              Este mes
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Descargados
            </CardTitle>
            <Download className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">1,853</div>
            <p className="text-sm text-green-600 font-medium mt-1">
              +34.2% vs mes anterior
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              En Proceso
            </CardTitle>
            <TrendingUp className="h-5 w-5 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">3</div>
            <p className="text-sm text-muted-foreground mt-1">
              Tiempo promedio: 2 min
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Reports */}
      <Card>
        <CardHeader>
          <CardTitle>Reportes Recientes</CardTitle>
          <CardDescription>
            Historial de reportes generados
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {reports.map((report) => (
              <div
                key={report.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4 border border-border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-foreground text-sm sm:text-base truncate">{report.name}</h3>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-1 text-xs sm:text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {report.date}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {report.type}
                      </Badge>
                      <span className="hidden sm:inline">{report.size}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0">
                  {getStatusBadge(report.status)}
                  {report.status === "completed" && (
                    <Button size="sm" variant="outline">
                      <Download className="h-4 w-4 sm:mr-2" />
                      <span className="hidden sm:inline">Descargar</span>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      </div>
    </ProtectedRoute>
  )
}
