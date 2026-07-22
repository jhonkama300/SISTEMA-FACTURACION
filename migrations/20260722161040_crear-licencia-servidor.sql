-- Tabla singleton para controlar el estado de la licencia/servidor.
-- Una sola fila controla si la app está bloqueada por falta de pago.

CREATE TABLE IF NOT EXISTS public.licencia_servidor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estado text NOT NULL DEFAULT 'activo'
    CHECK (estado IN ('activo', 'bloqueado')),
  motivo text NOT NULL DEFAULT '',
  mensaje_bloqueo text NOT NULL DEFAULT '',
  fecha_vencimiento date,
  contacto_nombre text NOT NULL DEFAULT '',
  contacto_telefono text NOT NULL DEFAULT '',
  contacto_whatsapp text NOT NULL DEFAULT '',
  cuenta_bancolombia text NOT NULL DEFAULT '',
  cuenta_nequi text NOT NULL DEFAULT '',
  cuenta_daviplata text NOT NULL DEFAULT '',
  valor_mensual numeric(12,2) NOT NULL DEFAULT 0,
  referencia_pago text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.usuarios(id) ON DELETE SET NULL
);

-- Garantiza que solo exista una fila (singleton).
CREATE UNIQUE INDEX IF NOT EXISTS licencia_servidor_singleton_idx
  ON public.licencia_servidor ((true));

-- Inserta la fila inicial en estado 'activo' si la tabla está vacía.
INSERT INTO public.licencia_servidor (estado, motivo)
SELECT 'activo', ''
WHERE NOT EXISTS (SELECT 1 FROM public.licencia_servidor);

ALTER TABLE public.licencia_servidor ENABLE ROW LEVEL SECURITY;

-- Todos los usuarios autenticados pueden leer el estado.
DROP POLICY IF EXISTS "licencia_servidor_select" ON public.licencia_servidor;
CREATE POLICY "licencia_servidor_select" ON public.licencia_servidor
  FOR SELECT TO authenticated USING (true);

-- Solo el admin puede modificar el estado (activar/bloquear).
DROP POLICY IF EXISTS "licencia_servidor_update" ON public.licencia_servidor;
CREATE POLICY "licencia_servidor_update" ON public.licencia_servidor
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

-- Nadie inserta ni borra desde la app (la fila inicial la crea la migración).
DROP POLICY IF EXISTS "licencia_servidor_insert" ON public.licencia_servidor;
CREATE POLICY "licencia_servidor_no_insert" ON public.licencia_servidor
  FOR INSERT TO authenticated WITH CHECK (false);

DROP POLICY IF EXISTS "licencia_servidor_delete" ON public.licencia_servidor;
CREATE POLICY "licencia_servidor_no_delete" ON public.licencia_servidor
  FOR DELETE TO authenticated USING (false);

GRANT SELECT, UPDATE ON public.licencia_servidor TO authenticated;

-- Habilita la publicación realtime para que los clientes se enteren al instante
-- cuando el admin cambia el estado.
INSERT INTO realtime.channels (pattern, description, enabled)
VALUES ('licencia_servidor', 'Licencia del servidor - cambios de estado de pago', true)
ON CONFLICT (pattern) DO UPDATE
  SET description = EXCLUDED.description,
      enabled = EXCLUDED.enabled;

-- Trigger: publica en realtime cada cambio de la licencia.
CREATE OR REPLACE FUNCTION public.notify_licencia_servidor()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM realtime.publish(
    'licencia_servidor',
    TG_OP || '_licencia_servidor',
    jsonb_build_object(
      'id', NEW.id,
      'estado', NEW.estado,
      'updated_at', NEW.updated_at
    )
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS licencia_servidor_realtime ON public.licencia_servidor;
CREATE TRIGGER licencia_servidor_realtime
AFTER INSERT OR UPDATE ON public.licencia_servidor
FOR EACH ROW
EXECUTE FUNCTION public.notify_licencia_servidor();