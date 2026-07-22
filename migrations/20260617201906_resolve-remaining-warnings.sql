CREATE OR REPLACE FUNCTION public.current_usuario_id()
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT id FROM public.usuarios WHERE auth_user_id = (select auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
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

DROP POLICY IF EXISTS "categorias_select" ON public.categorias;

DROP POLICY IF EXISTS "categorias_insert" ON public.categorias;

DROP POLICY IF EXISTS "categorias_update" ON public.categorias;

CREATE POLICY "categorias_select" ON public.categorias
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "categorias_insert" ON public.categorias
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "categorias_update" ON public.categorias
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "clientes_select" ON public.clientes;

DROP POLICY IF EXISTS "clientes_insert" ON public.clientes;

DROP POLICY IF EXISTS "clientes_update" ON public.clientes;

CREATE POLICY "clientes_select" ON public.clientes
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "clientes_insert" ON public.clientes
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "clientes_update" ON public.clientes
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "compras_select" ON public.compras;

DROP POLICY IF EXISTS "compras_insert" ON public.compras;

DROP POLICY IF EXISTS "compras_update" ON public.compras;

CREATE POLICY "compras_select" ON public.compras
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "compras_insert" ON public.compras
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "compras_update" ON public.compras
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "configuracion_select" ON public.configuracion;

CREATE POLICY "configuracion_select" ON public.configuracion
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "devoluciones_select" ON public.devoluciones;

DROP POLICY IF EXISTS "devoluciones_insert" ON public.devoluciones;

DROP POLICY IF EXISTS "devoluciones_update" ON public.devoluciones;

CREATE POLICY "devoluciones_select" ON public.devoluciones
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "devoluciones_insert" ON public.devoluciones
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "devoluciones_update" ON public.devoluciones
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "entregas_select" ON public.entregas;

DROP POLICY IF EXISTS "entregas_insert" ON public.entregas;

DROP POLICY IF EXISTS "entregas_update" ON public.entregas;

CREATE POLICY "entregas_select" ON public.entregas
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "entregas_insert" ON public.entregas
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "entregas_update" ON public.entregas
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "facturas_select" ON public.facturas;

DROP POLICY IF EXISTS "facturas_insert" ON public.facturas;

DROP POLICY IF EXISTS "facturas_update" ON public.facturas;

CREATE POLICY "facturas_select" ON public.facturas
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "facturas_insert" ON public.facturas
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "facturas_update" ON public.facturas
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "gastos_select" ON public.gastos;

DROP POLICY IF EXISTS "gastos_insert" ON public.gastos;

DROP POLICY IF EXISTS "gastos_update" ON public.gastos;

CREATE POLICY "gastos_select" ON public.gastos
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "gastos_insert" ON public.gastos
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "gastos_update" ON public.gastos
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "productos_select" ON public.productos;

DROP POLICY IF EXISTS "productos_insert" ON public.productos;

DROP POLICY IF EXISTS "productos_update" ON public.productos;

CREATE POLICY "productos_select" ON public.productos
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "productos_insert" ON public.productos
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "productos_update" ON public.productos
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "proveedores_select" ON public.proveedores;

DROP POLICY IF EXISTS "proveedores_insert" ON public.proveedores;

DROP POLICY IF EXISTS "proveedores_update" ON public.proveedores;

CREATE POLICY "proveedores_select" ON public.proveedores
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "proveedores_insert" ON public.proveedores
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "proveedores_update" ON public.proveedores
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "roles_select" ON public.roles;

CREATE POLICY "roles_select" ON public.roles
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "usuarios_select" ON public.usuarios;

DROP POLICY IF EXISTS "usuarios_insert" ON public.usuarios;

CREATE POLICY "usuarios_select" ON public.usuarios
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "usuarios_insert" ON public.usuarios
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "ventas_select" ON public.ventas;

DROP POLICY IF EXISTS "ventas_insert" ON public.ventas;

DROP POLICY IF EXISTS "ventas_update" ON public.ventas;

CREATE POLICY "ventas_select" ON public.ventas
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "ventas_insert" ON public.ventas
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "ventas_update" ON public.ventas
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);
