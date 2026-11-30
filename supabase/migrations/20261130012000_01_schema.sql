create table public.profiles (
  id uuid primary key,
  full_name text not null,
  username text not null,
  phone text not null,
  specialty text not null default 'Terapeuta / Psicólogo',
  accent_color text not null default 'rosa',
  appearance text not null default 'sistema',
  haptic_feedback text not null default 'baja',
  notifications_enabled boolean not null default true,
  notify_today_appointments boolean not null default true,
  notify_unconfirmed_appointments boolean not null default true,
  notify_birthdays boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  birth_date date,
  phone text not null default '',
  email text not null default '',
  pronouns text not null default '',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  patient_id uuid,
  patient_name text not null,
  patient_review_required boolean not null default false,
  appointment_date date not null,
  appointment_time time without time zone not null,
  appointment_type text not null default 'Terapia individual',
  clinical_notes text not null default '',
  is_confirmed boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
