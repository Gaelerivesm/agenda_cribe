# 07. Guia de entorno y despliegue futuro

## Entorno local verificado

| Elemento | Estado/evidencia |
|---|---|
| Sistema | Windows; comandos siguientes para PowerShell. |
| Node.js / npm | Node `v24.22.0`, npm `11.19.1`. |
| Git | `2.56.1.windows.1`. |
| Gestor | npm; el repositorio conserva `package-lock.json`. |
| Supabase CLI | Dependencia fijada `supabase@3.4.0`, version exacta en `package.json` y lockfile. `npx supabase --version` respondio `3.4.0`. |
| Inicializacion | `npx supabase init` genero `supabase/config.jsonc`. No se cambio a TOML porque el CLI actual crea JSONC y Supabase soporta ambos formatos. |
| Docker | `29.10.1`, accesible y ejecutandose. |
| Proyecto remoto | `nutddgeraazkyymsyijn`, `Gaelerivesm's Project`, ACTIVE_HEALTHY, `us-east-2`, PostgreSQL `17.12.0.002`; CLI autenticada. |
| Base local | Migraciones reiniciadas y aplicadas desde cero. Para probar Auth/Storage se inició la pila excluyendo PostgREST y otros servicios no requeridos. |
| Aplicacion | No se agrego `@supabase/supabase-js` ni se integro Supabase al MVP. |
| Secretos | No se encontraron archivos `.env*`. `.gitignore` ahora ignora `.env` y `.env.*`, excepto plantillas `*.example`. No guardar secretos en plantillas. |

La configuracion local usa PostgreSQL mayor `17` por valor inicial del CLI. La documentacion oficial indica que debe coincidir con la version remota; verificar antes de iniciar un stack local. `project_id = "agenda_cribe"` identifica el proyecto local CLI y **no** es la referencia de un proyecto remoto.

`api.auto_expose_new_tables` se deja en `false` para exigir GRANT explicito en el entorno local. `db.seed.enabled` queda en `false`; los fixtures manuales estan fuera del flujo de reset. No hay SQL que se ejecute al iniciar el proyecto.

El contrato futuro usa correo electronico y contrasena de Supabase Auth; no se importan hashes ni respuestas de seguridad locales. La regla de contrasena de la app y la de Auth deben alinearse antes de integrar la app. No cambiar verificacion/recuperacion remota: primero consultar la configuracion del Dashboard y documentar el estado efectivo.

## Validacion local ejecutada

El `npx supabase start` completo no pudo descargar `postgrest:v17.1` (el registro devuelve `not found`). Se levantaron los servicios requeridos con exclusiones explícitas:

   ```powershell
   npx supabase start --exclude postgrest,studio,pgmeta,edge-runtime,logflare,vector,supavisor,realtime
   ```

Las migraciones se recrearon localmente y pasaron los tests:

   ```powershell
   npx supabase db reset
   node scripts/database/prepare_local_test_data.mjs
   npx supabase test db
   ```

Resultado: 86/86 pgTAP; Auth/metadata/duplicados y Storage privado aprobados con cuentas ficticias.

## Despliegue remoto aplicado y verificado

El proyecto remoto esperado se confirmó en `projects list` y se enlazó mediante `npx supabase link --project-ref nutddgeraazkyymsyijn`. Antes del despliegue, `migration list --remote` no mostró migraciones remotas, la consulta de inventario no encontró tablas `public`, usuarios Auth ni buckets, y el dry-run enumeró las cinco migraciones, sin seeds ni roles. Se aplicaron con `npx supabase db push --remote --yes`.

Verificación posterior:

- `npx supabase migration list --remote`: las cinco versiones `20261130012000`, `20261130012100`, `20261130012200`, `20261130012300` y `20261201000100` aparecen en local y remoto.
- PostgreSQL remoto: tres tablas públicas (`profiles`, `patients`, `appointments`) con RLS; la vista `appointments_with_patient` tiene `security_invoker`.
- Restricciones: estado de cita válido presente; FK paciente-cita y Auth-perfil con borrado en cascada.
- Storage: bucket `profile-photos` existe y es privado; cuatro políticas de objetos están instaladas.
- No había cuentas Auth previas; no se crearon cuentas/fixtures remotos. No se modificaron ajustes de Auth del Dashboard.

## Usuarios de prueba

`scripts/database/prepare_local_test_data.mjs` crea cuentas con contraseña aleatoria en memoria, mediante Auth (nunca SQL), y usa metadata sintetica. El archivo SQL de fixtures busca sus UUID reales por email. No se guarda la contraseña ni se crean estas cuentas en remoto. No ejecutar `db reset` contra remoto.

## Llaves y variables

- La app Expo lee `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` de `.env` en la raiz. `.env` debe permanecer ignorado por Git; la llave anon es publicable y RLS sigue siendo obligatoria.
- La llave `service_role`, claves secretas y contrasena PostgreSQL son solo para entornos administrativos confiables; no incluirlas en la app movil, logs, screenshots, scripts versionados ni chat.
- El cliente móvil (`src/services/supabase.ts`) conserva la sesión Auth en AsyncStorage y desactiva la detección de sesión por URL. No usar una llave `service_role` en Expo.
- Auth usa correo y contraseña. El registro puede quedar esperando confirmación de correo, según la configuración Auth del proyecto; la app solo abre la agenda cuando Supabase entrega una sesión.
- Al primer inicio de sesión de una cuenta local con el mismo correo, sus pacientes y citas/notas se importan de forma idempotente. Las altas nuevas de Supabase no importan registros locales de pruebas, aunque coincida el correo. Las claves antiguas compartidas solo se usan si su marcador local identifica explícitamente esa cuenta; los datos sin propietario conocido se dejan intactos y no se importan. Un plan local guarda UUID estables para reintentar importaciones parciales; no se importan hashes ni respuestas de seguridad.
- Perfiles, pacientes, citas y notas de sesión se leen y escriben en Supabase. Las notas permanecen en `appointments.clinical_notes`; las citas vinculadas se leen desde `appointments_with_patient`, y las escrituras usan `appointments`.
- AsyncStorage continúa únicamente para persistir la sesión Auth, una foto de perfil local (el esquema actual no almacena su ruta) y la copia de origen/plan de importación local. El bucket privado `profile-photos` no se sincroniza desde la app.
- Las preferencias del proyecto Auth para confirmación y recuperación de correo no fueron verificadas ni modificadas en el Dashboard. La recuperación envía el correo mediante Supabase Auth; el destino del enlace depende de la URL de sitio y de los Redirect URLs configurados en el proyecto.

## Fuentes oficiales consultadas

- [CLI y migraciones locales](https://supabase.com/docs/guides/local-development/database-migrations)
- [Configuracion CLI JSONC/TOML](https://supabase.com/docs/guides/local-development/cli/config)
- [Instalacion y uso local de Supabase CLI](https://supabase.com/docs/guides/local-development)
- [User Management, perfiles y Auth](https://supabase.com/docs/guides/auth/managing-user-data)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [pgTAP](https://supabase.com/docs/guides/database/extensions/pgtap)
- [Storage](https://supabase.com/docs/guides/storage)
