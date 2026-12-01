# 04. Integridad referencial y acciones de borrado

| Relacion / FK | Cardinalidad | `ON DELETE` | `ON UPDATE` | Justificacion y efecto |
|---|---|---|---|---|
| `profiles.id` → `auth.users.id` | 1:1 | `CASCADE` | `NO ACTION` (default) | Auth es la fuente de identidad. Al borrar una identidad Auth, se elimina su perfil y, por las relaciones de propietario, sus datos de aplicacion. No se actualizan IDs Auth. |
| `patients.owner_id` → `profiles.id` | perfil 1:N pacientes | `CASCADE` | `NO ACTION` | Al eliminar la identidad propietaria, se eliminan sus fichas. Ninguna otra cuenta las hereda. |
| `appointments.owner_id` → `profiles.id` | perfil 1:N citas | `CASCADE` | `NO ACTION` | Al eliminar la identidad propietaria, se eliminan sus citas. |
| `appointments(owner_id, patient_id)` → `patients(owner_id, id)` | paciente 1:N citas; `patient_id` opcional para legado | `CASCADE` | `NO ACTION` | Elimina cada cita y sus notas al eliminar su paciente; la FK compuesta impide enlazar un paciente de otra cuenta. Una cita sin vinculo permanece con `patient_name_snapshot` y requiere revision. |

## Restricciones e indices propuestos

| Elemento | Tabla/columnas | Uso |
|---|---|---|
| PK UUID | Las tres tablas `public` | Identifica registros sin depender de IDs locales o datos personales. |
| UNIQUE | `profiles.username`, `profiles.phone` | Refleja la unicidad requerida en el registro local. El email es unico bajo Auth. |
| UNIQUE compuesto | `patients(owner_id, id)` | Clave candidata necesaria para validar la propiedad en la FK compuesta de citas. |
| CHECK | Nombre/usuario/telefono/preferencias/pronombres | Rechaza valores vacios o fuera de las opciones actuales y normaliza telefono de 10 digitos. |
| CHECK | Nacimiento no posterior a `CURRENT_DATE` | Evita fechas de nacimiento futuras. |
| CHECK | Cita requiere nombre snapshot si `patient_id IS NULL`; revision implica `patient_id IS NULL` | Preserva citas antiguas y evita marcar como ambigua una relacion ya resuelta. |
| CHECK | `confirmation_status` | Acepta exclusivamente `pendiente`, `confirmada` o `cancelada`; sustituye `is_confirmed`. |
| `patients_owner_name_idx` | `(owner_id, lower(name))` | Busca fichas por nombre dentro de la cuenta; no impone unicidad. |
| `appointments_owner_schedule_idx` | `(owner_id, appointment_date, appointment_time)` | Lista y ordena agenda por dia/hora del propietario. |
| `appointments_owner_patient_date_idx` | `(owner_id, patient_id, appointment_date DESC)` parcial | Consulta historial por paciente sin indexar citas sin vinculo. |
| Trigger `updated_at` | Las tres tablas | Mantiene automatico el momento de actualizacion. |

No se agrega restriccion de exclusión para citas solapadas: el MVP avisa de conflictos, pero permite continuar. Impedirlos en la BD alteraria su comportamiento. Tampoco se restringe la fecha de cita al futuro, porque el calendario puede conservar historial.

## Eliminacion de paciente y migracion de datos

La eliminacion fisica de una ficha elimina sus citas vinculadas y notas mediante FK. Las citas antiguas ambiguas sin ID de paciente se conservan incluso si el texto del nombre coincide con el paciente eliminado. La app no debe inferir una relacion ni borrar una cita heredada solo por compartir texto de nombre.

El usuario no recibe permiso `DELETE` sobre perfiles. Al borrar una cuenta Auth, la FK elimina en cascada el perfil, las fichas, las citas y notas de ese profesional. Las pruebas usan cuentas locales sinteticas y revierten los cambios.

Las reglas estan definidas en las migraciones; solo reportar aplicacion/validacion despues de comprobar el resultado del CLI.
