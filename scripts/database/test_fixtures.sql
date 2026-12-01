-- SOLO DATOS FICTICIOS PARA PRUEBAS LOCALES, TRAS APROBACION.
-- Ejecutar despues de scripts/database/prepare_local_test_data.mjs.
-- El trigger de Auth requiere metadata: full_name, username, phone, specialty.
-- A: Profesional de prueba A / test_profesional_a / 5550000101.
-- B: Profesional de prueba B / test_profesional_b / 5550000102.
-- Este archivo no crea usuarios ni inserta en auth.users.

do $$
declare
  owner_a uuid;
  owner_b uuid;
begin
  select id into owner_a from auth.users where email = 'test.a@example.com';
  select id into owner_b from auth.users where email = 'test.b@example.com';

  if owner_a is null or owner_b is null then
    raise exception 'Crea primero ambas cuentas de prueba mediante Supabase Auth.';
  end if;

  if owner_a = owner_b then
    raise exception 'Las cuentas de prueba deben tener identidades Auth diferentes.';
  end if;

  if not exists (select 1 from public.profiles where id = owner_a)
     or not exists (select 1 from public.profiles where id = owner_b) then
    raise exception 'Las dos cuentas Auth deben tener su perfil creado por el trigger.';
  end if;

  if exists (
    select 1 from public.patients
    where (id = '10000000-0000-4000-8000-000000000001' and owner_id <> owner_a)
       or (id = '10000000-0000-4000-8000-000000000002' and owner_id <> owner_a)
       or (id = '10000000-0000-4000-8000-000000000003' and owner_id <> owner_b)
       or (id = '10000000-0000-4000-8000-000000000005' and owner_id <> owner_a)
  ) or exists (
    select 1 from public.appointments
    where (id in ('20000000-0000-4000-8000-000000000001',
                  '20000000-0000-4000-8000-000000000002',
                  '20000000-0000-4000-8000-000000000003')
           and owner_id <> owner_a)
       or (id = '20000000-0000-4000-8000-000000000004' and owner_id <> owner_b)
       or (id = '20000000-0000-4000-8000-000000000005' and owner_id <> owner_a)
  ) then
    raise exception 'Un ID reservado para fixtures pertenece a otro propietario; no se modifico ningun dato.';
  end if;

  insert into public.patients (id, owner_id, name, birth_date, phone, email, pronouns)
  values
    ('10000000-0000-4000-8000-000000000001', owner_a, 'Paciente Sintético Ana', date '1990-04-15', '5550000001', 'ana@example.test', 'Ella'),
    ('10000000-0000-4000-8000-000000000002', owner_a, 'Paciente Sintético Luis', date '1985-09-20', '', '', 'Él'),
    ('10000000-0000-4000-8000-000000000003', owner_b, 'Paciente Sintético Beatriz', date '1992-02-10', '5550000002', 'beatriz@example.test', 'Elle'),
    ('10000000-0000-4000-8000-000000000005', owner_a, 'Paciente Sintético Ana', date '1990-04-15', '', '', 'Ella')
  on conflict (id) do update
  set name = excluded.name,
      birth_date = excluded.birth_date,
      phone = excluded.phone,
      email = excluded.email,
      pronouns = excluded.pronouns;

  insert into public.appointments (
    id, owner_id, patient_id, patient_name_snapshot, patient_review_required,
    appointment_date, appointment_time, appointment_type, clinical_notes, confirmation_status
  )
  values
    ('20000000-0000-4000-8000-000000000001', owner_a, '10000000-0000-4000-8000-000000000001', null, false, current_date + 7, time '09:00', 'Terapia individual', 'Nota ficticia de prueba; no usar datos clinicos reales.', 'confirmada'),
    ('20000000-0000-4000-8000-000000000002', owner_a, '10000000-0000-4000-8000-000000000002', null, false, current_date + 8, time '10:00', 'Seguimiento', '', 'pendiente'),
    ('20000000-0000-4000-8000-000000000003', owner_a, null, 'Paciente Sintético Ana', true, current_date + 9, time '11:00', 'Terapia individual', '', 'pendiente'),
    ('20000000-0000-4000-8000-000000000004', owner_b, '10000000-0000-4000-8000-000000000003', null, false, current_date + 7, time '12:00', 'Seguimiento', '', 'confirmada'),
    ('20000000-0000-4000-8000-000000000005', owner_a, '10000000-0000-4000-8000-000000000001', null, false, current_date + 10, time '13:00', 'Terapia individual', 'Nota ficticia para cita cancelada.', 'cancelada')
  on conflict (id) do update
  set patient_id = excluded.patient_id,
      patient_name_snapshot = excluded.patient_name_snapshot,
      patient_review_required = excluded.patient_review_required,
      appointment_date = excluded.appointment_date,
      appointment_time = excluded.appointment_time,
      appointment_type = excluded.appointment_type,
      clinical_notes = excluded.clinical_notes,
      confirmation_status = excluded.confirmation_status;
end;
$$;
