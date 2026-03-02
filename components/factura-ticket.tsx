"use client"

import { useState } from "react"
import { X, Printer } from "lucide-react"
import { useCompanyConfig } from "@/contexts/company-config-context"

interface ProductoTicket {
  nombre: string
  codigo?: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

interface FacturaTicketProps {
  noFactura: string
  fecha: string
  nombreCliente: string
  productos: any[]
  subtotal: number
  descuentoTotal?: number
  descuentoGlobal?: number
  total: number
  vendedor: string
  razonSocial?: string
  poblacion?: string
  metodoPago?: string
  iva?: number
  ivaAplicable?: boolean
  visible: boolean
  onClose: () => void
}

export function FacturaTicket({
  noFactura,
  fecha,
  nombreCliente,
  productos,
  subtotal,
  descuentoTotal = 0,
  descuentoGlobal = 0,
  total,
  vendedor,
  razonSocial,
  poblacion,
  metodoPago = "Efectivo",
  iva = 0,
  ivaAplicable = false,
  visible,
  onClose,
}: FacturaTicketProps) {
  const { config } = useCompanyConfig()
  const [isPrinting, setIsPrinting] = useState(false)

  // Mapear productos para manejar ambas estructuras de datos
  const productosFormateados = productos.map((p: any) => ({
    nombre: p.nombre || p.descripcion || "Producto sin nombre",
    cantidad: p.cantidad || 0,
    precioUnitario: p.precioUnitario || p.vrVenta || 0,
    subtotal: p.subtotal || p.total || 0,
  }))

  const formatPrecio = (valor: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(valor)
  }

  const parseDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr)
      return {
        fecha: date.toLocaleDateString("es-CO"),
        hora: date.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }),
      }
    } catch {
      return { fecha: dateStr, hora: "" }
    }
  }

  const { fecha: fechaFormato, hora } = parseDate(fecha)

  const handlePrint = () => {
    setIsPrinting(true)
    setTimeout(() => {
      window.print()
      setIsPrinting(false)
    }, 100)
  }

  const totalDescuentos = descuentoTotal + descuentoGlobal

  const styles = `
    @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Roboto:wght@400;700&display=swap');

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      background: #d1c9b8;
      font-family: 'Roboto', sans-serif;
    }

    .modal-overlay {
      position: fixed; 
      inset: 0;
      background: rgba(0,0,0,0.45);
      display: flex; 
      align-items: flex-start; 
      justify-content: center;
      z-index: 9999;
      padding-top: 40px;
      overflow-y: auto;
      scrollbar-width: none;
      -ms-overflow-style: none;
    }

    .modal-overlay::-webkit-scrollbar {
      display: none;
    }

    .modal {
      background: #fff;
      border-radius: 14px;
      width: 100%;
      max-width: 420px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.35);
      overflow-y: auto;
      max-height: calc(100vh - 80px);
      animation: slideUp 0.25s ease;
      position: relative;
      will-change: transform;
      backface-visibility: hidden;
      -webkit-font-smoothing: antialiased;
      flex-shrink: 0;
      scrollbar-width: none;
      -ms-overflow-style: none;
    }

    .modal::-webkit-scrollbar {
      display: none;
    }

    @keyframes slideUp {
      from { transform: translateY(30px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }

    .modal-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 18px 20px;
      border-bottom: 1px solid #e5e7eb;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
    }

    .modal-header h2 {
      font-size: 16px;
      font-weight: 700;
      color: #fff;
    }

    .close-btn {
      background: none; border: none; cursor: pointer;
      font-size: 20px; color: #cbd5e1; line-height: 1;
      transition: color 0.2s;
      display: flex; align-items: center;
    }
    .close-btn:hover { color: #fff; }

    .ticket {
      margin: 16px;
      padding: 0;
      background: #fffef9;
      border-radius: 2px;
      font-family: 'Share Tech Mono', monospace;
      font-size: 12px;
      color: #1a1a1a;
      box-shadow: 0 2px 12px rgba(0,0,0,.12);
      position: relative;
      overflow: hidden;
    }

    .ticket::before {
      content: '';
      position: absolute;
      top: -8px;
      left: 0;
      right: 0;
      height: 8px;
      background-image: radial-gradient(circle at 50% 150%, #d1c9b8 6px, transparent 6px);
      background-size: 16px 8px;
      background-repeat: repeat-x;
    }

    .ticket::after {
      content: '';
      position: absolute;
      bottom: -8px;
      left: 0;
      right: 0;
      height: 8px;
      background-image: radial-gradient(circle at 50% -50%, #d1c9b8 6px, transparent 6px);
      background-size: 16px 8px;
      background-repeat: repeat-x;
    }

    .ticket-content {
      padding: 12px 16px;
    }

    .ticket-title {
      text-align: center;
      font-size: 15px;
      font-weight: bold;
      letter-spacing: 3px;
      margin-bottom: 5px;
      text-transform: uppercase;
    }

    .ticket-subtitle {
      text-align: center;
      font-size: 11px;
      color: #777;
      line-height: 1.7;
      margin-bottom: 0;
    }

    .ticket-block {
      padding: 12px 16px;
    }

    .ticket-block + .ticket-block {
      border-top: 1px dashed #d0d0d0;
    }

    .block-label {
      font-size: 9.5px;
      font-weight: bold;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #c0b8a8;
      margin-bottom: 8px;
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      margin: 3px 0;
      font-size: 12px;
    }

    .info-key {
      color: #aaa;
    }

    .info-value {
      color: #1a1a1a;
      font-weight: 600;
    }

    .divider {
      border: none;
      border-top: 1px dashed #d0d0d0;
      margin: 7px 0;
    }

    .product-block {
      margin: 5px 0;
    }

    .product-name {
      font-weight: bold;
      margin-bottom: 2px;
    }

    .product-line {
      display: flex;
      justify-content: space-between;
      color: #666;
      font-size: 12px;
    }

    .totals-section {
      margin: 0;
    }

    .subtotal-row {
      display: flex;
      justify-content: space-between;
      margin: 3px 0;
      font-size: 12px;
    }

    .discount-row {
      display: flex;
      justify-content: space-between;
      margin: 3px 0;
      font-size: 12px;
      color: #d9534f;
      font-weight: bold;
    }

    .total-row {
      display: flex;
      justify-content: space-between;
      font-size: 15px;
      font-weight: 900;
      margin: 6px 0 2px;
      background: #fffacd;
      padding: 4px 0;
    }

    .payment-method {
      text-align: center;
      font-weight: bold;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .thanks {
      text-align: center;
      font-style: italic;
      font-size: 11.5px;
      color: #aaa;
    }

    .modal-footer {
      display: flex; gap: 10px; justify-content: flex-end;
      padding: 14px 20px;
      border-top: 1px solid #e5e7eb;
      background: #f9fafb;
      position: sticky;
      bottom: 0;
      flex-shrink: 0;
    }

    .btn {
      padding: 10px 24px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      border: none;
      transition: all 0.15s;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .btn-cancel {
      background: #e5e7eb;
      color: #374151;
    }
    .btn-cancel:hover { background: #d1d5db; }

    .btn-print {
      background: #10b981;
      color: #fff;
    }
    .btn-print:hover { background: #059669; }
    .btn-print:active { transform: scale(0.97); }
    .btn-print:disabled { background: #9ca3af; cursor: not-allowed; }

    /* PRINT STYLES */
    #print-area {
      display: none;
    }

    @media print {
      body * {
        visibility: hidden !important;
      }

      #print-area,
      #print-area * {
        visibility: visible !important;
      }

      #print-area {
        display: block !important;
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        width: 80mm !important;
        padding: 12px !important;
        background: #fff !important;
        margin: 0 !important;
      }

      @page {
        size: 80mm auto;
        margin: 0;
      }

      #print-area .p-title {
        text-align: center;
        font-size: 14px;
        font-weight: bold;
        letter-spacing: 2px;
        margin-bottom: 10px;
        font-family: 'Share Tech Mono', monospace;
        text-transform: uppercase;
      }

      #print-area .p-subtitle {
        text-align: center;
        font-size: 10px;
        color: #666;
        margin-bottom: 6px;
        font-family: 'Share Tech Mono', monospace;
      }

      #print-area .p-divider {
        border: none;
        border-top: 1px dashed #333;
        margin: 8px 0;
      }

      #print-area .p-row {
        display: flex;
        justify-content: space-between;
        margin: 3px 0;
        font-family: 'Share Tech Mono', monospace;
        font-size: 10px;
      }

      #print-area .p-product {
        margin: 6px 0;
        font-family: 'Share Tech Mono', monospace;
        font-size: 10px;
      }

      #print-area .p-product-name {
        font-weight: bold;
        margin-bottom: 2px;
      }

      #print-area .p-product-line {
        display: flex;
        justify-content: space-between;
        color: #333;
        margin-top: 1px;
        font-size: 9px;
      }

      #print-area .p-subtotal {
        display: flex;
        justify-content: space-between;
        margin: 3px 0;
        font-family: 'Share Tech Mono', monospace;
        font-size: 10px;
        color: #555;
      }

      #print-area .p-discount {
        display: flex;
        justify-content: space-between;
        margin: 2px 0;
        font-family: 'Share Tech Mono', monospace;
        font-size: 10px;
        color: #d9534f;
        font-weight: bold;
      }

      #print-area .p-total {
        display: flex;
        justify-content: space-between;
        font-family: 'Share Tech Mono', monospace;
        font-size: 13px;
        font-weight: 900;
        margin: 6px 0;
        background: #fffacd;
        padding: 3px 3px;
      }

      #print-area .p-payment {
        text-align: center;
        font-weight: bold;
        margin: 6px 0;
        font-size: 10px;
        font-family: 'Share Tech Mono', monospace;
        text-transform: uppercase;
      }

      #print-area .p-thanks {
        text-align: center;
        font-style: italic;
        margin-top: 8px;
        font-size: 10px;
        font-family: 'Share Tech Mono', monospace;
      }
    }
  `

  if (!visible) return null

  return (
    <>
      <style>{styles}</style>

      {/* Print Area - Hidden on screen, visible only when printing */}
      <div id="print-area">
        <div className="p-title">{config?.nombre || "FACTURA"}</div>
        {config?.nit && <div className="p-subtitle">NIT: {config.nit}</div>}
        <hr className="p-divider" />
        <div className="p-row">
          <span>Factura: {noFactura}</span>
        </div>
        <div className="p-row">
          <span>Fecha: {fechaFormato}</span>
          {hora && <span>{hora}</span>}
        </div>
        <div className="p-row">
          <span>Cliente: {nombreCliente}</span>
        </div>
        {poblacion && <div className="p-row"><span>Población: {poblacion}</span></div>}
        <div className="p-row">
          <span>Vendedor: {vendedor}</span>
        </div>
        <hr className="p-divider" />
        {productosFormateados.map((p, i) => (
          <div className="p-product" key={i}>
            <div className="p-product-name">{p.nombre}</div>
            <div className="p-product-line">
              <span>{p.cantidad} x {formatPrecio(p.precioUnitario)}</span>
              <span>{formatPrecio(p.subtotal)}</span>
            </div>
          </div>
        ))}
        <hr className="p-divider" />
        <div className="p-subtotal">
          <span>Subtotal:</span>
          <span>{formatPrecio(subtotal)}</span>
        </div>
        {totalDescuentos > 0 && (
          <div className="p-discount">
            <span>Descuento:</span>
            <span>-{formatPrecio(totalDescuentos)}</span>
          </div>
        )}
        <div className="p-subtotal">
          <span>IVA {ivaAplicable ? "(Aplicado)" : "(0%)"}:</span>
          <span>{formatPrecio(iva)}</span>
        </div>
        <div className="p-total">
          <span>TOTAL:</span>
          <span>{formatPrecio(total)}</span>
        </div>
        <hr className="p-divider" />
        <div className="p-payment">{metodoPago}</div>
        <hr className="p-divider" />
        <div className="p-thanks">Gracias por su compra</div>
      </div>

      {/* Modal Visual */}
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>

          <div className="modal-header">
            <h2>Ticket - Factura #{noFactura}</h2>
            <button className="close-btn" onClick={onClose}>
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="ticket">
            <div className="ticket-block">
              <div className="ticket-title">{config?.nombre || "FACTURA"}</div>
              <div className="ticket-subtitle">
                {config?.nit && <div>NIT: {config.nit}</div>}
                {config?.direccion && <div>{config.direccion}</div>}
                {config?.telefono && <div>Tel: {config.telefono}</div>}
              </div>
            </div>

            <div className="ticket-block">
              <div className="block-label">Transacción</div>
              <div className="info-row">
                <span className="info-key">Factura</span>
                <span className="info-value">{noFactura}</span>
              </div>
              <div className="info-row">
                <span className="info-key">Fecha</span>
                <span className="info-value">{fechaFormato}</span>
              </div>
              {hora && (
                <div className="info-row">
                  <span className="info-key">Hora</span>
                  <span className="info-value">{hora}</span>
                </div>
              )}
            </div>

            <div className="ticket-block">
              <div className="block-label">Vendedor</div>
              <div className="info-row">
                <span className="info-key">Nombre</span>
                <span className="info-value">{vendedor}</span>
              </div>
            </div>

            <div className="ticket-block">
              <div className="block-label">Cliente</div>
              <div className="info-row">
                <span className="info-key">Nombre</span>
                <span className="info-value">{nombreCliente}</span>
              </div>
              {razonSocial && (
                <div className="info-row">
                  <span className="info-key">Empresa</span>
                  <span className="info-value">{razonSocial}</span>
                </div>
              )}
              {poblacion && (
                <div className="info-row">
                  <span className="info-key">Población</span>
                  <span className="info-value">{poblacion}</span>
                </div>
              )}
            </div>

            <div className="ticket-block">
              <div className="block-label">Productos</div>
              {productosFormateados.map((producto, idx) => (
                <div key={idx} className="product-block">
                  <div className="product-name">{producto.nombre}</div>
                  <div className="product-line">
                    <span>{producto.cantidad} x {formatPrecio(producto.precioUnitario)}</span>
                    <span>{formatPrecio(producto.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="ticket-block">
              <div className="block-label">Totales</div>
              <div className="totals-section">
                <div className="subtotal-row">
                  <span>Subtotal</span>
                  <span>{formatPrecio(subtotal)}</span>
                </div>
                {totalDescuentos > 0 && (
                  <div className="discount-row">
                    <span>Descuento</span>
                    <span>-{formatPrecio(totalDescuentos)}</span>
                  </div>
                )}
                <div className="subtotal-row">
                  <span>IVA {ivaAplicable ? "(Aplicado)" : "(0%)"}</span>
                  <span>{formatPrecio(iva)}</span>
                </div>
                <div className="total-row">
                  <span>TOTAL</span>
                  <span>{formatPrecio(total)}</span>
                </div>
              </div>
            </div>

            <div className="ticket-block">
              <div className="block-label">Pago</div>
              <div className="info-row">
                <span className="info-key">Método</span>
                <span className="info-value">{metodoPago}</span>
              </div>
            </div>

            <div className="ticket-block">
              <div className="thanks">— Gracias por su compra —</div>
            </div>
          </div>

          <div className="modal-footer">
            <button className="btn btn-cancel" onClick={onClose}>
              Cerrar
            </button>
            <button 
              className="btn btn-print" 
              onClick={handlePrint}
              disabled={isPrinting}
            >
              <Printer className="w-4 h-4" />
              {isPrinting ? "Imprimiendo..." : "Imprimir"}
            </button>
          </div>

        </div>
      </div>
    </>
  )
}

