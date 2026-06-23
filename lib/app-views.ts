export type AppViewKey = string

export type CrudAction = "create" | "read" | "update" | "delete"

export const CRUD_ACTIONS: { key: CrudAction; label: string }[] = [
  { key: "create", label: "Crear" },
  { key: "read", label: "Consultar" },
  { key: "update", label: "Modificar" },
  { key: "delete", label: "Eliminar" },
]

export type AppView = {
  key: string
  label: string
  hasCrud?: boolean
}

export const APP_VIEWS: AppView[] = [
  { key: "/dashboard", label: "Inicio" },
  { key: "/dashboard/ventas", label: "Ventas", hasCrud: true },
  { key: "/dashboard/facturacion", label: "Facturas", hasCrud: true },
  { key: "/dashboard/liquidaciones", label: "Liquidaciones" },
  { key: "/dashboard/cargue", label: "Cargue" },
  { key: "/dashboard/devoluciones", label: "Devoluciones", hasCrud: true },
  { key: "/dashboard/entregas", label: "Entregas", hasCrud: true },
  { key: "/dashboard/compras", label: "Compras", hasCrud: true },
  { key: "/dashboard/gastos", label: "Gastos / Deudas", hasCrud: true },
  { key: "/dashboard/inventario", label: "Inventario", hasCrud: true },
  { key: "/dashboard/clientes", label: "Clientes", hasCrud: true },
  { key: "/dashboard/proveedores-categorias", label: "Proveedores", hasCrud: true },
  { key: "/dashboard/reportes", label: "Reportes" },
  { key: "/dashboard/usuarios", label: "Usuarios", hasCrud: true },
  { key: "/dashboard/configuracion", label: "Configuraciones" },
]

export const DEFAULT_ROLE_VIEW_ACCESS: Record<string, string[]> = {
  Administrador: APP_VIEWS.map((v) => v.key),
  Vendedor: ["/dashboard", "/dashboard/ventas", "/dashboard/clientes"],
  Distribuidor: ["/dashboard", "/dashboard/entregas", "/dashboard/clientes"],
}

export function normalizeViewKey(pathname: string): string {
  if (!pathname) return "/dashboard"
  const exact = APP_VIEWS.some((v) => v.key === pathname)
  if (exact) return pathname

  if (pathname.startsWith("/dashboard")) return "/dashboard"
  return pathname
}

export function hasCrudPermission(allowedViews: string[], viewKey: string, action: CrudAction): boolean {
  if (!allowedViews.includes(viewKey)) return false
  if (action === "read") return true
  return allowedViews.includes(`${viewKey}:${action}`)
}

export function getAllowedViewsForRead(allowedViews: string[]): string[] {
  return allowedViews.filter((v) => !v.includes(":") && !v.startsWith("http"))
}

export function getCrudViewSuffix(viewKey: string, action: CrudAction): string {
  if (action === "read") return viewKey
  return `${viewKey}:${action}`
}

export function filterCrudSuffixes(allowedViews: string[]): string[] {
  return allowedViews.filter((v) => !v.includes(":") && !v.startsWith("http"))
}

export function buildAllowedViews(viewKey: string, flags: Record<CrudAction, boolean>): string[] {
  const result: string[] = []
  if (flags.read) result.push(viewKey)
  if (flags.read && flags.create) result.push(`${viewKey}:create`)
  if (flags.read && flags.update) result.push(`${viewKey}:update`)
  if (flags.read && flags.delete) result.push(`${viewKey}:delete`)
  return result
}

export function getCrudFlags(allowedViews: string[], viewKey: string): Record<CrudAction, boolean> {
  return {
    create: hasCrudPermission(allowedViews, viewKey, "create"),
    read: hasCrudPermission(allowedViews, viewKey, "read"),
    update: hasCrudPermission(allowedViews, viewKey, "update"),
    delete: hasCrudPermission(allowedViews, viewKey, "delete"),
  }
}
