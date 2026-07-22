CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.usuarios
    WHERE auth_user_id = (select auth.uid()) AND rol = 'Administrador'
  )
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
