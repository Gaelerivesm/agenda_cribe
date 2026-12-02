# 08. Informe para revision y aprobacion del profesor

## Estado ejecutivo

**INTEGRACION IMPLEMENTADA; MIGRACION 7 APLICADA EN REMOTO; PRUEBAS REMOTAS PARCIALES COMPLETADAS.** Se verificaron dos registros sinteticos, alta/edicion de paciente y cita/notas para A, y aislamiento de B ante lecturas directas de los IDs de A. Borrado/limpieza siguen pendientes.

La suite local pasa 97/97 pruebas. La migracion 6 recuperada del remoto tenia un CHECK que aceptaba cobros pendientes/pagados sin importe; la migracion 7 corrige el defecto y fue confirmada como aplicada en remoto. Tras desactivar temporalmente la confirmacion de correo, dos cuentas sinteticas se registraron desde la UI. B obtuvo cero filas al consultar directamente los IDs de paciente/cita de A. La limpieza remota y los flujos de borrado no se verificaron.

## Resumen del producto

AgendaCribe es una agenda clinica movil para profesionales de salud, construida con Expo/React Native y TypeScript. Supabase es la fuente de identidad, perfil, pacientes, citas y notas. La app programa notificaciones en el dispositivo. Las notas son parte de cada cita y los pacientes no tienen acceso autenticado. La foto de perfil sigue guardada localmente; el bucket privado aun no se usa desde la app.

## Diseno preparado

- **Tablas de aplicacion:** `profiles`, `patients`, `appointments` (3). Auth mantiene `auth.users`.
- **Relaciones:** Auth a perfil 1:1; perfil a pacientes/citas 1:N; paciente a citas 1:N con `patient_id` opcional para registros heredados. El nombre actual se resuelve con una vista; el snapshot se conserva solo en citas no vinculadas.
- **Estados y borrado:** `confirmation_status` obligatorio restringido a `pendiente`, `confirmada`, `cancelada`; legacy boolean se convierte `true → confirmada`, `false → pendiente`. Borrado de paciente/cuenta elimina citas y notas asociadas; las citas heredadas ambiguas se conservan.
- **Auth:** email/contraseña con Supabase Auth; no se importan hashes ni respuestas de seguridad. Metadata opcional crea perfil con valores de respaldo y se prueban duplicados. Verificacion/recuperacion remota aun debe revisarse en el Dashboard.
- **Cobros:** la migracion remota 6 anade importe en centavos, estado y fecha de pago, mas una preferencia de aviso. No se encontro interfaz ni lectura/escritura de estos campos en la app; es una brecha de producto, no una funcion ya verificada.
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
| `docs/database/06_plan_pruebas.md` | Plan y resultados de pruebas funcionales y de seguridad | PG-TAP 97/97; Auth/Storage validados en ejecucion previa |
| `docs/database/07_guia_despliegue.md` | CLI, despliegue, verificacion remota y proteccion de secretos | ACTUALIZADA; hallazgo de migracion 6 y pruebas anonimas |
| `docs/database/08_informe_profesor.md` | Resumen, decisiones y aprobacion | ACTUALIZADO; pruebas autenticadas parciales y aislamiento verificados |
| `supabase/config.jsonc` | Configuracion local CLI generada; seed automatico desactivado | COMPLETADO Y VERIFICADO localmente |
| `supabase/migrations/20261130012000_01_schema.sql` | Tablas y columnas | APLICADA Y VALIDADA |
| `supabase/migrations/20261130012100_02_constraints_indexes.sql` | Constraints, relaciones e indices | APLICADA Y VALIDADA |
| `supabase/migrations/20261130012200_03_auth_profiles.sql` | Perfil al registrarse y `updated_at` | APLICADA Y VALIDADA |
| `supabase/migrations/20261130012300_04_rls_permissions.sql` | GRANT, RLS, bucket privado y politicas Storage | APLICADA Y VALIDADA |
| `supabase/migrations/20261201000100_05_appointment_status_profiles_and_patient_names.sql` | Estados, vista de nombre actual y backfill Auth | APLICADA Y VALIDADA |
| `supabase/migrations/20261201000200_06_appointment_charges.sql` | Campos y restricciones de cobros de cita, preferencia de avisos y vista ampliada | RECUPERADA DEL HISTORIAL REMOTO; APLICADA LOCALMENTE |
| `supabase/migrations/20261201000300_07_payment_amount_not_null.sql` | Rechaza cobros pendientes/pagados sin importe | APLICADA LOCALMENTE Y CONFIRMADA EN REMOTO |
| `supabase/seed.sql` | Sin inserts: el MVP no tiene catalogos globales | COMPLETADO Y VERIFICADO por revision |
| `supabase/tests/00_schema_test.sql` | pgTAP, objetos/RLS/politicas | 27/27 APROBADAS |
| `supabase/tests/10_rls_isolation_test.sql` | Aislamiento de dos cuentas y anonimo | 36/36 APROBADAS |
| `supabase/tests/20_integrity_test.sql` | CHECK, FK, citas heredadas, cobros y cascada | 34/34 APROBADAS |
| `scripts/database/prepare_local_test_data.mjs` | Cuentas Auth locales, metadata, fixtures y Storage | EJECUTADO Y APROBADO |
| `scripts/database/local_test_helpers.mjs` | CLI local, Auth y Storage | EJECUTADO Y APROBADO |

