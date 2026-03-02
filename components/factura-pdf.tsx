'use client'

import { Button } from '@/components/ui/button'
import { Download } from 'lucide-react'

// Extender window para html2pdf
declare global {
  interface Window {
    html2pdf: any
  }
}

interface ProductoFactura {
  nombre?: string
  descripcion?: string
  codigo?: string
  cantidad: number
  precioUnitario?: number
  vrVenta?: number
  subtotal?: number
  total?: number
}

interface FacturaData {
  noFactura: string
  fecha: string
  nombreCliente: string
  razonSocial?: string
  poblacion?: string
  direccion?: string
  vendedor: string
  productos: ProductoFactura[]
  subtotal: number
  descuentoGlobal?: number
  iva?: number
  ivaAplicable?: boolean
  total: number
}

async function descargarFacturaPDF(data: FacturaData) {
  try {
    // Validar que los datos necesarios estén presentes
    if (!data.noFactura || !data.nombreCliente || !data.productos.length) {
      alert("Error: La factura no tiene información completa")
      return
    }
    
    // Cargar ambas librerías necesarias para html2pdf
    await Promise.all([
      new Promise((resolve) => {
        if (window.html2pdf) {
          resolve(true)
          return
        }
        const script = document.createElement('script')
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'
        script.onload = resolve
        script.onerror = () => {
          resolve(false)
        }
        document.head.appendChild(script)
      }),
    ])

    const htmlContent = generarHTMLFactura(data)
    const element = document.createElement('div')
    element.innerHTML = htmlContent

    const options = {
      margin: 5,
      filename: `Factura_${data.noFactura}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { 
        scale: 2, 
        useCORS: true, 
        logging: false,
        allowTaint: true,
        backgroundColor: '#ffffff'
      },
      jsPDF: { format: 'letter', orientation: 'portrait', compress: true },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    }

    // @ts-ignore
    if (window.html2pdf) {
      // @ts-ignore
      window.html2pdf().set(options).from(element).save()
    } else {
      alert("Error: No se pudo cargar la librería PDF")
      throw new Error('No se pudo cargar la librería PDF')
    }
  } catch (error) {
    alert("Error al descargar la factura: " + (error instanceof Error ? error.message : "Error desconocido"))
  }
}

function generarHTMLFactura(data: FacturaData): string {
  const empresa = 'JOTICA SAS'
  const nit = '123456789-3'

  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Factura ${data.noFactura}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
          font-size: 13px;
          line-height: 1.6;
          color: #1f2937;
          padding: 20px;
        }
        .factura { 
          max-width: 900px;
          margin: 0 auto;
          background: white;
        }
        
        /* Header */
        .header {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-bottom: 30px;
          padding-bottom: 20px;
          border-bottom: 3px solid #1e40af;
        }
        .company-info h1 {
          font-size: 24px;
          font-weight: 700;
          color: #1e40af;
          margin-bottom: 5px;
        }
        .company-info p {
          font-size: 12px;
          color: #6b7280;
          margin: 3px 0;
        }
        .invoice-meta {
          text-align: right;
        }
        .invoice-meta-item {
          margin-bottom: 10px;
        }
        .invoice-meta-label {
          font-size: 10px;
          font-weight: 600;
          color: #6b7280;
          text-transform: uppercase;
        }
        .invoice-meta-value {
          font-size: 14px;
          font-weight: 700;
          color: #1f2937;
        }
        
        /* Info Grid */
        .info-section {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-bottom: 25px;
        }
        .info-box {
          padding: 12px;
          background: #f3f4f6;
          border-radius: 6px;
          border-left: 4px solid #1e40af;
        }
        .info-box.full {
          grid-column: 1 / -1;
        }
        .info-label {
          font-size: 10px;
          font-weight: 600;
          color: #6b7280;
          text-transform: uppercase;
          margin-bottom: 4px;
        }
        .info-value {
          font-size: 13px;
          font-weight: 500;
          color: #1f2937;
        }
        
        /* Table */
        .table {
          width: 100%;
          border-collapse: collapse;
          margin: 25px 0;
        }
        .table thead {
          background: #1e40af;
          color: white;
        }
        .table th {
          padding: 10px 12px;
          text-align: left;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
        }
        .table th.text-right {
          text-align: right;
        }
        .table tbody tr {
          border-bottom: 1px solid #e5e7eb;
        }
        .table td {
          padding: 12px;
          font-size: 12px;
          color: #374151;
        }
        .table td.text-right {
          text-align: right;
        }
        .table td.text-bold {
          font-weight: 600;
        }
        
        /* Totals */
        .totals-section {
          display: flex;
          justify-content: flex-end;
          margin: 25px 0;
        }
        .totals-box {
          width: 280px;
        }
        .totals-row {
          display: flex;
          justify-content: space-between;
          padding: 12px 15px;
          border-bottom: 1px solid #e5e7eb;
          font-size: 13px;
        }
        .totals-row.subtotal {
          background: #f9fafb;
        }
        .totals-row.discount {
          background: #fef3c7;
          color: #92400e;
        }
        .totals-row.discount .label {
          font-weight: 600;
        }
        .totals-row.total {
          background: #1e40af;
          color: white;
          padding: 15px;
          border: none;
          border-radius: 6px;
          margin-top: 5px;
        }
        .totals-row.total .label {
          font-weight: 700;
          font-size: 15px;
        }
        .totals-row.total .value {
          font-size: 16px;
          font-weight: 700;
        }
        .label {
          font-weight: 500;
        }
        .value {
          font-weight: 600;
          color: #1f2937;
        }
        
        /* Footer */
        .footer {
          margin-top: 30px;
          padding-top: 15px;
          border-top: 1px solid #e5e7eb;
          text-align: center;
          font-size: 11px;
          color: #6b7280;
        }
      </style>
    </head>
    <body>
      <div class="factura">
        <div class="header">
          <div class="company-info">
            <h1>${empresa}</h1>
            <p>NIT: ${nit}</p>
            <p style="margin-top: 8px; font-size: 13px;">Soluciones integrales para tu negocio</p>
          </div>
          <div class="invoice-meta">
            <div class="invoice-meta-item">
              <div class="invoice-meta-label">Número de Factura</div>
              <div class="invoice-meta-value">${data.noFactura}</div>
            </div>
            <div class="invoice-meta-item">
              <div class="invoice-meta-label">Fecha</div>
              <div class="invoice-meta-value">${data.fecha}</div>
            </div>
          </div>
        </div>

        <div class="info-section">
          <div class="info-box">
            <div class="info-label">Cliente</div>
            <div class="info-value">${data.nombreCliente}</div>
          </div>
          ${data.razonSocial ? `
            <div class="info-box">
              <div class="info-label">Razón Social</div>
              <div class="info-value">${data.razonSocial}</div>
            </div>
          ` : ''}
          ${data.poblacion ? `
            <div class="info-box">
              <div class="info-label">Población</div>
              <div class="info-value">${data.poblacion}</div>
            </div>
          ` : ''}
          <div class="info-box">
            <div class="info-label">Vendedor</div>
            <div class="info-value">${data.vendedor}</div>
          </div>
          ${data.direccion ? `
            <div class="info-box full">
              <div class="info-label">Dirección</div>
              <div class="info-value">${data.direccion}</div>
            </div>
          ` : ''}
        </div>

        <table class="table">
          <thead>
            <tr>
              <th>Descripción</th>
              <th class="text-right" style="width: 80px;">Cantidad</th>
              <th class="text-right" style="width: 100px;">Valor Unit.</th>
              <th class="text-right" style="width: 100px;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${data.productos.map(p => `
              <tr>
                <td>${p.nombre || p.descripcion || 'Producto sin nombre'}</td>
                <td class="text-right">${p.cantidad || 0}</td>
                <td class="text-right">$${((p.precioUnitario || p.vrVenta || 0) || 0).toLocaleString('es-CO')}</td>
                <td class="text-right text-bold">$${((p.subtotal || p.total || 0) || 0).toLocaleString('es-CO')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="totals-section">
          <div class="totals-box">
            <div class="totals-row subtotal">
              <span class="label">Subtotal:</span>
              <span class="value">$${(data.subtotal || 0).toLocaleString('es-CO')}</span>
            </div>
            ${data.descuentoGlobal && data.descuentoGlobal > 0 ? `
              <div class="totals-row discount">
                <span class="label">Descuento:</span>
                <span class="value">-$${(data.descuentoGlobal || 0).toLocaleString('es-CO')}</span>
              </div>
            ` : ''}
            <div class="totals-row subtotal">
              <span class="label">IVA ${data.ivaAplicable ? '(Aplicado)' : '(0%)'}:</span>
              <span class="value">$${(data.iva || 0).toLocaleString('es-CO')}</span>
            </div>
            <div class="totals-row total">
              <span class="label">TOTAL:</span>
              <span class="value">$${(data.total || 0).toLocaleString('es-CO')}</span>
            </div>
          </div>
        </div>

        <div class="footer">
          <p>Gracias por su confianza y preferencia</p>
          <p style="margin-top: 4px; font-size: 11px;">Este documento es válido como comprobante de pago</p>
        </div>
      </div>
    </body>
    </html>
  `
}

export function DescargarFacturaButton({ factura }: { factura: FacturaData }) {
  const handleDescargar = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    console.log("[v0] Botón descarga presionado, factura:", factura.noFactura)
    await descargarFacturaPDF(factura)
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleDescargar}
      className="h-8 w-8 p-0 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950"
      title="Descargar factura PDF"
      type="button"
    >
      <Download className="h-4 w-4" />
    </Button>
  )
}
