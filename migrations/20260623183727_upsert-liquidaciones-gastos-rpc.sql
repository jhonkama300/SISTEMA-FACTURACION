CREATE OR REPLACE FUNCTION public.upsert_liquidaciones_gastos(
  p_vendedor TEXT,
  p_fecha DATE,
  p_gastos_viaje NUMERIC,
  p_descuento_salud NUMERIC
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.liquidaciones_gastos (vendedor, fecha, gastos_viaje, descuento_salud, updated_at)
  VALUES (p_vendedor, p_fecha, p_gastos_viaje, p_descuento_salud, now())
  ON CONFLICT (vendedor, fecha) DO UPDATE SET
    gastos_viaje = EXCLUDED.gastos_viaje,
    descuento_salud = EXCLUDED.descuento_salud,
    updated_at = now();
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_liquidaciones_gastos(TEXT, DATE, NUMERIC, NUMERIC) TO authenticated;
