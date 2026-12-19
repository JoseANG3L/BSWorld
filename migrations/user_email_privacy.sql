-- Protección de los correos de usuarios frente a las consultas de la Data API.
-- Aplicar después de content_security_rls.sql y add_social_columns.sql.
-- Desplegar primero el frontend que consulta columnas explícitas de perfiles.
BEGIN;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Las políticas RLS controlan filas, no columnas. Revocar SELECT a nivel
-- de tabla evita que los clientes puedan leer el correo y otras columnas
-- privadas, incluso solicitando SELECT * o usando filtros sobre ellas.
REVOKE SELECT ON TABLE public.users FROM PUBLIC, anon, authenticated;
REVOKE SELECT (email) ON TABLE public.users FROM PUBLIC, anon, authenticated;

-- Lista pública de perfiles, autores, comentarios, seguimientos y búsquedas.
-- Los usuarios autenticados obtienen su propio correo desde Supabase Auth.
GRANT SELECT (
  id, username, avatar, banner, verificado, role, createdat, descripcion,
  youtube, twitter, instagram, linkedin, github, discord, website
) ON TABLE public.users TO anon, authenticated;

-- Comprobar los permisos efectivos, incluidos posibles privilegios heredados.
-- Si la configuración existente aún permite acceder al correo, se revierte
-- toda la transacción en lugar de dejar una protección incompleta.
DO $$
DECLARE
  client_role text;
  public_column text;
BEGIN
  FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF has_table_privilege(client_role::name, 'public.users', 'SELECT')
      OR has_column_privilege(client_role::name, 'public.users', 'email', 'SELECT') THEN
      RAISE EXCEPTION 'El rol % todavía puede consultar el correo de usuarios', client_role;
    END IF;

    FOREACH public_column IN ARRAY ARRAY[
      'id', 'username', 'avatar', 'banner', 'verificado', 'role', 'createdat', 'descripcion',
      'youtube', 'twitter', 'instagram', 'linkedin', 'github', 'discord', 'website'
    ]
    LOOP
      IF NOT has_column_privilege(client_role::name, 'public.users', public_column, 'SELECT') THEN
        RAISE EXCEPTION 'El rol % no puede consultar la columna pública %', client_role, public_column;
      END IF;
    END LOOP;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;
