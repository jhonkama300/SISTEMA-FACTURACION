SELECT setval('public.facturas_no_factura_seq', COALESCE(
  (SELECT MAX(CAST(regexp_replace(no_factura, '^FAC-', '') AS integer))
   FROM public.facturas
   WHERE no_factura ~ '^FAC-\d+$'),
  0
));
