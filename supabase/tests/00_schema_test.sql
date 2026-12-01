begin;
set local search_path = public, extensions;
select plan(27);

select has_table('profiles', 'existe la tabla de perfiles');
select has_table('patients', 'existe la tabla de pacientes');
select has_table('appointments', 'existe la tabla de citas');
select col_is_pk('profiles', 'id', 'el perfil usa el ID Auth como PK');
select col_is_pk('patients', 'id', 'el paciente tiene PK');
select col_is_pk('appointments', 'id', 'la cita tiene PK');

select ok(
  exists (
    select 1 from pg_constraint
    where conname = 'profiles_id_auth_user_fk'
      and conrelid = 'public.profiles'::regclass
  ),
  'el perfil referencia auth.users'
);
select ok(
  exists (
    select 1 from pg_constraint
    where conname = 'patients_owner_profile_fk'
      and conrelid = 'public.patients'::regclass
  ),
  'el propietario de paciente referencia profiles'
);
select ok(
  exists (
    select 1 from pg_constraint
    where conname = 'appointments_owner_profile_fk'
      and conrelid = 'public.appointments'::regclass
  ),
  'el propietario de cita referencia profiles'
);
select ok(
  exists (
    select 1 from pg_constraint
    where conname = 'appointments_patient_same_owner_fk'
      and conrelid = 'public.appointments'::regclass
  ),
  'la cita solo puede vincular un paciente del mismo propietario'
);
select ok(
  to_regclass('public.appointments_owner_schedule_idx') is not null,
  'existe el indice de agenda por propietario y fecha'
);
select ok(
  exists (
    select 1 from pg_attribute
    where attrelid = 'public.appointments'::regclass
      and attname = 'confirmation_status'
      and attnotnull
  ),
  'cada cita tiene un estado de confirmacion obligatorio'
);
select ok(
  exists (
    select 1 from pg_constraint
    where conname = 'appointments_confirmation_status_valid'
      and conrelid = 'public.appointments'::regclass
  ),
  'el estado de cita esta limitado a los tres valores admitidos'
);
select ok(
  not exists (
    select 1 from pg_attribute
    where attrelid = 'public.appointments'::regclass
      and attname = 'is_confirmed'
      and not attisdropped
  ),
  'el booleano heredado fue sustituido por confirmation_status'
);
select ok(
  to_regclass('public.appointments_with_patient') is not null,
  'existe la vista para obtener el nombre actual del paciente vinculado'
);
select ok(
  (select coalesce(reloptions, array[]::text[]) @> array['security_invoker=true']
   from pg_class where oid = 'public.appointments_with_patient'::regclass),
  'la vista de citas respeta los privilegios y RLS del usuario que consulta'
);
select ok(
  not (select public from storage.buckets where id = 'profile-photos'),
  'el bucket de fotografias permanece privado'
);
select ok(
  exists (
    select 1 from pg_attribute
    where attrelid = 'public.profiles'::regclass and attname = 'username' and not attnotnull
  )
  and exists (
    select 1 from pg_attribute
    where attrelid = 'public.profiles'::regclass and attname = 'phone' and not attnotnull
  ),
  'username y telefono de perfil pueden faltar en metadata Auth'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS esta habilitado en profiles'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.patients'::regclass),
  'RLS esta habilitado en patients'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.appointments'::regclass),
  'RLS esta habilitado en appointments'
);

select policies_are(
  'public',
  'profiles',
  array['profiles_select_own', 'profiles_update_own']
);
select policies_are(
  'public',
  'patients',
  array['patients_select_own', 'patients_insert_own', 'patients_update_own', 'patients_delete_own']
);
select policies_are(
  'public',
  'appointments',
  array['appointments_select_own', 'appointments_insert_own', 'appointments_update_own', 'appointments_delete_own']
);
select ok(
  (select count(*) = 4 from pg_policies
   where schemaname = 'storage' and tablename = 'objects'
     and policyname in (
       'profile_photos_select_own',
       'profile_photos_insert_own',
       'profile_photos_update_own',
       'profile_photos_delete_own'
     )),
  'existen las cuatro politicas privadas para la foto de perfil'
);
select ok(
  not has_table_privilege('anon', 'public.patients', 'select,insert,update,delete'),
  'anon no tiene privilegios CRUD sobre pacientes'
);
select ok(
  not has_table_privilege('service_role', 'public.patients', 'select,insert,update,delete'),
  'service_role no recibe privilegios de tabla por esta migracion'
);

select * from finish();
rollback;
