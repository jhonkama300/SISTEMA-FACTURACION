# Facturación API (Laravel 12 + MySQL)

Backend del sistema de facturación migrado desde Next.js + InsForge/PostgreSQL.
Implementa el esquema de `docs/propuesta-esquema-mysql.sql` y la arquitectura
descrita en `docs/auditoria-migracion-laravel.md`.

## Requisitos

- PHP 8.2+ (producción: 8.3) con extensiones `pdo_mysql`, `mbstring`, `bcmath`,
  `gd`, `zip`, `intl`, `opcache`, `pcntl`.
- Composer 2.
- MySQL 8 (desarrollo local validado en MariaDB 10.4).
- Redis 7 (colas, caché, sesiones y Reverb).

## Local (XAMPP)

```powershell
Copy-Item .env.example .env
& C:\xampp\php\php.exe C:\xampp\php\composer.phar install
& C:\xampp\php\php.exe artisan key:generate
& C:\xampp\php\php.exe artisan migrate:fresh --seed
& C:\xampp\php\php.exe artisan serve
```

- API: `http://127.0.0.1:8000/api/v1/health`
- OpenAPI UI: `http://127.0.0.1:8000/docs/api`

## Docker / Coolify

```powershell
Copy-Item .env.docker.example .env.docker
# completar APP_KEY, DB_PASSWORD, MYSQL_ROOT_PASSWORD, REVERB_*, SUPER_USER_*
docker compose build
docker compose up -d
```

Servicios: `api` (nginx + php-fpm en `:8080`), `worker` (cola), `scheduler`,
`reverb` (`:8081`), `mysql` (8.0), `redis` (7). El contenedor `api` ejecuta las
migraciones al arrancar (`RUN_MIGRATIONS=true`) y espera a MySQL.

En Coolify: crear el recurso desde el repositorio usando `backend/` como base
directory, configurar las variables de `.env.docker.example` en el panel y
exponer el puerto `8080` (más `8081` si Reverb es público).

## Pruebas y calidad

```powershell
& C:\xampp\php\php.exe artisan migrate:fresh --seed --force
& C:\xampp\php\php.exe vendor\bin\pest
& C:\xampp\php\php.exe vendor\bin\pint
& C:\xampp\php\php.exe artisan scramble:export --path=docs/openapi.generated.json
```

## Estructura

- `app/Models`: entidades del dominio con relaciones y casts.
- `app/Policies`: autorización por permiso (Spatie) con `Gate::before` para el
  super usuario.
- `database/migrations`: 31 tablas, FKs e índices.
- `database/seeders`: roles, permisos, consecutivos, configuración, licencia y
  super usuario.
- `docs/openapi.yaml`: contrato base; `docs/openapi.generated.json` lo genera
  Scramble a partir de las rutas.
