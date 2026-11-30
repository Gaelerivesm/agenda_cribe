alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.appointments enable row level security;

revoke all on table public.profiles, public.patients, public.appointments
  from public, anon, authenticated, service_role;

grant select on table public.profiles to authenticated;
grant update (
  full_name,
  username,
  phone,
  specialty,
  accent_color,
  appearance,
  haptic_feedback,
  notifications_enabled,
  notify_today_appointments,
  notify_unconfirmed_appointments,
  notify_birthdays
) on table public.profiles to authenticated;

grant select, insert, update, delete
  on table public.patients, public.appointments to authenticated;

create policy profiles_select_own
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_own
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy patients_select_own
  on public.patients for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy patients_insert_own
  on public.patients for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy patients_update_own
  on public.patients for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy patients_delete_own
  on public.patients for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy appointments_select_own
  on public.appointments for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy appointments_insert_own
  on public.appointments for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy appointments_update_own
  on public.appointments for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy appointments_delete_own
  on public.appointments for delete to authenticated
  using ((select auth.uid()) = owner_id);

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'profile-photos',
  'profile-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy profile_photos_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'profile-photos'
    and name = (select auth.uid()::text) || '/avatar'
  );

create policy profile_photos_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profile-photos'
    and name = (select auth.uid()::text) || '/avatar'
  );

create policy profile_photos_update_own
  on storage.objects for update to authenticated
  using (
    bucket_id = 'profile-photos'
    and name = (select auth.uid()::text) || '/avatar'
  )
  with check (
    bucket_id = 'profile-photos'
    and name = (select auth.uid()::text) || '/avatar'
  );

create policy profile_photos_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'profile-photos'
    and name = (select auth.uid()::text) || '/avatar'
  );
