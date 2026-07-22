-- Habilita la publicación realtime para licencia_servidor.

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