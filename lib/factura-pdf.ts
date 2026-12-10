import jsPDF from "jspdf"
import { defaultFacturaConfig, hexToRgb, normalizeFacturaConfig } from "@/lib/factura-config"
import { getBackend } from "@/lib/backend"

const currencyFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
})
const formatCurrency = (value: number) => currencyFormatter.format(value)

export async function generateFacturaPdfBlob(
  factura: any,
  companyConfig?: any
): Promise<Blob> {
  const facturaDesign = normalizeFacturaConfig(companyConfig?.factura_config)
  const f = {
    ...factura,
    telefono: facturaDesign.showClientPhone ? factura.telefono : "",
    vendedor: facturaDesign.showVendor ? factura.vendedor : "",
    metodoPago: facturaDesign.showPaymentMethod ? factura.metodoPago : "",
  }
  const customTerms = facturaDesign.showTerms
    ? (facturaDesign.legalNotes || defaultFacturaConfig.legalNotes)
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
    : []
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" })

  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 10
  const contentWidth = pageWidth - margin * 2

  const PRIMARY: [number, number, number] = hexToRgb(facturaDesign.primaryColor, [30, 64, 125])
  const DARK: [number, number, number] = [31, 41, 55]
  const GRAY: [number, number, number] = [107, 114, 128]
  const LIGHT: [number, number, number] = [229, 231, 235]
  const ROW_ALT: [number, number, number] = [249, 250, 251]
  const ACCENT: [number, number, number] = [245, 158, 11]
  const WHITE: [number, number, number] = [255, 255, 255]
  const SUCCESS: [number, number, number] = hexToRgb(facturaDesign.accentColor, [16, 185, 129])
  const RED: [number, number, number] = [220, 38, 38]

  let productos = f.productos || []
  let totalDevuelto = 0
  if (f.devolucionEstado === "Aprobada" && f.id) {
    try {
      const backend = getBackend()
      const { data: devData } = await backend.database
        .from("devoluciones")
        .select("productos,total")
        .eq("factura_id", f.id)
      if (devData && devData.length > 0) {
        const devQtyMap = new Map<string, number>()
        for (const dev of devData as any[]) {
          totalDevuelto += Number(dev.total || 0)
          for (const p of (dev.productos || []) as any[]) {
            const k = `${p.codigo || ""}|${p.nombre || ""}`
            devQtyMap.set(k, (devQtyMap.get(k) || 0) + Number(p.cantidadDevuelta || 0))
          }
        }
        if (totalDevuelto > 0) {
          productos = productos.map((p: any) => {
            const k = `${p.codigo || ""}|${p.nombre || ""}`
            const qty = devQtyMap.get(k) || 0
            return qty ? { ...p, cantidad: Math.max(0, (p.cantidad || 0) - qty), cantidadDevuelta: qty } : { ...p, cantidadDevuelta: 0 }
          })
        }
      }
    } catch (e) {
      console.error("Error fetching dev data for PDF:", e)
    }
  }

  const clienteNombre = f.nombreCliente || ""
  const clienteTelefono = f.telefono || ""
  const clienteRazonSocial = f.razonSocial || ""
  const clientePoblacion = f.poblacion || ""
  const clienteDireccion = f.direccion || ""

  const ivaNotaText = f.ivaAplicable && (f.iva || 0) > 0
    ? `* Incluye IVA del 19% por valor de ${formatCurrency(f.iva || 0)}`
    : "* Factura sin IVA aplicable"

  const footerTermsLines = customTerms.length > 0 ? customTerms : [
    "• Esta factura es válida como comprobante de pago.",
    "• Los productos vendidos no tienen devolución después de 30 días.",
    "• Para garantías, conservar esta factura original.",
    "• Precios expresados en Pesos Colombianos (COP).",
  ]

  const INTERMEDIATE_SAFE = 20
  const LAST_PAGE_MIDDLE_H = 6
  const LAST_PAGE_THANKS_H = 3
  const LAST_PAGE_TERMS_H = 3 + 3 + footerTermsLines.length * 2.8
  const LAST_PAGE_FOOTER_H = LAST_PAGE_MIDDLE_H + LAST_PAGE_THANKS_H + LAST_PAGE_TERMS_H
  const LAST_PAGE_SAFE = LAST_PAGE_FOOTER_H + 12
  let lastPageFooterY0 = pageHeight - 8 - LAST_PAGE_FOOTER_H

  const drawFooter = () => {
    const totalPages = pdf.getNumberOfPages()
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i)
      const isLast = i === totalPages
      const fyBase = isLast ? lastPageFooterY0 : pageHeight - 8 - LAST_PAGE_MIDDLE_H
      pdf.setDrawColor(...LIGHT)
      pdf.setLineWidth(0.3)
      pdf.line(margin, fyBase, pageWidth - margin, fyBase)
      let fy = fyBase + 3.5
      pdf.setFont("helvetica", "normal")
      pdf.setFontSize(5.5)
      pdf.setTextColor(...GRAY)
      pdf.text(`Página ${i} de ${totalPages}`, pageWidth - margin, fy, { align: "right" })
      if (isLast) {
        fy += 3.5
        pdf.setFont("helvetica", "bold")
        pdf.setFontSize(6.5)
        pdf.setTextColor(...PRIMARY)
        pdf.text(facturaDesign.footerMessage || defaultFacturaConfig.footerMessage, pageWidth / 2, fy, { align: "center" })
        fy += 3.5
        pdf.setFont("helvetica", "italic")
        pdf.setFontSize(5.5)
        pdf.setTextColor(...GRAY)
        pdf.text(ivaNotaText, margin, fy)
        fy += 3
        pdf.setFont("helvetica", "bold")
        pdf.setFontSize(6)
        pdf.setTextColor(...PRIMARY)
        pdf.text("TÉRMINOS Y CONDICIONES", margin, fy)
        fy += 3
        pdf.setFont("helvetica", "normal")
        pdf.setFontSize(5.5)
        pdf.setTextColor(...GRAY)
        footerTermsLines.forEach((term) => { pdf.text(term, margin, fy); fy += 2.8 })
      }
    }
  }

  const drawTableHeader = (yPos: number): number => {
    const COLS = {
      num: { x: margin, w: 7 },
      codigo: { x: margin + 7, w: 22 },
      nombre: { x: margin + 29, w: 60 },
      cantidad: { x: margin + 89, w: 11 },
      precio: { x: margin + 100, w: 22 },
      descuentoPct: { x: margin + 122, w: 13 },
      descuentoVal: { x: margin + 135, w: 22 },
      total: { x: margin + 157, w: contentWidth - 157 }
    }
    const rowH = 6.0
    pdf.setFillColor(...PRIMARY)
    pdf.rect(margin, yPos, contentWidth, rowH, "F")
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(5.5)
    pdf.setTextColor(...WHITE)
    pdf.text("#", COLS.num.x + COLS.num.w / 2, yPos + 4.4, { align: "center" })
    pdf.text("CÓDIGO", COLS.codigo.x + 0.5, yPos + 4)
    pdf.text("DESCRIPCIÓN", COLS.nombre.x + 0.5, yPos + 4)
    pdf.text("CANT.", COLS.cantidad.x + COLS.cantidad.w / 2, yPos + 4.4, { align: "center" })
    pdf.text("P. UNIT.", COLS.precio.x + COLS.precio.w - 0.5, yPos + 4.4, { align: "right" })
    pdf.text("DESC.%", COLS.descuentoPct.x + COLS.descuentoPct.w / 2, yPos + 4.4, { align: "center" })
    pdf.text("VLR.DESC.", COLS.descuentoVal.x + COLS.descuentoVal.w - 0.5, yPos + 4.4, { align: "right" })
    pdf.text("TOTAL", COLS.total.x + COLS.total.w - 0.5, yPos + 4.4, { align: "right" })
    return yPos + rowH
  }

  // ── Page 1: Company header ──
  pdf.setFillColor(...PRIMARY)
  pdf.rect(0, 0, pageWidth, 4, "F")
  let y = 10

  if (facturaDesign.showLogo && companyConfig?.logo) {
    try { pdf.addImage(companyConfig.logo, "PNG", margin, y, 18, 9, undefined, "FAST") } catch {}
  }

  const companyX = margin + 21
  pdf.setFont("helvetica", "bold")
  pdf.setFontSize(12)
  pdf.setTextColor(...PRIMARY)
  pdf.text(companyConfig?.nombre || companyConfig?.razonSocial || "EMPRESA", companyX, y + 2.5)

  pdf.setFont("helvetica", "normal")
  pdf.setFontSize(6.5)
  pdf.setTextColor(...GRAY)
  const empInfo: string[] = []
  if (companyConfig?.nit) empInfo.push(`NIT: ${companyConfig.nit}`)
  if (companyConfig?.direccion) empInfo.push(companyConfig.direccion)
  if (companyConfig?.telefono) empInfo.push(`Tel: ${companyConfig.telefono}`)
  if (companyConfig?.email) empInfo.push(companyConfig.email)
  empInfo.forEach((line, i) => { pdf.text(line, companyX, y + 5.5 + (i * 2.8)) })

  const numBoxW = 50
  const numBoxH = 12
  const numBoxX = pageWidth - margin - numBoxW
  const numBoxY = y - 1
  pdf.setFillColor(...PRIMARY)
  pdf.roundedRect(numBoxX, numBoxY, numBoxW, numBoxH, 2, 2, "F")
  pdf.setFont("helvetica", "bold")
  pdf.setFontSize(6)
  pdf.setTextColor(...WHITE)
  pdf.text(facturaDesign.headerTitle || defaultFacturaConfig.headerTitle, numBoxX + numBoxW / 2, numBoxY + 4, { align: "center" })
  pdf.setFontSize(10)
  pdf.text(`Nº ${f.noFactura}`, numBoxX + numBoxW / 2, numBoxY + 9.5, { align: "center" })

  const lastLineY = y + 5.5 + (empInfo.length * 2.8)
  const separatorY = Math.max(y + 13, lastLineY + 1.5)
  pdf.setDrawColor(...PRIMARY)
  pdf.setLineWidth(0.5)
  pdf.line(margin, separatorY, pageWidth - margin, separatorY)
  y = separatorY + 1.5

  // ── Client + invoice info ──
  const headerH2 = 5
  const boxPad2 = 2
  const fieldH2 = 3.8

  const colLeft: [string, string][] = [["CLIENTE", clienteNombre || "—"]]
  if (clienteTelefono) colLeft.push(["TELÉFONO", clienteTelefono])
  if (clienteRazonSocial) colLeft.push(["RAZÓN SOCIAL", clienteRazonSocial])
  if (clientePoblacion) colLeft.push(["POBLACIÓN", clientePoblacion])
  if (clienteDireccion) colLeft.push(["DIRECCIÓN", clienteDireccion])

  const colRight: [string, string][] = []
  const fechaFormateada = f.fecha
    ? new Date(f.fecha).toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" })
    : "—"
  colRight.push(["FECHA", fechaFormateada])
  colRight.push(["VENDEDOR", f.vendedor || "—"])
  if (f.metodoPago) colRight.push(["MÉTODO PAGO", f.metodoPago])
  if (f.condicionPago) colRight.push(["CONDIC. PAGO", f.condicionPago])

  const maxRows = Math.max(colLeft.length, colRight.length)
  const contentH = maxRows * fieldH2 + 1
  const unifiedH = headerH2 + boxPad2 + contentH + boxPad2
  const midX = margin + contentWidth / 2

  pdf.setFillColor(248, 250, 252)
  pdf.roundedRect(margin, y, contentWidth, unifiedH, 3, 3, "F")
  pdf.setDrawColor(...LIGHT)
  pdf.setLineWidth(0.4)
  pdf.roundedRect(margin, y, contentWidth, unifiedH, 3, 3, "S")

  pdf.setFillColor(...PRIMARY)
  pdf.roundedRect(margin, y, contentWidth, headerH2, 3, 3, "F")
  pdf.rect(margin, y + headerH2 / 2, contentWidth, headerH2 / 2, "F")
  pdf.setFont("helvetica", "bold")
  pdf.setFontSize(6)
  pdf.setTextColor(...WHITE)
  pdf.text("INFORMACIÓN DEL CLIENTE", margin + boxPad2 + 0.5, y + 3.5)
  pdf.text("DATOS DE FACTURA", midX + boxPad2 + 0.5, y + 3.5)

  pdf.setDrawColor(...LIGHT)
  pdf.setLineWidth(0.3)
  pdf.line(midX, y + headerH2, midX, y + unifiedH)

  const cw = contentWidth / 2 - boxPad2 - 2
  let ry = y + headerH2 + boxPad2 + 0.5
  for (let i = 0; i < maxRows; i++) {
    for (const side of ["left", "right"] as const) {
      const data = side === "left" ? colLeft : colRight
      if (i >= data.length) continue
      const x = side === "left" ? margin + boxPad2 : midX + boxPad2
      const [label, value] = data[i]
      pdf.setFont("helvetica", "bold")
      pdf.setFontSize(6)
      pdf.setTextColor(...PRIMARY)
      const labelStr = `${label}: `
      pdf.text(labelStr, x, ry)
      const labelW = pdf.getTextWidth(labelStr)
      pdf.setFont("helvetica", "normal")
      pdf.setFontSize(7)
      pdf.setTextColor(...DARK)
      const remainingW = cw - labelW
      const valStr = value || "—"
      if (remainingW > 10) {
        const lines = pdf.splitTextToSize(valStr, remainingW) as string[]
        pdf.text(lines[0], x + labelW, ry)
        for (let li = 1; li < lines.length; li++) { pdf.text(lines[li], x, ry + li * 3.2) }
      } else {
        const lines = pdf.splitTextToSize(valStr, cw) as string[]
        lines.forEach((line, li) => pdf.text(line, x, ry + 3.4 + li * 3.2))
      }
    }
    ry += fieldH2
  }
  y += unifiedH + 3

  // ── Products table ──
  const COLS = {
    num: { x: margin, w: 7 },
    codigo: { x: margin + 7, w: 22 },
    nombre: { x: margin + 29, w: 60 },
    cantidad: { x: margin + 89, w: 11 },
    precio: { x: margin + 100, w: 22 },
    descuentoPct: { x: margin + 122, w: 13 },
    descuentoVal: { x: margin + 135, w: 22 },
    total: { x: margin + 157, w: contentWidth - 157 }
  }
  const rowH = productos.some((p: any) => (p.cantidadDevuelta || 0) > 0) ? 8.0 : 6.0

  // Cantidad ORIGINAL (pendiente + devuelta) para que el subtotal represente
  // la factura tal como se facturó originalmente
  const totalBrutoProductos = productos.reduce((s: number, p: any) => {
    return s + ((p.cantidad || 0) + (p.cantidadDevuelta || 0)) * (p.precioUnitario || p.precio || p.vrVenta || 0)
  }, 0)
  const descuentoGlobalTotal = f.descuentoGlobal || 0

  y = drawTableHeader(y)

  for (let idx = 0; idx < productos.length; idx++) {
    const isLastProductRow = idx === productos.length - 1
    const safeZone = isLastProductRow ? LAST_PAGE_SAFE : INTERMEDIATE_SAFE
    if (idx > 0 && y + rowH > pageHeight - safeZone) {
      pdf.addPage()
      y = margin + 6
      y = drawTableHeader(y)
    }

    const p = productos[idx]
    const nombre = p.nombre || p.descripcion || `Producto ${idx + 1}`
    const codigo = p.codigo || "—"
    const cantidad = p.cantidad || 0
    const precio = p.precioUnitario || p.precio || p.vrVenta || 0
    const bruto = cantidad * precio
    const storedTotal = p.total || p.subtotal || 0
    const descItemInferido = storedTotal > 0 && storedTotal < bruto ? bruto - storedTotal : 0
    const descItemExplicito = p.descuentoBruto != null && p.descuentoBruto > 0
      ? p.descuentoBruto
      : (p.descuentoPorcentaje || 0) > 0
        ? bruto * ((p.descuentoPorcentaje || 0) / 100)
        : descItemInferido
    const proporcion = totalBrutoProductos > 0 ? bruto / totalBrutoProductos : 0
    const descGlobalItem = descuentoGlobalTotal * proporcion
    const descuentoValor = descItemExplicito + descGlobalItem
    const descPct = bruto > 0 ? (descuentoValor / bruto) * 100 : 0
    const totalLinea = bruto - descuentoValor

    if (idx % 2 === 1) {
      pdf.setFillColor(...ROW_ALT)
      pdf.rect(margin, y, contentWidth, rowH, "F")
    }
    pdf.setDrawColor(...LIGHT)
    pdf.setLineWidth(0.15)
    pdf.line(margin, y + rowH, margin + contentWidth, y + rowH)
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(6)
    pdf.setTextColor(...DARK)
    pdf.text(String(idx + 1), COLS.num.x + COLS.num.w / 2, y + 4.4, { align: "center" })
    const codigoVisible = codigo.length > 14 ? `${codigo.slice(0, 14)}...` : codigo
    pdf.text(codigoVisible, COLS.codigo.x + 0.5, y + 4.4)
    const nombreVisible = nombre.length > 34 ? `${nombre.slice(0, 34)}...` : nombre
    pdf.text(nombreVisible, COLS.nombre.x + 0.5, y + 4.4)
    const cantText = p.cantidadDevuelta ? `${cantidad}` : String(cantidad)
    pdf.text(cantText, COLS.cantidad.x + COLS.cantidad.w / 2, y + 4.4, { align: "center" })
    if (p.cantidadDevuelta) {
      pdf.setFontSize(4.5)
      pdf.setTextColor(220, 120, 0)
      pdf.text(`dev:${p.cantidadDevuelta}`, COLS.cantidad.x + COLS.cantidad.w / 2, y + 6, { align: "center" })
      pdf.setFontSize(6)
      pdf.setTextColor(...DARK)
    }
    pdf.text(formatCurrency(precio), COLS.precio.x + COLS.precio.w - 0.5, y + 4.4, { align: "right" })
    pdf.setTextColor(descuentoValor > 0 ? ACCENT[0] : GRAY[0], descuentoValor > 0 ? ACCENT[1] : GRAY[1], descuentoValor > 0 ? ACCENT[2] : GRAY[2])
    pdf.setFont("helvetica", "bold")
    pdf.text(descuentoValor > 0 ? `${descPct.toFixed(1)}%` : "—", COLS.descuentoPct.x + COLS.descuentoPct.w / 2, y + 4.4, { align: "center" })
    pdf.setTextColor(descuentoValor > 0 ? ACCENT[0] : GRAY[0], descuentoValor > 0 ? ACCENT[1] : GRAY[1], descuentoValor > 0 ? ACCENT[2] : GRAY[2])
    pdf.text(descuentoValor > 0 ? formatCurrency(descuentoValor) : "—", COLS.descuentoVal.x + COLS.descuentoVal.w - 0.5, y + 4.4, { align: "right" })
    pdf.setTextColor(...DARK)
    pdf.setFont("helvetica", "normal")
    pdf.text(formatCurrency(totalLinea), COLS.total.x + COLS.total.w - 0.5, y + 4.4, { align: "right" })
    y += rowH
  }

  pdf.setDrawColor(...PRIMARY)
  pdf.setLineWidth(0.5)
  pdf.line(margin, y, pageWidth - margin, y)
  y += 3

  // ── Totals ──
  const totalsW = 85
  const totalsX = pageWidth - margin - totalsW
  const lineH = 5.5

  const drawTotalRow = (
    label: string,
    value: number,
    bold = false,
    color: [number, number, number] = DARK,
    isNegative = false
  ) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal")
    pdf.setFontSize(bold ? 9 : 7.5)
    pdf.setTextColor(...color)
    pdf.text(label, totalsX + 2, y)
    pdf.text(isNegative ? `-${formatCurrency(Math.abs(value))}` : formatCurrency(value), pageWidth - margin - 2, y, { align: "right" })
    y += lineH
  }

  const subtotalBruto = totalBrutoProductos
  if (subtotalBruto > 0) drawTotalRow("SUBTOTAL:", subtotalBruto)
  if (totalDevuelto > 0) drawTotalRow("NOTA CRÉDITO DE:", totalDevuelto, true, [220, 120, 0], true)
  const descuentoTotal = f.descuentoTotal || (f.descuentoGlobal || 0)
  if (descuentoTotal > 0) drawTotalRow("DESCUENTO:", descuentoTotal, false, GRAY, true)
  if (f.ivaAplicable && (f.iva || 0) > 0) drawTotalRow("IVA (19%):", f.iva || 0)

  y += 0.5
  pdf.setDrawColor(180, 180, 180)
  pdf.setLineWidth(0.3)
  pdf.line(totalsX, y, pageWidth - margin, y)
  y += 2

  const totalFinal = Math.max(0, (f.total || 0) - totalDevuelto)
  const totalBoxH = 9
  pdf.setFillColor(...SUCCESS)
  pdf.roundedRect(totalsX, y, totalsW, totalBoxH, 2, 2, "F")
  pdf.setFont("helvetica", "bold")
  pdf.setFontSize(9)
  pdf.setTextColor(...WHITE)
  pdf.text("TOTAL:", totalsX + 2, y + 6.5)
  pdf.text(formatCurrency(totalFinal), pageWidth - margin - 2, y + 6.5, { align: "right" })
  y += totalBoxH + 4

  if (f.anulada && f.motivoAnulacion) {
    pdf.setFillColor(254, 242, 242)
    pdf.setDrawColor(...RED)
    pdf.setLineWidth(0.4)
    pdf.roundedRect(margin, y - 1, contentWidth, 7, 2, 2, "FD")
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(6.5)
    pdf.setTextColor(...RED)
    pdf.text(`FACTURA ANULADA: ${f.motivoAnulacion}`, margin + 2, y + 2.5)
    y += 9
  }

  const footerTotalH = LAST_PAGE_FOOTER_H + 4
  if (y + footerTotalH > pageHeight) {
    pdf.addPage()
    y = margin + 5
  } else {
    lastPageFooterY0 = y + 2
  }

  drawFooter()

  return pdf.output("blob")
}
