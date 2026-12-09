# Auditoría y Plan de Migración — Sistema de Facturación

**Proyecto:** `SISTEMA DE FACTURACION + BACKEND`
**Fecha:** 2026-12-07
**Alcance:** Fase 1 — auditoría técnica (sin modificar código de la aplicación).
**Metodología:** lectura del repositorio, inventario de dependencias de InsForge y consulta de solo lectura al PostgreSQL real (`DATABASE_URL` del `.env`) para obtener el esquema y los volúmenes exactos.

> **Regla respetada:** no se modificó ni eliminó código de la app. Este documento y `docs/propuesta-esquema-mysql.sql` son los únicos artefactos nuevos.

---

## 0. Resumen ejecutivo

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui + Radix. Prácticamente todo el código es cliente (`"use client"`).
- **Backend actual:** InsForge (Postgres + PostgREST, Auth, Storage, Realtime, Edge Functions). **No hay backend propio**; el navegador habla directo con InsForge usando la `anon key`.
- **Base de datos real:** PostgreSQL con **16 tablas**, **sin claves foráneas** (salvo una), relaciones por `text` con UUIDs. **19 migraciones** en el repo, pero el esquema base se creó fuera de ellas.
- **Datos reales:** 5.531 ventas, 5.460 facturas, 5.146 entregas, 1.983 devoluciones, 4.217 clientes, 1.039 productos, 15.484 notificaciones, 11 usuarios (`auth.users`: 14).
- **Dependencias a reemplazar:** 32 archivos usan el SDK/InsForge. Servicios: **DB (PostgREST), Auth, Storage (4 buckets), Realtime, 3 RPC y 1 Edge Function**.
- **Hallazgo crítico:** la lógica financiera e inventario se ejecuta **en el cliente** con varias escrituras secuenciales **sin transacción**. Esto ya genera riesgo de datos parciales; Laravel debe encapsular todo en transacciones y servicios.
- **Hallazgo crítico:** los consecutivos de **entregas y devoluciones** se calculan en el cliente (`getNextConsecutivo` carga toda la tabla y saca el máximo). Hay carrera. Facturas sí usa una secuencia de BD.
- **Auth:** los 13 hashes existentes son **bcrypt `$2b$10$`**, compatibles con `password_verify`/Laravel, por lo que la migración de contraseñas es viable sin resetear a todos.
- **RLS actual:** políticas muy permisivas (`authenticated → true`). No sirven como autorización real; hay que reconstruirla en Laravel (Sanctum + Spatie + Policies).
- **Módulos con 0 filas:** `compras` (0) y `proveedores` (0); `gastos` (4) y `liquidaciones_gastos` (1) casi sin uso. **No asumir que están terminados.**
- **Super usuario del SaaS:** identificación `1003380205` (Ing Jhon Gonzalez Soporte / `jhonkama300@gmail.com`), hardcodeado en TypeScript y en políticas SQL, y también por email en un endpoint. Debe centralizarse en configuración.

---

## 1. Arquitectura actual

### 1.1 Stack del frontend

| Componente | Versión |
|---|---|
| Next.js | 16.0.10 (App Router) |
| React / React DOM | 19.2.0 |
| TypeScript | 5.9.3 |
| Tailwind CSS | 4.3.0 (`@tailwindcss/postcss`) |
| UI | shadcn/ui + Radix UI |
| Formularios | react-hook-form + zod + @hookform/resolvers |
| Gráficas | Recharts 2.15.4 |
| PDF | jsPDF 4 + jspdf-autotable + `html2pdf.js` (CDN) |
| Excel | xlsx 0.18.5 |
| Backend SDK | `@insforge/sdk` 1.5.2 |
| DB directa (server) | `pg` 8.23.1 |
| Gestor de paquetes | pnpm (`pnpm-lock.yaml`, `pnpm-workspace.yaml`) |

### 1.2 Servicios de InsForge en uso

| Servicio | Uso | Dónde |
|---|---|---|
| **Database (PostgREST)** | CRUD de 15 tablas + consultas con filtros, orden, paginación | 32 archivos |
| **Auth** | Login email+contraseña, sesión JWT (access+refresh), `getCurrentUser` | `lib/insforge.ts`, `contexts/auth-context.tsx`, `app/page.tsx`, función `usuarios-admin` |
| **Storage** | 4 buckets: `empresa-assets`, `inventario-fotos`, `usuarios-fotos`, `comprobantes-pago` | `lib/insforge.ts`, inventario, usuarios, gastos, configuración |
| **Realtime** | Canales por tabla (`ventas:*`, `UPDATE_roles`, …) y canal dedicado `licencia_servidor` | `contexts/realtime-provider.tsx`, `hooks/use-realtime-data.ts`, `contexts/auth-context.tsx`, `lib/notifications.ts` |
| **RPC** | `next_factura_no()`, `decrementar_stock(uuid,int)`, `upsert_liquidaciones_gastos(...)` | ventas, liquidaciones |
| **Edge Function** | `usuarios-admin` (crear/eliminar usuario, set password) | `insforge/functions/usuarios-admin/index.ts` |
| **CLI / proyecto** | `.insforge/project.json` | infraestructura |

### 1.3 Flujo de datos

```
Navegador (React Client Components)
   │
   ├─ getInsforge().database.from(...)  ──► PostgREST (InsForge)  ──► PostgreSQL
   ├─ getInsforge().auth.*              ──► Auth (JWT)
   ├─ getInsforge().storage.from(...)   ──► Storage (4 buckets)
   ├─ getInsforge().realtime.*          ──► Realtime (WS)
   └─ fetch('/api/...')                 ──► Next.js Route Handlers
                                             ├─ /api/licencia/*  ──► InsForge admin API
                                             ├─ /api/storage     ──► proxy de archivos
                                             ├─ /api/backup/auth-users ──► pg directo a auth.users
                                             ├─ /api/admin/set-password ──► InsForge Auth admin
                                             └─ /api/migrate/notificaciones (utilidad)
```

No hay sesión en servidor propia: el JWT de InsForge vive en `localStorage` (`insforge_session`) y también en la cookie del SDK. La UI se restaura desde `localStorage.currentUser` y luego se refresca el token.

### 1.4 Estructura de carpetas relevante

```
app/
  page.tsx                     Login + selector (identificación + contraseña)
  layout.tsx                   Providers globales
  api/                         Route Handlers internos (6)
  dashboard/
    page.tsx                   Enruta dashboard por rol
    admin-dashboard.tsx        KPIs admin
    vendor-dashboard.tsx       KPIs vendedor
    distributor-dashboard.tsx  KPIs distribuidor
    ventas/                    Punto de venta (crea venta+factura+entrega)
    facturacion/               Facturas: editar, anular, abonos, NC, devoluciones
    inventario/                Productos + categorías + fotos
    compras/                   Compras + gasto automático + aprobar/recibir
    clientes/                  Clientes
    proveedores-categorias/    Proveedores + categorías
    entregas/                  Entregas y devoluciones
    devoluciones/              Consulta de devoluciones
    gastos/                    Gastos/deudas + abonos + comprobantes
    liquidaciones/             Comisiones, utilidad, gastos por vendedor
    reportes/                  Reportes y exportaciones
    usuarios/                  Usuarios + roles/permisos
    cargue/                    Consolidado de facturas por vendedor (solo lectura)
    configuracion/             Empresa, import/export, backup, borrado de tablas
    admin-licencia/            Licencia del servidor (solo super user)
contexts/
  auth-context.tsx             Autenticación, permisos de vista, idle timeout
  realtime-provider.tsx        Gestión de canales realtime
  company-config-context.tsx   Configuración de empresa
  payment-enforcement-context.tsx  Licencia + bloqueo
hooks/
  use-realtime-data.ts         Carga + refresco por eventos de tabla
lib/
  insforge.ts                  Cliente, sesión, storage, selectAll, consecutivos
  notifications.ts             Notificaciones + broadcast
  backup.ts                    Backup ZIP completo
  factura-pdf.ts               Generación de PDF de factura
  reportes/useReporteData.ts   Consultas de reportes
  app-views.ts                 Catálogo de vistas y permisos CRUD
insforge/functions/usuarios-admin/  Edge function Deno
migrations/                    19 migraciones SQL (RLS, funciones, tablas nuevas)
```

