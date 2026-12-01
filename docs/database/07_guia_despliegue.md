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

- La llave publicable/anon puede estar en una app cliente solo despues de integrar Auth y RLS revisada; no reemplaza politicas.
- La llave `service_role`, claves secretas y contrasena PostgreSQL son solo para entornos administrativos confiables; no incluirlas en la app movil, logs, screenshots, scripts versionados ni chat.
- No existe todavia `.env.example` porque el MVP no consume variables de Supabase. Si se integra en otra etapa, crear una plantilla solo con nombres y valores de ejemplo no funcionales.
- El bucket privado y sus políticas están desplegados; no se sincroniza la foto local de perfil. El acceso efectivo se probó localmente mediante `prepare_local_test_data.mjs`.
- Auth remoto sigue sin integrarse en la aplicación. La app conserva AsyncStorage; no se importaron contraseñas ni respuestas de seguridad. Las opciones de verificación/recuperación del Dashboard no se inspeccionaron ni alteraron.

## Fuentes oficiales consultadas

- [CLI y migraciones locales](https://supabase.com/docs/guides/local-development/database-migrations)
- [Configuracion CLI JSONC/TOML](https://supabase.com/docs/guides/local-development/cli/config)
- [Instalacion y uso local de Supabase CLI](https://supabase.com/docs/guides/local-development)
- [User Management, perfiles y Auth](https://supabase.com/docs/guides/auth/managing-user-data)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [pgTAP](https://supabase.com/docs/guides/database/extensions/pgtap)
- [Storage](https://supabase.com/docs/guides/storage)
