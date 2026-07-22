CREATE OR REPLACE FUNCTION public.current_usuario_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT id FROM public.usuarios WHERE auth_user_id = (select auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.usuarios
    WHERE auth_user_id = (select auth.uid()) AND rol = 'Admin'
  )
$$;

REVOKE EXECUTE ON FUNCTION public.current_usuario_id() FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.current_usuario_id() TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

DROP POLICY IF EXISTS "configuracion_select_all" ON public.configuracion;

DROP POLICY IF EXISTS "configuracion_insert_all" ON public.configuracion;

DROP POLICY IF EXISTS "configuracion_update_all" ON public.configuracion;

DROP POLICY IF EXISTS "configuracion_delete_all" ON public.configuracion;

CREATE POLICY "configuracion_select" ON public.configuracion
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "configuracion_insert" ON public.configuracion
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

CREATE POLICY "configuracion_update" ON public.configuracion
  FOR UPDATE TO authenticated USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

CREATE POLICY "configuracion_delete" ON public.configuracion
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "usuarios_select_all" ON public.usuarios;

DROP POLICY IF EXISTS "usuarios_insert_all" ON public.usuarios;

DROP POLICY IF EXISTS "usuarios_update_all" ON public.usuarios;

DROP POLICY IF EXISTS "usuarios_delete_all" ON public.usuarios;

CREATE POLICY "usuarios_select" ON public.usuarios
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "usuarios_insert" ON public.usuarios
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "usuarios_update" ON public.usuarios
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = auth_user_id OR (select public.is_admin()))
  WITH CHECK ((select auth.uid()) = auth_user_id OR (select public.is_admin()));

CREATE POLICY "usuarios_delete" ON public.usuarios
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = auth_user_id OR (select public.is_admin()));

DROP POLICY IF EXISTS "notificaciones_select_all" ON public.notificaciones;

DROP POLICY IF EXISTS "notificaciones_insert_all" ON public.notificaciones;

DROP POLICY IF EXISTS "notificaciones_update_all" ON public.notificaciones;

DROP POLICY IF EXISTS "notificaciones_delete_all" ON public.notificaciones;

CREATE POLICY "notificaciones_select" ON public.notificaciones
  FOR SELECT TO authenticated USING ((select public.current_usuario_id()) = usuario_id);

CREATE POLICY "notificaciones_insert" ON public.notificaciones
  FOR INSERT TO authenticated WITH CHECK ((select public.current_usuario_id()) = usuario_id);

CREATE POLICY "notificaciones_update" ON public.notificaciones
  FOR UPDATE TO authenticated
  USING ((select public.current_usuario_id()) = usuario_id)
  WITH CHECK ((select public.current_usuario_id()) = usuario_id);

CREATE POLICY "notificaciones_delete" ON public.notificaciones
  FOR DELETE TO authenticated USING ((select public.current_usuario_id()) = usuario_id);

DROP POLICY IF EXISTS "clientes_select_all" ON public.clientes;

DROP POLICY IF EXISTS "clientes_insert_all" ON public.clientes;

DROP POLICY IF EXISTS "clientes_update_all" ON public.clientes;

DROP POLICY IF EXISTS "clientes_delete_all" ON public.clientes;

CREATE POLICY "clientes_select" ON public.clientes
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "clientes_insert" ON public.clientes
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "clientes_update" ON public.clientes
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "clientes_delete" ON public.clientes
  FOR DELETE TO authenticated
  USING (
    (select public.is_admin())
    OR
    vendedor_id = (select public.current_usuario_id())::text
  );

DROP POLICY IF EXISTS "ventas_select_all" ON public.ventas;

DROP POLICY IF EXISTS "ventas_insert_all" ON public.ventas;

DROP POLICY IF EXISTS "ventas_update_all" ON public.ventas;

DROP POLICY IF EXISTS "ventas_delete_all" ON public.ventas;

CREATE POLICY "ventas_select" ON public.ventas
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "ventas_insert" ON public.ventas
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "ventas_update" ON public.ventas
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "ventas_delete" ON public.ventas
  FOR DELETE TO authenticated
  USING (
    (select public.is_admin())
    OR
    vendedor_id = (select public.current_usuario_id())::text
  );

DROP POLICY IF EXISTS "compras_select_all" ON public.compras;

DROP POLICY IF EXISTS "compras_insert_all" ON public.compras;

DROP POLICY IF EXISTS "compras_update_all" ON public.compras;

