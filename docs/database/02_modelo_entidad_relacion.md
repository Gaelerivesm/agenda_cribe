# 02. Modelo entidad-relacion

El modelo propuesto tiene **3 tablas de aplicacion** y **4 relaciones** contando la identidad externa de Auth. `auth.users` pertenece a Supabase Auth y no se crea ni se modifica mediante SQL ordinario. La foto, si se sincroniza en el futuro, se guardaria en un bucket privado sin tabla de metadatos propia.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "identidad administrada por Supabase Auth"
    PROFILES ||--o{ PATIENTS : "es propietario"
    PROFILES ||--o{ APPOINTMENTS : "es propietario"
    PATIENTS o|--o{ APPOINTMENTS : "puede tener citas"

    AUTH_USERS {
        uuid id PK
        text email
    }

    PROFILES {
        uuid id PK, FK
        text full_name
        text username UK
        text phone UK
        text specialty
        text accent_color
        text appearance
        text haptic_feedback
        boolean notifications_enabled
        boolean notify_today_appointments
        boolean notify_unconfirmed_appointments
        boolean notify_birthdays
        timestamptz created_at
        timestamptz updated_at
    }

    PATIENTS {
        uuid id PK
        uuid owner_id FK
        text name
        date birth_date
        text phone
        text email
        text pronouns
        timestamptz created_at
        timestamptz updated_at
    }

    APPOINTMENTS {
        uuid id PK
        uuid owner_id FK
        uuid patient_id FK
        text patient_name_snapshot
        boolean patient_review_required
        date appointment_date
        time appointment_time
        text appointment_type
        text clinical_notes
        text confirmation_status
        timestamptz created_at
        timestamptz updated_at
    }
```

## Cardinalidades y reglas

- Un usuario Auth tiene exactamente un perfil, creado por un trigger de registro; la eliminacion Auth elimina el perfil.
- Un perfil tiene cero o muchos pacientes y cero o muchas citas.
- Una cita puede estar vinculada a cero o un paciente. El vinculo es nullable solo para conservar datos heredados aun no resueltos.
- Un paciente puede tener cero o muchas citas. Al eliminar un paciente, las citas vinculadas se eliminan por FK `ON DELETE CASCADE`, acorde con el comportamiento solicitado para la app.
- La FK compuesta `(owner_id, patient_id)` asegura que la cita y su paciente pertenezcan a la misma cuenta. Una cita sin `patient_id` conserva `patient_name_snapshot` y puede marcarse para revision.
- `patient_name_snapshot` solo conserva el nombre de citas heredadas sin ficha vinculada. La vista `appointments_with_patient` muestra el nombre actual de la ficha cuando existe `patient_id`.
- `confirmation_status` es obligatorio y se limita a `pendiente`, `confirmada` o `cancelada`; las citas canceladas no deben entrar en los recordatorios.

## No modelado como tabla

Las notas son una columna de cita; la pantalla de notificaciones deriva datos de citas/pacientes; haptics, aspecto y notificaciones son preferencias del perfil. Especialidades/pronombres son listas estaticas y el tipo de cita es texto libre. No hay pacientes autenticados, documentos ni imagenes de pacientes. El borrado de paciente o cuenta elimina en cascada las citas/notas asociadas; las citas heredadas sin paciente vinculado se conservan.
