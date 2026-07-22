ALTER TABLE public.liquidaciones_gastos ADD COLUMN IF NOT EXISTS descuento_vendedor numeric DEFAULT 0;

ALTER TABLE public.liquidaciones_gastos ADD COLUMN IF NOT EXISTS efectivo_recibido numeric DEFAULT 0;

CREATE OR REPLACE FUNCTION public.upsert_liquidaciones_gastos(
  p_vendedor text,
  p_fecha date,
  p_gastos_viaje numeric,
  p_descuento_salud numeric,
  p_descuento_vendedor numeric DEFAULT 0,
  p_efectivo_recibido numeric DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.liquidaciones_gastos (
    vendedor, fecha, gastos_viaje, descuento_salud,
    descuento_vendedor, efectivo_recibido, updated_at
  )
  VALUES (
    p_vendedor, p_fecha, p_gastos_viaje, p_descuento_salud,
    p_descuento_vendedor, p_efectivo_recibido, now()
  )
  ON CONFLICT (vendedor, fecha) DO UPDATE SET
    gastos_viaje = EXCLUDED.gastos_viaje,
    descuento_salud = EXCLUDED.descuento_salud,
    descuento_vendedor = EXCLUDED.descuento_vendedor,
    efectivo_recibido = EXCLUDED.efectivo_recibido,
    updated_at = now();
END;
$$;
