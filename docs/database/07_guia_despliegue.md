# 07. Guia de entorno y despliegue futuro

## Entorno local verificado

| Elemento | Estado/evidencia |
|---|---|
| Sistema | Windows; comandos siguientes para PowerShell. |
| Node.js / npm | Node `v24.22.0`, npm `11.19.1`. |
| Git | `2.56.1.windows.1`. |
| Gestor | npm; el repositorio conserva `package-lock.json`. |
| Supabase CLI | Dependencia de desarrollo `supabase@3.4.0`, version exacta en `package.json` y lockfile. `npx supabase --version` respondio `3.4.0`. |
| Inicializacion | `npx supabase init` genero `supabase/config.jsonc`. No se cambio a TOML porque el CLI actual crea JSONC y Supabase soporta ambos formatos. |
| Proyecto remoto | No creado, no autenticado, no vinculado; falta project ref. |
| Base local | No iniciada. No se instalo ni arranco Docker. |
| Aplicacion | No se agrego `@supabase/supabase-js` ni se integro Supabase al MVP. |
| Secretos | No se encontraron archivos `.env*`. `.gitignore` ahora ignora `.env` y `.env.*`, excepto plantillas `*.example`. No guardar secretos en plantillas. |

La configuracion local usa PostgreSQL mayor `17` por valor inicial del CLI. La documentacion oficial indica que debe coincidir con la version remota; verificar antes de iniciar un stack local. `project_id = "agenda_cribe"` identifica el proyecto local CLI y **no** es la referencia de un proyecto remoto.

`api.auto_expose_new_tables` se deja en `false` para exigir GRANT explicito en el entorno local. `db.seed.enabled` queda en `false`; los fixtures manuales estan fuera del flujo de reset. No hay SQL que se ejecute al iniciar el proyecto.

La configuracion local de Auth exige minimo 8 caracteres, letras y digitos. La app actual ademas exige mayuscula y simbolo; las opciones admitidas por Supabase no expresan esa regla exacta sin exigir tambien minusculas. Confirmar con el profesor si se fortalece la regla del formulario o se conserva la validacion adicional solo en la app antes de configurar Auth remoto. La verificacion de correo y los flujos de recuperacion remotos siguen pendientes de decision; no se ha cambiado ningun proyecto remoto.

## Pasos manuales del estudiante

1. Entra a [supabase.com](https://supabase.com), crea una cuenta/organizacion si hace falta y un proyecto con plan gratuito si esta disponible. Escoge una region razonable para el equipo y usuarios. Guarda la contrasena PostgreSQL en un gestor de contrasenas; no la compartas por el chat ni la escribas en archivos versionados.
2. En la terminal PowerShell, desde la raiz del proyecto, autentica el CLI:

   ```powershell
   npx supabase login
   ```

   Completa tu mismo la autorizacion que se abra. El token lo administra el CLI local; no lo copies al chat, `.env`, `package.json` ni a la documentacion.
3. Comprueba el acceso y el proyecto esperado:

   ```powershell
   npx supabase projects list
   ```

   Obtiene el `project ref` del URL del Dashboard (`/project/<project-ref>`). No es la contrasena ni una llave.
4. Enlaza unicamente el proyecto nuevo y correcto:

   ```powershell
   npx supabase link --project-ref <PROJECT_REF>
   ```

   Si el CLI pide la contrasena de PostgreSQL, ingresala en el prompt local. Antes de continuar confirma que se trata del proyecto elegido. Este paso enlaza configuracion; **no aplica migraciones**.
5. Consulta el estado de migraciones, que es lectura:

   ```powershell
   npx supabase migration list
   ```

   Si hay tablas, historial o cambios remotos preexistentes, detente y avisa al profesor; no intentes repararlos ni sincronizarlos.

La autenticacion, creacion de proyecto y vinculacion aun requieren intervencion del estudiante. La referencia de proyecto debe manejarse como identificador, no como secreto; no enviar contrasenas ni tokens.

## Secuencia de despliegue despues de aprobacion

**No realizar ahora.** Primero el profesor debe revisar y aprobar los documentos y scripts; despues acordar la configuracion final y migrar/testear en un entorno local desechable. Solo tras pruebas satisfactorias y autorizacion separada para el remoto se considera `npx supabase db push`. Esta etapa no autoriza `db push`, `db reset`, `migration up`, cambios por Dashboard SQL, buckets, creacion de usuarios de prueba ni integracion de la app.

No usar `npx supabase test db` antes de esa aprobacion: la CLI inicia pruebas de base de datos y requiere aplicar el esquema al entorno local.

## Usuarios de prueba

Crear las cuentas por los flujos oficiales de Supabase Auth (signup o herramienta Auth autorizada), no con `INSERT` a `auth.users`. Para las pruebas usar cuentas ficticias `test.a@example.com` y `test.b@example.com`, con metadata de perfil requerida por el trigger: `full_name` (`Profesional de prueba A/B`), `username` (`test_profesional_a/b`), telefonos unicos de prueba y `specialty`. Usar contrasenas temporales generadas y guardadas fuera del repositorio. `scripts/database/test_fixtures.sql` consulta sus IDs reales por email y no almacena contrasenas.

## Llaves y variables

- La llave publicable/anon puede estar en una app cliente solo despues de integrar Auth y RLS revisada; no reemplaza politicas.
- La llave `service_role`, claves secretas y contrasena PostgreSQL son solo para entornos administrativos confiables; no incluirlas en la app movil, logs, screenshots, scripts versionados ni chat.
- No existe todavia `.env.example` porque el MVP no consume variables de Supabase. Si se integra en otra etapa, crear una plantilla solo con nombres y valores de ejemplo no funcionales.
- No usar Supabase Storage hasta que el bucket y politicas privados reciban revision y aprobacion.

## Fuentes oficiales consultadas

- [CLI y migraciones locales](https://supabase.com/docs/guides/local-development/database-migrations)
- [Configuracion CLI JSONC/TOML](https://supabase.com/docs/guides/local-development/cli/config)
- [Instalacion y uso local de Supabase CLI](https://supabase.com/docs/guides/local-development)
- [User Management, perfiles y Auth](https://supabase.com/docs/guides/auth/managing-user-data)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [pgTAP](https://supabase.com/docs/guides/database/extensions/pgtap)
- [Storage](https://supabase.com/docs/guides/storage)
