begin;
alter table public.appointments
  add column fee_amount_cents bigint,
  add column payment_status text not null default 'sin_cobro',
  add column paid_at timestamptz,
  add constraint appointments_fee_amount_positive
    check (fee_amount_cents is null or fee_amount_cents > 0),
  add constraint appointments_payment_status_valid
    check (
      (payment_status = 'sin_cobro' and fee_amount_cents is null and paid_at is null)
      or (payment_status = 'pendiente' and fee_amount_cents > 0 and paid_at is null)
      or (payment_status = 'pagada' and fee_amount_cents > 0 and paid_at is not null)
    );
alter table public.profiles
  add column notify_unpaid_appointments boolean not null default true;
revoke all on table public.profiles from public, anon, authenticated, service_role;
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
  notify_birthdays,
  notify_unpaid_appointments
) on table public.profiles to authenticated;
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
  a.updated_at,
  a.fee_amount_cents,
  a.payment_status,
  a.paid_at
from public.appointments a
left join public.patients p
  on p.owner_id = a.owner_id
  and p.id = a.patient_id;
revoke all on public.appointments_with_patient from public, anon, authenticated, service_role;
grant select on public.appointments_with_patient to authenticated;
commit;