### 1.5 Providers globales

Orden en `app/layout.tsx`: `ThemeProvider → RealtimeProvider → AuthProvider → CompanyConfigProvider → PaymentEnforcementProvider`.

- **RealtimeProvider:** una sola conexión WS; suscripciones con conteo de referencias.
- **AuthProvider:** login por identificación, permisos de vista desde `roles.allowed_views`, sincronización de usuario/rol por realtime, auto-logout por inactividad (1440 min por defecto).
- **CompanyConfigProvider:** lee `configuracion` (singleton) con realtime.
- **PaymentEnforcementProvider:** lee `licencia_servidor` vía `/api/licencia/get`; actualiza vía `/api/licencia/update`.

### 1.6 Route Handlers internos de Next.js

| Ruta | Método | Función | Dependencia |
|---|---|---|---|
| `/api/licencia/get` | GET | Lee fila singleton de `licencia_servidor` con API key admin | InsForge REST |
| `/api/licencia/update` | PATCH | Actualiza licencia; valida super user por **email hardcodeado** | InsForge Auth + REST |
| `/api/admin/set-password` | POST | Cambia contraseña por `authUserId` | InsForge Auth admin |
| `/api/backup/auth-users` | GET | Exporta `auth.users` (incluye hashes) | `pg` directo |
| `/api/storage` | GET | Proxy de imágenes (el `<img>` no envía auth) | InsForge Storage |
| `/api/migrate/notificaciones` | POST | Utilidad para crear tabla `notificaciones` | InsForge REST |

### 1.7 Edge Function `usuarios-admin`

- Verifica JWT del solicitante y que sea `rol = Administrador` y `estado = Activo`.
- Acciones: `create` (crea en Auth admin + inserta en `usuarios`), `delete` (borra fila y usuario de Auth), `set_password` (solo legacy sin `auth_user_id`; el reset normal es por email).
- Crea usuarios sin verificación de email (`skipEmailVerification`) y busca duplicados por email.
- Usa `API_KEY` (`ik_...`) para saltar RLS.

---

## 2. Dependencias de InsForge (inventario para reemplazo)

### 2.1 Variables de entorno actuales (`.env`)

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_INSFORGE_URL` | Base de InsForge (cliente y server) |
| `NEXT_PUBLIC_INSFORGE_ANON_KEY` | Clave pública del cliente |
| `INSFORGE_BASE_URL` | Edge function |
| `ANON_KEY` | Edge function / fallback admin |
| `API_KEY` | API key admin (`ik_...`) usada por RPCs/edge |
| `DATABASE_URL` | Conexión directa Postgres (backup) |

> **Acción de seguridad:** rotar todas estas claves al finalizar la migración y no versionarlas. El `.env` actual **no** debe copiarse a producción Laravel.

### 2.2 Puntos de acoplamiento y su reemplazo

| Dependencia actual | Archivos | Reemplazo Laravel |
|---|---|---|
| `createClient` / `getInsforge()` | `lib/insforge.ts` + 31 consumidores | Cliente HTTP TS centralizado (`fetch` a `/api/v1`) |
| `database.from(t).select/insert/update/delete` | 15 tablas | Endpoints REST + `ApiResource` |
| `selectAll()` con paginación 1000 | 8 páginas + backup | Endpoints paginados o endpoints de consolidado/export |
| `auth.signInWithPassword`, `refreshSession`, `signOut`, `getCurrentUser` | auth-context, app/page, api routes | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` (Sanctum) |
| `storage.upload/remove/list/download/getPublicUrl` | insforge.ts, inventario, usuarios, gastos, config, backup | `POST /storage/{bucket}` + `GET /files/...` (disco/S3) |
| `realtime.connect/subscribe/on/publish` | realtime-provider, use-realtime-data, auth-context, notifications | Laravel Reverb + Laravel Echo (eventos `*Changed`) |
| RPC `next_factura_no` | ventas | `ConsecutivoService` transaccional |
| RPC `decrementar_stock` | ventas | `InventarioService` con bloqueo |
| RPC `upsert_liquidaciones_gastos` | liquidaciones | `LiquidacionGastoService` (upsert) |
| Edge `usuarios-admin` | usuarios | `UsuarioController` + `AuthController` |
| `/api/licencia/*` | payment-enforcement | `LicenciaController` |
| `/api/storage` | getImageDisplayUrl | URLs firmadas/públicas del backend |
| `/api/backup/auth-users` | backup | Export de `usuarios` (con hashes) vía comando |
| `.insforge/project.json`, migration RLS/functions | infraestructura | Migraciones Laravel + seeders |

### 2.3 Archivos con dependencia de InsForge (32)

```
app/api/backup/auth-users/route.ts
app/dashboard/cargue/page.tsx
app/dashboard/clientes/page.tsx
app/dashboard/compras/page.tsx
app/dashboard/configuracion/page.tsx
app/dashboard/entregas/page.tsx
app/dashboard/facturacion/page.tsx
app/dashboard/gastos/page.tsx
app/dashboard/inventario/page.tsx
app/dashboard/liquidaciones/page.tsx
app/dashboard/proveedores-categorias/page.tsx
app/dashboard/reportes/page.tsx
app/dashboard/usuarios/page.tsx
app/dashboard/usuarios/roles-permissions-manager.tsx
app/dashboard/ventas/page.tsx
app/dashboard/admin-dashboard.tsx
app/dashboard/distributor-dashboard.tsx
app/dashboard/vendor-dashboard.tsx
app/page.tsx
components/authed-image.tsx
components/topbar.tsx
contexts/auth-context.tsx
contexts/company-config-context.tsx
contexts/payment-enforcement-context.tsx
contexts/realtime-provider.tsx
hooks/use-realtime-data.ts
insforge/functions/usuarios-admin/index.ts
lib/reportes/useReporteData.ts
lib/backup.ts
lib/factura-pdf.ts
lib/insforge.ts
lib/notifications.ts
```

> `lib/factura-pdf.ts` aparece por usar `db`/helpers; el PDF en sí es jsPDF y no depende del backend más allá de leer `devoluciones`.

---

## 3. Módulos y funcionalidades (lo que existe realmente)

### 3.1 Dashboard

- `app/dashboard/page.tsx` renderiza según `rol`: Administrador → `admin-dashboard`, Vendedor → `vendor-dashboard`, Distribuidor → `distributor-dashboard`, resto → `generic-dashboard`.
- Admin: KPIs (ventas del mes, compras, inventario, entregas pendientes), top productos, ventas por vendedor, stock bajo, valor de inventario.
- Vendedor/Distribuidor: ventas/entregas propias.
- Lecturas: `facturas`, `compras`, `productos`, `entregas`, `ventas`, `clientes`.

### 3.2 Ventas (punto de venta)

- Selección de cliente (búsqueda server-side), vendedor, distribuidor opcional, productos con precios/descuentos, condición y método de pago, `noAfectaInventario`.
- Al confirmar (una transacción lógica que hoy son 4+ llamadas):
  1. `rpc next_factura_no()` → `FAC-######`.
  2. `INSERT ventas` (items JSON, totales, vendedor, método/condición).
  3. `INSERT facturas` (productos JSON, vr_factura, subtotal, descuentos, IVA=0, estado `Pendiente`, tipo `venta`).
  4. Por cada producto (si afecta inventario): `rpc decrementar_stock` (rechaza si no alcanza).
  5. Si hay distribuidor: `INSERT entregas` (`ENT-###`, productos, estado `Pendiente`).
  6. Notificaciones + broadcast realtime.
