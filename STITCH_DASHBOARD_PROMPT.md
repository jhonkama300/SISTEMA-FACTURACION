# Prompt Para Stitch: Dashboard Por Rol

## Contexto
Estoy trabajando en un sistema de facturacion (Next.js App Router + Tailwind + componentes tipo shadcn/ui) con InsForge como backend (database + auth + realtime).

Existe control de acceso por vistas basado en una tabla `roles`:
- Tabla `roles`: `name` (string unique), `description` (string), `allowed_views` (json array de rutas, ej. ["/dashboard/ventas", ...]).
- Tabla `usuarios`: tiene `rol` (string), `auth_user_id` (uuid), etc.

En el frontend, el contexto de auth expone:
- `user.rol`
- `allowedViews: string[]`
- `canAccessView(viewKey: string): boolean`

El sidebar y `ProtectedRoute` ya respetan `canAccessView`.

## Objetivo
Disenar e implementar un dashboard de inicio (`/dashboard`) que sea distinto segun el rol:

1) Administrador
- Mantener un dashboard completo (KPIs + graficas + actividad) como vista ejecutiva.

2) Vendedor
- Mostrar SOLO lo referente a los permisos que tiene.
- Enfocado a ventas y clientes asignados.

3) Distribuidor
- Mostrar SOLO lo referente a los permisos que tiene.
- Enfocado a entregas: pendientes, entregadas, rendimiento, y lista de proximas entregas.

4) Otros roles (por ejemplo Auxiliar)
- Mostrar un dashboard generico con "Mis accesos" y atajos, basado en `allowedViews`.

## Reglas
- No mostrar informacion de vistas no permitidas para el rol.
- Todos los modulos deben estar condicionados por `canAccessView`.
- Si un usuario no tiene permiso para una vista, no debe ver atajo/modulo relacionado.
- UI responsive (movil/desktop) y estados vacios claros.
- Mantener estilo visual del proyecto (cards, badges, botones, tipografia) y no introducir una libreria de UI nueva.

## Datos / Queries (InsForge)
Usar el cliente existente (`getInsforge()`) y `useRealtimeData` para refresco realtime.

### Vendedor
Si `canAccessView("/dashboard/ventas")`:
- Query: `ventas` filtrando por `vendedor_id = user.id`.
- Mostrar KPIs:
  - Ventas hoy (count + total)
  - Ventas este mes (count + total)
  - Ventas recientes (top 5-10)

Si `canAccessView("/dashboard/clientes")`:
- Query: `clientes` filtrando por `vendedor_id = user.id`.
- Mostrar KPI: clientes asignados.

### Distribuidor
Si `canAccessView("/dashboard/entregas")`:
- Query: `entregas` filtrando por `distribuidor_id = user.id`.
- KPIs:
  - Pendientes
  - Entregadas hoy
  - Entregadas este mes
  - Totales entregadas/canceladas
- Listas:
  - Proximas entregas pendientes (ordenadas por fecha_creacion asc)
  - Entregas recientes (ordenadas por fecha_creacion desc)

### Administrador
- Puede usar el dashboard actual del proyecto (ventas/compras/gastos/inventario/entregas/clientes) con graficas.

## Contenido UI obligatorio
Para TODOS los roles:
- Seccion "Mis accesos": mostrar tarjetas/atajos generados desde `allowedViews` y el catalogo de rutas:
  - /dashboard/ventas, /dashboard/facturacion, /dashboard/entregas, /dashboard/compras, /dashboard/gastos, /dashboard/inventario, /dashboard/clientes, /dashboard/proveedores-categorias, /dashboard/reportes, /dashboard/usuarios, /dashboard/configuracion

Para Vendedor:
- Accion principal si tiene permiso: boton "Nueva venta" (link a /dashboard/ventas).
- Accion secundaria si tiene permiso: boton "Clientes".

Para Distribuidor:
- Accion principal si tiene permiso: boton "Ver entregas" (link a /dashboard/entregas).

## Arquitectura / Archivos
Implementar como componentes separados (para mantener limpio `/dashboard/page.tsx`):
- `app/dashboard/page.tsx`: decide cual dashboard renderizar segun `user.rol`.
- `app/dashboard/admin-dashboard.tsx`
- `app/dashboard/vendor-dashboard.tsx`
- `app/dashboard/distributor-dashboard.tsx`
- `app/dashboard/generic-dashboard.tsx`

## UX
- Estados loading: skeleton/spinner con copy claro.
- Estados vacios: mensajes utiles (ej: "Aun no tienes ventas registradas").
- No romper navegacion: el dashboard siempre debe renderizar algo aunque el rol tenga pocos permisos.

## Entregable
Genera el codigo TypeScript/React y Tailwind para ese dashboard por rol. Debe compilar y no introducir dependencias nuevas.

## Criterios de aceptacion
- Al entrar a `/dashboard`, el contenido cambia segun rol.
- Vendedor y Distribuidor no ven KPIs/modulos de admin.
- Todo modulo/atajo respeta `canAccessView` y `allowedViews`.
- Realtime: cuando se inserta/actualiza una venta/cliente/entrega, los KPIs/listas del dashboard se actualizan.
