import { getInsforge } from "@/lib/insforge"

type NotifTipo = "info" | "warning" | "success" | "error"

interface CreateNotifOptions {
  titulo: string
  mensaje?: string
  tipo?: NotifTipo
  usuarioId?: string | null
  link?: string
}

export async function createNotification({
  titulo,
  mensaje,
  tipo = "info",
  usuarioId = null,
  link,
}: CreateNotifOptions): Promise<void> {
  try {
    const insforge = getInsforge()
    await insforge.database.from("notificaciones").insert({
      titulo,
      mensaje: mensaje ?? null,
      tipo,
      leida: false,
      usuario_id: usuarioId ?? null,
      link: link ?? null,
    })
    // Broadcast realtime event so all connected clients refetch immediately
    try {
      await insforge.realtime.publish("notificaciones", "INSERT_notificaciones", { table: "notificaciones" })
    } catch {
      // realtime publish is best-effort
    }
  } catch {
    // fire-and-forget — never block main flow
  }
}

export const notif = {
  // Facturas
  facturaCreada: (noFactura: string, cliente: string) =>
    createNotification({ titulo: `Nueva factura ${noFactura}`, mensaje: `Creada para ${cliente}`, tipo: "success", link: `/dashboard/facturacion?preview=${encodeURIComponent(noFactura)}` }),

  facturaAnulada: (noFactura: string) =>
    createNotification({ titulo: `Factura ${noFactura} anulada`, tipo: "warning", link: `/dashboard/facturacion?preview=${encodeURIComponent(noFactura)}` }),

  facturaEditada: (noFactura: string) =>
    createNotification({ titulo: `Factura ${noFactura} modificada`, tipo: "info", link: `/dashboard/facturacion?preview=${encodeURIComponent(noFactura)}` }),

  // Ventas
  ventaCreada: (consecutivo: string, cliente: string) =>
    createNotification({ titulo: `Nueva venta ${consecutivo}`, mensaje: `Cliente: ${cliente}`, tipo: "success", link: `/dashboard/facturacion?preview=${encodeURIComponent(consecutivo)}` }),

  // Compras
  compraCreada: (consecutivo: string, proveedor: string) =>
    createNotification({ titulo: `Nueva compra ${consecutivo}`, mensaje: `Proveedor: ${proveedor}`, tipo: "info", link: "/dashboard/compras" }),

  // Entregas
  entregaCreada: (consecutivo: string, cliente: string) =>
    createNotification({ titulo: `Nueva entrega ${consecutivo}`, mensaje: `Pendiente para ${cliente}`, tipo: "info", link: "/dashboard/entregas" }),

  entregaCompletada: (consecutivo: string, cliente: string) =>
    createNotification({ titulo: `Entrega ${consecutivo} completada`, mensaje: `Cliente: ${cliente}`, tipo: "success", link: "/dashboard/entregas" }),

  entregaCancelada: (consecutivo: string) =>
    createNotification({ titulo: `Entrega ${consecutivo} cancelada`, tipo: "warning", link: "/dashboard/entregas" }),

  // Clientes
  clienteCreado: (nombre: string) =>
    createNotification({ titulo: `Nuevo cliente: ${nombre}`, tipo: "info", link: "/dashboard/configuracion" }),

  clienteEliminado: (nombre: string) =>
    createNotification({ titulo: `Cliente eliminado: ${nombre}`, tipo: "warning", link: "/dashboard/configuracion" }),

  // Productos
  productoCreado: (nombre: string) =>
    createNotification({ titulo: `Nuevo producto: ${nombre}`, tipo: "info", link: "/dashboard/configuracion" }),

  productoEliminado: (nombre: string) =>
    createNotification({ titulo: `Producto eliminado: ${nombre}`, tipo: "warning", link: "/dashboard/configuracion" }),

  stockBajo: (nombre: string, stock: number) =>
    createNotification({ titulo: `Stock bajo: ${nombre}`, mensaje: `Quedan ${stock} unidades`, tipo: "warning", link: "/dashboard/configuracion" }),

  // Usuarios
  usuarioCreado: (nombre: string) =>
    createNotification({ titulo: `Nuevo usuario: ${nombre}`, tipo: "info", link: "/dashboard/usuarios" }),

  usuarioEliminado: (nombre: string) =>
    createNotification({ titulo: `Usuario eliminado: ${nombre}`, tipo: "warning", link: "/dashboard/usuarios" }),

  // Cargue
  cargueFactura: (noFactura: string, vendedor: string) =>
    createNotification({ titulo: `Factura cargada: ${noFactura}`, mensaje: `Vendedor: ${vendedor}`, tipo: "info", link: `/dashboard/facturacion?preview=${encodeURIComponent(noFactura)}` }),

  // Devoluciones
  devolucionCreada: (consecutivo: string, cliente: string) =>
    createNotification({ titulo: `Nueva devolución ${consecutivo}`, mensaje: `Cliente: ${cliente} — pendiente de aprobación`, tipo: "warning", link: "/dashboard/devoluciones" }),

  devolucionAprobada: (consecutivo: string) =>
    createNotification({ titulo: `Devolución ${consecutivo} aprobada`, mensaje: "Stock restaurado al inventario", tipo: "success", link: "/dashboard/devoluciones" }),

  devolucionRechazada: (consecutivo: string) =>
    createNotification({ titulo: `Devolución ${consecutivo} rechazada`, tipo: "warning", link: "/dashboard/devoluciones" }),
}
