begin;

alter table public.appointments
  drop constraint appointments_payment_status_valid,
  add constraint appointments_payment_status_valid
    check (
      (payment_status = 'sin_cobro' and fee_amount_cents is null and paid_at is null)
      or (
        payment_status = 'pendiente'
        and fee_amount_cents is not null
        and fee_amount_cents > 0
        and paid_at is null
      )
      or (
        payment_status = 'pagada'
        and fee_amount_cents is not null
        and fee_amount_cents > 0
        and paid_at is not null
      )
    );

commit;
