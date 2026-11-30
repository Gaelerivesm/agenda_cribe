# 08. Informe para revision y aprobacion del profesor

## Estado ejecutivo

**PREPARACION INCOMPLETA. REQUIERE ATENCION ANTES DE SOLICITAR APROBACION.**

Se analizaron los flujos y se prepararon un modelo de tres tablas, documentacion, scripts de migracion, politica RLS, pruebas y CLI local. Supabase no esta conectado a la aplicacion. No se ha creado ni vinculado un proyecto remoto porque requiere la cuenta del estudiante y su intervencion personal. No se ejecuto SQL ni se aplico esquema en entorno local o remoto.

## Resumen del producto

AgendaCribe es una agenda clinica movil para profesionales de salud, construida con Expo/React Native y TypeScript. Actualmente persiste identidad, pacientes y citas en AsyncStorage; programa notificaciones en el dispositivo. Las notas son parte de cada cita. Los pacientes no tienen acceso autenticado. Se propone Supabase Auth para identidad, PostgreSQL para tres tablas privadas y Storage privado opcional solo para futura foto de perfil.

## Diseno preparado

- **Tablas de aplicacion:** `profiles`, `patients`, `appointments` (3). Auth mantiene `auth.users`.
- **Relaciones:** Auth a perfil 1:1; perfil a pacientes/citas 1:N; paciente a citas 1:N con `patient_id` opcional para registros heredados (4 relaciones contando Auth).
- **Borrado:** FK paciente-cita con `ON DELETE CASCADE`; propietarios se eliminan al borrar la identidad Auth. No hay permiso de borrado de perfil desde cliente.
- **Seguridad:** RLS por `auth.uid()`, sin acceso `anon` ni GRANT de tabla a `service_role`, privilegios SQL minimos, trigger controlado para perfil, sin roles en metadata editable. Bucket privado de avatar y politica de ruta por usuario propuestos.
- **Datos iniciales:** no hay catalogos globales que justifiquen filas de produccion. Fixtures sinteticos se separan en `scripts/database/test_fixtures.sql`; requieren dos identidades Auth reales. No se crean ahora.

## Inventario de entregables

| Archivo | Contenido | Estado |
|---|---|---|
| `docs/database/01_analisis.md` | MVP, datos, sensibilidad, hallazgos, supuestos | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/02_modelo_entidad_relacion.md` | Diagrama Mermaid, cardinalidades y alcance | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/03_diccionario_datos.md` | Columnas, tipos, nullabilidad, valores, claves y restricciones | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/04_integridad_referencial.md` | FK, acciones referenciales, indices y cascadas | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/05_matriz_permisos.md` | Matriz GRANT/RLS y Storage | COMPLETADO Y VERIFICADO por lectura estatica |
| `docs/database/06_plan_pruebas.md` | Plan de pruebas funcionales y de seguridad | PREPARADO PENDIENTE DE EJECUCION |
| `docs/database/07_guia_despliegue.md` | CLI, acceso remoto, proteccion de secretos y pasos futuros | REQUIERE INTERVENCION DEL ESTUDIANTE para login/proyecto/link |
| `docs/database/08_informe_profesor.md` | Resumen, decisiones y aprobacion | PREPARADO; REQUIERE APROBACION DEL PROFESOR |
| `supabase/config.jsonc` | Configuracion local CLI generada; seed automatico desactivado | COMPLETADO Y VERIFICADO localmente |
| `supabase/migrations/20261130012000_01_schema.sql` | Tablas y columnas | PREPARADO PENDIENTE DE EJECUCION |
| `supabase/migrations/20261130012100_02_constraints_indexes.sql` | Constraints, relaciones e indices | PREPARADO PENDIENTE DE EJECUCION |
| `supabase/migrations/20261130012200_03_auth_profiles.sql` | Perfil al registrarse y `updated_at` | PREPARADO PENDIENTE DE EJECUCION |
| `supabase/migrations/20261130012300_04_rls_permissions.sql` | GRANT, RLS, bucket privado y politicas Storage | PREPARADO PENDIENTE DE EJECUCION |
| `supabase/seed.sql` | Sin inserts: el MVP no tiene catalogos globales | COMPLETADO Y VERIFICADO por revision |
| `supabase/tests/00_schema_test.sql` | pgTAP, objetos/RLS/politicas | PREPARADO PENDIENTE DE EJECUCION |
| `supabase/tests/10_rls_isolation_test.sql` | Aislamiento de dos cuentas y anonimo | PREPARADO PENDIENTE DE EJECUCION |
| `supabase/tests/20_integrity_test.sql` | CHECK, FK, citas heredadas y cascada | PREPARADO PENDIENTE DE EJECUCION |
| `scripts/database/test_fixtures.sql` | Datos sinteticos para dos propietarios Auth | PREPARADO PENDIENTE DE EJECUCION |

