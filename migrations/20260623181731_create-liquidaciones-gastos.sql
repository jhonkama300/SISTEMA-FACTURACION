CREATE TABLE public.liquidaciones_gastos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendedor TEXT NOT NULL,
  fecha DATE NOT NULL,
  gastos_viaje NUMERIC DEFAULT 0 NOT NULL,
  descuento_salud NUMERIC DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT unique_vendedor_fecha UNIQUE (vendedor, fecha)
);

ALTER TABLE public.liquidaciones_gastos ENABLE ROW LEVEL SECURITY;

CREATE POLICY liquidaciones_gastos_select ON public.liquidaciones_gastos
  FOR SELECT TO authenticated
  USING (is_admin());

CREATE POLICY liquidaciones_gastos_insert ON public.liquidaciones_gastos
  FOR INSERT TO authenticated
  WITH CHECK (is_admin());

CREATE POLICY liquidaciones_gastos_update ON public.liquidaciones_gastos
  FOR UPDATE TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

CREATE POLICY liquidaciones_gastos_delete ON public.liquidaciones_gastos
  FOR DELETE TO authenticated
  USING (is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.liquidaciones_gastos TO authenticated;
