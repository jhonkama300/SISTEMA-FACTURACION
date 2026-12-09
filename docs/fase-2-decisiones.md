# Fase 2 - Decisiones cerradas

Fecha: 2026-12-07

Estas decisiones se toman con los valores recomendados de la auditoría
(`docs/auditoria-migracion-laravel.md`) para no bloquear la Fase 2. Cualquier
cambio posterior debe registrarse aquí.

| # | Decisión | Valor adoptado |
|---|---|---|
| 1 | Normalización de líneas/pagos | Se normalizan en `*_items`, `factura_abonos`, `gasto_pagos` y `gasto_comprobantes`. Los `ApiResource` reconstruyen el JSON exacto actual y se guarda `*_snapshot` opcional. |
| 2 | Módulos `compras` / `proveedores` | Se implementan por paridad con el frontend aunque hoy tengan 0 filas. No se eliminan. |
| 3 | Almacenamiento | Laravel Storage con driver configurable (`local`/`public` por defecto, `s3` para MinIO/S3). Se persisten `url` y `key`. Buckets lógicos: `empresa-assets`, `inventario-fotos`, `usuarios-fotos`, `comprobantes-pago`. |
| 4 | Zona horaria | DB en UTC; API expone ISO-8601 UTC; el frontend conserva su formateo a UTC-5. `usuarios.ultimo_acceso` se mantiene como texto. |
| 5 | Super usuario | Configurable por `SUPER_USER_IDENTIFICACION` (default `1003380205`). Sin hardcode en código de dominio. |
| 6 | Semántica de `facturas.estado`/`abono`/`condicion_pago` | Se conservan los valores actuales (`Pendiente`, `Efectivo`, `Transferencia`, `Por cobrar`, `Contado`, `Credito`). `anulada` es la fuente de verdad de anulación; `abono` es agregado del ledger `factura_abonos`. No se inventan reglas. |
| 7 | Versión Laravel / PHP | Laravel 12 LTS con PHP 8.2 local (XAMPP). Target de producción: PHP 8.3+ y MySQL 8 en Docker/Coolify. Laravel 13 no se adopta porque el entorno local no tiene PHP 8.3. |

## Notas de entorno local

- PHP: `C:\xampp\php\php.exe` (8.2.12).
- Composer: `C:\xampp\php\composer.phar` (2.11.2).
- MySQL local de validación: MariaDB 10.4.32 (XAMPP). Producción: MySQL 8.
- El DDL de referencia está en `docs/propuesta-esquema-mysql.sql`; las
  migraciones Laravel lo implementan y se validan localmente en MariaDB.

## Estado de ejecución (Fase 2)

| Entregable | Ubicación | Estado |
|---|---|---|
| Repo backend Laravel 12 | `backend/` | Completado |
| Migraciones MySQL (31 tablas) | `backend/database/migrations` | Completado |
| Modelos Eloquent con relaciones/casts | `backend/app/Models` | Completado |
| Seeders (roles, permisos, consecutivos, config, licencia, super user) | `backend/database/seeders` | Completado |
| Policies por recurso | `backend/app/Policies` | Completado |
| Diagrama ER | `docs/esquema-er.md` | Completado |
| OpenAPI base | `backend/docs/openapi.yaml` + `openapi.generated.json` | Completado |
| Docker/Coolify base | `backend/Dockerfile`, `backend/docker-compose.yml`, `backend/docker/` | Completado |
| Pruebas Pest | `backend/tests` | 8 pruebas verdes |

**Verificación local ejecutada:**

- `php artisan migrate:fresh --seed` → OK en MariaDB 10.4 (XAMPP).
- `vendor/bin/pest` → 8 pruebas, 15 aserciones, todas verdes.
- `vendor/bin/pint` → sin cambios pendientes.
- `php artisan scramble:export` → documento OpenAPI generado.

## Fase 3 — Autenticación (ejecutada)

| Endpoint | Método | Descripción |
|---|---|---|
| `/api/v1/auth/login` | POST | Login por `identificacion` + `password`; devuelve token Sanctum, usuario, roles, permisos, vistas permitidas y flag `is_super_user`. Throttle 10/min por IP. |
| `/api/v1/auth/me` | GET | Perfil autenticado con roles, permisos y `allowed_views`. |
| `/api/v1/auth/logout` | POST | Revoca solo el token actual. |

