# Cambios realizados - Sesión completa

## Módulo de Entregas (`app/dashboard/entregas/page.tsx`)

### Interface `Entrega`
- Agregado `totalDevuelto?: number` para rastrear el total acumulado devuelto
- Agregado `cantidadDevuelta?: number` a cada producto en el array `productos`
- Campo `devolucion` (objeto único) reemplazado por `devoluciones` (array de objetos)
- Propiedades de productos: `{ nombre, codigo, cantidad, precioUnitario, cantidadDevuelta? }`

### Data Loading (`loadEntregasData`)
- Mapea `total_devuelto` y `cantidad_devuelta` desde la base de datos
- Agrupa devoluciones por `entrega_id` (o por `factura_id` como fallback)
- Al no encontrar devoluciones por `entrega_id`, usa `FID:{factura_id}` como key alternativa
- Búsqueda jerárquica: `entrega.id` → `FACTURA:{consecutivo}` → `{consecutivo}` → `FID:{factura.id}` → `FACTURA:{noFactura}` → `{noFactura}`
- Fallback al valor del documento `total_devuelto` si el cálculo desde devoluciones no encuentra datos

### Vinculación con Factura Original
- Al crear devolución desde entrega, actualiza la factura:
  - `devolucion_estado: "Aprobada"`
  - `vr_devolucion` y `total_devuelto` con suma acumulada de todas las devoluciones
  - Consulta en tiempo real las devoluciones de esa factura para calcular el total

### Manejo de errores de esquema
- `total_devuelto` no existe en `entregas` → reintento sin ese campo
- `entrega_id` no existe en `devoluciones` → reintento sin ese campo
- El código funciona con ambas rutas (directa y fallback)

### Input de cantidad (devolución dialog)
- Cambiado a `type="text"` con `inputMode="numeric"` (antes era `type="number"`)
- Permite borrar el `0` y escribir un número nuevo sin que se resetee automáticamente
- Parseo: `parseInt(raw, 10)`, solo aplica si es número válido

### Detalle de Entrega (modal)
- Muestra cantidades restantes por producto: `original - cantidadDevuelta`
- Badges amarillos en productos devueltos con cantidad
- Muestra `"Dev. {cantidad}"` en ámbar
- Total ajustado: original tachado + valor neto
- Botón "Crear devolución" en el modal para distribuidor

### Variables de estado
- `entregaExpandId` para expandir filas en tabla
- `filtroEstado` y `filtroDistribuidor` para filtros
- `entregaTabInitRef` y `entregaLoadIdRef` para control de carga inicial
- `detalleDevProductos` para productos devueltos en el detalle de factura

---

## Módulo de Devoluciones (`app/dashboard/devoluciones/page.tsx`)

### Listado de Devoluciones
- Nueva columna "Factura / Entrega" que muestra el consecutivo o referencia a la entrega
- En el detalle, muestra referencia al `entregaId` cuando existe

---

## Módulo de Facturación (`app/dashboard/facturacion/page.tsx`)

### Acumulación de Devoluciones por Factura
- Al crear devolución desde factura (`handleCrearDevolucion`):
  - Busca si ya existe una devolución con `factura_id` = ID de la factura actual
  - Si existe: **actualiza** el mismo registro (acumula productos y total)
  - Si no existe: crea una nueva devolución
  - Al acumular, si el mismo producto (mismo código + nombre) ya está en la devolución, suma `cantidadDevuelta` y `subtotal`
  - Si es un producto nuevo, lo agrega al array `productos`

### Nota Crédito PDF (`handleDescargarNotaCreditoPDF`)
- Ahora consulta **todas** las devoluciones vinculadas a la factura (no solo una)
- Suma los `total` de cada devolución para el valor de la nota crédito
- Fusiona productos devueltos: si el mismo producto aparece en varias devoluciones, suma cantidades y subtotales
- Muestra solo los productos con `cantidadDevuelta > 0`

### Detalle de Factura (modal)
- Nueva sección **"Productos Devueltos"** en ámbar entre los productos originales y los totales
- Tabla: # / Código / Descripción / Devueltos / Subtotal
- Productos originales ahora incluyen columna **"Dev."** (ámbar) con cantidad devuelta
- Columna **"Cant."** ahora muestra cantidad restante (original − devuelta)
- Subtotal y `totalLinea` se calculan con cantidad restante
- Nota Crédito line: `NOTA CRÉDITO - $X` en ámbar entre IVA y Total Final
- **Total Factura** ahora es: `vrFactura − totalDevuelto`

### Factura PDF descargable (`handleDescargarFacturaPDF`)
- Consulta devoluciones vinculadas a la factura y ajusta cantidades de productos
- Muestra `dev:{cantidad}` en pequeño bajo la cantidad si hay devolución
- Línea **"NOTA CRÉDITO DE:"** en ámbar bajo subtotal
- **Total**: `vrFactura − totalDevuelto`
- Los totales de línea se calculan con cantidad restante

