# 📋 Auditoría Técnica — Sistema de Facturación (pre-despliegue)

**Fecha:** 08 dic 2026
**Modo:** inspección estática (sin modificaciones, sin ejecución de servicios/migraciones)
**Escenario objetivo:** Frontend Next.js en Vercel · Backend Laravel 12 + MySQL 8 en mini-PC Ubuntu con Coolify · 1 repositorio GitHub · Entorno de pruebas.

---

## 1. Resumen ejecutivo

| Área | Veredicto |
|---|---|
| Arquitectura | 🟢 Monorepo Next.js (raíz) + Laravel (`backend/`) + MySQL — preparada para el escenario |
| Datos | 🟢 100 % migrados a MySQL, consecutivos correctos |
| Backend Laravel 12.75 | 🟢 74 pruebas verdes, API completa, tokens Sanctum |
| Docker | 🟡 Base válida pero con 3 ajustes pendientes antes de Coolify |
| Seguridad | 🔴 **1 hallazgo CRÍTICO**: `.env` raíz versionado en Git con credenciales (`ANON_KEY`, `API_KEY`) + backup SQL sin ignorar |
| Frontend | 🟡 Funcional; `ignoreBuildErrors: true` y sin `engines` — pulible |
| Bloqueante para desplegar | Git: desversionar `.env` + ignorar backups + (recomendado) purgar historia |

---

## 2. Árbol de directorios (resumido)

```
SISTEMA DE FACTURACION + BACKEND/          ← raíz = FRONTEND Next.js + repo Git
├── .env / .env.local / .gitignore / package.json / pnpm-lock.yaml
├── next.config.mjs / tsconfig.json / postcss.config.mjs / components.json
├── backup-insforge.sql (40 MB) / backup-insforge.sql.gz (7 MB)   ⚠️
├── AGENTS.md · docs/ (auditoría, decisiones, ER, historial)
├── app/                    ← App Router (login + /dashboard/* 17 rutas)
├── components/ contexts/ hooks/ lib/ (backend.ts = cliente API)
├── public/ styles/
└── backend/                ← BACKEND Laravel
    ├── app/ (Models ×27, Http/Controllers/Api/V1 ×18, Policies ×17,
    │        Services/, Support/, Console/Commands ×2, Middleware ×2)
    ├── bootstrap/ config/ (×16) database/ (21 migraciones + seeders)
    ├── routes/api.php · tests/ (Pest, 74 verdes)
    ├── Dockerfile · docker-compose.yml · docker/ (nginx, php, supervisor, entrypoint)
    ├── .dockerignore · .env · .env.example · .env.docker.example
    └── composer.json/lock · phpunit.xml · README.md · import.log/err (residuo)
```

---

## 3. Análisis del Frontend (raíz)

| Aspecto | Valor |
|---|---|
| Next.js | **16.0.10** (App Router, Turbopack) |
| React | **19.2.0** |
| Node requerido | ⚠️ **no declarado** (sin campo `engines`; Next 16 exige Node ≥ 20.9) |
| Gestor | **pnpm 11** (`pnpm-lock.yaml`, `pnpm-workspace.yaml`) |
| Comandos | `pnpm dev` · `pnpm build` · `pnpm start` · `pnpm lint` |
| Puerto | 3000 (default; no fija `PORT`) |
| Comunicación | Cliente propio `lib/backend.ts` → HTTP Bearer (token Sanctum en `localStorage`) hacia `lib/api-client.ts` (`apiFetch`, builder `/db/{tabla}`) |
| URL API | `NEXT_PUBLIC_API_URL` (pública; en dev `http://127.0.0.1:8000/api/v1`) |
| `next.config.mjs` | `turbopack.root`, `images.unoptimized: true`, ⚠️ `typescript.ignoreBuildErrors: true` |
| Deps clave | recharts, tailwindcss 4, shadcn/radix, jszip, jspdf, dompurify |

---

## 4. Análisis del Backend (`backend/`)