- Si algo falla intenta borrar la venta (rollback manual).
- Consecutivo de entrega: `getNextConsecutivo` (cliente, no atómico).

### 3.3 Facturación

- Lista/paginación/filtros, vista previa PDF, descarga.
- **Editar factura:** recalcula productos/totales; ajusta stock por diferencia (devuelve o descuenta) producto por producto; actualiza entrega asociada.
- **Anular:** restaura stock si aplica, marca `anulada`, `motivo_anulacion`, `fecha_anulacion`, `anulada_por`; cancela entregas de la venta.
- **Asignar distribuidor:** crea entrega (`ENT-###`).
- **Devolución:** crea o **acumula** devolución por factura, restaura stock, actualiza `facturas.devolucion_estado/vr_devolucion/total_devuelto/devolucion_id`.
- **Nota crédito:** PDF que consolida devoluciones; marca `nota_credito_aplicada` y `fecha_nota_credito`.
- **Abono:** se edita en Liquidaciones (`facturas.abono`).

### 3.4 Inventario

- CRUD productos y categorías; subida/borrado de imagen (`inventario-fotos`).
- Campos: código, código de barras, nombre, descripción, categoría, proveedor, stock, stock mínimo, precios (compra, venta, opciones 1–4), `% comisión`.
- `stock_bajo`/`stock_medio` globales en configuración.
- Eliminar producto borra archivo de storage.

### 3.5 Compras

- Crear compra (items JSON, subtotal/IVA/total) con `numero_compra = COM-<timestamp>`.
- Crea **gasto/deuda automático** (`gastos.es_compra = true`, `compra_id`).
- Actualiza `proveedores.pedidos` y `deuda`.
- Flujo de estados: `Pendiente → Aprobada → Recibida`; `Rechazada` (borra gasto y revierte contadores).
- Al recibir: incrementa stock por producto.
- Hoy hay **0 compras** y **0 proveedores**.

### 3.6 Clientes

- CRUD, búsqueda server-side, asignación de vendedor, estado `activo/inactivo`.
- Import/export Excel masivo.

### 3.7 Proveedores y Categorías

- CRUD; proveedor con `deuda`, `pedidos`, categoría, estado.
- 0 proveedores; 7 categorías.

### 3.8 Entregas

- Estados: `Pendiente`, `Entregada`, `Devuelta`, `Cancelada`, `Anulada`.
- Marcar entregada (fecha/hora), reasignar distribuidor, editar descripción, anular con motivo.
- Crear devolución desde entrega (parcial o total): inserta devolución, restaura stock, actualiza cantidades devueltas por producto, `total_devuelto` y estado (`Devuelta` si total), recalcula devolución de la factura.

### 3.9 Devoluciones

- Consulta y exportación.
- Consecutivo `DEV-###` generado en cliente (no atómico).
- Productos con `cantidadOriginal`, `cantidadDevuelta`, `precioUnitario`, `subtotal`, `motivo`.
- Solo hay estado `Aprobada` en datos reales.

### 3.10 Notas crédito

- No hay tabla propia: se representa con `facturas.nota_credito_aplicada`, `fecha_nota_credito` y el PDF que consolida devoluciones.

### 3.11 Gastos / Deudas

- CRUD gastos; categoría, proveedor, valor, comprobante, estado `Pendiente/Parcial/Pagado`.
- `historial_pagos` (JSON) y `comprobantes_pago` (JSON).
- Abonos: subida de comprobante a `comprobantes-pago`, recálculo de saldo/estado, rebaja `proveedores.deuda`; si la compra queda pagada, la marca `Recibida`.

### 3.12 Liquidaciones

- Calcula comisiones por producto usando `productos.porcentaje_comision` y costo (`precio_compra`).
- `comision = totalVenta * pct/100`; `utilidad = totalVenta - totalCosto - comision`.
- Ajuste proporcional si la suma de líneas ≠ `vr_factura`.
- Descuentos por vendedor (`descuento_salud`, `descuento_vendedor`, `efectivo_recibido`, `gastos_viaje`) en `liquidaciones_gastos` (unique vendedor+fecha, aquí fecha `general`).
- Edita `facturas.abono` con debounce.
- Exporta PDF/XLSX.

### 3.13 Reportes

- Ventas del mes, compras del mes, inventario total, entregas pendientes, top productos, ventas por vendedor, stock bajo, valor de inventario.
- **Todo se calcula en el cliente** trayendo tablas completas (`selectAll`). Debe pasar a agregaciones SQL.

### 3.14 Usuarios y roles

- CRUD usuarios (con Auth), roles con `allowed_views` (JSON) que incluye sufijos CRUD: `/dashboard/ventas:create`, etc.
- Roles reales: `Administrador`, `Vendedor`, `Distribuidor`, `Auxiliar Administrativo`, `ZZROLE` (vacío).
- El super user no aparece en listas; bypassa permisos.
- Fotos en `usuarios-fotos`.

### 3.15 Cargue

- **Solo lectura:** consolida facturas por vendedor y producto; exporta Excel/PDF. No escribe.

### 3.16 Configuración

- Datos de empresa (singleton), logo/login media en `empresa-assets`, parámetros de stock.
- `factura_config` (JSON): colores, textos legales, visibilidad de campos.
- Import/export Excel de `clientes`, `productos`, `proveedores`, `categorias`.
- Backup completo ZIP: 16 tablas + `auth.users` + 4 buckets.
- Borrado masivo por tabla (peligroso; hoy lo permite).
- `usuario.email` y `password` no editables directamente; reset por email.

### 3.17 Licenciamiento

- `licencia_servidor` (singleton): `estado` (`activo/bloqueado`), motivo, mensaje, vencimiento, contactos y cuentas de pago, valor mensual, referencia.
- Solo el super user puede modificar (por identificación en auth-context e `is_super_user()`; por email hardcodeado en `/api/licencia/update`).
- Realtime: canal `licencia_servidor` con trigger en BD.

---

## 4. Estructura actual de la base de datos

### 4.1 Convenciones observadas

- PK `id UUID` con `gen_random_uuid()`.
- Relaciones **por `text` con UUID**, **sin FK** (salvo `licencia_servidor.updated_by`).
- `created_at`/`updated_at` `timestamptz` (frecuentemente seteados por la app, no por trigger).
- Montos `numeric` (varias columnas sin precisión → equivalen a `numeric` de alta precisión).
- Campos "array de objetos" en `jsonb`.
- Estados como `text` libre (sin CHECK, salvo `notificaciones.tipo`).
- Unicidad: `facturas.no_factura`, `ventas.no_venta`, `entregas.consecutivo`, `devoluciones.consecutivo`, `compras.numero_compra`, `productos.codigo`, `productos.codigo_barras` (parcial), `usuarios.identificacion`, `usuarios.auth_user_id`, `roles.name`, `liquidaciones_gastos(vendedor,fecha)`.

### 4.2 Tablas y volúmenes (lectura real)

