DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'usuarios', 'clientes', 'categorias', 'proveedores', 'entregas',
    'ventas', 'facturas', 'configuracion', 'compras', 'gastos',
    'productos', 'roles', 'notificaciones'
  ];
BEGIN
  FOREACH t IN ARRAY tables
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "usuarios_select_all" ON public.usuarios;

DROP POLICY IF EXISTS "usuarios_insert_all" ON public.usuarios;

DROP POLICY IF EXISTS "usuarios_update_all" ON public.usuarios;

DROP POLICY IF EXISTS "usuarios_delete_all" ON public.usuarios;

CREATE POLICY "usuarios_select_all"  ON public.usuarios FOR SELECT TO authenticated USING (true);

CREATE POLICY "usuarios_insert_all"  ON public.usuarios FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "usuarios_update_all"  ON public.usuarios FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "usuarios_delete_all"  ON public.usuarios FOR DELETE TO authenticated USING ((select auth.uid()) = auth_user_id);

DROP POLICY IF EXISTS "clientes_select_all" ON public.clientes;

DROP POLICY IF EXISTS "clientes_insert_all" ON public.clientes;

DROP POLICY IF EXISTS "clientes_update_all" ON public.clientes;

DROP POLICY IF EXISTS "clientes_delete_all" ON public.clientes;

CREATE POLICY "clientes_select_all"  ON public.clientes FOR SELECT TO authenticated USING (true);

CREATE POLICY "clientes_insert_all"  ON public.clientes FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "clientes_update_all"  ON public.clientes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "clientes_delete_all"  ON public.clientes FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "categorias_select_all" ON public.categorias;

DROP POLICY IF EXISTS "categorias_insert_all" ON public.categorias;

DROP POLICY IF EXISTS "categorias_update_all" ON public.categorias;

DROP POLICY IF EXISTS "categorias_delete_all" ON public.categorias;

CREATE POLICY "categorias_select_all"  ON public.categorias FOR SELECT TO authenticated USING (true);

CREATE POLICY "categorias_insert_all"  ON public.categorias FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "categorias_update_all"  ON public.categorias FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "categorias_delete_all"  ON public.categorias FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "proveedores_select_all" ON public.proveedores;

DROP POLICY IF EXISTS "proveedores_insert_all" ON public.proveedores;

DROP POLICY IF EXISTS "proveedores_update_all" ON public.proveedores;

DROP POLICY IF EXISTS "proveedores_delete_all" ON public.proveedores;

CREATE POLICY "proveedores_select_all"  ON public.proveedores FOR SELECT TO authenticated USING (true);

CREATE POLICY "proveedores_insert_all"  ON public.proveedores FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "proveedores_update_all"  ON public.proveedores FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "proveedores_delete_all"  ON public.proveedores FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "entregas_select_all" ON public.entregas;

DROP POLICY IF EXISTS "entregas_insert_all" ON public.entregas;

DROP POLICY IF EXISTS "entregas_update_all" ON public.entregas;

DROP POLICY IF EXISTS "entregas_delete_all" ON public.entregas;

CREATE POLICY "entregas_select_all"  ON public.entregas FOR SELECT TO authenticated USING (true);

CREATE POLICY "entregas_insert_all"  ON public.entregas FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "entregas_update_all"  ON public.entregas FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "entregas_delete_all"  ON public.entregas FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "ventas_select_all" ON public.ventas;

DROP POLICY IF EXISTS "ventas_insert_all" ON public.ventas;

DROP POLICY IF EXISTS "ventas_update_all" ON public.ventas;

DROP POLICY IF EXISTS "ventas_delete_all" ON public.ventas;

CREATE POLICY "ventas_select_all"  ON public.ventas FOR SELECT TO authenticated USING (true);

CREATE POLICY "ventas_insert_all"  ON public.ventas FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "ventas_update_all"  ON public.ventas FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "ventas_delete_all"  ON public.ventas FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "facturas_select_all" ON public.facturas;

DROP POLICY IF EXISTS "facturas_insert_all" ON public.facturas;

DROP POLICY IF EXISTS "facturas_update_all" ON public.facturas;

DROP POLICY IF EXISTS "facturas_delete_all" ON public.facturas;

CREATE POLICY "facturas_select_all"  ON public.facturas FOR SELECT TO authenticated USING (true);

CREATE POLICY "facturas_insert_all"  ON public.facturas FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "facturas_update_all"  ON public.facturas FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "facturas_delete_all"  ON public.facturas FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "configuracion_select_all" ON public.configuracion;

DROP POLICY IF EXISTS "configuracion_insert_all" ON public.configuracion;

DROP POLICY IF EXISTS "configuracion_update_all" ON public.configuracion;

DROP POLICY IF EXISTS "configuracion_delete_all" ON public.configuracion;

CREATE POLICY "configuracion_select_all"  ON public.configuracion FOR SELECT TO authenticated USING (true);

