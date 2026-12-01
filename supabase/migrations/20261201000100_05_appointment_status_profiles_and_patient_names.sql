begin;

alter table public.profiles
  alter column username drop not null,
  alter column phone drop not null;

do $$
declare
  had_confirmation_status boolean;
  source_status_column text;
  has_legacy_boolean boolean;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointments'
      and column_name = 'confirmation_status'
  ) into had_confirmation_status;

  if not had_confirmation_status then
    alter table public.appointments add column confirmation_status text;
  end if;

  for source_status_column in
    select column_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointments'
      and column_name in ('appointment_status', 'status')
    order by case column_name when 'appointment_status' then 1 else 2 end
  loop
    execute format(
      'update public.appointments
       set confirmation_status = case lower(btrim(%I::text))
         when ''confirmada'' then ''confirmada''
         when ''confirmed'' then ''confirmada''
         when ''cancelada'' then ''cancelada''
         when ''cancelled'' then ''cancelada''
         when ''canceled'' then ''cancelada''
         when ''pendiente'' then ''pendiente''
         when ''pending'' then ''pendiente''
         when ''unconfirmed'' then ''pendiente''
         else %I::text
       end
       where confirmation_status is null and %I is not null',
      source_status_column,
      source_status_column,
      source_status_column
    );
  end loop;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointments'
      and column_name = 'is_confirmed'
  ) into has_legacy_boolean;

  if has_legacy_boolean then
    update public.appointments
    set confirmation_status = case when is_confirmed then 'confirmada' else 'pendiente' end
    where confirmation_status is null;
  end if;

  update public.appointments
  set confirmation_status = case lower(btrim(confirmation_status))
    when 'confirmada' then 'confirmada'
    when 'confirmed' then 'confirmada'
    when 'cancelada' then 'cancelada'
    when 'cancelled' then 'cancelada'
    when 'canceled' then 'cancelada'
    when 'pendiente' then 'pendiente'
    when 'pending' then 'pendiente'
    when 'unconfirmed' then 'pendiente'
    else confirmation_status
  end
  where confirmation_status is not null;

  update public.appointments
  set confirmation_status = 'pendiente'
  where confirmation_status is null;

  if exists (
    select 1
    from public.appointments
    where confirmation_status not in ('pendiente', 'confirmada', 'cancelada')
  ) then
    raise exception 'Hay estados de cita desconocidos; revisa esos valores antes de migrar.';
  end if;

  alter table public.appointments
    alter column confirmation_status set default 'pendiente',
    alter column confirmation_status set not null;

  if has_legacy_boolean then
    alter table public.appointments drop column is_confirmed;
  end if;

  for source_status_column in
    select column_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointments'
      and column_name in ('appointment_status', 'status')
  loop
    execute format('alter table public.appointments drop column %I', source_status_column);
  end loop;
end;
$$;

alter table public.appointments
  drop constraint if exists appointments_patient_name_nonempty;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'appointments' and column_name = 'patient_name'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'appointments' and column_name = 'patient_name_snapshot'
  ) then
    alter table public.appointments rename column patient_name to patient_name_snapshot;
  elsif not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'appointments' and column_name = 'patient_name_snapshot'
  ) then
    raise exception 'No se encontró patient_name ni patient_name_snapshot para conservar las citas heredadas.';
  end if;
end;
$$;

update public.appointments
set patient_name_snapshot = null
where patient_id is not null;

alter table public.appointments
  alter column patient_name_snapshot drop not null;

alter table public.appointments
  add constraint appointments_unlinked_name_snapshot
  check (patient_id is not null or char_length(btrim(patient_name_snapshot)) > 0);

alter table public.appointments
  add constraint appointments_confirmation_status_valid
  check (confirmation_status in ('pendiente', 'confirmada', 'cancelada'));

create or replace view public.appointments_with_patient
with (security_invoker = true)
as
select
  a.id,
  a.owner_id,
  a.patient_id,
  coalesce(p.name, a.patient_name_snapshot) as patient_name,
  a.patient_review_required,
  a.appointment_date,
  a.appointment_time,
  a.appointment_type,
  a.clinical_notes,
  a.confirmation_status,
  a.created_at,
  a.updated_at
from public.appointments a
left join public.patients p
  on p.owner_id = a.owner_id
  and p.id = a.patient_id;

revoke all on public.appointments_with_patient from public, anon, authenticated, service_role;
grant select on public.appointments_with_patient to authenticated;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_name text;
  profile_username text;
  profile_phone text;
begin
  profile_name := coalesce(
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(pg_catalog.split_part(coalesce(new.email, ''), '@', 1), ''),
    'Profesional ' || pg_catalog.left(new.id::text, 8)
  );
  profile_username := nullif(
    pg_catalog.lower(pg_catalog.btrim(new.raw_user_meta_data ->> 'username')),
    ''
  );
  profile_phone := nullif(
    pg_catalog.regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g'),
    ''
  );

  if profile_phone is not null and profile_phone !~ '^[0-9]{10}$' then
    raise exception 'El teléfono del perfil debe contener exactamente 10 dígitos.';
  end if;

  insert into public.profiles (id, full_name, username, phone, specialty)
  values (
    new.id,
    profile_name,
    profile_username,
    profile_phone,
    coalesce(
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'specialty'), ''),
      'Terapeuta / Psicólogo'
    )
  );
  return new;
end;
$$;

with auth_profiles as (
  select
    u.id,
    coalesce(
      nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(pg_catalog.split_part(coalesce(u.email, ''), '@', 1), ''),
      'Profesional ' || pg_catalog.left(u.id::text, 8)
    ) as full_name,
    nullif(pg_catalog.lower(pg_catalog.btrim(u.raw_user_meta_data ->> 'username')), '') as username,
    case
      when pg_catalog.regexp_replace(coalesce(u.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g') ~ '^[0-9]{10}$'
      then pg_catalog.regexp_replace(u.raw_user_meta_data ->> 'phone', '[^0-9]', '', 'g')
      else null
    end as phone,
    coalesce(
      nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'specialty'), ''),
      'Terapeuta / Psicólogo'
    ) as specialty
  from auth.users u
  left join public.profiles p on p.id = u.id
  where p.id is null
),
ranked_profiles as (
  select
    ap.*,
    row_number() over (partition by ap.username order by ap.id) as username_rank,
    row_number() over (partition by ap.phone order by ap.id) as phone_rank
  from auth_profiles ap
)
insert into public.profiles (id, full_name, username, phone, specialty)
select
  rp.id,
  rp.full_name,
  case
    when rp.username is not null
      and rp.username_rank = 1
      and not exists (select 1 from public.profiles p where p.username = rp.username)
      and rp.username !~ '^[0-9]+$'
      and char_length(rp.username) - char_length(regexp_replace(rp.username, '[0-9]', '', 'g')) <= 3
    then rp.username
    else null
  end,
  case
    when rp.phone is not null
      and rp.phone_rank = 1
      and not exists (select 1 from public.profiles p where p.phone = rp.phone)
    then rp.phone
    else null
  end,
  rp.specialty
from ranked_profiles rp
on conflict (id) do nothing;

commit;
