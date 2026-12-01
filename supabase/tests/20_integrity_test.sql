begin;
set local search_path = public, extensions;
select plan(23);

select ok(
  exists (select 1 from public.profiles where username = 'test_profesional_a'),
  'existe la cuenta Auth de prueba A'
);
select ok(
  exists (select 1 from public.profiles where username = 'test_profesional_b'),
  'existe la cuenta Auth de prueba B'
);
select throws_ok(
  $$update public.profiles set username = 'test_profesional_a' where username = 'test_profesional_b'$$,
  '23505',
  null,
  'rechaza un nombre de usuario duplicado'
);
select throws_ok(
  $$update public.profiles set phone = (select phone from public.profiles where username = 'test_profesional_a') where username = 'test_profesional_b'$$,
  '23505',
  null,
  'rechaza un telefono de profesional duplicado'
);

select lives_ok(
  $$insert into public.patients (owner_id, name, phone) select id, 'Paciente de integridad', '5550000010' from public.profiles where username = 'test_profesional_a'$$,
  'acepta una ficha valida'
);
select throws_ok(
  $$insert into public.patients (owner_id, name, phone) select id, 'Telefono invalido', '123' from public.profiles where username = 'test_profesional_a'$$,
  '23514',
  null,
  'rechaza un telefono de paciente invalido'
);
select throws_ok(
  $$insert into public.patients (owner_id, name, birth_date) select id, 'Nacimiento futuro', current_date + 1 from public.profiles where username = 'test_profesional_a'$$,
  '23514',
  null,
  'rechaza fecha de nacimiento futura'
);
select throws_ok(
  $$insert into public.appointments (owner_id, patient_id, appointment_date, appointment_time) select a.id, '10000000-0000-4000-8000-000000000003', current_date + 14, time '10:00' from public.profiles a where a.username = 'test_profesional_a'$$,
  '23503',
  null,
  'rechaza una cita de A vinculada a paciente de B'
);
select lives_ok(
  $$insert into public.appointments (owner_id, patient_name_snapshot, patient_review_required, appointment_date, appointment_time) select id, 'Paciente Sintético Ana', true, current_date + 15, time '11:00' from public.profiles where username = 'test_profesional_a'$$,
  'conserva una cita heredada sin paciente resuelto'
);
select is(
  (select count(distinct confirmation_status) from public.appointments where owner_id = (select id from public.profiles where username = 'test_profesional_a')),
  3::bigint,
  'los fixtures cubren los tres estados de cita'
);
select is(
  (select confirmation_status from public.appointments where id = '20000000-0000-4000-8000-000000000005'),
  'cancelada',
  'el estado cancelada persiste al guardar y volver a cargar la cita'
);
select is(
  (select count(*) from public.appointments
   where owner_id = (select id from public.profiles where username = 'test_profesional_a')
     and confirmation_status = 'pendiente'),
  3::bigint,
  'la seleccion de citas pendientes para recordatorios excluye la cita cancelada'
);
select throws_ok(
  $$insert into public.appointments (owner_id, patient_name_snapshot, appointment_date, appointment_time, confirmation_status) select id, 'Estado inválido', current_date + 16, time '12:00', 'reprogramada' from public.profiles where username = 'test_profesional_a'$$,
  '23514',
  null,
  'rechaza un estado de cita fuera del catalogo permitido'
);

select is(
  (select count(*) from public.appointments where patient_id = '10000000-0000-4000-8000-000000000001'),
  2::bigint,
  'el fixture tiene citas confirmada y cancelada vinculadas a la paciente'
);
select lives_ok(
  $$update public.patients set name = 'Paciente Ana con nombre actualizado' where id = '10000000-0000-4000-8000-000000000001'$$,
  'permite actualizar el nombre de la ficha'
);
select is(
  (select patient_name from public.appointments_with_patient where id = '20000000-0000-4000-8000-000000000001'),
  'Paciente Ana con nombre actualizado',
  'la vista refleja el nombre actual y no una instantanea antigua'
);
select lives_ok(
  $$delete from public.patients where id = '10000000-0000-4000-8000-000000000001'$$,
  'permite borrar el paciente de prueba'
);
select is(
  (select count(*) from public.appointments where patient_id = '10000000-0000-4000-8000-000000000001'),
  0::bigint,
  'la FK elimina en cascada las citas vinculadas al paciente'
);
select is(
  (select count(*) from public.appointments where id = '20000000-0000-4000-8000-000000000003' and patient_id is null and patient_review_required),
  1::bigint,
  'el borrado no elimina la cita heredada ambigua aunque comparta el nombre'
);
select set_config(
  'test.owner_a',
  (select id::text from auth.users where email = 'test.a@example.com'),
  true
);
select lives_ok(
  $$delete from auth.users where id = current_setting('test.owner_a')::uuid$$,
  'permite borrar la cuenta Auth de prueba'
);
select is(
  (select count(*) from public.profiles where username = 'test_profesional_a'),
  0::bigint,
  'la eliminacion de Auth elimina su perfil en cascada'
);
select is(
  (select count(*) from public.patients where owner_id = current_setting('test.owner_a')::uuid),
  0::bigint,
  'la eliminacion de Auth elimina sus pacientes en cascada'
);
select is(
  (select count(*) from public.appointments where owner_id = current_setting('test.owner_a')::uuid),
  0::bigint,
  'la eliminacion de Auth elimina sus citas y notas en cascada'
);

select * from finish();
rollback;
