create table if not exists appointment_bookings (
    id bigint generated always as identity primary key,
    appointment_id bigint not null references seller_appointments(id),
    seller_id text not null references users(id) on delete cascade,
    buyer_id text not null references users(id) on delete cascade,
    status text not null check (status in ('Scheduled','Confirmed','Reschedule Requested','Cancelled','Completed','Rejected')),
    data jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
alter table appointment_bookings drop constraint if exists appointment_bookings_status_check;
alter table appointment_bookings add constraint appointment_bookings_status_check check (status in ('Scheduled','Confirmed','Reschedule Requested','Cancelled','Completed','Rejected'));
drop index if exists appointment_bookings_active_slot;
create unique index appointment_bookings_active_slot on appointment_bookings(appointment_id) where status not in ('Cancelled','Rejected');
create index if not exists appointment_bookings_buyer on appointment_bookings(buyer_id);
alter table appointment_bookings enable row level security;