---

## Módulo de Reportes (`app/dashboard/reportes/page.tsx`)

### Interface `Entrega` (reportes)
- Agregados: `totalDevuelto`, `productos`, `cantidadProductos`, `devolucionesCount`, `devoluciones` (con productos)
- `devoluciones` ahora incluye: `{ consecutivo, total, productos: [{ nombre, codigo, cantidadDevuelta, subtotal }] }`

### Data Loading (reportes)
- Al cargar entregas, también carga todas las devoluciones
- Agrupa devoluciones por `entrega_id` con productos incluidos
- Calcula `totalDevuelto`, `cantidadProductos` y `devolucionesCount` por entrega

### Tab de Entregas (UI)

#### Filtros en barra superior
- **Estado**: Todos / Pendientes / Entregadas / Canceladas
- **Distribuidor**: Todos / lista dinámica de distribuidores únicos
- Case-insensitive: las comparaciones usan `.toLowerCase()`
- Los exports (PDF, CSV) respetan los filtros activos

#### Tabla principal
- Columnas: ▶ / Consecutivo / Cliente / Distribuidor / Estado / Total / V. Devuelto / **Neto** / **Unid.** / **Dev.** / Fecha
- **V. Devuelto**: en ámbar
- **Neto**: en verde (Total − V. Devuelto)
- **Unid.**: cantidad total de unidades
- **Dev.**: badge amarillo con conteo de devoluciones
- Sticky header (`sticky top-0 z-10 bg-card`)
- Scroll vertical con altura máxima (`max-h-[600px]`)
- Paginación con `Paginate` component

#### Filas expandibles
- Click en fila → expande/colapsa
- Triángulo ▶/▼ en primera columna
- Detalle expandido inline (dentro de la misma tabla):
  - **Productos**: Nombre / Orig / Dev (ámbar) / Restante / Valor
  - **Devoluciones**: Consecutivo / Productos devueltos (nombre x cantidad) / Total
  - **Neto final** al final del detalle

#### Estados
- `filtroEstado` (string): "todos" | "Pendiente" | "Entregada" | "Cancelada"
- `filtroDistribuidor` (string): "todos" | nombre del distribuidor
- `entregaExpandId` (string | null): ID de la entrega expandida

### PDF descargable de Entregas

#### Encabezado
- Marco negro alrededor de cada página (borde 0.8mm)
- Recuadro de título: período (si está activo) + "REPORTE DE ENTREGAS" centrado
- Filtros: Estado, Distribuidor, Registros

#### Tabla principal
- Columnas: Consec. / Cliente / Distribuidor / Estado / **Total** / **V. Devuelto** / **Neto** / **Unid.** / **Dev.**
- Anchos proporcionales:
  | Columna | Ancho | Alineación |
  |---------|-------|-----------|
  | Consec. | 8% | izquierda |
  | Cliente | 20% | izquierda |
  | Distribuidor | 20% | izquierda |
  | Estado | 8% | izquierda |
  | Total | 14% | derecha |
  | V. Devuelto | 11% | derecha |
  | Neto | 11% | derecha |
  | Unid. | 4% | centro |
  | Dev. | 4% | centro |
- Header con fondo negro, texto blanco
- Fila de totales al final (mismo estilo)
- Texto truncado con `…` si excede el ancho de la columna

#### Productos por Entrega
- Label "Productos" en negrita
- Por producto: Nombre / Orig: N / Dev: N / Restante / Valor
- Page break automático: si no cabe un producto, continúa en la siguiente página
- Separación: 5mm antes del header "Productos", página nueva si es necesario

#### Devoluciones por Entrega
- Label "Devoluciones" en negrita
- Por devolución: Consecutivo / Productos devueltos (nombre x cantidad) / Total
- Page break automático: si no cabe una devolución, continúa en la siguiente página
- Separación: 2mm + 4mm después de productos

#### Neto Final
- Label "Neto final:" en negrita, alineado a la derecha
- Espaciado: 2mm antes, 5mm después
- 3mm de separación antes de la siguiente entrega

#### Header repetido
- Se dibuja el header de la tabla cuando una nueva entrega comienza al inicio de una página
- Esto ocurre cuando los detalles (productos/devoluciones) overflow a una nueva página

#### Función de truncado
```typescript
const truncate = (text: string, maxWidth: number, fontSize: number): string => {
  const charW = fontSize * 0.24
  const maxChars = Math.floor(maxWidth / charW)
  return text.length > maxChars ? text.substring(0, maxChars - 1) + "…" : text
}
```

