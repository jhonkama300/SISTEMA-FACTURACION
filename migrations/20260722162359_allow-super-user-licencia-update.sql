-- Helper que detecta al "super user" del SaaS (identificación 1003380205).
CREATE OR REPLACE FUNCTION public.is_super_user()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.usuarios
    WHERE auth_user_id = (select auth.uid())
      AND identificacion = '1003380205'
  )
$$;

REVOKE EXECUTE ON FUNCTION public.is_super_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_super_user() TO authenticated;

-- La política de UPDATE de licencia_servidor también acepta al super user
-- (además de los administradores por rol).
DROP POLICY IF EXISTS "licencia_servidor_update" ON public.licencia_servidor;
CREATE POLICY "licencia_servidor_update" ON public.licencia_servidor
  FOR UPDATE TO authenticated
  USING (
    (select public.is_admin()) OR (select public.is_super_user())
  )
  WITH CHECK (
    (select public.is_admin()) OR (select public.is_super_user())
  );