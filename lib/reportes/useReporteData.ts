// Hook para cargar datos de reportes desde InsForge

import { getInsforge } from "@/lib/insforge"
import { formatDate, isDateInRange } from "./formatData"

export interface ReportData {
  ventasMes: number
  comprasMes: number
  inventarioTotal: number
  entregasPendientes: number
}

export interface ProductoVendido {
  nombre: string
  codigo: string
  cantidad: number
  total: number
}

export interface VentaPorVendedor {
  vendedor: string
  total: number
  cantidad: number
}

export interface ProductoInventario {
  nombre: string
  codigo: string
  stock: number
  precioUnitario: number
  stockMinimo: number
  valor: number
  categoria: string
}

export const useReporteData = () => {
  // Get ventas del mes
  const getVentasMes = async (): Promise<number> => {
    try {
      const insforge = getInsforge()
      const now = new Date()
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString()

      const { data } = await insforge.database.from("facturas").select()
      let total = 0
      ;(data || []).forEach((d: Record<string, unknown>) => {
        const fecha = d.fecha as string
        const anulada = Boolean(d.anulada)
        if (!anulada && fecha && fecha >= startOfMonth && fecha <= endOfMonth) {
          total += Number(d.vr_factura || d.total || 0)
        }
      })
      return total
    } catch (error) {
      console.error("Error getVentasMes:", error)
      return 0
    }
  }

  // Get compras del mes
  const getComprasMes = async (): Promise<number> => {
    try {
      const insforge = getInsforge()
      const now = new Date()
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString()

      const { data } = await insforge.database.from("compras").select()
      let total = 0
      ;(data || []).forEach((d: Record<string, unknown>) => {
        const fecha = d.fecha as string
        const estado = d.estado as string
        if (estado === "Recibida" && fecha && fecha >= startOfMonth && fecha <= endOfMonth) {
          total += Number(d.total_compra || d.total || 0)
        }
      })
      return total
    } catch (error) {
      console.error("Error getComprasMes:", error)
      return 0
    }
  }

  // Get inventory total
  const getInventarioTotal = async (): Promise<number> => {
    try {
      const insforge = getInsforge()
      const { data } = await insforge.database.from("productos").select()
      let total = 0
      ;(data || []).forEach((d: Record<string, unknown>) => {
        total += Number(d.stock || 0)
      })
      return total
    } catch (error) {
      console.error("Error getInventarioTotal:", error)
      return 0
    }
  }

  // Get pending entregas
  const getEntregasPendientes = async (): Promise<number> => {
    try {
      const insforge = getInsforge()
      const { data } = await insforge.database.from("entregas").select().eq("estado", "Pendiente")
      return (data || []).length
    } catch (error) {
      console.error("Error getEntregasPendientes:", error)
      return 0
    }
  }

  // Get top 10 productos vendidos
  const getProductosMasVendidos = async (startDate: Date, endDate: Date): Promise<ProductoVendido[]> => {
    try {
      const insforge = getInsforge()
      const { data } = await insforge.database.from("facturas").select()
      const productos: Record<string, ProductoVendido> = {}

      ;(data || []).forEach((factura: Record<string, unknown>) => {
        const fecha = factura.fecha as string
        const anulada = Boolean(factura.anulada)
        if (!anulada && fecha && isDateInRange(fecha, startDate, endDate) && factura.productos) {
          const productosArr = factura.productos as Record<string, unknown>[]
          productosArr.forEach((p: Record<string, unknown>) => {
            const key = (p.codigo || p.referencia) as string
            if (key) {
              if (!productos[key]) {
                productos[key] = {
                  nombre: (p.descripcion || p.nombre || "") as string,
                  codigo: key,
                  cantidad: 0,
                  total: 0,
                }
              }
              productos[key].cantidad += Number(p.cantidad || 0)
              productos[key].total += Number(p.total || 0)
            }
          })
        }
      })

      return Object.values(productos)
        .sort((a, b) => b.cantidad - a.cantidad)
        .slice(0, 10)
    } catch (error) {
      console.error("Error getProductosMasVendidos:", error)
      return []
    }
  }

  // Get ventas por vendedor
  const getVentasPorVendedor = async (startDate: Date, endDate: Date): Promise<VentaPorVendedor[]> => {
    try {
      const insforge = getInsforge()
      const { data } = await insforge.database.from("facturas").select()
      const vendedores: Record<string, VentaPorVendedor> = {}

      ;(data || []).forEach((factura: Record<string, unknown>) => {
        const fecha = factura.fecha as string
        const anulada = Boolean(factura.anulada)
        if (!anulada && fecha && isDateInRange(fecha, startDate, endDate)) {
          const vendedor = (factura.vendedor as string) || "Sin vendedor"
          if (!vendedores[vendedor]) {
            vendedores[vendedor] = { vendedor, total: 0, cantidad: 0 }
          }
          vendedores[vendedor].total += Number(factura.vr_factura || factura.total || 0)
          vendedores[vendedor].cantidad += 1
        }
      })

      return Object.values(vendedores).sort((a, b) => b.total - a.total)
    } catch (error) {
      console.error("Error getVentasPorVendedor:", error)
      return []
    }
  }

  // Get bajo stock productos
  const getProductosBajoStock = async (): Promise<ProductoInventario[]> => {
    try {
      const insforge = getInsforge()
      const { data } = await insforge.database.from("productos").select()
      const productos: ProductoInventario[] = []

      ;(data || []).forEach((d: Record<string, unknown>) => {
        const stock = Number(d.stock || 0)
        const stockMinimo = Number(d.stock_minimo || 10)
        if (stock < stockMinimo) {
          productos.push({
            nombre: (d.nombre as string) || "",
            codigo: (d.codigo as string) || "",
            stock,
            precioUnitario: Number(d.precio_venta || 0),
            stockMinimo,
            valor: stock * Number(d.precio_venta || 0),
            categoria: (d.categoria as string) || "Sin categoría",
          })
        }
      })

      return productos.sort((a, b) => a.stock - b.stock)
    } catch (error) {
      console.error("Error getProductosBajoStock:", error)
      return []
    }
  }

  // Get valor total inventario
  const getValorInventario = async (): Promise<number> => {
    try {
      const insforge = getInsforge()
      const { data } = await insforge.database.from("productos").select()
      let total = 0

      ;(data || []).forEach((d: Record<string, unknown>) => {
        const stock = Number(d.stock || 0)
        const precioVenta = Number(d.precio_venta || 0)
        total += stock * precioVenta
      })

      return total
    } catch (error) {
      console.error("Error getValorInventario:", error)
      return 0
    }
  }

  return {
    getVentasMes,
    getComprasMes,
    getInventarioTotal,
    getEntregasPendientes,
    getProductosMasVendidos,
    getVentasPorVendedor,
    getProductosBajoStock,
    getValorInventario,
  }
}