| Aspecto | Valor |
|---|---|
| Laravel | **v12.75.0** (composer.lock) |
| PHP | `^8.2` (local 8.2.12; imagen Docker 8.3) |
| Extensiones | pdo_mysql, mbstring, bcmath, gd, zip, intl, opcache, pcntl (+ pdo_pgsql ⚠️ ya innecesaria) |
| Deps | sanctum ^4, spatie/permission ^6.10, reverb ^1.4, dompdf ^3.1, excel ^3.1, scramble ^0.12 (dev: pest) |
| Instalar/producción | `composer install --no-dev --optimize-autoloader` · `php artisan config:cache route:cache view:cache` · `php artisan storage:link` |
| Puerto | local `artisan serve` **8000** · Docker (nginx+fpm) **8080** · Reverb **8081** |
| CORS | `config/cors.php`: `paths=api/*,storage/*`; orígenes desde `CORS_ALLOWED_ORIGINS` (**default `*`**) |
| Sanctum | tokens Bearer; stateful middleware **retirado** de `/api` (API pura por token) |
| Rutas API | `/api/v1`: auth (login/me/profile/password/logout), db/{tabla} (adaptador), rpc/{fn}, usuarios, roles, clientes, categorias, proveedores, productos, ventas, facturas (+abonos/pdf), devoluciones, compras, gastos (+pagos/comprobantes), liquidaciones, notificaciones, reportes (+export), storage(+public), licencia, config-public, health |
| Storage | `FILESYSTEM_DISK=local` + `UPLOADS_DISK=public` (4 buckets; imágenes públicas, comprobantes con auth) |
| Colas | `QUEUE_CONNECTION=database` (tablas jobs incluidas); contenedor `worker` en compose |
| Tareas programadas | **Ninguna** definida (`routes/console.php` solo placeholder); compose corre `schedule:work` igualmente |
| Servicios externos | **Ninguno obligatorio** (mail=log; S3/MinIO opcional vía `AWS_*`; Reverb opcional vía `REVERB_*`) |
| `.env` requeridas (nombres) | APP_* · DB_* · SESSION_* · CACHE_STORE · QUEUE_CONNECTION · FILESYSTEM_DISK · **UPLOADS_DISK** · BROADCAST_CONNECTION · REDIS_* · MAIL_* · SUPER_USER_* · **CORS_ALLOWED_ORIGINS** · REVERB_* (opcional) |

⚠️ El `backend/.env` local **carece** de `CORS_ALLOWED_ORIGINS`, `UPLOADS_DISK` y `SUPER_USER_*` (funciona por defaults, pero deben ir explícitas en el servidor).

---

## 5. Análisis de Base de datos

| Aspecto | Valor |
|---|---|
| Motor | MySQL / MariaDB (`DB_CONNECTION=mysql`) — validado en MariaDB 10.4 |
| Versión compatible | **MySQL 8.0** objetivo (compose usa mysql:8.0) ✅ |
| Conexión | PDO, host/port/db/user/pass desde `DB_*`; local `facturacion` |
| Migraciones | **21** |
| Modelos | 27 (Usuario, Role, Cliente, Producto, Venta+Items, Factura+Items+Abonos, Entrega+Items, Devolucion+Items, Compra+Items, Gasto+Pagos+Comprobantes, LiquidacionGasto, Configuracion, LicenciaServidor, Notificacion, Consecutivo, AuditLog, User) |
| Relaciones clave | clientes→vendedor(usuarios) · ventas→cliente/items/factura/entregas · facturas→venta/items/abonos/devoluciones · devoluciones→factura/entrega · compras→proveedor/items/gasto · gastos→proveedor/compra/pagos/comprobantes · Spatie (roles/permisos pivotes UUID) |
| MySQL 8 compatible | ✅ sí. Puntos a vigilar: (1) `codigo_barras_unico` columna generada — solo se crea en drivers mysql/mariadb ✅; (2) flag compose `--default-authentication-plugin=mysql_native_password` deprecado en 8.0.34+, inválido en 8.4 — quitar; (3) sin sintaxis PostgreSQL |
| Backend↔BD | Eloquent + Query Builder; sin triggers ni procedimientos |

---

## 6. Auditoría Docker

