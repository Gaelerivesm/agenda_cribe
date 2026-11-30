# 05. Matriz de permisos y RLS

`anon` representa una solicitud sin sesion autenticada. `authenticated` representa al profesional con JWT valido. El servicio administrativo de Supabase (`service_role`) evita RLS y **no** es un rol de la app; solo se puede usar desde un servidor/entorno confiable.

| Tabla o recurso | Rol | SELECT | INSERT | UPDATE | DELETE | Limite/politica |
|---|---|---:|---:|---:|---:|---|
| `public.profiles` | `anon` | No | No | No | No | Sin GRANT ni politica. |
| `public.profiles` | `authenticated` | Si | No | Si | No | Solo `id = auth.uid()`; columnas editables limitadas, sin cambio de ID, email, rol o credenciales. Alta por trigger Auth. |
| `public.patients` | `anon` | No | No | No | No | Sin GRANT ni politica. |
| `public.patients` | `authenticated` | Si | Si | Si | Si | Todas las operaciones limitadas a `owner_id = auth.uid()`; el cliente no puede cambiar `owner_id` a otro usuario. |
| `public.appointments` | `anon` | No | No | No | No | Sin GRANT ni politica. |
| `public.appointments` | `authenticated` | Si | Si | Si | Si | Todas las operaciones limitadas a `owner_id = auth.uid()`; FK compuesta comprueba el propietario del paciente. |
| Bucket `profile-photos` futuro | `anon` | No | No | No | No | Bucket privado. |
| Objetos `profile-photos` | `authenticated` | Si | Si | Si | Si | Solo nombre exacto `<auth.uid()>/avatar`; archivos de imagen hasta 5 MiB. |
| Tablas `public` de la app | `service_role` | No | No | No | No | Esta migracion revoca privilegios de tabla; cualquier operacion administrativa futura necesita un GRANT revisado. La llave sigue siendo secreta y no va en la app movil. |
| `auth.users` | Roles de cliente | No | No | No | No | Identidad operada por endpoints oficiales de Supabase Auth; el esquema no se expone a la app. |

## Politicas previstas

- Perfil: `SELECT` y `UPDATE` con `USING ((select auth.uid()) = id)`; el `UPDATE` tambien usa `WITH CHECK` para impedir cambiar el ID.
- Pacientes y citas: politicas independientes por `SELECT`, `INSERT`, `UPDATE` y `DELETE`; todas comprueban `owner_id`. En actualizaciones, `USING` limita filas existentes y `WITH CHECK` valida el propietario despues del cambio.
- No hay politica para `anon`; quitar un GRANT tambien es necesario, ya que RLS no reemplaza los privilegios SQL.
- Los objetos de Storage requieren bucket exacto y ruta exacta bajo el UUID autenticado. No se usa acceso publico.
- La funcion `handle_new_auth_user` es `SECURITY DEFINER` solo porque el trigger de Auth debe insertar perfil sin dar al cliente permiso de `INSERT`. Usa `search_path = ''`, nombres de esquema explicitos y revoca ejecucion directa. Ninguna funcion administrativa se expone a la API.

## Riesgos controlados

No hay un campo de rol que el cliente pueda editar. `user_metadata` no interviene en autorizacion. No se crea vista que pueda eludir RLS. Las tablas `public` se exponen por Data API solo con RLS y grants expresos; `auto_expose_new_tables` queda en `false` en la configuracion local generada. Configurar el proyecto remoto equivalentes requiere aprobacion y revision.

La llave publica/publishable del cliente no sustituye RLS; `service_role` evita RLS aunque esta migracion tambien le revoca privilegios de tabla sobre los datos de la app. Un backend futuro requeriria permisos explicitos y revision. La llave y secretos de Auth nunca deben estar en la app movil. No se crea bucket ni se aplica politica en esta etapa.