DROP POLICY IF EXISTS "compras_delete_all" ON public.compras;

CREATE POLICY "compras_select" ON public.compras
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "compras_insert" ON public.compras
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "compras_update" ON public.compras
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "compras_delete" ON public.compras
  FOR DELETE TO authenticated
  USING (
    (select public.is_admin())
    OR
    created_by = (select public.current_usuario_id())::text
  );

DROP POLICY IF EXISTS "gastos_select_all" ON public.gastos;

DROP POLICY IF EXISTS "gastos_insert_all" ON public.gastos;

DROP POLICY IF EXISTS "gastos_update_all" ON public.gastos;

DROP POLICY IF EXISTS "gastos_delete_all" ON public.gastos;

CREATE POLICY "gastos_select" ON public.gastos
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "gastos_insert" ON public.gastos
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "gastos_update" ON public.gastos
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "gastos_delete" ON public.gastos
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "devoluciones_select_all" ON public.devoluciones;

DROP POLICY IF EXISTS "devoluciones_insert_all" ON public.devoluciones;

DROP POLICY IF EXISTS "devoluciones_update_all" ON public.devoluciones;

DROP POLICY IF EXISTS "devoluciones_delete_all" ON public.devoluciones;

CREATE POLICY "devoluciones_select" ON public.devoluciones
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "devoluciones_insert" ON public.devoluciones
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "devoluciones_update" ON public.devoluciones
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "devoluciones_delete" ON public.devoluciones
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "entregas_select_all" ON public.entregas;

DROP POLICY IF EXISTS "entregas_insert_all" ON public.entregas;

DROP POLICY IF EXISTS "entregas_update_all" ON public.entregas;

DROP POLICY IF EXISTS "entregas_delete_all" ON public.entregas;

CREATE POLICY "entregas_select" ON public.entregas
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "entregas_insert" ON public.entregas
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "entregas_update" ON public.entregas
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "entregas_delete" ON public.entregas
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "facturas_select_all" ON public.facturas;

DROP POLICY IF EXISTS "facturas_insert_all" ON public.facturas;

DROP POLICY IF EXISTS "facturas_update_all" ON public.facturas;

DROP POLICY IF EXISTS "facturas_delete_all" ON public.facturas;

CREATE POLICY "facturas_select" ON public.facturas
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "facturas_insert" ON public.facturas
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "facturas_update" ON public.facturas
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "facturas_delete" ON public.facturas
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "productos_select_all" ON public.productos;

DROP POLICY IF EXISTS "productos_insert_all" ON public.productos;

DROP POLICY IF EXISTS "productos_update_all" ON public.productos;

DROP POLICY IF EXISTS "productos_delete_all" ON public.productos;

CREATE POLICY "productos_select" ON public.productos
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "productos_insert" ON public.productos
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "productos_update" ON public.productos
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "productos_delete" ON public.productos
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "categorias_select_all" ON public.categorias;

DROP POLICY IF EXISTS "categorias_insert_all" ON public.categorias;

DROP POLICY IF EXISTS "categorias_update_all" ON public.categorias;

DROP POLICY IF EXISTS "categorias_delete_all" ON public.categorias;

CREATE POLICY "categorias_select" ON public.categorias
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "categorias_insert" ON public.categorias
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "categorias_update" ON public.categorias
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "categorias_delete" ON public.categorias
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "proveedores_select_all" ON public.proveedores;

DROP POLICY IF EXISTS "proveedores_insert_all" ON public.proveedores;

DROP POLICY IF EXISTS "proveedores_update_all" ON public.proveedores;

DROP POLICY IF EXISTS "proveedores_delete_all" ON public.proveedores;

CREATE POLICY "proveedores_select" ON public.proveedores
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "proveedores_insert" ON public.proveedores
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "proveedores_update" ON public.proveedores
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "proveedores_delete" ON public.proveedores
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "roles_select_all" ON public.roles;

DROP POLICY IF EXISTS "roles_insert_all" ON public.roles;

DROP POLICY IF EXISTS "roles_update_all" ON public.roles;

DROP POLICY IF EXISTS "roles_delete_all" ON public.roles;

CREATE POLICY "roles_select" ON public.roles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "roles_insert" ON public.roles
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

CREATE POLICY "roles_update" ON public.roles
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

CREATE POLICY "roles_delete" ON public.roles
  FOR DELETE TO authenticated USING ((select public.is_admin()));
