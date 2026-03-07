// Hook para cargar datos de reportes desde Firestore

import { useState, useEffect } from "react"
import { collection, query, where, getDocs, Timestamp } from "firebase/firestore"
import { getDb } from "@/lib/firebase"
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
  const [loading, setLoading] = useState(false)

  // Get ventas del mes
  const getVentasMes = async (): Promise<number> => {
    try {
      const db = getDb()
      const now = new Date()
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)

      const q = query(
        collection(db, "facturas"),
        where("fecha", ">=", Timestamp.fromDate(startOfMonth)),
        where("fecha", "<=", Timestamp.fromDate(endOfMonth)),
        where("anulada", "==", false)
      )

      const snap = await getDocs(q)
      let total = 0
      snap.docs.forEach((d) => {
        total += d.data().vrFactura || d.data().total || 0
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
      const db = getDb()
      const now = new Date()
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)

      const q = query(
        collection(db, "compras"),
        where("fecha", ">=", Timestamp.fromDate(startOfMonth)),
        where("fecha", "<=", Timestamp.fromDate(endOfMonth)),
        where("estado", "==", "Recibida")
      )

      const snap = await getDocs(q)
      let total = 0
      snap.docs.forEach((d) => {
        total += d.data().totalCompra || 0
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
      const db = getDb()
      const snap = await getDocs(collection(db, "productos"))
      let total = 0
      snap.docs.forEach((d) => {
        total += d.data().stock || 0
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
      const db = getDb()
      const q = query(collection(db, "entregas"), where("estado", "==", "Pendiente"))
      const snap = await getDocs(q)
      return snap.size
    } catch (error) {
      console.error("Error getEntregasPendientes:", error)
      return 0
    }
  }

  // Get top 10 productos vendidos
  const getProductosMasVendidos = async (startDate: Date, endDate: Date): Promise<ProductoVendido[]> => {
    try {
      const db = getDb()
      const q = query(
        collection(db, "facturas"),
        where("anulada", "==", false)
      )

      const snap = await getDocs(q)
      const productos: Record<string, ProductoVendido> = {}

      snap.docs.forEach((d) => {
        const factura = d.data()
        if (isDateInRange(factura.fecha, startDate, endDate) && factura.productos) {
          factura.productos.forEach((p: any) => {
            const key = p.codigo || p.referencia
            if (key) {
              if (!productos[key]) {
                productos[key] = {
                  nombre: p.descripcion || p.nombre || "",
                  codigo: key,
                  cantidad: 0,
                  total: 0,
                }
              }
              productos[key].cantidad += p.cantidad || 0
              productos[key].total += p.total || 0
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
      const db = getDb()
      const q = query(
        collection(db, "facturas"),
        where("anulada", "==", false)
      )

      const snap = await getDocs(q)
      const vendedores: Record<string, VentaPorVendedor> = {}

      snap.docs.forEach((d) => {
        const factura = d.data()
        if (isDateInRange(factura.fecha, startDate, endDate)) {
          const vendedor = factura.vendedor || "Sin vendedor"
          if (!vendedores[vendedor]) {
            vendedores[vendedor] = { vendedor, total: 0, cantidad: 0 }
          }
          vendedores[vendedor].total += factura.vrFactura || factura.total || 0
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
      const db = getDb()
      const snap = await getDocs(collection(db, "productos"))
      const productos: ProductoInventario[] = []

      snap.docs.forEach((d) => {
        const p = d.data()
        if ((p.stock || 0) < (p.stockMinimo || 10)) {
          productos.push({
            nombre: p.nombre || "",
            codigo: p.codigo || "",
            stock: p.stock || 0,
            precioUnitario: p.precioVenta || 0,
            stockMinimo: p.stockMinimo || 10,
            valor: (p.stock || 0) * (p.precioVenta || 0),
            categoria: p.categoria || "Sin categoría",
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
      const db = getDb()
      const snap = await getDocs(collection(db, "productos"))
      let total = 0

      snap.docs.forEach((d) => {
        const p = d.data()
        total += (p.stock || 0) * (p.precioVenta || 0)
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
