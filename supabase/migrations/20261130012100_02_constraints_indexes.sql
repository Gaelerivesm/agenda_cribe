alter table public.profiles
  add constraint profiles_id_auth_user_fk
    foreign key (id) references auth.users (id) on delete cascade,
  add constraint profiles_full_name_nonempty
    check (char_length(btrim(full_name)) > 0),
  add constraint profiles_username_normalized
    check (username = lower(btrim(username))),
  add constraint profiles_username_non_numeric
    check (username !~ '^[0-9]+$'),
  add constraint profiles_username_max_three_digits
    check (char_length(username) - char_length(regexp_replace(username, '[0-9]', '', 'g')) <= 3),
  add constraint profiles_phone_ten_digits
    check (phone ~ '^[0-9]{10}$'),
  add constraint profiles_specialty_nonempty
    check (char_length(btrim(specialty)) > 0),
  add constraint profiles_accent_color_valid
    check (accent_color in ('rosa', 'azul', 'verde', 'turquesa', 'coral', 'ambar')),
  add constraint profiles_appearance_valid
    check (appearance in ('sistema', 'claro', 'beige', 'oscuro')),
  add constraint profiles_haptic_feedback_valid
    check (haptic_feedback in ('baja', 'media', 'alta', 'desactivada')),
  add constraint profiles_username_key unique (username),
  add constraint profiles_phone_key unique (phone);

alter table public.patients
  add constraint patients_owner_profile_fk
    foreign key (owner_id) references public.profiles (id) on delete cascade,
  add constraint patients_owner_id_key unique (owner_id, id),
  add constraint patients_name_nonempty
    check (char_length(btrim(name)) > 0),
  add constraint patients_birth_date_not_future
    check (birth_date is null or birth_date <= current_date),
  add constraint patients_phone_format
    check (phone = '' or phone ~ '^[0-9]{10}$'),
  add constraint patients_email_format
    check (char_length(email) <= 254 and (email = '' or email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$')),
  add constraint patients_pronouns_valid
    check (pronouns in ('', 'Ella', 'Él', 'Elle'));

alter table public.appointments
  add constraint appointments_owner_profile_fk
    foreign key (owner_id) references public.profiles (id) on delete cascade,
  add constraint appointments_patient_same_owner_fk
    foreign key (owner_id, patient_id)
    references public.patients (owner_id, id)
    on delete cascade,
  add constraint appointments_patient_name_nonempty
    check (char_length(btrim(patient_name)) > 0),
  add constraint appointments_type_nonempty
    check (char_length(btrim(appointment_type)) > 0),
  add constraint appointments_review_requires_unlinked_patient
    check (not patient_review_required or patient_id is null);

create index patients_owner_name_idx
  on public.patients (owner_id, lower(name));

create index appointments_owner_schedule_idx
  on public.appointments (owner_id, appointment_date, appointment_time);

create index appointments_owner_patient_date_idx
  on public.appointments (owner_id, patient_id, appointment_date desc)
  where patient_id is not null;
