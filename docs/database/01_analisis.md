# 01. Analisis del MVP

## Alcance y estado

Este analisis describe el codigo que existe en AgendaCribe y propone una futura persistencia PostgreSQL/Supabase. La aplicacion sigue usando almacenamiento local. No se conecto el SDK de Supabase, no se ejecuto SQL y no se creo ni modifico una base de datos.

## Producto

AgendaCribe es una aplicacion movil para profesionales de salud. Ayuda a organizar citas, datos de pacientes y notas de sesion desde el celular. La agenda, los expedientes y las notificaciones locales son funciones del MVP; no se encontro un portal para pacientes ni una API propia.

## Tecnologias y funciones observadas

| Area | Evidencia | Funcion actual |
|---|---|---|
| Aplicacion | `package.json`, `app.json`, `src/app/` | Expo/React Native con TypeScript y rutas Expo Router. |
| Identidad | `src/context/AuthContext.tsx` | Registro, inicio/cierre de sesion y recuperacion locales con AsyncStorage. El inicio acepta correo, usuario o telefono. |
| Pacientes | `src/context/PacientesContext.tsx`, `src/components/Formulariopaciente.tsx` | CRUD local de nombre, nacimiento, telefono, correo y pronombres. |
| Citas | `src/context/CitasContext.tsx`, `src/components/AgendarCitaModal.tsx` | CRUD local de fecha, hora, tipo, notas, estado confirmado y paciente relacionado opcional. |
| Ficha y notas | `src/screens/PantallaFichaPaciente.tsx`, `src/screens/PantallaNotasSesion.tsx` | Consulta de ficha; las notas forman parte de una cita, no son una entidad independiente. |
| Preferencias | `src/screens/PantallaPerfil.tsx`, `src/context/AuthContext.tsx` | Apariencia, color, intensidad haptica, foto local y cuatro preferencias de notificaciones. |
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

1. **Datos locales sin identificadores compatibles.** Los IDs son cadenas locales; las tablas futuras usan UUID. No hay una migracion de `AsyncStorage` preparada ni sincronizacion entre dispositivos. Se necesitara un plan de importacion/exportacion y copia de seguridad, aprobado antes de migrar datos reales.
2. **Vinculos de citas heredadas.** La app intenta relacionar por nombre cuando falta `pacienteId`; nombres repetidos se marcan para revision. No vincular por nombre de forma automatica en una migracion remota: revisar cada caso ambiguo. Los registros sin vinculo se conservan con un nombre de paciente de referencia.
3. **Eliminacion de pacientes.** La FK propuesta elimina citas que tengan `patient_id` vinculado al paciente. Las citas heredadas sin FK no se pueden asociar con seguridad; deben resolverse antes de la migracion.
4. **Inicio de sesion.** Supabase Auth administra email/contrasena; el MVP acepta tambien nombre de usuario o telefono. Decidir si se cambia a email, se habilita autenticacion telefónica con sus requisitos, o se diseña un flujo de resolucion de usuario seguro. No consultar datos privados desde un cliente anonimo para descubrir emails.
5. **Recuperacion por pregunta secreta.** El MVP guarda una respuesta con SHA-256 y salt local. Esa respuesta no se migra; no es equivalente a una recuperacion segura de Auth. Decidir si se reemplaza por recuperacion oficial por email o se diseña y audita un servicio de recuperacion de servidor. No guardar la respuesta en claro ni permitir cambio de contrasena desde SQL cliente.
6. **Foto de perfil.** Las URI locales no son archivos sincronizables. La futura migracion a Storage debe copiar los archivos con consentimiento, usar bucket privado y revisar permisos.
7. **Tiempo y zona horaria.** La app representa la fecha y hora civil del dispositivo. El esquema conserva fecha (`date`) y hora local (`time without time zone`); definir zona horaria por profesional antes de sincronizar agendas entre regiones.
8. **Auditoria y retencion.** No se encontro historial de cambios ni requerimiento de retencion. No se agregan tablas de auditoria por suposicion. El profesor debe confirmar si el contexto clinico requiere politicas adicionales.
9. **Vulnerabilidades de dependencias observadas durante instalacion.** `npm audit --omit=dev` reporto tres vulnerabilidades moderadas en `minimatch` transitivo de Expo. La correccion automatica sugerida por npm rebajaria Expo a una version mayor antigua; no se aplico porque es ajeno al diseño de BD y potencialmente rompe el MVP.

## Alcance recomendado para la primera version

Tres tablas de aplicacion (`profiles`, `patients`, `appointments`), una FK de perfil a Auth, dos relaciones de propietario y una FK compuesta para que una cita no pueda referir a un paciente de otra cuenta. No crear tabla de notificaciones, tabla de notas, catalogos o roles sin una funcion real que lo justifique. La foto queda como Storage opcional, pendiente de integracion y aprobacion.

## Evidencia estatica y trabajo no ejecutado

Se revisaron los archivos citados y la configuracion local de Supabase CLI. El CLI local `3.4.0` se instalo y `supabase init` genero `supabase/config.jsonc`. No se inicio Docker ni el stack local; no se autentico ni vinculo una cuenta; no se consulto una base remota; no se ejecutaron migraciones, fixtures ni pruebas SQL.
