# Créditos y Abonos — Propuesta de implementación

## Estado actual

- Una factura con `condicionPago === "Credito"` se marca como **PENDIENTE**
- El campo `facturas.abono` se edita manualmente desde Liquidaciones
- No hay historial de pagos ni trazabilidad

## Problemas

- No se sabe cuándo ni cómo se hizo cada abono
- El cálculo del saldo pendiente es manual
- No hay control sobre quién registró el abono
- Se puede escribir cualquier valor sin restricción

## Propuesta de implementación

### Nueva tabla: `abonos`

```sql
CREATE TABLE public.abonos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  factura_id UUID NOT NULL REFERENCES public.facturas(id) ON DELETE CASCADE,
  monto NUMERIC NOT NULL CHECK (monto > 0),
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  metodo_pago TEXT NOT NULL DEFAULT 'Efectivo',
  registrado_por UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);
```

### Quién registra

Hay dos opciones:

| Opción | Quién | Ventaja | Desventaja |
|--------|-------|---------|------------|
| **A** | Solo Administrador | Control centralizado, menos errores | Cuello de botella si hay muchos abonos |
| **B** | Administrador + Vendedor | El vendedor puede recibir abonos en campo | Puede haber errores o abonos duplicados |

**Recomendación:** Opción A (solo admin por ahora). Si después se necesita, se habilita al vendedor con permisos específicos.

### Flujo propuesto

```
1. Admin abre factura con badge PENDIENTE
2. Ve botón "Abonar" → modal con:
   - Total factura y saldo pendiente
   - Input: monto
   - Input: fecha (default hoy)
   - Select: método de pago (Efectivo / Transferencia / Cheque / Tarjeta / Otro)
   - Historial de abonos anteriores (si existen)
3. Guardar → insert en abonos + actualiza facturas.abono
4. Si abono >= saldo pendiente → condicionPago = "Pagado"
```

### En Liquidaciones

- La columna Abono deja de ser editable directamente
- Muestra el total abonado (suma de `abonos.monto` para esa factura)
- Se puede ver un resumen por grupo: Total Créditos, Total Abonado, Saldo Pendiente

### En Facturación

- En el detalle de factura, agregar pestaña/sección "Abonos"
- Tabla con historial: fecha, monto, método, quién registró
- Botón "Nuevo Abono" si está pendiente

### Consideraciones

- **Seguridad:** RLS en `abonos` con `is_admin()` (solo admin puede insertar/ver)
- **FK constraints:** `ON DELETE CASCADE` si se elimina la factura se eliminan los abonos
- **Actualización automática:** Usar RPC `SECURITY DEFINER` para el INSERT + UPDATE en una transacción
- **Historial completo:** Nunca se borran abonos, solo se pueden agregar nuevos

## Alternativas consideradas

### A. Seguir con input editable (como ahora)
- Simple de implementar
- Sin trazabilidad, propenso a errores

### B. Tabla separada con modal (recomendado)
- Trazabilidad completa
- Control de montos (no puede abonar más del saldo)
- Registro de método de pago y responsable
- Más trabajo inicial

### C. Tabla separada + flujo tipo POS
- Similar a B pero con interfaz simplificada (tipo caja registradora)
- Ideal si hay volumen alto de abonos diarios
- Requiere más UI/UX
