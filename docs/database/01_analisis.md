# 01. Analisis del MVP

## Alcance y estado

AgendaCribe usa Supabase Auth, PostgreSQL y Storage privado para identidad, perfiles, pacientes, citas, notas y foto de perfil. Las siete migraciones están aplicadas en el proyecto nutddgeraazkyymsyijn. La verificación web y las pruebas remotas del 2 de diciembre de 2026 están detalladas en 08_informe_profesor.md.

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
| Preferencias | `src/screens/PantallaPerfil.tsx`, `src/context/AuthContext.tsx` | Apariencia, color, háptica y cuatro preferencias de notificaciones persistidas. `notify_unpaid_appointments` todavía no tiene interruptor ni programación de avisos; el apartado de pagos dentro de la app sí está implementado. |
| Cobros | `src/context/CitasContext.tsx`, `src/screens/PantallaNotificaciones.tsx` | Importe opcional en centavos; listas Sin pagar/Pagadas y cambio reversible de estado con persistencia de `payment_status` y `paid_at`. |
| Notificaciones | `src/services/notificaciones.ts`, `src/screens/PantallaNotificaciones.tsx` | Recordatorios programados en el dispositivo y listado derivado de citas/pacientes. No se encontro un historial remoto de notificaciones. |
| Fotos | `src/context/AuthContext.tsx`, `src/screens/PantallaPerfil.tsx` | Subida y borrado en `profile-photos`, ruta privada por usuario y URL firmada. No se encontraron fotos de pacientes ni adjuntos. |

## Usuarios, datos y operaciones

El unico tipo de usuario de producto identificado es el profesional propietario de su agenda. Cada cuenta tiene sus propios pacientes, citas y preferencias. No hay roles de administrador en la aplicacion; el operador del proyecto Supabase es una identidad administrativa fuera de la app. Los pacientes no tienen cuenta ni inician sesion.

| Dato | Persistencia propuesta | Sensibilidad y observaciones |
|---|---|---|
| Identidad, email y contrasena | Supabase Auth (`auth.users`) | Nunca guardar contrasenas ni sus hashes propios en tablas de la app. Supabase Auth sera la fuente de identidad. |
| Nombre, usuario, telefono, especialidad y preferencias del profesional | `public.profiles` | Datos de contacto y configuracion; email permanece en Auth. |
| Pacientes y datos de contacto | `public.patients` | Datos personales. Telefono y email pueden estar vacios. No exigir unicidad por nombre, email o telefono del paciente. |
| Citas | `public.appointments` | Fecha/hora, estado y relacion con paciente. El modelo permite paciente sin vinculo para conservar citas heredadas que aun requieren revision. |
| Cobro de cita | `appointments.fee_amount_cents`, `payment_status`, `paid_at` | Importe opcional capturado en la cita y estado actualizado desde Notificaciones. |
| Notas de sesion | `public.appointments.clinical_notes` | Contenido potencialmente clinico y altamente sensible. Acceso privado por propietario; no duplicarlo en otra tabla. |
| Preferencias de notificaciones | `public.profiles` | Guardar las opciones ya presentes en la app; el sistema operativo y la programacion local siguen siendo responsabilidad del dispositivo. |
| Foto de perfil | Bucket privado `profile-photos` | Archivo en `${userId}/avatar`; subida, recarga, borrado y aislamiento remoto A/B verificados. |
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
6. **Foto de perfil.** La app sincroniza la imagen con Storage privado y genera una URL firmada al restaurar el perfil. Las URI antiguas en AsyncStorage se migran de forma condicionada a la cuenta autenticada.
7. **Tiempo y zona horaria.** La app representa la fecha y hora civil del dispositivo. El esquema conserva fecha (`date`) y hora local (`time without time zone`); definir zona horaria por profesional antes de sincronizar agendas entre regiones.
8. **Auditoria y retencion.** No se encontro historial de cambios ni requerimiento de retencion. No se agregan tablas de auditoria por suposicion. El profesor debe confirmar si el contexto clinico requiere politicas adicionales.
9. **Vulnerabilidades de dependencias observadas durante instalacion.** `npm audit --omit=dev` reporto tres vulnerabilidades moderadas en `minimatch` transitivo de Expo. La correccion automatica sugerida por npm rebajaria Expo a una version mayor antigua; no se aplico porque es ajeno al diseño de BD y potencialmente rompe el MVP.

## Alcance de la primera version

Tres tablas de aplicacion (`profiles`, `patients`, `appointments`), una FK de perfil a Auth, relaciones de propietario y una FK compuesta que impide que una cita refiera a un paciente de otra cuenta. Los tres estados son `pendiente`, `confirmada` y `cancelada`. No crear una tabla de notas, catalogos o roles sin una funcion real. La app utiliza el bucket privado profile-photos con políticas por ruta de usuario.

## Estado de validacion

La suite local volvió a pasar 97/97 pruebas pgTAP el 2 de diciembre de 2026. La migración 7 corrige el CHECK de importe nulo y las siete versiones están aplicadas en remoto. Se verificaron CRUD, notas, estados, pagos, aislamiento, Storage, recuperación ante fallo de conexión y cascadas; la limpieza remota concluyó con cinco conteos en cero para los tres IDs sintéticos. Los conteos SQL de solo lectura se pudieron ejecutar mediante el CLI autenticado.

## Integracion de la app

La app restaura la sesión y carga datos reales de Supabase. Un fallo al cargar el perfil o la agenda muestra «No se pudo sincronizar tu agenda» y «Reintentar» sin presentar un vacío engañoso. AsyncStorage conserva la sesión y las copias/planes de importación; las fotos nuevas se guardan en Storage. Se probaron registro, edición de perfil, CRUD de paciente/cita, notas, confirmación/cancelación, pagos, aislamiento A/B, Storage, recuperación tras cortes de conexión y cascadas de paciente y Auth. Las tres cuentas inequívocamente sintéticas identificadas se eliminaron; Erick y otras tres cuentas no identificadas como sintéticas se conservaron. No se consultaron filas clínicas de esas cuentas. Véase el informe de verificación para los límites móviles pendientes.
