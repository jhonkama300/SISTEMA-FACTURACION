/**
 * Identificación del usuario "super admin" del SaaS.
 *
 * Este usuario:
 *  - Ve el modal obligatorio de pago del servidor (cuando está bloqueado),
 *    como si fuera un cliente moroso.
 *  - Bypasea todas las restricciones de rol/permisos: puede ver cualquier vista.
 *  - Puede gestionar la licencia del servidor aunque su rol no sea Administrador.
 *  - NO aparece en la lista de usuarios del sistema.
 *  - NO aparece en selects/dropdowns que listan usuarios (excepto para sí mismo).
 */
export const SUPER_USER_IDENTIFICACION = "1003380205"

export function isSuperUser(identificacion: string | null | undefined): boolean {
  return !!identificacion && String(identificacion).trim() === SUPER_USER_IDENTIFICACION
}