- Credenciales inválidas → `401`; usuario inactivo → `403`; validación → `422`.
- `ultimo_acceso` se actualiza en ISO-8601 UTC y se rehashea la contraseña si es
  necesario.
- Invitados reciben `401` JSON también sin cabecera `Accept: application/json`.
- Pruebas: `tests/Feature/AuthTest.php` + verificación E2E contra MariaDB.

## Fase 4 — Permisos y CRUD de usuarios (ejecutada)

- Middleware `module:modulo,accion` (`EnsureModulePermission`) aplicado a las
  rutas de usuarios; lectura exige el permiso base y las acciones exigen
  `modulo.accion` (semántica idéntica al frontend: la vista base solo permite
  consultar). Ajustado igual en `BasePolicy` y `Controller` base con
  `AuthorizesRequests`.
- Endpoints CRUD `/api/v1/usuarios` (list con `q`, `rol`, `estado`, paginado;
  create; show; update con rol/estado/password opcional y sincronización del
  nombre del vendedor en clientes; delete suave; restore) y
  `PUT /api/v1/auth/password` (cambio propio con revocación de otros tokens).
- Reglas de negocio: super usuario oculto en listados/show para no-super,
  inmodificable e indeleble, identificación reservada, no auto-eliminación.
- Pruebas: `tests/Feature/UsuarioCrudTest.php` (9 casos) — 25 pruebas verdes.

## Fase 5 — Catálogos, roles y storage (ejecutada)

- CRUD `/api/v1/clientes`, `/categorias`, `/proveedores`, `/productos` con
  trait `InteractsWithCatalogs` (búsqueda `q`, filtros, paginado) y snapshots
  automáticos (`clientes.vendedor`, `proveedores.categoria`,
  `productos.categoria/proveedor`). Productos con códigos únicos y soporte
  `codigo_barras` vacío repetible.
- CRUD `/api/v1/roles`: permisos derivados de `allowed_views`
  (`app/Support/ViewPermissions.php`, refactor del seeder), roles del sistema
  protegidos (renombrado actualiza `usuarios.rol`), eliminación bloqueada con
  usuarios asignados.
- Storage `/api/v1/storage`: upload por bucket (empresa-assets,
  inventario-fotos, usuarios-fotos, comprobantes-pago; jpg/png/webp/pdf,
  máx 10 MB), serve y delete; disco configurable vía `UPLOADS_DISK`
  (`public` local, `s3` para MinIO). Persistir `url` + `key`.
- Pruebas: `CatalogCrudTest`, `RoleTest`, `StorageTest` — 42 pruebas verdes.

## Fase 6 — Ventas (en curso)

- `App\Support\ConsecutivoService`: consecutivos atómicos con bloqueo de fila
  (formato `FAC-989086`, padding configurable).
- `POST /api/v1/ventas`: transacción única que emite consecutivo, crea
  venta + factura + items (con snapshots), descuenta stock validando
  disponibilidad con `lockForUpdate`, y respeta `no_afecta_inventario`.
- Vendedores solo venden a su propio nombre (admin/super/permiso usuarios
  pueden asignar otro `vendedor_id`).
- `DELETE /api/v1/ventas/{id}`: anula venta, restaura stock y anula la
  factura (motivo + anulada_por).
- Pruebas: `VentaTest` (6 casos) — 48 pruebas verdes totales.

## Fase 6 — Ventas y facturación (iteración 2)

- Entrega opcional al vender: `distribuidor_id` + `cliente_id` en
  `POST /ventas` crea la entrega con consecutivo `ENT-`, snapshots del
  cliente/distribuidor/productos y estado `Pendiente`.
- Facturas: `GET /facturas` (q, cliente_id, estado, tipo, anulada),
  `GET /facturas/{id}` (items, abonos, venta), `POST /facturas/{id}/abonos`
  (valida saldo, estado `Pagada` al cubrir total, registro con usuario),
  `GET /facturas/{id}/pdf` (DomPDF, vista `resources/views/facturas/pdf.blade.php`).
- Pruebas: `FacturaTest` (6 casos) — 56 pruebas verdes totales.

## Fase 6 — Ventas, facturación, devoluciones, compras y gastos (cerrada)

- Devoluciones: `POST /devoluciones` valida contra la factura (no más de lo
  facturado, acumulando aprobadas), consecutivo `DEV-`, snapshots; `aprobar`
  restaura stock y actualiza `vr_devolucion/total_devuelto`; `rechazar` exige
  motivo y no toca stock; `nota-credito` (solo aprobadas, única vez) consume
  consecutivo de facturas.
