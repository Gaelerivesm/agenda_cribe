# 03. Diccionario de datos

Todos los nombres de tablas y columnas usan `snake_case`. El SQL propuesto usa UUID; `gen_random_uuid()` es el valor predeterminado para IDs de tablas de la app. Las fechas `created_at`/`updated_at` usan UTC (`timestamptz`). No se incluye el email de la cuenta en `profiles`: lo administra `auth.users`.

## `public.profiles`

Un perfil de profesional por identidad Auth. La tabla no contiene contrasena, hash local, respuesta de seguridad ni rol.

| Columna | PostgreSQL | Null | Predeterminado | PK/FK/Restriccion | Descripcion y ejemplo |
|---|---|---:|---|---|---|
| `id` | `uuid` | No | Ninguno | PK; FK a `auth.users(id)` | ID Auth, por ejemplo UUID asignado por Supabase. |
| `full_name` | `text` | No | Ninguno | CHECK no vacio | Nombre de presentacion, `Ana Ejemplo`. |
| `username` | `text` | Si | `NULL` | UNIQUE; minusc./trim; max. 3 digitos; no solo numeros | `ana.ejemplo`; puede faltar en metadata Auth. |
| `phone` | `text` | Si | `NULL` | UNIQUE; 10 digitos ASCII | `5551234567`; puede faltar en metadata Auth. |
| `specialty` | `text` | No | `Terapeuta / Psicólogo` | CHECK no vacio | Opcion actual de especialidad. |
| `accent_color` | `text` | No | `rosa` | CHECK: `rosa`, `azul`, `verde`, `turquesa`, `coral`, `ambar` | Preferencia de color actual. |
| `appearance` | `text` | No | `sistema` | CHECK: `sistema`, `claro`, `beige`, `oscuro` | Apariencia de la app. |
| `haptic_feedback` | `text` | No | `baja` | CHECK: `baja`, `media`, `alta`, `desactivada` | Intensidad haptica. |
| `notifications_enabled` | `boolean` | No | `true` | — | Interruptor general de notificaciones. |
| `notify_today_appointments` | `boolean` | No | `true` | — | Preferencia para citas de hoy. |
| `notify_unconfirmed_appointments` | `boolean` | No | `true` | — | Preferencia para citas pendientes de confirmar. |
| `notify_birthdays` | `boolean` | No | `true` | — | Preferencia para cumpleaños. |
| `created_at` | `timestamptz` | No | `now()` | — | Alta del perfil. |
| `updated_at` | `timestamptz` | No | `now()` | Trigger | Ultima actualizacion. |

## `public.patients`

Ficha de paciente perteneciente a un profesional. Pacientes pueden compartir nombre, telefono o correo; esos campos no son claves unicas.

| Columna | PostgreSQL | Null | Predeterminado | PK/FK/Restriccion | Descripcion y ejemplo |
|---|---|---:|---|---|---|
| `id` | `uuid` | No | `gen_random_uuid()` | PK; UNIQUE compuesto con `owner_id` | ID interno de la ficha. |
| `owner_id` | `uuid` | No | Ninguno | FK a `profiles(id) ON DELETE CASCADE` | Propietario Auth. |
| `name` | `text` | No | Ninguno | CHECK no vacio | `Paciente Sintético Ana`. |
| `birth_date` | `date` | Si | `NULL` | CHECK no futura | `1990-04-15`. |
| `phone` | `text` | No | `''` | CHECK vacio o 10 digitos | `5550000001`. |
| `email` | `text` | No | `''` | CHECK vacio o email de formato basico; max. 254 caracteres | `ana@example.test`. |
| `pronouns` | `text` | No | `''` | CHECK: vacio, `Ella`, `Él` o `Elle` | Preferencia actual de la app. |
| `created_at` | `timestamptz` | No | `now()` | — | Alta de la ficha. |
| `updated_at` | `timestamptz` | No | `now()` | Trigger | Ultima actualizacion. |

## `public.appointments`

Una cita y sus notas. `appointment_date` y `appointment_time` representan hora civil local, como lo hace hoy la app; definir zona horaria antes de sincronizar regiones.

| Columna | PostgreSQL | Null | Predeterminado | PK/FK/Restriccion | Descripcion y ejemplo |
|---|---|---:|---|---|---|
| `id` | `uuid` | No | `gen_random_uuid()` | PK | ID interno de la cita. |
| `owner_id` | `uuid` | No | Ninguno | FK a `profiles(id) ON DELETE CASCADE` | Propietario de la agenda. |
| `patient_id` | `uuid` | Si | `NULL` | FK compuesta a paciente del mismo propietario; `ON DELETE CASCADE` | Nulo unicamente si el vinculo historico no se resolvio. |
| `patient_name_snapshot` | `text` | Si | `NULL` | CHECK no vacio si no hay `patient_id` | Nombre conservado para citas heredadas sin paciente vinculado. Para citas vinculadas, usar `appointments_with_patient.patient_name`, que refleja el nombre actual de la ficha. |
| `patient_review_required` | `boolean` | No | `false` | CHECK solo puede ser `true` si `patient_id IS NULL` | Indica coincidencia heredada ambigua. |
| `appointment_date` | `date` | No | Ninguno | — | Dia local, `2026-12-10`. |
| `appointment_time` | `time without time zone` | No | Ninguno | — | Hora local, `09:30`. |
| `appointment_type` | `text` | No | `Terapia individual` | CHECK no vacio | Texto libre como en el formulario. |
| `clinical_notes` | `text` | No | `''` | — | Notas de sesion; dato altamente sensible. |
| `confirmation_status` | `text` | No | `pendiente` | CHECK: `pendiente`, `confirmada` o `cancelada` | Estado obligatorio. Los recordatorios solo incluyen citas no canceladas que cumplan la preferencia correspondiente. |
| `created_at` | `timestamptz` | No | `now()` | — | Alta de la cita. |
| `updated_at` | `timestamptz` | No | `now()` | Trigger | Ultima actualizacion. |

## Tipos de usuario y credenciales

`auth.users` mantiene el email, la identidad y la contrasena bajo Auth. La tabla de perfil contiene solo atributos de la aplicacion. No crear contrasenas mediante SQL ni insertar filas manualmente en `auth.users`. No almacenar `username` como fuente de privilegios; el unico tipo de usuario de producto es profesional propietario.

Los valores de ejemplo del diccionario son ficticios. El script local crea dos cuentas de prueba mediante Auth y usa sus UUID reales; no inserta UUID de identidad en `auth.users`.