| Tabla | Filas | Propósito |
|---|---:|---|
| `usuarios` | 11 | Perfil de usuario ligado a `auth.users` por `auth_user_id` |
| `roles` | 5 | Roles + `allowed_views` (JSON con sufijos CRUD) |
| `clientes` | 4.217 | Clientes, vendedor asignado, estado |
| `productos` | 1.039 | Inventario, precios, comisión, imagen |
| `categorias` | 7 | Categorías de productos/proveedores |
| `proveedores` | 0 | Proveedores, deuda, pedidos |
| `ventas` | 5.531 | Cabecera de venta + items JSON |
| `facturas` | 5.460 | Factura + productos JSON + estado/anulación/devolución/abono |
| `entregas` | 5.146 | Entregas + productos JSON + distribuidor + devolución |
| `devoluciones` | 1.983 | Devoluciones + productos JSON |
| `compras` | 0 | Compras + items JSON |
| `gastos` | 4 | Gastos/deudas + historial y comprobantes JSON |
| `liquidaciones_gastos` | 1 | Ajustes por vendedor/fecha |
| `configuracion` | 1 | Datos de empresa + `factura_config` |
| `licencia_servidor` | 1 | Singleton de licencia |
| `notificaciones` | 15.484 | Notificaciones por usuario |

### 4.3 Definición de columnas (esquema real)

#### `usuarios`
`id uuid PK`, `identificacion text NOT NULL` (unique), `nombre text NOT NULL`, `email text`, `telefono text`, `rol text NOT NULL DEFAULT 'Vendedor'`, `estado text NOT NULL DEFAULT 'Activo'`, `ultimo_acceso text`, `foto text`, `created_at timestamptz`, `updated_at timestamptz`, `auth_user_id uuid` (unique).
Índices: `idx_usuarios_estado`, `idx_usuarios_identificacion`, `usuarios_auth_user_id_unique`.

#### `roles`
`id uuid PK`, `name text NOT NULL` (unique), `description text`, `allowed_views jsonb NOT NULL`, `created_at`, `updated_at`.

#### `clientes`
`id uuid PK`, `codigo text`, `poblacion text`, `nombre text NOT NULL`, `negocio text`, `direccion text`, `telefono text`, `nit text`, `vendedor text`, `vendedor_id text`, `estado text NOT NULL DEFAULT 'activo'`, `created_at`, `updated_at`, `created_by text`, `updated_by text`.
Índices: `idx_clientes_estado`, `idx_clientes_nit`, `idx_clientes_vendedor_id`.

#### `productos`
`id uuid PK`, `codigo text` (unique), `nombre text NOT NULL`, `descripcion text`, `categoria_id text`, `categoria text`, `proveedor_id text`, `proveedor text`, `stock int NOT NULL DEFAULT 0`, `precio_compra numeric(12,2) NOT NULL DEFAULT 0`, `precio_venta numeric(12,2) NOT NULL DEFAULT 0`, `precio_unitario numeric(12,2)`, `stock_minimo int NOT NULL DEFAULT 0`, `stock_medio int`, `created_at`, `updated_at`, `imagen text`, `codigo_barras text` (unique parcial), `precio_venta_opcion1..3 numeric`, `precio_venta_opcion4 double precision`, `porcentaje_comision numeric(5,2) DEFAULT 0`.
Índices: `idx_productos_categoria_id`, `idx_productos_codigo`, `productos_codigo_barras_unique`.

#### `categorias`
`id uuid PK`, `nombre text NOT NULL`, `descripcion text`, `created_at`, `updated_at`, `color text DEFAULT 'blue'`, `updated_by text`.

#### `proveedores`
`id uuid PK`, `nombre text NOT NULL`, `empresa text`, `nit text`, `telefono text`, `email text`, `direccion text`, `contacto text`, `created_at`, `updated_at`, `codigo text`, `categoria_id text`, `categoria text`, `estado text DEFAULT 'activo'`, `updated_by text`, `deuda numeric DEFAULT 0`, `pedidos int DEFAULT 0`.

#### `ventas`
`id uuid PK`, `no_venta text` (unique), `cliente_id text`, `cliente_nombre text`, `poblacion text`, `items jsonb NOT NULL DEFAULT '[]'`, `total numeric(12,2) NOT NULL DEFAULT 0`, `fecha timestamptz`, `vendedor text`, `vendedor_id text`, `estado text NOT NULL DEFAULT 'activo'`, `created_at`, `no_factura text`, `vendedor_nombre text`, `no_afecta_inventario bool DEFAULT false`, `subtotal numeric DEFAULT 0`, `descuento_total numeric DEFAULT 0`, `descuento_global numeric DEFAULT 0`, `condicion_pago text DEFAULT 'Contado'`, `metodo_pago text DEFAULT 'Efectivo'`.
Índices: `idx_ventas_cliente_id`, `idx_ventas_fecha`, `idx_ventas_vendedor_id`.

#### `facturas`
`id uuid PK`, `venta_id text`, `no_factura text` (unique), `fecha timestamptz`, `nombre_cliente text`, `razon_social text`, `poblacion text`, `direccion text`, `telefono text`, `vr_factura numeric(12,2)`, `total numeric(12,2)`, `vendedor text`, `no_afecta_inventario bool DEFAULT false`, `anulada bool DEFAULT false`, `motivo_anulacion text`, `fecha_anulacion timestamptz`, `anulada_por text`, `cliente_id text`, `distribuidor_id text`, `productos jsonb NOT NULL DEFAULT '[]'`, `descuento_global numeric(12,2) DEFAULT 0`, `subtotal numeric(12,2) DEFAULT 0`, `descuento_total numeric(12,2) DEFAULT 0`, `iva numeric(12,2) DEFAULT 0`, `iva_aplicable bool DEFAULT false`, `created_at`, `nit text`, `estado text DEFAULT 'Pendiente'`, `vr_devolucion numeric DEFAULT 0`, `abono numeric DEFAULT 0`, `tipo text DEFAULT 'venta'`, `updated_at`, `devolucion_estado text DEFAULT 'Ninguna'`, `devolucion_id text`, `nota_credito_aplicada bool DEFAULT false`, `fecha_nota_credito timestamptz`, `total_devuelto numeric DEFAULT 0`, `condicion_pago text DEFAULT 'Contado'`, `metodo_pago text DEFAULT 'Efectivo'`.
Índices: `idx_facturas_anulada`, `idx_facturas_cliente_id`, `idx_facturas_fecha`, `idx_facturas_venta_id`.

#### `entregas`
`id uuid PK`, `consecutivo text` (unique), `venta_id text`, `cliente_id text`, `cliente_nombre text`, `cliente_poblacion text`, `cliente_direccion text`, `cliente_telefono text`, `cliente_negocio text`, `productos jsonb NOT NULL DEFAULT '[]'`, `total numeric(12,2) NOT NULL DEFAULT 0`, `estado text NOT NULL DEFAULT 'Pendiente'`, `fecha_creacion timestamptz`, `fecha_entrega timestamptz`, `hora_entrega text`, `fecha_cancelacion timestamptz`, `distribuidor_id text`, `distribuidor_nombre text`, `descripcion text`, `motivo_cancelacion text`, `no_factura text`, `updated_at`, `total_devuelto numeric DEFAULT 0`.
Índices: `idx_entregas_cliente_id`, `idx_entregas_distribuidor_id`, `idx_entregas_estado`.

#### `devoluciones`
`id uuid PK`, `consecutivo text` (unique), `factura_id text NOT NULL`, `no_factura text NOT NULL`, `cliente_id text NOT NULL DEFAULT ''`, `cliente_nombre text NOT NULL DEFAULT ''`, `vendedor text NOT NULL DEFAULT ''`, `productos jsonb NOT NULL DEFAULT '[]'`, `total numeric NOT NULL DEFAULT 0`, `motivo text DEFAULT ''`, `estado text NOT NULL DEFAULT 'Pendiente'`, `creada_por text NOT NULL DEFAULT ''`, `fecha_creacion timestamptz NOT NULL DEFAULT now()`, `stock_restaurado bool NOT NULL DEFAULT false`, `fecha_aprobacion timestamptz`, `aprobada_por text`, `motivo_rechazo text`, `updated_at`, `created_at`, `consecutivo_nota_credito text`, `fecha_nota_credito timestamptz`, `entrega_id text`.
Índices: `idx_devoluciones_cliente_id`, `idx_devoluciones_consecutivo`, `idx_devoluciones_estado`, `idx_devoluciones_factura_id`, `idx_devoluciones_fecha_creacion`.

