create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, username, phone, specialty)
  values (
    new.id,
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    pg_catalog.lower(nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'username'), '')),
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'phone'), ''),
    coalesce(
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'specialty'), ''),
      'Terapeuta / Psicólogo'
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

create trigger patients_set_updated_at
  before update on public.patients
  for each row execute procedure public.set_updated_at();

create trigger appointments_set_updated_at
  before update on public.appointments
  for each row execute procedure public.set_updated_at();

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
