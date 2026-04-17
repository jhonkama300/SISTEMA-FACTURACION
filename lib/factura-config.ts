export interface FacturaConfig {
  primaryColor: string
  accentColor: string
  headerTitle: string
  footerMessage: string
  legalNotes: string
  showLogo: boolean
  showVendor: boolean
  showPaymentMethod: boolean
  showClientPhone: boolean
  showTerms: boolean
  showFooterContact: boolean
}

export const defaultFacturaConfig: FacturaConfig = {
  primaryColor: "#1e407d",
  accentColor: "#10b981",
  headerTitle: "FACTURA DE VENTA",
  footerMessage: "Gracias por su confianza y preferencia.",
  legalNotes: [
    "• Esta factura es válida como comprobante de pago.",
    "• Los productos vendidos no tienen devolución después de 30 días.",
    "• Para garantías, conservar esta factura original.",
    "• Precios expresados en Pesos Colombianos (COP).",
  ].join("\n"),
  showLogo: true,
  showVendor: true,
  showPaymentMethod: true,
  showClientPhone: true,
  showTerms: true,
  showFooterContact: true,
}

export function normalizeFacturaConfig(value: unknown): FacturaConfig {
  if (!value || typeof value !== "object") return defaultFacturaConfig

  const config = value as Record<string, unknown>

  return {
    primaryColor: typeof config.primaryColor === "string" && config.primaryColor ? config.primaryColor : defaultFacturaConfig.primaryColor,
    accentColor: typeof config.accentColor === "string" && config.accentColor ? config.accentColor : defaultFacturaConfig.accentColor,
    headerTitle: typeof config.headerTitle === "string" && config.headerTitle ? config.headerTitle : defaultFacturaConfig.headerTitle,
    footerMessage: typeof config.footerMessage === "string" ? config.footerMessage : defaultFacturaConfig.footerMessage,
    legalNotes: typeof config.legalNotes === "string" ? config.legalNotes : defaultFacturaConfig.legalNotes,
    showLogo: typeof config.showLogo === "boolean" ? config.showLogo : defaultFacturaConfig.showLogo,
    showVendor: typeof config.showVendor === "boolean" ? config.showVendor : defaultFacturaConfig.showVendor,
    showPaymentMethod: typeof config.showPaymentMethod === "boolean" ? config.showPaymentMethod : defaultFacturaConfig.showPaymentMethod,
    showClientPhone: typeof config.showClientPhone === "boolean" ? config.showClientPhone : defaultFacturaConfig.showClientPhone,
    showTerms: typeof config.showTerms === "boolean" ? config.showTerms : defaultFacturaConfig.showTerms,
    showFooterContact: typeof config.showFooterContact === "boolean" ? config.showFooterContact : defaultFacturaConfig.showFooterContact,
  }
}

export function hexToRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const normalized = String(hex || "").trim()
  const match = normalized.match(/^#?([a-fA-F0-9]{6})$/)
  if (!match) return fallback

  const value = match[1]
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ]
}
