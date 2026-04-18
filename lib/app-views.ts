export type AppViewKey = string

export const APP_VIEWS = [
  { key: "/dashboard", label: "Inicio" },
  { key: "/dashboard/ventas", label: "Ventas" },
  { key: "/dashboard/facturacion", label: "Facturas" },
  { key: "/dashboard/cargue", label: "Cargue" },
  { key: "/dashboard/devoluciones", label: "Devoluciones" },
  { key: "/dashboard/entregas", label: "Entregas" },
  { key: "/dashboard/compras", label: "Compras" },
  { key: "/dashboard/gastos", label: "Gastos / Deudas" },
  { key: "/dashboard/inventario", label: "Inventario" },
  { key: "/dashboard/clientes", label: "Clientes" },
  { key: "/dashboard/proveedores-categorias", label: "Proveedores" },
  { key: "/dashboard/reportes", label: "Reportes" },
  { key: "/dashboard/usuarios", label: "Usuarios" },
  { key: "/dashboard/configuracion", label: "Configuraciones" },
] as const satisfies ReadonlyArray<{ key: string; label: string }>

export const DEFAULT_ROLE_VIEW_ACCESS: Record<string, string[]> = {
  // Safety: keep admin with full access regardless of DB config.
  Administrador: APP_VIEWS.map((v) => v.key),
  Vendedor: ["/dashboard", "/dashboard/ventas", "/dashboard/clientes"],
  Distribuidor: ["/dashboard", "/dashboard/entregas", "/dashboard/clientes"],
}

export function normalizeViewKey(pathname: string): string {
  if (!pathname) return "/dashboard"
  const exact = APP_VIEWS.some((v) => v.key === pathname)
  if (exact) return pathname

  // Fallback: treat any dashboard sub-route as dashboard.
  if (pathname.startsWith("/dashboard")) return "/dashboard"
  return pathname
}