No se creo migracion `05_initial_data`: no hay datos globales requeridos para operar; agregar inserts de pacientes/citas a migraciones seria incorrecto. Datos de prueba separados, nunca desplegados automaticamente.

## CLI y evidencia

- Windows; Node `v24.22.0`; npm `11.19.1`; proyecto con `package-lock.json`.
- Git `2.56.1.windows.1`.
- Dependencia CLI exacta `supabase@3.4.0`; comando `npx supabase --version` devolvio `3.4.0`.
- `npx supabase init` finalizo correctamente y genero `supabase/config.jsonc`.
- Docker `29.10.1`; CLI `3.4.0`; proyecto remoto `nutddgeraazkyymsyijn`, región `us-east-2`, PostgreSQL `17.12.0.002`.
- Las cinco primeras migraciones se aplicaron con `npx supabase db push --remote --yes` después de que dry-run enumeró exactamente esas cinco. La revalidacion confirmo seis versiones remotas (`20261201000200` incluida); hoy el repositorio tiene una version local 7 correctiva, aun no aplicada en remoto.
- Antes del despliegue no existían tablas `public`, usuarios Auth ni buckets; no hubo datos de aplicación que transformar o borrar.
- PG-TAP: `00_schema_test.sql` 27/27, `10_rls_isolation_test.sql` 36/36, `20_integrity_test.sql` 34/34; total 97/97 aprobadas.
- Auth/Storage local: perfil ante metadata vacía, rechazo de username/teléfono duplicados, acceso propio a avatar, y denegación de ruta ajena/anon aprobados.
- Límite local: `postgrest:v17.1` no está disponible en los registros. Las pruebas se ejecutaron con Postgres/Auth/Storage locales; PostgREST, Studio y servicios opcionales se excluyeron.
- En remoto se verificaron tres tablas con RLS, la vista `security_invoker`, el CHECK de estados, ambas cascadas, el bucket privado y cuatro políticas Storage. Auth inicialmente no tenía usuarios.
- La confirmación de correo se desactivó temporalmente para las pruebas; la recuperación y el Storage remoto con datos no se probaron. La app sigue usando AsyncStorage para fotos y no se importaron credenciales locales.
- `npm audit --omit=dev` detecto tres alertas moderadas transitivas de `minimatch` en Expo. npm propone `--force` con downgrade mayor de Expo; no se ejecuto.
- La migracion 7 figura aplicada en remoto tras la confirmacion de la persona usuaria. A registro/edito un paciente y creo una cita con nota, que luego actualizo. B vio cero pacientes/citas; consultas autenticadas directas a los IDs de A devolvieron HTTP 200 con cero filas. Borrado/limpieza no verificados; no se consultaron datos reales.
- En GitHub, `main` (`e29c615`) es la rama predeterminada. El commit/push va a `cambios-supabase`; no hay PR abierto y el PR a `main` queda por crear.

## Decisiones confirmadas y verificaciones pendientes

1. Confirmadas: cascada de paciente/cuenta sobre citas y notas; nombre actual en citas vinculadas; Supabase Auth con email y contraseña; no migrar hash ni pregunta de seguridad.
2. Verificado antes del despliegue: el proyecto `nutddgeraazkyymsyijn` no tenía historial de migraciones, tablas públicas, usuarios Auth ni buckets; el dry-run enumeró solo las cinco migraciones locales.
3. Pendiente de verificar en el Dashboard: verificacion de email, recuperacion y requisitos Auth existentes; no modificarlos por suposicion.
4. Completar las pruebas de borrado y limpiar registros/cuentas sinteticas desde un canal administrativo seguro.
5. Si se requiere inventario SQL remoto, configurar `SUPABASE_DB_PASSWORD` de forma segura fuera del chat.
6. La foto continua local y requiere una decision/implementacion separada para sincronizarla en Storage; los campos de cobro tambien requieren decidir si se integran en la app.

## Procedimiento ejecutado

Se validó Docker/CLI, se reinició solo la base local, se ejecutaron Auth fixtures/Storage y pgTAP, se confirmó el proyecto con `projects list`, se enlazó `nutddgeraazkyymsyijn`, se revisó el historial/dry-run, se aplicaron las migraciones y se verificó el estado remoto. Nunca se ejecutó `db reset` remoto. Los secretos no se incluyeron en el repositorio ni se compartieron.

## Observaciones y aprobacion

- Observaciones del profesor: ______________________________________________
- Cambios requeridos: ______________________________________________________
- Aprobacion: ☐ Aprobado ☐ Requiere cambios
- Nombre/firma: ______________________________ Fecha: ______________________

**Estado final: INTEGRACION DE APP, 97 PRUEBAS LOCALES Y REGISTRO/CRUD PARCIAL/AISLAMIENTO REMOTO VERIFICADOS.** La migracion 7 esta aplicada en remoto. No se verifico borrado/limpieza; dos cuentas sinteticas y sus datos de prueba permanecen en Auth/Supabase.