#### Colores
- Todo en blanco y negro (consistente con otros reportes)
- Header de tabla: fondo negro, texto blanco
- Headers de secciones (Productos, Devoluciones): texto negro negrita

### Filtro de fechas en tab Entregas
- Por defecto desactivado al entrar a la tab (primera vez)
- Inputs Desde/Hasta: se ven grises y vacíos cuando inactivo
- Botón X para limpiar/desactivar el filtro de fechas
- Al establecer fechas: `handleDateChange` activa `rangeActive = true`
- Botones de presets (Hoy, Semana, Mes, etc.) ocultos en la tab Entregas
- Periodo en exports: solo se muestra si `rangeActive = true`

### Exportaciones

#### PDF
- Usa jsPDF directo (no `exportHtmlLikeReport`)
- `autoTable(pdf, {...})` para tablas
- `(pdf as any).lastAutoTable.finalY` para trackear posición

#### CSV
- Columnas: Consecutivo / Cliente / Distribuidor / **Total** / **V. Devuelto** / **Neto** / **Unid.** / **Dev.** / Estado / Fecha
- Neto calculado como `Total − V. Devuelto`

#### Dependencias de exportación
- `exportPDF` depende de: `activeTab, dateRange, companyConfig, user, ..., entregas, filtroEstado, filtroDistribuidor`
- `exportCSV` depende de: `..., entregas, filtroEstado, filtroDistribuidor`

---

## Base de datos (InsForge)

### Columnas agregadas al esquema
- `entregas.total_devuelto` (NUMERIC, DEFAULT 0)
- `devoluciones.entrega_id` (TEXT)

### Datos actualizados vía SQL
```sql
UPDATE entregas SET total_devuelto = 17000, productos = '...'::jsonb WHERE id = '...';
UPDATE devoluciones SET entrega_id = '...' WHERE consecutivo IN ('DEV-001','DEV-002','DEV-003');
UPDATE facturas SET devolucion_estado = 'Aprobada', vr_devolucion = 17000, total_devuelto = 17000 WHERE no_factura = 'FAC-983832';
```

---

## Correcciones y Bug Fixes

### autoTable
- **Problema**: `(pdf as any).autoTable({...})` lanzaba `pdf.autoTable is not a function`
- **Causa**: `jspdf-autotable` está importado como función standalone, no como plugin
- **Fix**: Cambiado a `autoTable(pdf, {...})`

### Overflow de columnas en PDF
- **Problema**: Valores Neto y Unid. se pegaban visualmente (ej: `2.424.799,98297`)
- **Causa**: Columnas muy angostas para valores monetarios largos
- **Fix**: 
  - Redistribución de anchos (Neto y Unid. ahora tienen 11% y 4%)
  - Función `truncate()` que acorta texto según el ancho disponible
  - Función `drawCell()` con padding centralizado

### Page break en detalle
- **Problema**: Productos/devoluciones se cortaban al final de página
- **Fix**: Chequeo de espacio ANTES de dibujar cada producto/devolución
  ```javascript
  if (y + 8 > y0 + h0 - pad) { addPage() }
  ```

### Encabezado en página nueva
- **Problema**: Cuando productos/devoluciones overflow a nueva página, la siguiente entrega no tenía header
- **Fix**: 
  ```javascript
  if (y < cy + 10) { drawHeader() }
  else if (y + ROW_H + 30 > y0 + h0 - pad) { addPage(); drawHeader() }
  ```

### Case-insensitive en filtros
- Estado y Distribuidor: comparación con `.toLowerCase()` para evitar problemas de mayúsculas/minúsculas

### Input de cantidad
- Cambiado de `type="number"` a `type="text"` + `inputMode="numeric"`
- Permite borrar el 0 y escribir un nuevo valor

---

## Encoding
- Todos los archivos `.tsx` convertidos a UTF-8 sin BOM
- Caracteres especiales (ñ, ó, í, á, é) preservados correctamente
- Archivos convertidos: `reportes/page.tsx`, `entregas/page.tsx`, `facturacion/page.tsx`, `devoluciones/page.tsx`, `layout.tsx`

---

## Archivos modificados
| Archivo | Cambios principales |
|---------|-------------------|
| `app/dashboard/entregas/page.tsx` | Interface, data loading, devolución creation, vinculación factura, errores de esquema |
| `app/dashboard/facturacion/page.tsx` | Acumulación devoluciones, nota crédito, detalle factura, PDF descargable |
| `app/dashboard/devoluciones/page.tsx` | Columna entrega, referencia en detalle |
| `app/dashboard/reportes/page.tsx` | Tab entregas, filtros, tabla expandible, PDF con detalle, CSV |
| `app/layout.tsx` | UTF-8 encoding |
| `docs/cambios-completos.md` | Este documento |
