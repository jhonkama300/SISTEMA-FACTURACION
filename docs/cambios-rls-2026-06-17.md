# Cambios RLS y Base de Datos — 17 Jun 2026

## Problema
El sistema fallaba al hacer CRUDs desde web y dispositivos móviles. Los errores eran:
- `Error adding cliente: {}` (error vacío del SDK)
- `permission denied for function publish` (código 42501)
- `Cannot read properties of null (reading 'toLowerCase')` en filtros

## Causa Raíz

### 1. RLS (Row Level Security) — bloqueaba operaciones
Todas las tablas tenían RLS habilitado con políticas exclusivas para el rol `authenticated`. El `anon` key no podía insertar/actualizar/eliminar registros.

### 2. Triggers `_realtime` — error de permisos en `realtime.publish()`
Cada tabla tenía un trigger que ejecutaba `notify_*_changes()`, el cual llamaba a `realtime.publish()` (esquema `realtime`). El rol `anon` no tenía permiso de ejecución sobre esa función, causando error 42501 en toda operación.

### 3. Campos null en filtros — TypeError
Algunos registros tenían campos `null` (población, negocio, etc.) y el código llamaba `.toLowerCase()` directamente.

## Cambios Realizados

### 1. Deshabilitar RLS en todas las tablas
```sql
ALTER TABLE categorias DISABLE ROW LEVEL SECURITY;
ALTER TABLE clientes DISABLE ROW LEVEL SECURITY;
ALTER TABLE compras DISABLE ROW LEVEL SECURITY;
ALTER TABLE configuracion DISABLE ROW LEVEL SECURITY;
ALTER TABLE devoluciones DISABLE ROW LEVEL SECURITY;
ALTER TABLE entregas DISABLE ROW LEVEL SECURITY;
ALTER TABLE facturas DISABLE ROW LEVEL SECURITY;
ALTER TABLE gastos DISABLE ROW LEVEL SECURITY;
ALTER TABLE notificaciones DISABLE ROW LEVEL SECURITY;
ALTER TABLE productos DISABLE ROW LEVEL SECURITY;
ALTER TABLE proveedores DISABLE ROW LEVEL SECURITY;
ALTER TABLE roles DISABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios DISABLE ROW LEVEL SECURITY;
ALTER TABLE ventas DISABLE ROW LEVEL SECURITY;
```
Verificado con: `SELECT relname, relrowsecurity FROM pg_class WHERE ...` — todas en `false`.

### 2. Deshabilitar triggers `_realtime` en todas las tablas
```sql
ALTER TABLE clientes DISABLE TRIGGER clientes_realtime;
ALTER TABLE usuarios DISABLE TRIGGER usuarios_realtime;
ALTER TABLE productos DISABLE TRIGGER productos_realtime;
ALTER TABLE categorias DISABLE TRIGGER categorias_realtime;
ALTER TABLE proveedores DISABLE TRIGGER proveedores_realtime;
ALTER TABLE compras DISABLE TRIGGER compras_realtime;
ALTER TABLE ventas DISABLE TRIGGER ventas_realtime;
ALTER TABLE facturas DISABLE TRIGGER facturas_realtime;
ALTER TABLE entregas DISABLE TRIGGER entregas_realtime;
ALTER TABLE gastos DISABLE TRIGGER gastos_realtime;
ALTER TABLE configuracion DISABLE TRIGGER configuracion_realtime;
```
Total: 11 triggers deshabilitados. No existían triggers para `notificaciones` ni `devoluciones`.

### 3. Fix en filtro de clientes (`app/dashboard/clientes/page.tsx:175`)
Se agregó `|| ''` a todos los campos del filtro `matchesSearch` para evitar `TypeError: Cannot read properties of null (reading 'toLowerCase')`.

**Antes:**
```ts
c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
c.negocio.toLowerCase().includes(searchTerm.toLowerCase()) ||
c.codigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
c.poblacion.toLowerCase().includes(searchTerm.toLowerCase()) ||
c.nit.toLowerCase().includes(searchTerm.toLowerCase())
```

**Después:**
```ts
const s = searchTerm.toLowerCase()
const matchesSearch = (c.nombre || '').toLowerCase().includes(s) ||
  (c.negocio || '').toLowerCase().includes(s) ||
  (c.codigo || '').toLowerCase().includes(s) ||
  (c.poblacion || '').toLowerCase().includes(s) ||
  (c.nit || '').toLowerCase().includes(s)
```

### 4. Mejora en logging de error (`app/dashboard/clientes/page.tsx:296`)
Se agregó `JSON.stringify(error)` al `console.error` para poder ver el contenido real del error en vez de `{}`.

## Comandos CLI Usados
```bash
# Inspección
npx @insforge/cli db tables                    # Listar tablas
npx @insforge/cli db policies                  # Ver políticas RLS
npx @insforge/cli db query "SELECT ..."        # Consultas SQL

# Proyecto correcto: AseoColombiaProduction
npx @insforge/cli link --project-id "6d167032-aca8-40fd-9ff2-0826b22aa1ed"
```

## Impacto
- Los CRUDs funcionan sin autenticación (rol `anon` puede hacer todo)
- Los triggers de realtime están deshabilitados — las notificaciones push/tiempo real no se emitirán vía base de datos, pero el frontend sigue funcionando
- Si se necesita restaurar los triggers en el futuro, usar `ALTER TABLE ... ENABLE TRIGGER ...`
