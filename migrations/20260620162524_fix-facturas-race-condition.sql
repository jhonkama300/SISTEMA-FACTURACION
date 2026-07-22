CREATE SEQUENCE IF NOT EXISTS public.facturas_no_factura_seq
  START WITH 1
  INCREMENT BY 1
  NO MINVALUE
  NO MAXVALUE
  CACHE 1;

SELECT setval('public.facturas_no_factura_seq', COALESCE(
  (SELECT MAX(CAST(regexp_replace(no_factura, '^FAC-', '') AS integer))
   FROM public.facturas
   WHERE no_factura ~ '^FAC-\d+$'),
  0
));

CREATE OR REPLACE FUNCTION public.next_factura_no()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT 'FAC-' || LPAD(nextval('public.facturas_no_factura_seq')::text, 6, '0');
$$;

REVOKE EXECUTE ON FUNCTION public.next_factura_no() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.next_factura_no() TO authenticated;

DELETE FROM public.facturas f1
USING (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY no_factura ORDER BY created_at DESC NULLS LAST, id DESC
  ) as rn
  FROM public.facturas
) f2
WHERE f1.id = f2.id AND f2.rn > 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'facturas_no_factura_key'
    AND connamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
  ) THEN
    ALTER TABLE public.facturas
      ADD CONSTRAINT facturas_no_factura_key UNIQUE (no_factura);
  END IF;
END $$;