#### `compras`
`id uuid PK`, `numero_compra text` (unique), `proveedor_id text`, `proveedor_nombre text`, `proveedor_empresa text`, `items jsonb NOT NULL DEFAULT '[]'`, `subtotal numeric(12,2) NOT NULL DEFAULT 0`, `iva numeric(12,2) NOT NULL DEFAULT 0`, `total numeric(12,2) NOT NULL DEFAULT 0`, `incluir_iva bool NOT NULL DEFAULT false`, `fecha timestamptz`, `estado text NOT NULL DEFAULT 'Pendiente'`, `created_by text`, `created_at`, `aprobada_por text`, `aprobada_fecha timestamptz`, `rechazado_por text`, `rechazado_fecha timestamptz`, `motivo_rechazo text`.
Índices: `idx_compras_estado`, `idx_compras_fecha`, `idx_compras_proveedor_id`.

#### `gastos`
`id uuid PK`, `nombre text NOT NULL`, `descripcion text`, `categoria text`, `fecha timestamptz`, `valor numeric(12,2) NOT NULL DEFAULT 0`, `proveedor text`, `proveedor_id text`, `numero_comprobante text`, `estado_pago text NOT NULL DEFAULT 'Pendiente'`, `monto_pagado numeric(12,2) DEFAULT 0`, `saldo_pendiente numeric(12,2) DEFAULT 0`, `historial_pagos jsonb NOT NULL DEFAULT '[]'`, `created_at`, `created_by text`, `updated_at`, `es_compra bool DEFAULT false`, `compra_id text`, `numero_compra text`, `comprobantes_pago jsonb DEFAULT '[]'`.
Índices: `idx_gastos_compra_id`, `idx_gastos_comprobantes` (GIN), `idx_gastos_es_compra`, `idx_gastos_estado_pago`, `idx_gastos_fecha`.

#### `liquidaciones_gastos`
`id uuid PK`, `vendedor text NOT NULL`, `fecha date NOT NULL`, `gastos_viaje numeric DEFAULT 0`, `descuento_salud numeric DEFAULT 0`, `created_at`, `updated_at`, `descuento_vendedor numeric DEFAULT 0`, `efectivo_recibido numeric DEFAULT 0`.
Unique: `(vendedor, fecha)`.

#### `configuracion`
`id uuid PK`, `nombre`, `nit`, `direccion`, `telefono`, `email`, `sitio_web`, `ciudad`, `pais`, `codigo_postal`, `descripcion`, `logo`, `updated_at`, `stock_bajo int DEFAULT 10`, `stock_medio int DEFAULT 50`, `consecutivo_devolucion int DEFAULT 0`, `login_media_url text`, `login_media_tipo text`, `factura_config jsonb DEFAULT '{}'`.

#### `licencia_servidor`
`id uuid PK`, `estado text NOT NULL DEFAULT 'activo'` (`activo|bloqueado`), `motivo`, `mensaje_bloqueo`, `fecha_vencimiento date`, `contacto_nombre/telefono/whatsapp`, `cuenta_bancolombia/nequi/daviplata`, `valor_mensual numeric(12,2)`, `referencia_pago`, `updated_at`, `updated_by uuid` → `usuarios.id`.
Único singleton: índice `licencia_servidor_singleton_idx` sobre `(true)`.

#### `notificaciones`
`id uuid PK`, `titulo text NOT NULL`, `mensaje text`, `tipo text NOT NULL DEFAULT 'info'` (`info|warning|success|error`), `leida bool NOT NULL DEFAULT false`, `usuario_id uuid`, `created_at`, `link text`.
Índices: `idx_notificaciones_created_at`, `idx_notificaciones_leida`.

### 4.4 Formas de los JSON (muestras reales)

**`ventas.items[]`**
```json
{ "producto_id":"uuid", "codigo":"328", "nombre":"...", "cantidad":12,
  "precio_unitario":8500, "descuento_porcentaje":0, "descuento_bruto":0, "subtotal":102000 }
```

**`facturas.productos[]`**
```json
{ "codigo":"502", "referencia":"502", "nombre":"...", "descripcion":"...",
  "cantidad":36, "precioUnitario":2600, "vrVenta":2600,
  "descuentoPorcentaje":0, "descuentoBruto":0, "subtotal":93600, "total":93600 }
```

**`entregas.productos[]`**
```json
{ "codigo":"198", "nombre":"...", "cantidad":1, "precioUnitario":87000, "subtotal":87000 }
```
(la app agrega `cantidadDevuelta`/`cantidad_devuelta` al devolver)

**`devoluciones.productos[]`**
```json
{ "productoId":"", "codigo":"17", "nombre":"...", "cantidadOriginal":12,
  "cantidadDevuelta":12, "precioUnitario":4900, "subtotal":58800, "motivo":"..." }
```

**`compras.items[]`** → mismo patrón que ventas (`productoId`, `productoNombre`, `cantidad`, `precioUnitario`, `subtotal`).

**`gastos.historial_pagos[]`**
```json
{ "fecha":"ISO", "monto":60025, "usuario":"Nombre", "nota":"Pago inicial",
  "comprobanteUrl":"..." }
```

**`gastos.comprobantes_pago[]`**
```json
{ "id":"uuid", "url":"...", "nombreArchivo":"...", "fechaSubida":"ISO",
  "monto":60025, "usuario":"...", "nota":"..." }
```

**`configuracion.factura_config`**
```json
{ "showLogo":true, "showTerms":true, "legalNotes":"...", "showVendor":true,
  "accentColor":"#10dacd", "headerTitle":"FACTURA DE VENTA",
  "primaryColor":"#0b40a2", "footerMessage":"...", "showClientPhone":true,
  "showFooterContact":true, "showPaymentMethod":true }
```

**`roles.allowed_views`**
```json
["/dashboard", "/dashboard/ventas", "/dashboard/ventas:create",
 "/dashboard/clientes", "/dashboard/clientes:update", ...]
```

### 4.5 Funciones, secuencias y triggers (PostgreSQL real)

| Objeto | Tipo | Uso |
|---|---|---|
| `next_factura_no()` | función plpgsql | `FAC-` + `nextval` con reintento si el número ya existe |
| `facturas_no_factura_seq` | secuencia | Último valor real: **989.085** |
| `entregas_consecutivo_seq` | secuencia | Último valor real: **489** (no la usa la app) |
| `decrementar_stock(uuid,int)` | función plpgsql | Descuenta si hay stock; devuelve `{success, stock_nuevo, ...}` |
| `upsert_liquidaciones_gastos(...)` | función plpgsql | Upsert por `vendedor,fecha` |
| `is_admin()`, `is_super_user()`, `current_usuario_id()` | funciones SQL | Helpers de RLS |
| `notify_licencia_servidor()` | trigger | Publica cambios de licencia en realtime |
| Triggers `notify_*_changes()` | triggers | Publican INSERT/UPDATE/DELETE por tabla en realtime |
| `consecutivos` | tabla | **No existe** en la BD real (migración no aplicada); por eso `siguiente_consecutivo()` tampoco existe |

### 4.6 RLS (estado real)

- Todas las tablas `authenticated` con políticas mayormente `USING (true)`.
- `notificaciones`: solo el propio `usuario_id`.
- `licencia_servidor`: lectura todos; update admin/super user; insert/delete bloqueados.
- **Conclusión:** RLS no implementa reglas de negocio. La autorización real dependerá de Laravel.

