# 01. Analisis del MVP

## Alcance y estado

Este analisis describe el codigo de AgendaCribe y su integracion con PostgreSQL/Supabase. La autenticacion y los datos de perfil, pacientes, citas y notas usan Supabase; la foto de perfil sigue siendo local. El remoto tiene seis migraciones; el repositorio contiene una septima migracion correctiva aun no aplicada en remoto. Las pruebas interactivas de extremo a extremo siguen pendientes.

## Producto

AgendaCribe es una aplicacion movil para profesionales de salud. Ayuda a organizar citas, datos de pacientes y notas de sesion desde el celular. La agenda, los expedientes y las notificaciones locales son funciones del MVP; no se encontro un portal para pacientes ni una API propia.

## Tecnologias y funciones observadas

| Area | Evidencia | Funcion actual |
|---|---|---|
| Aplicacion | `package.json`, `app.json`, `src/app/` | Expo/React Native con TypeScript y rutas Expo Router. |
| Identidad | `src/context/AuthContext.tsx` | Supabase Auth con correo/contraseña, sesion persistente y recuperacion por correo. Las credenciales locales no se importan. |
| Pacientes | `src/context/PacientesContext.tsx`, `src/components/Formulariopaciente.tsx` | CRUD en Supabase de nombre, nacimiento, telefono, correo y pronombres. |
| Citas | `src/context/CitasContext.tsx`, `src/components/AgendarCitaModal.tsx` | CRUD en Supabase de fecha, hora, tipo, notas, estado y relacion opcional con paciente. |
| Ficha y notas | `src/screens/PantallaFichaPaciente.tsx`, `src/screens/PantallaNotasSesion.tsx` | Consulta de ficha; las notas forman parte de una cita y se guardan en Supabase. |
| Preferencias | `src/screens/PantallaPerfil.tsx`, `src/context/AuthContext.tsx` | Apariencia, color, intensidad haptica y cuatro preferencias de notificaciones usadas por la app; el esquema remoto tambien incluye `notify_unpaid_appointments`, aun no integrado en la interfaz. La foto sigue local. |
| Cobros | `supabase/migrations/20261201000200_06_appointment_charges.sql` | El esquema tiene importe en centavos, estado de pago, fecha de pago y una preferencia para avisos de cobros pendientes; no se encontro interfaz ni uso de estos campos en `src/`. |
| Notificaciones | `src/services/notificaciones.ts`, `src/screens/PantallaNotificaciones.tsx` | Recordatorios programados en el dispositivo y listado derivado de citas/pacientes. No se encontro un historial remoto de notificaciones. |
| Fotos | `src/screens/PantallaPerfil.tsx` | La foto de perfil se guarda como URI local. No se encontraron fotos de pacientes ni documentos adjuntos. |

## Usuarios, datos y operaciones

El unico tipo de usuario de producto identificado es el profesional propietario de su agenda. Cada cuenta tiene sus propios pacientes, citas y preferencias. No hay roles de administrador en la aplicacion; el operador del proyecto Supabase es una identidad administrativa fuera de la app. Los pacientes no tienen cuenta ni inician sesion.

| Dato | Persistencia propuesta | Sensibilidad y observaciones |
|---|---|---|
| Identidad, email y contrasena | Supabase Auth (`auth.users`) | Nunca guardar contrasenas ni sus hashes propios en tablas de la app. Supabase Auth sera la fuente de identidad. |
| Nombre, usuario, telefono, especialidad y preferencias del profesional | `public.profiles` | Datos de contacto y configuracion; email permanece en Auth. |
| Pacientes y datos de contacto | `public.patients` | Datos personales. Telefono y email pueden estar vacios. No exigir unicidad por nombre, email o telefono del paciente. |
| Citas | `public.appointments` | Fecha/hora, estado y relacion con paciente. El modelo permite paciente sin vinculo para conservar citas heredadas que aun requieren revision. |
| Cobro de cita | `appointments.fee_amount_cents`, `payment_status`, `paid_at` | Campos opcionales del esquema remoto; no hay flujo de captura, consulta o actualizacion en la app. |
| Notas de sesion | `public.appointments.clinical_notes` | Contenido potencialmente clinico y altamente sensible. Acceso privado por propietario; no duplicarlo en otra tabla. |
| Preferencias de notificaciones | `public.profiles` | Guardar las opciones ya presentes en la app; el sistema operativo y la programacion local siguen siendo responsabilidad del dispositivo. |
| Foto de perfil | Bucket privado futuro `profile-photos` | Solo existe un URI local hoy. La sincronizacion de archivos no esta implementada; no subir fotos automaticamente. |
| Catalogos | Solo en la app por ahora | Especialidades y pronombres son listas estaticas; no justifican tablas independientes. El tipo de cita es texto libre. |

## Modelo de propiedad y seguridad

