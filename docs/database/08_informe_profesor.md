# 08. Informe para revision y aprobacion del profesor

## Estado ejecutivo

**COMPLETADO Y VERIFICADO.** Migraciones aplicadas en el proyecto Supabase `nutddgeraazkyymsyijn`; pruebas locales aprobadas. Auth todavía no se integra a la app.

Se prepararon tres tablas, migraciones reproducibles, RLS, pgTAP y utilidades para pruebas locales de Auth/Storage. La app sigue sin conectarse a Supabase; identidad, pacientes y citas continúan en AsyncStorage.

## Resumen del producto

AgendaCribe es una agenda clinica movil para profesionales de salud, construida con Expo/React Native y TypeScript. Actualmente persiste identidad, pacientes y citas en AsyncStorage; programa notificaciones en el dispositivo. Las notas son parte de cada cita. Los pacientes no tienen acceso autenticado. Se propone Supabase Auth para identidad, PostgreSQL para tres tablas privadas y Storage privado opcional solo para futura foto de perfil.

## Diseno preparado

- **Tablas de aplicacion:** `profiles`, `patients`, `appointments` (3). Auth mantiene `auth.users`.
- **Relaciones:** Auth a perfil 1:1; perfil a pacientes/citas 1:N; paciente a citas 1:N con `patient_id` opcional para registros heredados. El nombre actual se resuelve con una vista; el snapshot se conserva solo en citas no vinculadas.
- **Estados y borrado:** `confirmation_status` obligatorio restringido a `pendiente`, `confirmada`, `cancelada`; legacy boolean se convierte `true → confirmada`, `false → pendiente`. Borrado de paciente/cuenta elimina citas y notas asociadas; las citas heredadas ambiguas se conservan.
- **Auth:** email/contraseña como identificador futuro; no se importan hashes ni respuestas de seguridad. Metadata opcional crea perfil con valores de respaldo y se prueban duplicados. Verificación/recuperación remota se documenta después de comprobar el Dashboard.
- **Seguridad:** RLS por `auth.uid()`, sin acceso anonimo, privilegios minimos, trigger controlado para perfil. Bucket privado con políticas de ruta por usuario y prueba efectiva local.
- **Datos iniciales:** no hay catalogos globales. Fixtures sinteticos separados; las cuentas se crean mediante endpoints Auth locales.

## Inventario de entregables

