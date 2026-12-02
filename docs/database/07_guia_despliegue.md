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
| Base local | Se aplicaron las siete migraciones; la septima corrige una restriccion de cobro. Para probar Auth/Storage se inició la pila excluyendo PostgREST y otros servicios no requeridos. |
| Aplicacion | `@supabase/supabase-js` integrado; lint y TypeScript pasan. Login/registro, creacion/edicion de paciente, creacion de cita y edicion de notas se probaron en web contra Supabase. |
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

Resultado historico: 86/86 pgTAP; Auth/metadata/duplicados y Storage privado aprobados con cuentas ficticias. La suite actual paso 97/97 pgTAP tras agregar las reglas de cobro. En esta ronda no se pudo repetir el helper Auth/Storage porque PostgREST estaba excluido y la consulta de perfil respondio HTTP 503.

## Historial de despliegue remoto

El proyecto remoto esperado se confirmó en `projects list` y se enlazó mediante `npx supabase link --project-ref nutddgeraazkyymsyijn`. En el despliegue inicial, `migration list --remote` no mostró migraciones remotas y el dry-run enumeró las cinco primeras migraciones, sin seeds ni roles. Se aplicaron con `npx supabase db push --remote --yes`.

Verificación posterior:

- En el despliegue inicial, `npx supabase migration list --remote` confirmó las primeras cinco versiones.
- PostgreSQL remoto: tres tablas públicas (`profiles`, `patients`, `appointments`) con RLS; la vista `appointments_with_patient` tiene `security_invoker`.
- Restricciones: estado de cita válido presente; FK paciente-cita y Auth-perfil con borrado en cascada.
- Storage: bucket `profile-photos` existe y es privado; cuatro políticas de objetos están instaladas.
- Inicialmente no había cuentas Auth; durante las pruebas posteriores se habilitó el registro sin confirmación temporalmente y se crearon dos cuentas sintéticas.

## Revalidacion del proyecto remoto

El usuario confirmo `nutddgeraazkyymsyijn` como destino. La migracion 6 se recupero desde el historial remoto; pgTAP reprodujo que su CHECK de pagos permite un importe nulo para `pendiente`/`pagada`, y la migracion 7 corrige la restriccion. La persona usuaria confirmo que la 7 se aplico en remoto y el historial se verifico con siete versiones.

El `.env` esta presente en el worktree e ignorado por Git; sus valores no se imprimieron ni compartieron, y solo se cargaron en proceso para el cliente. El preview web de Expo SDK 58 cargo las pantallas de login y registro. La documentacion versionada de Expo indica que Notifications y ScreenCapture solo soportan Android/iOS; se agregaron guardas de plataforma para que el preview web no invoque esas APIs nativas. `npx expo-doctor` paso 20/20.

Tras desactivar temporalmente la confirmacion de correo, se registraron dos cuentas sinteticas desde la UI. A creó/editó un paciente y una cita con notas; B vio cero pacientes/citas y sus consultas a los IDs de A devolvieron HTTP 200 sin filas. El 2 de diciembre de 2026 también se verificaron Storage remoto, pagos, cortes de conexión con recuperación y cascadas. Se eliminaron tres cuentas sintéticas y sus datos, preservando a Erick y otras tres cuentas; véase 08_informe_profesor.md.

En una ejecución anterior, una consulta remota de tamaños de tablas falló con `DbConfigConnectTempRoleError` / `password authentication failed` para el usuario temporal `cli_login_postgres`; la CLI requiere `SUPABASE_DB_PASSWORD`, que no esta configurada correctamente en este entorno. No pedir ni pegar esa contrasena en el chat.

## Usuarios de prueba

`scripts/database/prepare_local_test_data.mjs` crea cuentas con contraseña aleatoria en memoria, mediante Auth (nunca SQL), y usa metadata sintetica. El archivo SQL de fixtures busca sus UUID reales por email. No se guarda la contraseña ni se crean estas cuentas en remoto. No ejecutar `db reset` contra remoto.

## Llaves y variables

- La app Expo lee `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` de `.env` en la raiz. `.env` debe permanecer ignorado por Git; la llave publicable puede incluirse en la app y RLS sigue siendo obligatoria. `EXPO_PUBLIC_SUPABASE_ANON_KEY` se acepta temporalmente como compatibilidad con instalaciones anteriores; no uses `service_role` ni una llave `sb_secret_` en el cliente.
- Crea `.env` localmente con la URL del proyecto confirmado (`https://<project-ref>.supabase.co`) y su llave `sb_publishable_...`; no compartas ni guardes la llave `sb_secret_...` en el cliente.
- La llave `service_role`, claves secretas y contrasena PostgreSQL son solo para entornos administrativos confiables; no incluirlas en la app movil, logs, screenshots, scripts versionados ni chat.
- El cliente móvil (`src/services/supabase.ts`) conserva la sesión Auth en AsyncStorage y desactiva la detección de sesión por URL. No usar una llave `service_role` en Expo.
- Auth usa correo y contraseña. El registro puede quedar esperando confirmación de correo, según la configuración Auth del proyecto; la app solo abre la agenda cuando Supabase entrega una sesión.
- Al primer inicio de sesión de una cuenta local con el mismo correo, sus pacientes y citas/notas se importan de forma idempotente. Las altas nuevas de Supabase no importan registros locales de pruebas, aunque coincida el correo. Las claves antiguas compartidas solo se usan si su marcador local identifica explícitamente esa cuenta; los datos sin propietario conocido se dejan intactos y no se importan. Un plan local guarda UUID estables para reintentar importaciones parciales; no se importan hashes ni respuestas de seguridad.
- Perfiles, pacientes, citas y notas de sesión se leen y escriben en Supabase. Las notas permanecen en `appointments.clinical_notes`; las citas vinculadas se leen desde `appointments_with_patient`, y las escrituras usan `appointments`.
- AsyncStorage persiste la sesión Auth y las copias/planes de importación. Las fotos nuevas se sincronizan con el bucket privado `profile-photos`, ruta `${userId}/avatar`, y se muestran mediante URL firmada. Una foto antigua local puede migrarse a la cuenta autenticada.
- Las preferencias del proyecto Auth para confirmación y recuperación de correo no fueron verificadas ni modificadas en el Dashboard. La recuperación envía el correo mediante Supabase Auth; el destino del enlace depende de la URL de sitio y de los Redirect URLs configurados en el proyecto.

## Fuentes oficiales consultadas

- [CLI y migraciones locales](https://supabase.com/docs/guides/local-development/database-migrations)
- [Configuracion CLI JSONC/TOML](https://supabase.com/docs/guides/local-development/cli/config)
- [Instalacion y uso local de Supabase CLI](https://supabase.com/docs/guides/local-development)
- [User Management, perfiles y Auth](https://supabase.com/docs/guides/auth/managing-user-data)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [pgTAP](https://supabase.com/docs/guides/database/extensions/pgtap)
- [Storage](https://supabase.com/docs/guides/storage)

## Verificación administrativa del 2 de diciembre de 2026

`npx supabase db query --remote --read-only --file <archivo.sql>` permitió consultar únicamente conteos de las cuentas sintéticas. Auth y Storage se limpiaron mediante sus APIs administrativas; no se ampliaron los GRANT del rol service_role. Las claves legacy están deshabilitadas: se usó una clave secret vigente solo en memoria del CLI local, nunca en Expo ni en archivos versionados. `mailer_autoconfirm` sigue en true; revisar la confirmación de correo en Dashboard antes del uso definitivo.