No se creo migracion `05_initial_data`: no hay datos globales requeridos para operar; agregar inserts de pacientes/citas a migraciones seria incorrecto. Datos de prueba separados, nunca desplegados automaticamente.

## CLI y evidencia

- Windows; Node `v24.22.0`; npm `11.19.1`; proyecto con `package-lock.json`.
- Git `2.56.1.windows.1`.
- Dependencia CLI exacta `supabase@3.4.0`; comando `npx supabase --version` devolvio `3.4.0`.
- `npx supabase init` finalizo correctamente y genero `supabase/config.jsonc`.
- No se ejecuto `npx supabase login`, `projects list`, `link` ni `migration list`: falta que el estudiante cree/seleccione proyecto y complete la autenticacion.
- No existe evidencia de vinculo remoto ni historial consultado. Tampoco se inicio el stack local.
- `npm audit --omit=dev` detecto tres alertas moderadas transitivas de `minimatch` en Expo. npm propone `--force` con downgrade mayor de Expo; no se ejecuto.
- La revision es estatica; migraciones, RLS, Storage y pgTAP no tienen resultados de ejecucion.

## Decisiones que debe revisar el profesor

1. Aceptar el modelo de un propietario profesional y tres tablas.
2. Confirmar que al eliminar paciente se borren permanentemente sus citas vinculadas, y definir como revisar las citas antiguas que solo tienen nombre.
3. Elegir inicio de sesion (email frente a los identificadores usuario/telefono actuales) y politica de verificacion de email.
4. Reemplazar pregunta secreta local por recuperacion oficial de Auth, o solicitar un diseño de recuperacion de servidor antes de migrar; decidir la regla de contrasena compatible con Auth (las reglas actuales de la app exigen mayuscula y simbolo, pero no minuscula).
5. Aprobar la hora civil local, la migracion futura de la foto de perfil a bucket privado, y requisitos de retencion/respaldo de notas clinicas.
6. Confirmar si se requieren auditoria, roles adicionales, exportacion, o politicas de cumplimiento fuera del alcance MVP.
7. Aprobar en que entorno se aplicaran y probaran migraciones. La autorizacion de preparar scripts no autoriza su ejecucion.

## Procedimiento pendiente y punto de control

El estudiante debe crear o elegir proyecto Supabase, autenticarse personalmente con `npx supabase login`, verificar `npx supabase projects list`, enlazar el project ref correcto y consultar `npx supabase migration list`. Si encuentra cualquier objeto o migracion existente, detenerse. La contrasena de BD y tokens nunca se comparten por chat.

**No ejecutar** `db push`, `db reset`, `migration up`, fixtures, pruebas SQL, creacion de usuarios/buckets, ni cambios por Dashboard/API hasta la aprobacion del profesor y una instruccion posterior explicita. Aun despues de aprobar, probar primero en un entorno local desechable.

## Observaciones y aprobacion

- Observaciones del profesor: ______________________________________________
- Cambios requeridos: ______________________________________________________
- Aprobacion: ☐ Aprobado ☐ Requiere cambios
- Nombre/firma: ______________________________ Fecha: ______________________

**Estado final de esta etapa: PREPARACION INCOMPLETA. REQUIERE ATENCION ANTES DE SOLICITAR APROBACION.** La documentacion y scripts estan preparados; faltan la intervencion del estudiante para CLI remoto y la revision/decisiones del profesor. No se desplego nada.