- `auth.users.id` identifica al profesional. `profiles.id` referencia esa clave.
- `patients.owner_id` y `appointments.owner_id` restringen cada agenda a un propietario.
- Todas las tablas de `public` propuestas tienen RLS habilitado. Las politicas verifican `auth.uid() = owner_id` (o `id` en el perfil); los GRANT conceden solo las operaciones necesarias.
- No guardar roles, propietarios ni permisos en `user_metadata`: el usuario puede modificar esos metadatos. No se incluye rol de app porque el MVP no lo necesita.
- Las notas clinicas requieren minimo privilegio, secretos administrativos solo en entornos de confianza, y una futura decision institucional sobre retencion, respaldos y obligaciones legales aplicables.

## Hallazgos, riesgos y decisiones pendientes

1. **Importacion inicial desde el almacenamiento local.** `src/services/migracionSupabase.ts` genera UUID estables, importa pacientes/citas de la cuenta local que coincide con el correo autenticado y conserva las copias de origen para reintentos. Los registros sin propietario identificable no se importan. No se importan hashes de contrasena ni respuestas de seguridad.
2. **Vinculos de citas heredadas.** No se debe vincular por nombre de forma automatica en una migracion remota. Las coincidencias ambiguas se conservan sin `patient_id` y requieren revision; las citas vinculadas muestran el nombre actual de la ficha.
3. **Eliminacion de pacientes y cuentas.** Decidido: `ON DELETE CASCADE` elimina citas vinculadas y sus notas al borrar un paciente; eliminar una identidad Auth elimina perfil, pacientes, citas y notas. Las citas heredadas sin FK se conservan.
4. **Inicio de sesion.** Supabase Auth usa email y contrasena; el inicio ya no busca usuarios ni telefonos localmente. No se consultan datos privados anonimamente para resolver emails.
5. **Recuperacion por pregunta secreta.** La respuesta local con SHA-256 y salt no se migra. La app usa el flujo oficial de recuperacion de Auth; verificacion de correo y parametros de recuperacion remotos deben comprobarse y no cambiarse sin confirmar el estado/configuracion existente.
6. **Foto de perfil.** La URI continua en AsyncStorage y no se sincroniza. Aunque existe el bucket privado `profile-photos`, la subida de imagenes desde la app aun no esta implementada.
7. **Tiempo y zona horaria.** La app representa la fecha y hora civil del dispositivo. El esquema conserva fecha (`date`) y hora local (`time without time zone`); definir zona horaria por profesional antes de sincronizar agendas entre regiones.
8. **Auditoria y retencion.** No se encontro historial de cambios ni requerimiento de retencion. No se agregan tablas de auditoria por suposicion. El profesor debe confirmar si el contexto clinico requiere politicas adicionales.
9. **Vulnerabilidades de dependencias observadas durante instalacion.** `npm audit --omit=dev` reporto tres vulnerabilidades moderadas en `minimatch` transitivo de Expo. La correccion automatica sugerida por npm rebajaria Expo a una version mayor antigua; no se aplico porque es ajeno al diseño de BD y potencialmente rompe el MVP.

## Alcance de la primera version

Tres tablas de aplicacion (`profiles`, `patients`, `appointments`), una FK de perfil a Auth, relaciones de propietario y una FK compuesta que impide que una cita refiera a un paciente de otra cuenta. Los tres estados son `pendiente`, `confirmada` y `cancelada`. No crear una tabla de notas, catalogos o roles sin una funcion real. La foto sigue siendo URI local; el bucket privado existe, pero la app aun no lo usa.

## Estado de validacion

La suite local paso 97/97 pruebas pgTAP. La migracion remota adicional `20261201000200` fue recuperada y revisada; una prueba detecto que su CHECK acepta estados `pendiente`/`pagada` sin importe por la semantica de NULL de PostgreSQL. `20261201000300` corrige la restriccion, la suite local paso y la migracion 7 fue confirmada como aplicada en remoto. La prueba interactiva remota verifico registro, CRUD parcial y aislamiento de dos cuentas; no se verifico borrado/limpieza. Un intento de consultar tamanos de tablas fallo por autenticacion de `SUPABASE_DB_PASSWORD`.

## Integracion de la app

La app Expo usa Supabase Auth con correo/contraseña y sesion persistente, y sincroniza perfiles, pacientes, citas y notas con el esquema descrito en este documento. La importacion inicial de datos locales se hace por cuenta autenticada, con UUID estables e intentos repetibles; las copias de origen se conservan. No se importan contrasenas locales ni respuestas de seguridad. Si la carga remota falla, la app muestra el error y ofrece reintentar; no sustituye la consulta con datos ficticios o una copia local. AsyncStorage queda para sesion Auth, foto local de perfil y el plan/copia de origen de importacion. La foto no se sincroniza con el bucket privado en esta version. Los campos de cobro de la migracion 6 no estan conectados a la app. Tras aplicar la migracion 7 y desactivar temporalmente la confirmacion de correo, se registraron dos cuentas sinteticas desde la UI web. En A se comprobo alta/edicion de paciente, alta/lectura de cita y actualizacion de notas; B no vio datos y sus consultas directas a los IDs de A devolvieron HTTP 200 con cero filas. Borrado/limpieza no verificados; permanecen datos sinteticos. No se consultaron datos reales.