### 4.7 Observaciones de datos

- `usuarios` solo tiene estado `Activo`; `clientes` solo `activo`; `ventas` solo `completada`.
- `facturas.estado` está en `Pendiente` en los registros muestreados aun siendo contado; **no usar ese campo como estado contable sin reglas**.
- `metodos_pago` vistos: `Efectivo`, `Transferencia`, `Por cobrar`.
- `condicion_pago`: `Contado`, `Credito`.
- `devoluciones.estado`: solo `Aprobada`.
- `entregas.estado`: `Pendiente`, `Entregada`, `Devuelta`, `Cancelada`, `Anulada`.
- `compras` y `proveedores` vacías → confirmar si el módulo está en uso.
- `auth.users`: 14 filas, 13 con hash `$2b$10$` y 1 con hash nulo.

---

## 5. Endpoints y operaciones necesarias (API REST `/api/v1`)

Convenciones: JSON, autenticación Sanctum (`Authorization: Bearer`), paginación `?page&per_page`, filtros por query, errores `{ message, errors? }`, `ApiResource` con **las mismas claves que hoy consume el frontend** (camelCase en las respuestas que lo esperan; se documentará por endpoint). Rate limiting por usuario/IP. OpenAPI 3.

### 5.1 Auth
| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/login` | Body `{identificacion, password}` → token + user (incluye `rol`, `allowed_views`) |
| POST | `/auth/logout` | Revoca token |
| GET | `/auth/me` | Usuario actual + permisos |
| POST | `/auth/password/forgot` | Envía enlace de reset |
| POST | `/auth/password/reset` | Reset por token |

### 5.2 Usuarios y roles
`GET/POST /usuarios`, `GET/PUT/DELETE /usuarios/{id}`, `POST /usuarios/{id}/password`, `POST /usuarios/{id}/foto`.
`GET/POST /roles`, `GET/PUT/DELETE /roles/{id}`, `GET /roles/{id}/permisos`, `PUT /roles/{id}/permisos`.
Regla: super user excluido de listados y protegido; único admin puede gestionar usuarios.

### 5.3 Catálogos
- `clientes`: `GET /clientes?search=&vendedor_id=&estado=`, `POST/PUT/DELETE`, `POST /clientes/import`, `GET /clientes/export`.
- `productos`: `GET /productos?search=&codigo=&codigo_barras=`, `POST/PUT/DELETE`, `POST /productos/{id}/imagen`, `GET /productos/export`, `POST /productos/import`.
- `categorias`: CRUD.
- `proveedores`: CRUD, `GET /proveedores/{id}/deuda`.

### 5.4 Ventas y facturas
| Método | Ruta | Descripción |
|---|---|---|
| POST | `/ventas` | **Transacción**: valida stock, asigna consecutivo factura, crea venta+factura+entrega, descuenta stock, notifica |
| GET | `/ventas` / `/ventas/{id}` | Listado/detalle |
| DELETE | `/ventas/{id}` | Solo admin; evaluar soft delete |
| GET | `/facturas` | Filtros (fecha, vendedor, cliente, anulada, estado, texto) + paginación |
| GET | `/facturas/{id}` | Detalle con productos |
| PUT | `/facturas/{id}` | Edición con ajuste de stock y entrega asociada (transacción) |
| PATCH | `/facturas/{id}/anular` | Restaura stock, anula entregas, auditoría |
| PATCH | `/facturas/{id}/abono` | Registra abono (con historial) |
| POST | `/facturas/{id}/entregas` | Asigna distribuidor y crea entrega |
| POST | `/facturas/{id}/devoluciones` | Crea/acumula devolución, restaura stock, recalcula |
| GET | `/facturas/{id}/pdf` / `/facturas/{id}/nota-credito` | Documentos |

### 5.5 Entregas
`GET /entregas`, `GET /entregas/{id}`, `PATCH /entregas/{id}/entregar`, `PATCH /entregas/{id}/anular`, `PATCH /entregas/{id}/distribuidor`, `PATCH /entregas/{id}/descripcion`, `POST /entregas/{id}/devoluciones`.

### 5.6 Devoluciones
`GET /devoluciones`, `GET /devoluciones/{id}`, `POST /devoluciones`, `PATCH /devoluciones/{id}/estado` (si se habilita flujo), `GET /devoluciones/{id}/nota-credito`.

### 5.7 Compras
`GET/POST /compras`, `GET/DELETE /compras/{id}`, `PATCH /compras/{id}/aprobar`, `PATCH /compras/{id}/rechazar`, `PATCH /compras/{id}/recibir` (incrementa stock, transacción).

### 5.8 Gastos
`GET/POST /gastos`, `GET/PUT/DELETE /gastos/{id}`, `POST /gastos/{id}/abonos` (multipart con comprobante), `GET /gastos/{id}/comprobantes`, `DELETE /gastos/{id}/comprobantes/{comprobante}`.

### 5.9 Liquidaciones
`GET /liquidaciones?desde&hasta&vendedor` (comisiones + utilidad), `PUT /liquidaciones/gastos` (upsert), `GET /liquidaciones/export?formato=pdf|xlsx`.

### 5.10 Reportes
`GET /reportes/ventas-mes`, `/compras-mes`, `/inventario`, `/entregas-pendientes`, `/productos-mas-vendidos`, `/ventas-por-vendedor`, `/productos-bajo-stock`, `/valor-inventario`, `/cargue?desde&hasta&vendedor`.

### 5.11 Notificaciones
`GET /notificaciones`, `PATCH /notificaciones/{id}/leida`, `PATCH /notificaciones/leer-todas`, `DELETE /notificaciones/{id}`.

### 5.12 Configuración
`GET/PUT /configuracion`, `POST /configuracion/logo`, `POST /configuracion/login-media`, `GET /configuracion/export/{tabla}`, `POST /configuracion/import/{tabla}`, `POST /configuracion/backup`, `POST /configuracion/reset/{tabla}` (solo super user, con confirmación y auditoría).

### 5.13 Licencia
`GET /licencia` (autenticado), `PUT /licencia` (solo super user), `GET /licencia/estado` (para polling si no hay WS).

### 5.14 Storage
`POST /storage/{bucket}` (multipart, devuelve `url` y `key`), `DELETE /storage/{bucket}/{key}`, `GET /storage/{bucket}/{key}` (público o firmado), `POST /storage/{bucket}/list`, `DELETE /storage/{bucket}` (vaciar bucket, solo admin).

### 5.15 Salud
`GET /health` → DB, Redis, storage, cola. `GET /version`.

### 5.16 Realtime (Reverb)
Canales privados sugeridos: `usuarios`, `roles`, `configuracion`, `ventas`, `facturas`, `entregas`, `devoluciones`, `compras`, `gastos`, `notificaciones.{userId}`, `licencia_servidor`.
Eventos: `ModelChanged { table, action, id }` emitidos **después del commit** (`ShouldBroadcastAfterCommit`). El frontend reemplaza `client.realtime.on("ventas:*")` por listeners de estos eventos.

---

## 6. Propuesta de esquema MySQL

> DDL de referencia completo en **`docs/propuesta-esquema-mysql.sql`**.

### 6.1 Convenciones propuestas

- Motor `InnoDB`, `utf8mb4` / `utf8mb4_unicode_ci`.
- IDs `CHAR(36)` conservando los UUID existentes (facilita migración y compatibilidad).
- Montos `DECIMAL(14,2)`; porcentajes `DECIMAL(5,2)`; cantidades `INT`.
- Fechas `TIMESTAMP`/`DATETIME` en **UTC**; la API formatea a UTC-5 donde hoy se hace en el cliente.
- JSON de MySQL para `factura_config`, `allowed_views` y snapshots; **normalización** de líneas y pagos en tablas hijas.
- FKs reales en todas las relaciones; `ON DELETE RESTRICT` en documentos financieros y `SET NULL` donde hoy es opcional.
- Soft deletes (`deleted_at`) en documentos financieros para no borrar trazabilidad.
- Auditoría en `audit_logs`.

### 6.2 Mapa de tablas

| Actual | MySQL propuesto | Cambios |
|---|---|---|
| `usuarios` | `usuarios` | Añade `password`, `email_verified_at`, `remember_token`, `legacy_auth_user_id`; `rol` se mantiene como compatibilidad |
| `roles` | `roles` (Spatie) | `allowed_views` JSON se conserva; se añaden `permissions`, `model_has_roles`, `role_has_permissions` |
| `clientes` | `clientes` | FKs `vendedor_id`, `created_by`, `updated_by` |
| `productos` | `productos` | FKs `categoria_id`, `proveedor_id` |
| `categorias` | `categorias` | 1:1 |
| `proveedores` | `proveedores` | 1:1 |
| `ventas` | `ventas` + `venta_items` | Items normalizados; snapshot JSON opcional |
| `facturas` | `facturas` + `factura_items` + `factura_abonos` | Items normalizados; abonos con historial |
| `entregas` | `entregas` + `entrega_items` | Items normalizados |
| `devoluciones` | `devoluciones` + `devolucion_items` | Items normalizados |
| `compras` | `compras` + `compra_items` | Items normalizados |
| `gastos` | `gastos` + `gasto_pagos` + `gasto_comprobantes` | Historial y comprobantes normalizados |
| `liquidaciones_gastos` | `liquidaciones_gastos` | Unique `(vendedor,fecha)` |
| `configuracion` | `configuracion` | Singleton con `id` fijo o unique |
| `licencia_servidor` | `licencia_servidor` | Singleton; `updated_by` FK |
| `notificaciones` | `notificaciones` | 1:1 |
| `(no existe)` | `consecutivos` | Reemplaza secuencias/RPC con bloqueo |
| `(no existe)` | `audit_logs` | Auditoría de operaciones financieras |
| `auth.users` | `usuarios.password` | Migrar hashes bcrypt `$2b$` |

### 6.3 Estrategia de consecutivos (reemplazo de RPC/secuencias)

Tabla `consecutivos (nombre PK, ultimo_valor, padding, prefijo)` con filas:
`facturas` (prefijo `FAC-`, padding 6, valor inicial 989085), `entregas` (`ENT-`, 3, 489), `devoluciones` (`DEV-`, 3, max actual).

Dentro de la transacción:
```sql
SELECT ultimo_valor FROM consecutivos WHERE nombre = 'facturas' FOR UPDATE;
UPDATE consecutivos SET ultimo_valor = ultimo_valor + 1 WHERE nombre = 'facturas';
```
Esto elimina la carrera actual y evita huecos por asignación fuera de transacción. Nota: MySQL no tiene secuencias; si se prefiere, usar una tabla `factura_secuencia (id BIGINT AUTO_INCREMENT)` para obtener el número en una sola sentencia.

### 6.4 Índices y FKs clave

- `facturas`: unique `no_factura`; índices `fecha`, `vendedor`, `cliente_id`, `anulada`, `venta_id`.
- `ventas`: unique `no_venta`; índices `fecha`, `vendedor_id`, `cliente_id`.
- `entregas`: unique `consecutivo`; índices `estado`, `distribuidor_id`, `cliente_id`, `venta_id`.
- `devoluciones`: unique `consecutivo`; índices `factura_id`, `entrega_id`, `estado`, `fecha_creacion`.
- `productos`: unique `codigo`, unique `codigo_barras` (solo no vacío); índices `categoria_id`, `proveedor_id`, `nombre`.
- `notificaciones`: índice `(usuario_id, leida, created_at)`.
- `gastos`: índices `estado_pago`, `proveedor_id`, `compra_id`, `fecha`.
- Búsquedas tipo `ilike`: usar `LIKE` con `utf8mb4_unicode_ci` (insensible a mayúsculas) o `LOWER(col) LIKE LOWER(?)`.

### 6.5 Decisiones de integridad (recomendadas)

1. **Normalizar líneas** (`*_items`) y devolver al frontend el mismo array JSON desde el `ApiResource`.
2. **Ledger de abonos** de factura (`factura_abonos`) manteniendo `facturas.abono` como agregado.
3. **Ledger de pagos** de gastos (`gasto_pagos`) manteniendo `gastos.monto_pagado`/`saldo_pendiente` como agregados.
4. **Soft delete** en `ventas`, `facturas`, `entregas`, `devoluciones`, `compras`, `gastos`.
5. **Snapshot JSON opcional** (`items_snapshot`, `productos_snapshot`) para reproducir exactamente el documento emitido aunque cambie el producto.

---

## 7. Plan de migración por etapas

### Fase 1 — Auditoría (esta entrega)
- **Entregables:** este documento + propuesta de esquema MySQL.
- **Criterio de aceptación:** revisión y aprobación de arquitectura, alcance y decisiones pendientes.

### Fase 2 — Diseño Laravel + MySQL
- Crear esqueleto Laravel 12/13 (validar versión disponible con PHP 8.3) con `api` routes, Sanctum, Spatie, Reverb, DomPDF, Excel, Pest, OpenAPI.
- Migraciones + seeders (roles, `allowed_views`, `consecutivos`, configuración, licencia singleton, super user).
- Modelos Eloquent con relaciones y policies.
- **Entregables:** repo backend, diagrama ER, migraciones ejecutables en MySQL 8, OpenAPI base.
- **Aceptación:** `php artisan migrate:fresh --seed` limpio y `pest` verde en scaffold.

### Fase 3 — Autenticación y permisos
- `POST /auth/login` por identificación + contraseña, tokens Sanctum.
- Migrar hashes bcrypt y validar login con usuarios reales en un entorno de staging.
- Spatie: roles/permissions; mapear `allowed_views` y sufijos CRUD a permisos (`ventas.create`, `ventas.read`, …).
- Super user configurable (env `SUPER_USER_IDENTIFICACION`).
- Policies + gates para cada recurso; rate limiting.
- **Aceptación:** matriz de permisos por rol probada; super user bypass; tests de autorización.

### Fase 4 — Módulos backend (por orden de dependencia)
1. Catálogos: `categorias`, `proveedores`, `clientes`, `productos`.
2. Ventas/Facturas (transacciones, consecutivos, stock, PDF).
3. Entregas y Devoluciones (stock, estados, notas crédito).
4. Compras y Gastos (compras→gasto, abonos, comprobantes).
5. Liquidaciones y Reportes (SQL agregado, exportaciones).
6. Notificaciones, Configuración, Licencia, Storage, Backup.
- Cada módulo con Form Requests, Services, Resources, Policies, tests Pest y OpenAPI.
- **Aceptación:** contrato OpenAPI congelado y tests de integración por módulo con datos de staging.

### Fase 5 — Adaptación del frontend
- Crear `lib/api/http.ts` (token, errores, refresh) y `lib/api/services/*`.
- Sustituir progresivamente `getInsforge()` por servicios (por página, con bandera de entorno para alternar).
- `auth-context`: login/me/logout contra la API; permisos desde `/auth/me`.
- Realtime: `laravel-echo` + `pusher-js` con Reverb; reemplazar canales `tabla:*` por eventos `ModelChanged`.
- Storage: `lib/storage.ts` sobre `/storage`; reescribir URLs antiguas.
- Eliminar route handlers internos al final de la fase.
- **Aceptación:** paridad funcional por página; sin cambios visuales; pruebas E2E de flujos críticos.

### Fase 6 — Migración de datos
- Exportar de InsForge (16 tablas + `auth.users` + 4 buckets) con el backup existente.
- Script ETL (comando Artisan) idempotente: UUIDs, hashes, JSON→tablas hijas, FKs, consecutivos, storage.
- Validaciones: conteos, sumas de control (totales por factura, stock, deuda), muestras cruzadas.
- Ejecutar en staging; **no tocar producción**; dry-run y rollback.
- **Aceptación:** conciliación 100% en staging; reporte de diferencias.

### Fase 7 — Pruebas funcionales y de seguridad
- Flujos completos: venta→factura→entrega→devolución→nota crédito; compra→gasto→abono; liquidación; licencia.
- Concurrencia: dos ventas del mismo producto, doble clic, consecutivos.
- Seguridad: OWASP, IDOR, rate limit, permisos, secretos.
- Carga: reportes con 5k+ facturas.
- **Aceptación:** checklist firmado; sin defectos críticos/altos.

### Fase 8 — Despliegue en Coolify
- `docker-compose`: `api` (PHP-FPM/Nginx u Octane), `worker` (queue), `scheduler`, `mysql`, `redis`, `reverb`, `frontend` (Next.js).
- Volúmenes persistentes; MySQL **sin puerto público**; redes internas.
- Healthchecks; backups programados (mysqldump + storage); logs.
- Cloudflare Tunnel para dominio; secretos en Coolify.
- **Aceptación:** entorno productivo con healthchecks verdes, backup restaurado en staging y monitoreo básico.

---

## 8. Riesgos técnicos identificados

| # | Riesgo | Impacto | Mitigación |
|---|---|---|---|
| 1 | Escrituras multi-paso en cliente sin transacción (venta, anular, devolver, compra) | Alto: datos parciales/inconsistentes | Transacciones en Services; idempotencia; rollback real |
| 2 | Consecutivos de entregas/devoluciones calculados en cliente | Alto: duplicados/huecos | `consecutivos` con `FOR UPDATE` dentro de transacción |
| 3 | Sin FKs; IDs como `text` | Alto: huérfanos | FKs + limpieza previa + índices |
| 4 | RLS permisivo | Alto: autorización inexistente | Sanctum + Policies + tests de autorización |
| 5 | Realtime por canal de tabla con wildcard | Medio | Eventos `ModelChanged` post-commit + refetch |
| 6 | Auth híbrido (`auth.users` + `usuarios`) y login por identificación | Medio | Fusionar en `usuarios` con `password`; validar hashes |
| 7 | URLs de storage InsForge incrustadas en datos (`logo`, `foto`, `imagen`, `comprobanteUrl`, `factura_config`) | Medio | ETL de reescritura + endpoints de archivos |
| 8 | `configuracion.logo` puede ser data URI base64 | Bajo/Medio | Soportar data URI y archivo |
| 9 | Reportes con `selectAll` y agregación en cliente | Medio: lentitud | Agregaciones SQL + paginación |
| 10 | Diferencias Postgres→MySQL: `jsonb`, `ilike`, timezone, `numeric` | Medio | Mapeos explícitos y tests de búsqueda/fechas |
| 11 | Borrado físico de documentos financieros (configuración permite vaciar tablas) | Alto | Soft delete + auditoría + permiso super user |
| 12 | Super user hardcodeado en TS y SQL y por email | Medio | Configurable por env, un solo punto |
| 13 | `compras`/`proveedores` vacías: módulo quizá incompleto | Medio | Confirmar alcance antes de invertir |
| 14 | Componentes gigantes (reportes 263 KB, facturación 181 KB) | Medio | No rediseñar; adaptar solo la capa de datos |
| 15 | Sin pruebas automatizadas actuales | Alto | Pest + E2E; congelar contrato API |
| 16 | Múltiples devoluciones parciales acumuladas | Medio | Lógica de merge explícita y probada |
| 17 | `facturas.estado` semántica ambigua | Bajo/Medio | Definir estados contables con negocio |
| 18 | Coolify + Reverb detrás de Cloudflare Tunnel | Medio | Configurar WSS, puerto y proxy correctamente |
| 19 | Secretos actuales en `.env` | Alto | Rotar y usar secretos de Coolify |
| 20 | MySQL sin secuencias nativas | Bajo | Tabla de consecutivos / auto_increment dedicado |

---

## 9. Decisiones pendientes (requeridas antes de Fase 2)

1. **Normalización:** ¿aceptamos tablas hijas (`*_items`, `gasto_pagos`, `factura_abonos`) manteniendo la respuesta JSON idéntica para el frontend? (recomendado).
2. **Módulos sin datos:** ¿`compras`/`proveedores` están en uso o se pueden posponer?
3. **Storage destino:** disco local del servidor vs S3/MinIO.
4. **Zona horaria y `ultimo_acceso`:** hoy es un string formateado en español; ¿se conserva el formato o se migra a timestamp y se formatea en el frontend?
5. **Super usuario:** ¿identificación fija por env o tabla de configuración?
6. **Estado contable de facturas:** aclarar el uso real de `estado`/`abono`/`condicion_pago` con el negocio.
7. **Laravel 13:** confirmar que existe/está disponible con PHP 8.3 en el entorno objetivo (si no, Laravel 12 LTS).

---

## Anexo A — Inventario de operaciones por archivo (mutaciones)

| Archivo | Tablas y operaciones |
|---|---|
| `ventas/page.tsx` | `ventas[insert,delete]`, `facturas[insert]`, `entregas[insert]`, `productos[rpc stock]` |
| `facturacion/page.tsx` | `facturas[update]`, `productos[update]`, `entregas[insert,update]`, `devoluciones[insert,update]` |
| `entregas/page.tsx` | `entregas[update]`, `devoluciones[insert,update]`, `productos[update]`, `facturas[update]` |
| `compras/page.tsx` | `compras[insert,update,delete]`, `gastos[insert,delete]`, `proveedores[update]`, `productos[update]` |
| `gastos/page.tsx` | `gastos[insert,update,delete]`, `proveedores[update]`, `compras[update]` |
| `inventario/page.tsx` | `productos[insert,update,delete]`, `categorias[insert,update,delete]` |
| `clientes/page.tsx` | `clientes[insert,update,delete]` |
| `proveedores-categorias/page.tsx` | `proveedores[insert,update,delete]`, `categorias[insert,update,delete]` |
| `configuracion/page.tsx` | `configuracion[insert,update]`, `clientes[insert,update,delete]`, import genérico, vaciado de tablas |
| `usuarios/page.tsx` | `usuarios[update]`, `clientes[update]` (reasignar vendedor) |
| `usuarios/roles-permissions-manager.tsx` | `roles[insert,update,delete]`, `usuarios[update]` |
| `liquidaciones/page.tsx` | `facturas[update abono]`, `liquidaciones_gastos[upsert/delete]` |
| `components/topbar.tsx` | `notificaciones[update,delete]` |
| `contexts/auth-context.tsx` | `usuarios[update ultimo_acceso]` |
| `lib/notifications.ts` | `notificaciones[insert]` |
| `insforge/functions/usuarios-admin` | `usuarios[insert,update,delete]` + Auth admin |

## Anexo B — Volúmenes y secuencias reales

```
categorias 7 · clientes 4217 · compras 0 · configuracion 1
devoluciones 1983 · entregas 5146 · facturas 5460 · gastos 4
licencia_servidor 1 · liquidaciones_gastos 1 · notificaciones 15484
productos 1039 · proveedores 0 · roles 5 · usuarios 11 · ventas 5531
auth.users 14 (13 con hash bcrypt $2b$10$, 1 nulo)
facturas_no_factura_seq.last_value = 989085
entregas_consecutivo_seq.last_value = 489
```
