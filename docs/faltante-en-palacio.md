# Faltante en PalacioAseo

Comparación del sistema original (`SISTEMA-FACTURACION`, proyecto InsForge `oss-project`) contra
`SISTEMA-FACTURACION-PALACIOASEO` (proyecto InsForge `PalacioAseoProduccion`).

**Fecha del análisis:** 2026-08-26

Resumen: la BD de PalacioAseo se creó antes de las migraciones de junio-julio del original y el
front es una versión anterior. Lo ya igualado está marcado al final.

---

## 1. Módulo Liquidaciones (falta por completo)

- UI: `app/dashboard/liquidaciones/page.tsx` (~2.157 líneas) + `loading.tsx`
- Ítem "Liquidaciones" en el sidebar (`components/app-sidebar.tsx`) para rol Administrador
- Export PDF: `lib/factura-pdf.ts` (jsPDF, reutiliza `lib/factura-config.ts`)
- Export Excel (xlsx)
- Utiliza `lib/insforge.ts -> selectAll()` (helper que Palacio no exporta)

## 2. Base de datos — objetos que no existen en Palacio

| Objeto | Original | Palacio |
|---|---|---|
| tabla `liquidaciones_gastos` | ✓ | ✗ |
| función `upsert_liquidaciones_gastos` | ✓ | ✗ |
| columna `productos.porcentaje_comision` | ✓ | ✗ |
| columna `productos.precio_venta_opcion4` | ✓ | ✗ |
| columna `devoluciones.entrega_id` | ✓ | ✗ |
| columna `entregas.total_devuelto` | ✓ | ✗ |
| función `decrementar_stock` (fix race condition facturas) | ✓ | ✗ |
| función `current_usuario_id` | ✓ | ✗ |
| RLS "tightened" + fix race-condition (jun 17–20) | ✓ | ✗ |

Migraciones de referencia (proyecto original):

- `20260617201114_fix-advisor-issues.sql`
- `20260617201550_tighten-rls-policies.sql`
- `20260617201906_resolve-remaining-warnings.sql`
- `20260617202533_fix-is-admin-role.sql`
- `20260620162524_fix-facturas-race-condition.sql`
- `20260623181731_create-liquidaciones-gastos.sql`
- `20260623183727_upsert-liquidaciones-gastos-rpc.sql`
- `20260626031747_add-porcentaje-comision.sql`
- `20260626204211_add-descuento-vendedor-efectivo.sql`
- `20260707171719_contador-atomico-consecutivos.sql`
- `20260707172818_contador-atomico-consecutivos.sql`
- `20260707173304_crear-contador-atomico.sql`

> Nota: el repo de PalacioAseo no tiene carpeta `migrations/` — la BD evolucionó sin versionar.

## 3. UI — funciones divergidas (versión vieja en Palacio)

- **Paginación** (`components/ui/pagination-controls.tsx`): el original la usa en
  `devoluciones`, `cargue` y `entregas`; Palacio no la tiene.
- **Permisos CRUD por acción**: el original tiene `can(viewKey, action)` en
  `contexts/auth-context.tsx` (`hasCrudPermission`, `rawAllowedViews`) y gestión
  crear/leer/editar/eliminar por vista en `usuarios/roles-permissions-manager` (23.6KB vs 18.0KB);
  Palacio solo tiene permisos por vista (`canAccessView`, `allowedViews`).
- Páginas significativamente más viejas en Palacio (tamaños original vs Palacio):

| Página | Original | Palacio |
|---|---|---|
| `app/dashboard/reportes/page.tsx` | 240 KB | 183 KB |
| `app/dashboard/ventas/page.tsx` | 89 KB | 64 KB |
| `app/dashboard/facturacion/page.tsx` | 181 KB | 171 KB |
| `app/dashboard/configuracion/page.tsx` | 114 KB | 99 KB |
| `app/dashboard/inventario/page.tsx` | 114 KB | 108 KB |
| `app/dashboard/entregas/page.tsx` | 109 KB | 80 KB |
| `app/dashboard/proveedores-categorias/page.tsx` | 84 KB | 82 KB |
| `app/dashboard/clientes/page.tsx` | 39 KB | 37 KB |
| `app/dashboard/compras/page.tsx` | 53 KB | 53 KB |
| `app/dashboard/usuarios/page.tsx` | 82 KB | 81 KB |
| `app/dashboard/gastos/page.tsx` | 82 KB | 82 KB |
| `app/dashboard/cargue/page.tsx` | 28 KB | 27 KB |

- `lib/insforge.ts`: original exporta `selectAll` — Palacio no.
- `lib/app-views.ts`: 3.5KB vs 1.6KB (menos vistas/acciones en Palacio).
- `contexts/auth-context.tsx`: 17.5KB vs 14.3KB (sin permisos por acción).

## 4. En facturas / devoluciones (ya igual o casi)

- `facturas.abono`, `condicion_pago`, `metodo_pago`, `estado`, `tipo`, `vr_devolucion`,
  `nota_credito_aplicada`, `fecha_nota_credito`, `total_devuelto` → **existen en ambos**.
- `devoluciones`: consecutivo, nota de crédito (`consecutivo_nota_credito`, `fecha_nota_credito`)
  → **existen en ambos**; falta `entrega_id` en Palacio.
- `configuracion` idéntica en columnas (incluida `factura_config`).

## 5. Ya igualado hoy (2026-08-26)

- Licencia del servidor: tabla `licencia_servidor`, RLS, realtime, `is_admin()`/`is_super_user()`,
  API routes `/api/licencia/{get,update}`, panel `admin-licencia`, modal de bloqueo,
  sidebar y guards. (Migración aplicada directo a la BD, sin archivo en repo.)
- PDF de factura vía jsPDF directo en `facturacion/page.tsx` (sin `lib/factura-pdf.ts`).
- Realtime, storage, notificaciones, generador de consecutivos, super user (1003380205),
  función edge `usuarios-admin` (redeployada: CORS fix Deno Classic sunset).

## 6. Notas operativas

- El proyecto original también tiene sus funciones edge muertas (Deno Deploy Classic sunset)
  → su creación de usuarios está rota hasta re-deploy. NO tocado (por indicación).
- PalacioAseo usa SDK `@insforge/sdk` 1.2.4 (original: 1.4.0).
- Keys: en Palacio la admin `ik_*` está en `API_KEY` (en el original está en `ANON_KEY`).
- La función `usuarios-admin` de Palacio quedó redeployada en `avke72fz.function2.insforge.app`
  y el SDK apunta a funciones vía proxy (`functionsUrl: ${baseUrl}/functions`).
