begin;
set local search_path = public, extensions;
select plan(12);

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
  $$insert into public.appointments (owner_id, patient_id, patient_name, appointment_date, appointment_time) select a.id, '10000000-0000-4000-8000-000000000003', 'Paciente de B', current_date + 14, time '10:00' from public.profiles a where a.username = 'test_profesional_a'$$,
  '23503',
  null,
  'rechaza una cita de A vinculada a paciente de B'
);
select lives_ok(
  $$insert into public.appointments (owner_id, patient_id, patient_name, patient_review_required, appointment_date, appointment_time) select id, null, 'Paciente heredado sin vinculo', true, current_date + 15, time '11:00' from public.profiles where username = 'test_profesional_a'$$,
  'conserva una cita heredada sin paciente resuelto'
);

select is(
  (select count(*) from public.appointments where patient_id = '10000000-0000-4000-8000-000000000001'),
  1::bigint,
  'el fixture tiene una cita vinculada al paciente de A'
);
select lives_ok(
  $$delete from public.patients where id = '10000000-0000-4000-8000-000000000001'$$,
  'permite borrar el paciente de prueba'
);
select is(
  (select count(*) from public.appointments where patient_id = '10000000-0000-4000-8000-000000000001'),
  0::bigint,
  'la FK elimina la cita vinculada y no la cita heredada sin vinculo'
);

select * from finish();
rollback;