| Hallazgo | Clasificación | Detalle y recomendación |
|---|---|---|
| `backend/Dockerfile` — **válido** (PHP 8.3-fpm-alpine + nginx + supervisor, extensiones OK, composer multi-stage, permisos storage) | CORRECTO | — |
| `Dockerfile` instala `pdo_pgsql` + `postgresql-dev` | BAJO | Ya no migrarás desde Postgres: quítalos |
| `docker-compose.yml` servicios | CORRECTO | `api` (migra al arrancar, healthcheck `/up`), `worker`, `scheduler`, `reverb`, `mysql:8.0`, `redis:7`; puertos publicados **8080** y **8081**; **MySQL/Redis SIN puertos públicos** ✅ |
| Volúmenes | CORRECTO | `mysql_data`, `redis_data`, `storage_data`→`storage/app` (persistencia fotos/comprobantes) |
| Redes | MEDIO | No declara `networks` explícita (usa default). Coolify lo maneja, pero al agregar servicios externos conviene red nombrada |
| `env_file: .env.docker` | ALTO | Si el archivo no existe, `docker compose` **falla**. Coolify inyecta envs por panel → recomendar `required: false` (Compose ≥2.24) o documentar crear el archivo |
| Interpolación `${DB_DATABASE}` del compose lee `backend/.env` | MEDIO | Mezcla el `.env` de Laravel con variables de orquestación — documentar o duplicar valores |
| `command: --default-authentication-plugin=mysql_native_password` | MEDIO | Aviso de deprecación (8.0), inválido en 8.4 — quitar y usar `caching_sha2_password` |
| Coolify-ready | 🟡 | Sí, con: context build = `backend/`, puerto 8080, healthcheck ya definido, storage persistente ya montado |

---

## 7. Auditoría de seguridad

| # | Hallazgo | Clasificación | Archivo | Recomendación |
|---|---|---|---|---|
| 1 | **`.env` raíz versionado en Git** (rastreado por `git ls-files`) y contiene credenciales `ANON_KEY` + `API_KEY` (InsForge, hoy muertas pero aún secretos) | **CRÍTICO** | `.env` + historial Git | `git rm --cached .env`, añadir `.env` a `.gitignore` raíz; considerar purgar historia (`git filter-repo`) y rotar/descartar esas claves |
| 2 | Backup SQL del proyecto en la raíz (`backup-insforge.sql/.gz`, 47 MB, contiene PII de clientes) **sin entrada en `.gitignore`** | ALTO | raíz | Moverlo fuera del repo **o** añadir `*.sql.gz`/`backup-*` al `.gitignore`; nunca subirlo a GitHub |
| 3 | `APP_DEBUG=true` + `APP_ENV=local` | MEDIO (solo local) | `backend/.env` | En servidor: `false`/`production` |
| 4 | CORS default `*` | MEDIO | `config/cors.php` | En pruebas OK; en producción fijar dominio Vercel |
| 5 | Cookies de sesión `secure` sin definir | BAJO | `config/session.php` | En HTTPS: `SESSION_SECURE_COOKIE=true` |
| 6 | `storage-public` sin auth (imagenes/logo) | CORRECTO (diseño) | StorageController | comprobantes-pago sí exige token ✅ |
| 7 | Rutas protegidas | CORRECTO | middleware `dbmodule`/`module` + policies + Gate superusuario | — |
| 8 | `.env` de backend NO versionado | CORRECTO | `backend/.gitignore` | — |
| 9 | `import.log`/`import.err` residuos en `backend/` | BAJO | — | Borrar antes de commitear |

> No se muestran valores; solo tipos de riesgo y ubicación.

---

## 8. Problemas encontrados (resumen priorizado)

1. **CRÍTICO** — `.env` raíz en Git con claves (sección 7.1).
2. **ALTO** — backup SQL en raíz sin ignorar (7.2).
3. **ALTO** — compose falla si falta `backend/.env.docker` (6).
4. **MEDIO** — `CORS_ALLOWED_ORIGINS`/`UPLOADS_DISK`/`SUPER_USER_*` ausentes del `.env` local (irán al panel de Coolify).
5. **MEDIO** — flag mysql deprecado; sin `engines` en frontend; `ignoreBuildErrors` activo.
6. **BAJO** — `pdo_pgsql` sobrante, logs de import, network sin nombrar.

---

