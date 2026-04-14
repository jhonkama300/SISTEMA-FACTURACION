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
  const direccion = 'Calle Principal #123'
  const telefono = '+57 300 123 4567'
  const email = 'info@jotica.com'

  const fechaFormateada = data.fecha ? new Date(data.fecha).toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }) : '-'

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
          font-family: 'Arial', 'Helvetica', sans-serif;
          font-size: 11px;
          line-height: 1.5;
          color: #333;
          padding: 30px 40px;
          background: #f5f5f5;
        }
        .factura {
          max-width: 800px;
          margin: 0 auto;
          background: white;
          padding: 40px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }

        /* Header with logo and company info */
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 30px;
          padding-bottom: 20px;
          border-bottom: 4px solid #2c5aa0;
        }
        .company-section {
          flex: 1;
        }
        .company-section h1 {
          font-size: 28px;
          font-weight: 700;
          color: #2c5aa0;
          margin-bottom: 8px;
          letter-spacing: 1px;
        }
        .company-section p {
          font-size: 10px;
          color: #666;
          margin: 2px 0;
        }
        .company-section .nit {
          font-weight: 600;
          color: #333;
          font-size: 11px;
        }
        .invoice-number-section {
          text-align: right;
        }
        .invoice-number-section .label {
          font-size: 10px;
          color: #666;
          text-transform: uppercase;
          font-weight: 600;
          margin-bottom: 5px;
        }
        .invoice-number-section .value {
          font-size: 24px;
          font-weight: 700;
          color: #2c5aa0;
          margin-bottom: 15px;
        }
        .invoice-number-section .date {
          font-size: 11px;
          color: #333;
        }

        /* Client Information Section */
        .client-section {
          background: #f8f9fa;
          padding: 15px 20px;
          margin-bottom: 25px;
          border-left: 4px solid #2c5aa0;
        }
        .client-section h3 {
          font-size: 12px;
          font-weight: 700;
          color: #2c5aa0;
          margin-bottom: 10px;
          text-transform: uppercase;
        }
        .client-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }
        .client-item {
          margin-bottom: 4px;
        }
        .client-item .label {
          font-weight: 600;
          color: #666;
          font-size: 9px;
          text-transform: uppercase;
        }
        .client-item .value {
          font-weight: 500;
          color: #333;
          font-size: 11px;
        }

        /* Products Table */
        .table-container {
          margin: 25px 0;
        }
        .table {
          width: 100%;
          border-collapse: collapse;
        }
        .table thead {
          background: #2c5aa0;
          color: white;
        }
        .table th {
          padding: 12px 15px;
          text-align: left;
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .table th.text-right {
          text-align: right;
        }
        .table tbody tr {
          border-bottom: 1px solid #e0e0e0;
        }
        .table tbody tr:nth-child(even) {
          background: #fafafa;
        }
        .table td {
          padding: 12px 15px;
          font-size: 10px;
          color: #333;
        }
        .table td.text-right {
          text-align: right;
        }
        .table td.text-bold {
          font-weight: 600;
        }

        /* Totals Section */
        .totals-section {
          display: flex;
          justify-content: flex-end;
          margin: 30px 0 20px;
        }
        .totals-box {
          width: 300px;
          border: 2px solid #2c5aa0;
          border-radius: 4px;
          overflow: hidden;
        }
        .totals-row {
          display: flex;
          justify-content: space-between;
          padding: 10px 15px;
          border-bottom: 1px solid #e0e0e0;
          font-size: 11px;
        }
        .totals-row:last-child {
          border-bottom: none;
        }
        .totals-row.subtotal {
          background: #f8f9fa;
        }
        .totals-row.discount {
          background: #fff3cd;
          color: #856404;
        }
        .totals-row.iva {
          background: #f8f9fa;
        }
        .totals-row.total {
          background: #2c5aa0;
          color: white;
          padding: 15px;
        }
        .totals-row.total .label {
          font-weight: 700;
          font-size: 13px;
        }
        .totals-row.total .value {
          font-size: 16px;
          font-weight: 700;
        }
        .totals-row .label {
          font-weight: 600;
        }
        .totals-row .value {
          font-weight: 500;
        }

        /* Footer */
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 2px solid #e0e0e0;
          text-align: center;
        }
        .footer p {
          font-size: 10px;
          color: #666;
          margin: 3px 0;
        }
        .footer .thanks {
          font-weight: 700;
          color: #2c5aa0;
          font-size: 12px;
          margin-bottom: 5px;
        }
        .footer .legal {
          font-size: 9px;
          color: #999;
        }

        /* Additional Info */
        .additional-info {
          margin: 25px 0;
          padding: 15px;
          background: #f8f9fa;
          border-radius: 4px;
          border: 1px solid #e0e0e0;
        }
        .additional-info h4 {
          font-size: 11px;
          font-weight: 700;
          color: #2c5aa0;
          margin-bottom: 8px;
        }
        .additional-info p {
          font-size: 10px;
          color: #666;
          margin: 2px 0;
        }
      </style>
    </head>
    <body>
      <div class="factura">
        <!-- Header -->
        <div class="header">
          <div class="company-section">
            <h1>${empresa}</h1>
            <p class="nit">NIT: ${nit}</p>
            <p>${direccion}</p>
            <p>Tel: ${telefono}</p>
            <p>${email}</p>
          </div>
          <div class="invoice-number-section">
            <div class="label">FACTURA DE VENTA</div>
            <div class="value">${data.noFactura}</div>
            <div class="date">Fecha: ${fechaFormateada}</div>
          </div>
        </div>

        <!-- Client Information -->
        <div class="client-section">
          <h3>Información del Cliente</h3>
          <div class="client-grid">
            <div class="client-item">
              <div class="label">Cliente</div>
              <div class="value">${data.nombreCliente}</div>
            </div>
            ${data.razonSocial ? `
              <div class="client-item">
                <div class="label">Razón Social</div>
                <div class="value">${data.razonSocial}</div>
              </div>
            ` : ''}
            ${data.poblacion ? `
              <div class="client-item">
                <div class="label">Población</div>
                <div class="value">${data.poblacion}</div>
              </div>
            ` : ''}
            ${data.direccion ? `
              <div class="client-item">
                <div class="label">Dirección</div>
                <div class="value">${data.direccion}</div>
              </div>
            ` : ''}
            <div class="client-item">
              <div class="label">Vendedor</div>
              <div class="value">${data.vendedor}</div>
            </div>
          </div>
        </div>

        <!-- Products Table -->
        <div class="table-container">
          <table class="table">
            <thead>
              <tr>
                <th style="width: 50%;">Descripción</th>
                <th class="text-right" style="width: 10%;">Cant.</th>
                <th class="text-right" style="width: 20%;">Valor Unit.</th>
                <th class="text-right" style="width: 20%;">Total</th>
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
        </div>

        <!-- Totals -->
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
            <div class="totals-row iva">
              <span class="label">IVA ${data.ivaAplicable ? '(19%)' : '(0%)'}:</span>
              <span class="value">$${(data.iva || 0).toLocaleString('es-CO')}</span>
            </div>
            <div class="totals-row total">
              <span class="label">TOTAL:</span>
              <span class="value">$${(data.total || 0).toLocaleString('es-CO')}</span>
            </div>
          </div>
        </div>

        <!-- Additional Info -->
        <div class="additional-info">
          <h4>Información Adicional</h4>
          <p>Este documento es válido como comprobante de pago</p>
          <p>Factura generada el ${fechaFormateada}</p>
        </div>

        <!-- Footer -->
        <div class="footer">
          <p class="thanks">¡Gracias por su confianza y preferencia!</p>
          <p class="legal">${empresa} - NIT: ${nit} - ${direccion} - Tel: ${telefono}</p>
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
