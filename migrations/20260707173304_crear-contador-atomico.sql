CREATE TABLE IF NOT EXISTS public.consecutivos (
  nombre TEXT PRIMARY KEY,
  ultimo_valor INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE public.consecutivos ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.siguiente_consecutivo(
  nombre_tabla TEXT,
  prefijo TEXT,
  digitos INTEGER DEFAULT 3
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  siguiente INTEGER;
BEGIN
  INSERT INTO public.consecutivos (nombre, ultimo_valor)
  VALUES (nombre_tabla, 0)
  ON CONFLICT (nombre) DO NOTHING;

  UPDATE public.consecutivos
  SET ultimo_valor = ultimo_valor + 1
  WHERE nombre = nombre_tabla
  RETURNING ultimo_valor INTO siguiente;

  RETURN prefijo || LPAD(siguiente::TEXT, digitos, '0');
END;
$$;

GRANT ALL ON TABLE public.consecutivos TO authenticated;

GRANT ALL ON FUNCTION public.siguiente_consecutivo TO authenticated;

INSERT INTO public.consecutivos (nombre, ultimo_valor)
SELECT 'entregas', COALESCE(
  (SELECT MAX(NULLIF(regexp_replace(consecutivo, '^ENT-0*', ''), ''))::INTEGER FROM public.entregas),
  0
)
ON CONFLICT (nombre) DO NOTHING;