| Archivo | Contenido | Estado |
|---|---|---|
| `docs/database/01_analisis.md` | MVP, datos, sensibilidad, hallazgos, supuestos | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/02_modelo_entidad_relacion.md` | Diagrama Mermaid, cardinalidades y alcance | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/03_diccionario_datos.md` | Columnas, tipos, nullabilidad, valores, claves y restricciones | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/04_integridad_referencial.md` | FK, acciones referenciales, indices y cascadas | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/05_matriz_permisos.md` | Matriz GRANT/RLS y Storage | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/06_plan_pruebas.md` | Plan y resultados de pruebas funcionales y de seguridad | EJECUTADO; 86/86 APROBADAS |
| `docs/database/07_guia_despliegue.md` | CLI, despliegue, verificacion remota y proteccion de secretos | ACTUALIZADA CON RESULTADOS |
| `docs/database/08_informe_profesor.md` | Resumen, decisiones y aprobacion | COMPLETADO CON RESULTADOS |
| `supabase/config.jsonc` | Configuracion local CLI generada; seed automatico desactivado | COMPLETADO Y VERIFICADO localmente |
| `supabase/migrations/20261130012000_01_schema.sql` | Tablas y columnas | APLICADA Y VALIDADA |
| `supabase/migrations/20261130012100_02_constraints_indexes.sql` | Constraints, relaciones e indices | APLICADA Y VALIDADA |
| `supabase/migrations/20261130012200_03_auth_profiles.sql` | Perfil al registrarse y `updated_at` | APLICADA Y VALIDADA |
| `supabase/migrations/20261130012300_04_rls_permissions.sql` | GRANT, RLS, bucket privado y politicas Storage | APLICADA Y VALIDADA |
| `supabase/migrations/20261201000100_05_appointment_status_profiles_and_patient_names.sql` | Estados, vista de nombre actual y backfill Auth | APLICADA Y VALIDADA |
| `supabase/seed.sql` | Sin inserts: el MVP no tiene catalogos globales | COMPLETADO Y VERIFICADO por revision |
| `supabase/tests/00_schema_test.sql` | pgTAP, objetos/RLS/politicas | 27/27 APROBADAS |
| `supabase/tests/10_rls_isolation_test.sql` | Aislamiento de dos cuentas y anonimo | 36/36 APROBADAS |
| `supabase/tests/20_integrity_test.sql` | CHECK, FK, citas heredadas y cascada | 23/23 APROBADAS |
| `scripts/database/prepare_local_test_data.mjs` | Cuentas Auth locales, metadata, fixtures y Storage | EJECUTADO Y APROBADO |
| `scripts/database/local_test_helpers.mjs` | CLI local, Auth y Storage | EJECUTADO Y APROBADO |

No se creo migracion `05_initial_data`: no hay datos globales requeridos para operar; agregar inserts de pacientes/citas a migraciones seria incorrecto. Datos de prueba separados, nunca desplegados automaticamente.

## CLI y evidencia

- Windows; Node `v24.22.0`; npm `11.19.1`; proyecto con `package-lock.json`.
- Git `2.56.1.windows.1`.
- Dependencia CLI exacta `supabase@3.4.0`; comando `npx supabase --version` devolvio `3.4.0`.
- `npx supabase init` finalizo correctamente y genero `supabase/config.jsonc`.
- Docker `29.10.1`; CLI `3.4.0`; proyecto remoto `nutddgeraazkyymsyijn`, región `us-east-2`, PostgreSQL `17.12.0.002`.
- Las cinco migraciones se aplicaron con `npx supabase db push --remote --yes` después de que dry-run enumeró exactamente esas cinco. `migration list --remote` confirmó las cinco versiones aplicadas.
- Antes del despliegue no existían tablas `public`, usuarios Auth ni buckets; no hubo datos de aplicación que transformar o borrar.
- PG-TAP: `00_schema_test.sql` 27/27, `10_rls_isolation_test.sql` 36/36, `20_integrity_test.sql` 23/23; total 86/86 aprobadas.
- Auth/Storage local: perfil ante metadata vacía, rechazo de username/teléfono duplicados, acceso propio a avatar, y denegación de ruta ajena/anon aprobados.
- Límite local: `postgrest:v17.1` no está disponible en los registros. Las pruebas se ejecutaron con Postgres/Auth/Storage locales; PostgREST, Studio y servicios opcionales se excluyeron.
- En remoto se verificaron tres tablas con RLS, la vista `security_invoker`, el CHECK de estados, ambas cascadas, el bucket privado y cuatro políticas Storage. Auth tenía cero usuarios.
- No se modificaron ajustes de verificación/recuperación del Dashboard ni se probó el Storage remoto con datos; la app sigue usando AsyncStorage y no se importaron credenciales locales.
- `npm audit --omit=dev` detecto tres alertas moderadas transitivas de `minimatch` en Expo. npm propone `--force` con downgrade mayor de Expo; no se ejecuto.

## Decisiones confirmadas y verificaciones pendientes

1. Confirmadas: cascada de paciente/cuenta sobre citas y notas; nombre actual en citas vinculadas; Supabase Auth con email y contraseña; no migrar hash ni pregunta de seguridad.
2. Verificado antes del despliegue: el proyecto `nutddgeraazkyymsyijn` no tenía historial de migraciones, tablas públicas, usuarios Auth ni buckets; el dry-run enumeró solo las cinco migraciones locales.
3. Pendiente de verificar en el Dashboard: verificacion de email, recuperacion y requisitos Auth existentes; no modificarlos por suposicion.
4. Antes de integrar la app, definir migracion de AsyncStorage, reglas de contrasena compatibles, hora civil, copia de seguridad/retencion de notas y sincronizacion opcional de foto.

## Procedimiento ejecutado

Se validó Docker/CLI, se reinició solo la base local, se ejecutaron Auth fixtures/Storage y pgTAP, se confirmó el proyecto con `projects list`, se enlazó `nutddgeraazkyymsyijn`, se revisó el historial/dry-run, se aplicaron las migraciones y se verificó el estado remoto. Nunca se ejecutó `db reset` remoto. Los secretos no se incluyeron en el repositorio ni se compartieron.

## Observaciones y aprobacion

- Observaciones del profesor: ______________________________________________
- Cambios requeridos: ______________________________________________________
- Aprobacion: ☐ Aprobado ☐ Requiere cambios
- Nombre/firma: ______________________________ Fecha: ______________________

**Estado final: ESQUEMA DESPLEGADO Y VERIFICADO.** Pendiente únicamente la integración de Auth/Supabase en la app y la revisión de ajustes de verificación/recuperación en el Dashboard antes de integrarlos.
