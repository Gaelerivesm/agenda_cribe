begin;
set local search_path = public, extensions;
select plan(36);

select ok(
  not has_table_privilege('anon', 'public.patients', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'public.appointments', 'select,insert,update,delete'),
  'anon no tiene privilegios CRUD sobre datos privados'
);

set local role anon;
select throws_ok(
  $$select id from public.patients$$,
  '42501',
  null,
  'anon no puede leer pacientes'
);
reset role;

select ok(
  not has_table_privilege('authenticated', 'public.profiles', 'insert,delete'),
  'el cliente no puede crear ni borrar perfiles directamente'
);

select set_config(
  'test.owner_a',
  (select id::text from auth.users where email = 'test.a@example.com'),
  true
);
select set_config(
  'test.owner_b',
  (select id::text from auth.users where email = 'test.b@example.com'),
  true
);
select set_config('request.jwt.claim.sub', current_setting('test.owner_a'), true);
select set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;

select is((select count(*) from public.patients), 3::bigint, 'A solo ve sus tres pacientes');
select is((select count(*) from public.appointments), 4::bigint, 'A solo ve sus cuatro citas, incluidos sus estados');
select is((select count(*) from public.appointments_with_patient), 4::bigint, 'A solo ve sus citas desde la vista protegida');
select is(
  (select patient_name from public.appointments_with_patient where id = '20000000-0000-4000-8000-000000000001'),
  'Paciente Sintético Ana',
  'la vista muestra el nombre actual del paciente vinculado'
);
select is((select count(*) from public.profiles), 1::bigint, 'A solo ve su perfil');
select lives_ok(
  $$update public.profiles set full_name = 'Profesional A actualizado' where id = auth.uid()$$,
  'A puede actualizar su perfil'
);
select is(
  (select count(*) from public.profiles where full_name = 'Profesional A actualizado'),
  1::bigint,
  'la actualizacion del perfil propio se guardo'
);

select lives_ok(
  $$insert into public.patients (owner_id, name) values (current_setting('test.owner_a')::uuid, 'Paciente RLS temporal')$$,
  'A puede insertar un paciente propio'
);
select lives_ok(
  $$update public.patients set name = 'Paciente RLS actualizado' where owner_id = auth.uid() and name = 'Paciente RLS temporal'$$,
  'A puede actualizar su paciente'
);
select is(
  (select count(*) from public.patients where name = 'Paciente RLS actualizado'),
  1::bigint,
  'la actualizacion propia se guardo'
);
select lives_ok(
  $$delete from public.patients where owner_id = auth.uid() and name = 'Paciente RLS actualizado'$$,
  'A puede borrar su paciente temporal'
);
select is(
  (select count(*) from public.patients where name = 'Paciente RLS actualizado'),
  0::bigint,
  'el borrado propio se aplico'
);
select lives_ok(
  $$insert into public.appointments (id, owner_id, patient_id, appointment_date, appointment_time) values ('30000000-0000-4000-8000-000000000001', auth.uid(), '10000000-0000-4000-8000-000000000002', current_date + 20, time '15:00')$$,
  'A puede insertar una cita propia'
);
select lives_ok(
  $$update public.appointments set confirmation_status = 'confirmada' where id = '30000000-0000-4000-8000-000000000001'$$,
  'A puede actualizar el estado de su cita'
);
select is(
  (select count(*) from public.appointments where id = '30000000-0000-4000-8000-000000000001' and confirmation_status = 'confirmada'),
  1::bigint,
  'el nuevo estado de la cita se guardo'
);
select lives_ok(
  $$delete from public.appointments where id = '30000000-0000-4000-8000-000000000001'$$,
  'A puede borrar su cita temporal'
);
select is(
  (select count(*) from public.appointments where id = '30000000-0000-4000-8000-000000000001'),
  0::bigint,
  'el borrado propio de la cita se aplico'
);
select throws_ok(
  $$update public.patients set owner_id = current_setting('test.owner_b')::uuid where id = '10000000-0000-4000-8000-000000000002'$$,
  '42501',
  null,
  'A no puede reasignar su paciente a B'
);
select throws_ok(
  $$update public.appointments set owner_id = current_setting('test.owner_b')::uuid where id = '20000000-0000-4000-8000-000000000002'$$,
  '42501',
  null,
  'A no puede reasignar su cita a B'
);

select is(
  (select count(*) from public.patients where id = '10000000-0000-4000-8000-000000000003'),
  0::bigint,
  'A no puede leer el paciente de B'
);
select throws_ok(
  $$insert into public.patients (owner_id, name) values (current_setting('test.owner_b')::uuid, 'Intento cruzado')$$,
  '42501',
  null,
  'A no puede insertar con el propietario B'
);
select lives_ok(
  $$update public.patients set name = 'Alteracion prohibida' where id = '10000000-0000-4000-8000-000000000003'$$,
  'la politica no expone errores ni modifica la fila ajena al actualizar'
);
select lives_ok(
  $$delete from public.patients where id = '10000000-0000-4000-8000-000000000003'$$,
  'la politica no borra la fila ajena'
);
select lives_ok(
  $$update public.profiles set full_name = 'Alteracion prohibida' where id = current_setting('test.owner_b')::uuid$$,
  'A no puede cambiar el perfil de B'
);
select lives_ok(
  $$update public.appointments set appointment_type = 'Alteracion prohibida' where id = '20000000-0000-4000-8000-000000000004'$$,
  'A no puede cambiar la cita de B'
);
select lives_ok(
  $$delete from public.appointments where id = '20000000-0000-4000-8000-000000000004'$$,
  'A no puede borrar la cita de B'
);

reset role;
select set_config('request.jwt.claim.sub', current_setting('test.owner_b'), true);
set local role authenticated;

select is((select count(*) from public.patients), 1::bigint, 'B solo ve su paciente');
select is((select count(*) from public.appointments), 1::bigint, 'B solo ve su cita');
select is(
  (select count(*) from public.patients where name = 'Paciente Sintético Beatriz'),
  1::bigint,
  'la fila de B permanece intacta tras intentos de A'
);
select is(
  (select count(*) from public.profiles where full_name = 'Profesional de prueba B'),
  1::bigint,
  'el perfil de B permanece intacto tras el intento de A'
);
select is(
  (select count(*) from public.appointments where id = '20000000-0000-4000-8000-000000000004' and appointment_type = 'Seguimiento'),
  1::bigint,
  'la cita de B permanece intacta tras intentos de A'
);
select is(
  (select count(*) from public.patients where id = '10000000-0000-4000-8000-000000000001'),
  0::bigint,
  'B no puede leer el paciente de A'
);
select is((select count(*) from public.profiles), 1::bigint, 'B solo ve su perfil');

select * from finish();
rollback;
