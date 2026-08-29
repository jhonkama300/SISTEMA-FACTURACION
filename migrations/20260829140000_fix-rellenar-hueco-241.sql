CREATE OR REPLACE FUNCTION public.next_factura_no()
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  n BIGINT;
  siguiente TEXT;
BEGIN
  LOOP
    SELECT nextval('public.facturas_no_factura_seq') INTO n;
    siguiente := 'FAC-' || LPAD(n::text, 6, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.facturas WHERE no_factura = siguiente
    );
  END LOOP;
  RETURN siguiente;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.next_factura_no() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.next_factura_no() TO authenticated;

SELECT setval('public.facturas_no_factura_seq', 986240);