CREATE POLICY "configuracion_insert_all"  ON public.configuracion FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "configuracion_update_all"  ON public.configuracion FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "configuracion_delete_all"  ON public.configuracion FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "compras_select_all" ON public.compras;

DROP POLICY IF EXISTS "compras_insert_all" ON public.compras;

DROP POLICY IF EXISTS "compras_update_all" ON public.compras;

DROP POLICY IF EXISTS "compras_delete_all" ON public.compras;

CREATE POLICY "compras_select_all"  ON public.compras FOR SELECT TO authenticated USING (true);

CREATE POLICY "compras_insert_all"  ON public.compras FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "compras_update_all"  ON public.compras FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "compras_delete_all"  ON public.compras FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "gastos_select_all" ON public.gastos;

DROP POLICY IF EXISTS "gastos_insert_all" ON public.gastos;

DROP POLICY IF EXISTS "gastos_update_all" ON public.gastos;

DROP POLICY IF EXISTS "gastos_delete_all" ON public.gastos;

CREATE POLICY "gastos_select_all"  ON public.gastos FOR SELECT TO authenticated USING (true);

CREATE POLICY "gastos_insert_all"  ON public.gastos FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "gastos_update_all"  ON public.gastos FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "gastos_delete_all"  ON public.gastos FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "productos_select_all" ON public.productos;

DROP POLICY IF EXISTS "productos_insert_all" ON public.productos;

DROP POLICY IF EXISTS "productos_update_all" ON public.productos;

DROP POLICY IF EXISTS "productos_delete_all" ON public.productos;

CREATE POLICY "productos_select_all"  ON public.productos FOR SELECT TO authenticated USING (true);

CREATE POLICY "productos_insert_all"  ON public.productos FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "productos_update_all"  ON public.productos FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "productos_delete_all"  ON public.productos FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "roles_select_all" ON public.roles;

DROP POLICY IF EXISTS "roles_insert_all" ON public.roles;

DROP POLICY IF EXISTS "roles_update_all" ON public.roles;

DROP POLICY IF EXISTS "roles_delete_all" ON public.roles;

CREATE POLICY "roles_select_all"  ON public.roles FOR SELECT TO authenticated USING (true);

CREATE POLICY "roles_insert_all"  ON public.roles FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "roles_update_all"  ON public.roles FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "roles_delete_all"  ON public.roles FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "notificaciones_select_all" ON public.notificaciones;

DROP POLICY IF EXISTS "notificaciones_insert_all" ON public.notificaciones;

DROP POLICY IF EXISTS "notificaciones_update_all" ON public.notificaciones;

DROP POLICY IF EXISTS "notificaciones_delete_all" ON public.notificaciones;

CREATE POLICY "notificaciones_select_all" ON public.notificaciones
  FOR SELECT TO authenticated USING ((select auth.uid()) = usuario_id);

CREATE POLICY "notificaciones_insert_all" ON public.notificaciones
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = usuario_id);

CREATE POLICY "notificaciones_update_all" ON public.notificaciones
  FOR UPDATE TO authenticated USING ((select auth.uid()) = usuario_id)
  WITH CHECK ((select auth.uid()) = usuario_id);

CREATE POLICY "notificaciones_delete_all" ON public.notificaciones
  FOR DELETE TO authenticated USING ((select auth.uid()) = usuario_id);

DROP POLICY IF EXISTS "devoluciones_delete_all" ON public.devoluciones;

DROP POLICY IF EXISTS "devoluciones_insert_all" ON public.devoluciones;

DROP POLICY IF EXISTS "devoluciones_select_all" ON public.devoluciones;

DROP POLICY IF EXISTS "devoluciones_update_all" ON public.devoluciones;

CREATE POLICY "devoluciones_select_all" ON public.devoluciones
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "devoluciones_insert_all" ON public.devoluciones
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "devoluciones_update_all" ON public.devoluciones
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "devoluciones_delete_all" ON public.devoluciones
  FOR DELETE TO authenticated USING (true);

DO $$
DECLARE
  fn text;
  fns text[] := ARRAY[
    'notify_usuarios_changes',
    'notify_clientes_changes',
    'notify_productos_changes',
    'notify_categorias_changes',
    'notify_proveedores_changes',
    'notify_compras_changes',
    'notify_ventas_changes',
    'notify_facturas_changes',
    'notify_entregas_changes',
    'notify_gastos_changes',
    'notify_configuracion_changes'
  ];
BEGIN
  FOREACH fn IN ARRAY fns
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I() FROM public;', fn);
    EXECUTE format('ALTER FUNCTION public.%I() SECURITY INVOKER;', fn);
    EXECUTE format('ALTER FUNCTION public.%I() SET search_path = ''""'';', fn);
  END LOOP;
END $$;

REVOKE EXECUTE ON FUNCTION public.decrementar_stock(p_id uuid, p_cantidad integer) FROM public;

ALTER FUNCTION public.decrementar_stock(p_id uuid, p_cantidad integer) SET search_path = '';

ALTER TABLE devoluciones SET (
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_analyze_scale_factor = 0.02
);