- Compras: creación con items + IVA opcional (19 %), gasto vinculado
  (`es_compra`) y deuda/pedidos del proveedor; `aprobar` suma inventario;
  `rechazar` exige motivo, revierte proveedor y elimina el gasto.
- Gastos: CRUD + `pagos` (saldo, estado Pendiente/Parcial/Pagado,
  historial_pagos_snapshot, decrementa deuda del proveedor) y
  `comprobantes` (archivo al bucket `comprobantes-pago` o url externa).
- Pruebas: `DevolucionTest` (5), `CompraGastoTest` (6) — 67 pruebas verdes.

## Fase 7 — Liquidaciones, notificaciones y reportes (iteración 1)

- `GET /liquidaciones` (vendedor, rango de fechas) y
  `POST /liquidaciones/upsert` única por `vendedor+fecha`
  (`LiquidacionGastoPolicy::manage` para autorización sin instancia).
- Notificaciones: lista propia + globales, filtro `no_leidas`, `POST`
  (asignada al actor si no se envía `usuario_id`), `PATCH /{id}/leer` y
  `POST /leer-todas` (solo propias).
- Reportes (solo permiso `reportes`, Administrador): `/reportes/ventas`
  (resumen + por vendedor), `/reportes/inventario` (resumen + bajo stock)
  y `/reportes/gastos` (resumen + por categoría).
- Permisos extra: `dashboard.*` y `liquidaciones.update` añadidos como
  `EXTRA_PERMISSIONS` (solo Administrador).
- Pruebas: `ReportesTest` (4 casos) — 71 pruebas verdes totales.

## Fase 7 — Liquidaciones, notificaciones, reportes y realtime (iteración 2)

- Exportaciones: `GET /reportes/export?tipo=ventas|inventario&formato=xlsx|csv`
  con filtros (fechas, vendedor, estado, solo_bajo_stock) vía
  `maatwebsite/excel` (`App\Exports\VentasExport`, `InventarioExport`).
- Realtime: evento `VentaRegistrada` (canal público `ventas`,
  `venta.registrada`) difundido al crear venta; conexión verificada en
  local con `reverb:start` (puerto escuchando). BROADCAST_CONNECTION=reverb
  ya configurado en Docker.
- Pruebas: `ExportTest` (3 casos) — 74 pruebas verdes totales.

## Fase 7 — Migración de datos (cierre)

- Comando `php artisan app:import-insforge` que importa desde InsForge
  (PostgreSQL vía `pdo_pgsql`): roles, usuarios, catálogos (categorias,
  proveedores, clientes, productos), operaciones (ventas/items, facturas/
  items/abonos, entregas, devoluciones/items, compras/items, gastos/pagos/
  comprobantes, liquidaciones) y sincroniza el consecutivo de facturas con el
  último `no_factura` importado.
- Opciones: `--dry-run` (valida y cuenta sin escribir), `--only=grupo,...`,
  `--truncate` (vacía destino en orden FK-safe). Preserva UUIDs y JSON
  (snapshots). Contraseñas de usuarios migradas en `NULL`: se restablecen por
  correo o las define un admin (documentado).
- Configuración: `INSFORGE_PG_HOST/PORT/DATABASE/USERNAME/PASSWORD` en `.env`
  (añadidas a `.env.example`; Dockerfile incluye `pdo_pgsql` para la
  migración única).
- Verificado: `--help`, y manejo de error de conexión (mensaje + exit 1).

## Estado general

| Fase | Alcance | Estado |
|---|---|---|
| 1 | Auditoría + DDL MySQL | Completada |
| 2 | Esqueleto Laravel, migraciones, modelos, seeders, policies, ER, OpenAPI, Docker | Completada |
| 3 | Autenticación (login/me/logout/password) | Completada |
| 4 | Permisos + CRUD usuarios | Completada |
| 5 | Catálogos + roles + storage | Completada |
| 6 | Ventas, facturación, devoluciones, compras, gastos | Completada |
| 7 | Liquidaciones, notificaciones, reportes, export, realtime, migrador | Completada |

Suite de pruebas: **74 pruebas verdes (476 aserciones)** con Pest sobre SQLite
in-memory; validaciones E2E puntuales contra MariaDB 10.4. Producción objetivo
PHP 8.3 + MySQL 8 (Docker/Coolify).
