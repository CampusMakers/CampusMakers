create table if not exists seller_appointment_preferences (
    seller_id text primary key references users(id) on delete cascade,
    data jsonb not null,
    updated_at timestamptz not null default now()
);
create table if not exists seller_appointments (
    id bigint generated always as identity primary key,
    seller_id text not null references users(id) on delete cascade,
    data jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index if not exists seller_appointments_owner_idx on seller_appointments(seller_id);
alter table seller_appointments enable row level security;
alter table seller_appointment_preferences enable row level security;
