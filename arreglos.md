# Arreglos Realizados - Sistema Facturación

## 1. Ventas - Doble clic en "Procesar Venta"
**Archivo:** `app/dashboard/ventas/page.tsx`
**Problema:** En móvil, al presionar varias veces "Procesar Venta" se creaban ventas duplicadas.
**Solución:**
- Se agregó `isProcessingRef` (useRef) para bloquear ejecuciones concurrentes.
- En el `finally`, el ref se resetea con `setTimeout(() => { ... }, 100)` en lugar de inmediato, para dar tiempo a React de re-renderizar el botón deshabilitado.

## 2. Ventas - Facturas sin consecutivo (Date.now)
**Archivo:** `app/dashboard/ventas/page.tsx`
**Problema:** Se cambió la generación de `no_factura` a `FAC-${Date.now()}`, rompiendo el consecutivo.
**Solución:** Se restauró la consulta a la BD de la última factura para obtener el siguiente número secuencial:
```
FAC-000001, FAC-000002, ...
```

## 3. Ventas - Búsqueda de productos del lado del servidor
**Archivo:** `app/dashboard/ventas/page.tsx`
**Problema:** `selectAll("productos")` cargaba TODOS los productos al abrir la página, causando lentitud.
**Solución:**
- Se eliminó `selectAll("productos")` de la carga inicial.
- La búsqueda en el modal de productos ahora consulta al servidor con `.ilike` (igual que los clientes), requiriendo ≥2 caracteres.
- Los códigos rápidos ahora hacen una consulta `.in()` al servidor.
- Se eliminó `handleAddProducto` y `productosFiltrados` (código muerto).

## 4. Ventas - Productos seleccionados se perdían al cambiar búsqueda
**Archivo:** `app/dashboard/ventas/page.tsx`
**Problema:** Al seleccionar productos con una búsqueda (ej: "palo") y luego buscar otro término (ej: "algodón"), los productos de la primera búsqueda se perdían al presionar "Agregar".
**Solución:** Se agregó `productosCacheRef` (Map interno) que acumula todos los productos encontrados a través de las búsquedas. Al presionar "Agregar" se usa el cache en lugar de solo los resultados actuales. El cache se limpia al cerrar el modal.

## 5. Ventas - Drawer móvil ocultaba botón "Agregar"
**Archivo:** `app/dashboard/ventas/page.tsx`
**Problema:** En la versión móvil, el botón "Agregar" del modal de productos quedaba fuera de la pantalla.
**Solución:** Se cambió el contenedor de `max-h-[82dvh]` a `flex-1 min-h-0` y la lista de productos de `max-h-[50dvh]` a `overflow-y-auto flex-1`, igualando el layout del Drawer móvil con el Dialog de escritorio.

## 6. Limpieza de código muerto
**Archivo:** `app/dashboard/ventas/page.tsx`
- Se eliminaron imports de `AlertDialog` (ya no se usa el diálogo de confirmación).
- Se eliminó el estado `confirmVentaOpen`.

## 7. Realtime - Refetch excesivo por eventos
**Archivo:** `hooks/use-realtime-data.ts`
**Problema:** Cada evento de BD disparaba un refetch inmediato, causando múltiples cargas seguidas.
**Solución:** Se agregó debounce de 800ms en el manejador de eventos realtime. Los eventos cercanos se agrupan en una sola recarga.

## 8. Realtime - Columnas innecesarias en selectAll
**Archivo:** `app/dashboard/ventas/page.tsx`
**Problema:** `selectAll` traía todas las columnas de productos y usuarios.
**Solución:** Se especificaron solo las columnas necesarias en las consultas `selectAll`.

## 9. Reportes - Excel de entregas sin columna Neto
**Archivo:** `app/dashboard/reportes/page.tsx`
**Problema:** El Excel de entregas no mostraba la columna "Neto" (Total - V. Devuelto), y "V. Devuelto" no reflejaba la resta.
**Solución:** Se agregó la columna "Neto" en el header y los datos, calculando `total - devuelto` por fila.

## 10. Corrección de facturas duplicadas en BD
**Script temporal:** Se limpiaron facturas duplicadas generadas por el bug de doble clic:
- Se eliminaron FAC-984122 a FAC-984126 (5 duplicados, con sus ventas).
- Se renumeraron FAC-984127 a FAC-984140 → FAC-984122 a FAC-984135.
- Se actualizaron las 21 facturas con formato timestamp (FAC-17819...) a consecutivo secuencial (FAC-984120 a FAC-984140).

## 11. Eliminación de factura FAC-984120
Se eliminó la factura FAC-984120 vía DELETE directo a la API sin alterar otras tablas.

## Pendiente
- Probar flujo de ventas completo (agregar productos → procesar → verificar factura).
- Verificar `selectAll` con tablas vacías.
- Monitorear reconexión de subscripciones realtime.
- Errores TS preexistentes en `admin-dashboard.tsx` (no relacionados).