## 9. Elementos pendientes

- Realtime real (Reverb) — el backend emite `VentaRegistrada`; el frontend aún es polling.
- Migrar los datos al servidor (2 vías: correr `app:import-sql-dump` con el backup en el servidor, o `mysqldump` desde local → import en MySQL 8).
- `php artisan storage:link` y permisos `storage/ bootstrap/cache` (el entrypoint del contenedor ya crea carpetas).
- HTTPS/SSL: lo gestiona Coolify + Vercel automáticamente.

---

## 10. Arquitectura recomendada

```
GitHub (1 repo: raíz=frontend, backend/)
   │                     │
   │ (push a main)       │ (push a main)
   ▼                     ▼
Vercel (Next.js)     Coolify en mini-PC Ubuntu
  NEXT_PUBLIC_API_URL   └─ docker-compose (contexto: backend/)
  = https://api.tudominio      ├─ api  :8080 ← SSL Coolify (api.tudominio)
                               ├─ worker / scheduler / reverb:8081
                               ├─ mysql:8.0  (NO expuesto, red interna)
                               └─ redis:7    (NO expuesto)
```

- **Contexto Coolify:** *Build Pack = Docker Compose*, **Base Directory = `backend/`**, puertos a exponer vía proxy Coolify: `8080` (y `8081` si Reverb es público). Dominio apuntando al mini-PC (DDNS/Cloudflare).
- **Laravel↔MySQL:** dentro de la red de compose por hostname `mysql` (`DB_HOST=mysql`); **no publicar 3306** al host/internet.
- **Variables:** en Coolify → Environment (importadas de `.env.docker.example` completadas), no en archivos.
- **Vercel:** proyecto apuntando al repo, *Root Directory = raíz* (Next está en la raíz), `NEXT_PUBLIC_API_URL=https://api.tudominio` en Project Settings. Deploy automático por GitHub.
- **Storage persistente:** volumen `storage_data` ya montado; para respaldo, backup del volumen o cron `mysqldump`.
- **Autodespliegue:** Coolify Webhook / GitHub App conectado al repo → push a `main` redeploya; Vercel igual por defecto.

---

## 11. Archivos a modificar posteriormente

| Archivo | Cambio |
|---|---|
| `.gitignore` (raíz) | añadir `.env`, `backup-insforge*`, `*.sql.gz`, `next-server.log` |
| Git | `git rm --cached .env` (+ opcional purga de historia) |
| `backend/Dockerfile` | quitar `pdo_pgsql`/`postgresql-dev` |
| `backend/docker-compose.yml` | quitar flag mysql deprecado; `env_file` opcional; (opcional) red nombrada |
| `backend/.env` (servidor) | APP_ENV/DEBUG/URL, CORS_ALLOWED_ORIGINS, UPLOADS_DISK, SUPER_USER_*, SESSION_SECURE_COOKIE, DB_HOST=mysql, REDIS_*, REVERB_* |
| Vercel | `NEXT_PUBLIC_API_URL` |
| `backend/import.log/err` | borrar |

---

## 12. Plan de despliegue por etapas

1. **Limpieza Git** (crítico primero): desversionar `.env`, ignorar backups, commit.
2. **Preparar repo:** borrar residuos (`import.log/err`), ajustar Dockerfile/compose, commit y push a GitHub.
3. **Mini-PC:** instalar Coolify (Docker incluido) + apuntar dominio/DDNS.
4. **Coolify → Nuevo recurso Docker Compose** desde el repo, base `backend/`; cargar variables del panel; primer deploy (migra + seed automático con `RUN_MIGRATIONS=true`; el seed crea el superusuario con `SUPER_USER_PASSWORD` definida en el panel).
5. **Datos:** cargar `backup-insforge.sql` en el MySQL del servidor (o `app:import-sql-dump`) y sincronizar consecutivos.
6. **Dominio/SSL** en Coolify para `api.tudominio` (puerto 8080).
7. **Vercel:** conectar repo, `NEXT_PUBLIC_API_URL`, deploy; login de humo contra el API del mini-PC.
8. **Pruebas de aceptación** (login, venta, factura PDF, foto, reportes) y recién entonces compartir a usuarios.
