# Cambios en la vista de Ventas (`ventas/page.tsx`)

## Problema original

El popover de búsqueda de cliente solo mostraba hasta 1000 registros (límite por defecto de InsForge/Supabase). La consulta usaba `clientes.select()` sin paginación, truncando los clientes que excedían ese límite.

Además, el `while (true)` con consultas secuenciales por `range()` congelaba la UI al cargar todos los registros.

## Solución aplicada

### 1. Carga inicial limitada (línea 186)

```ts
// Antes (problema):
clientes.select()

// Después (solución):
clientes.select().order("created_at", { ascending: false }).limit(50)
```

- **`limit(50)`**: solo carga los primeros 50 clientes al abrir el popover
- **`order()`**: ordena por fecha de creación (más recientes primero)
- Sin paginación: la carga es instantánea, no congela la UI

### 2. Búsqueda server-side (líneas 249-297)

Se agregó un `useEffect` con debounce de 300ms que consulta la base de datos con `ilike` cuando el usuario escribe:

```ts
useEffect(() => {
  if (!busquedaCliente.trim()) { setClientesBusqueda([]); return }
  if (clienteSearchRef.current) clearTimeout(clienteSearchRef.current)

  clienteSearchRef.current = setTimeout(async () => {
    const { data } = await insforge.database
      .from("clientes")
      .select()
      .or(`nombre.ilike.%${search}%,codigo.ilike.%${search}%,negocio.ilike.%${search}%,nit.ilike.%${search}%`)
      .limit(50)
    setClientesBusqueda(mapped)
  }, 300)
}, [busquedaCliente])
```

- **Búsqueda en servidor** (`ilike`): busca en `nombre`, `codigo`, `negocio`, `nit`
- **Debounce 300ms**: evita consultas innecesarias mientras el usuario escribe
- **`limit(50)`**: máximo 50 resultados, rapidez garantizada
- **Resultados únicos**: cada `id` viene directo de la BD, sin duplicados

### 3. `clientesFiltrados` actualizado (línea 294)

```ts
const clientesFiltrados = useMemo(() => {
  if (!busquedaCliente) return clientes      // sin búsqueda → primeros 50
  return clientesBusqueda                    // con búsqueda → resultados server-side
}, [busquedaCliente, clientes, clientesBusqueda])
```

## Resultados

| Aspecto | Antes | Después |
|---------|-------|---------|
| Carga inicial | Hasta 1000 clientes (lento) | 50 clientes (rápido) |
| Búsqueda | Client-side (filtra en memoria) | Server-side (`ilike` en BD) |
| Rendimiento | Se congelaba con muchos clientes | Siempre rápido (máx 50) |
| Error de keys | Duplicados `53155e6e...` | IDs únicos de la BD |

## Archivos modificados

- `app/dashboard/ventas/page.tsx` — lógica principal de la venta
- `app/api/productos/reset-stock/route.ts` — endpoint para resetear stock (opcional)
- `scripts/reset-stock-all.ts` — script para ejecutar fuera de Next.js