-- Preserve snapshots instead of rebuilding status notifications from current rows.
create table if not exists status_notifications (
    id bigint generated always as identity primary key,
    category text not null check (category in ('Orders', 'Appointments')),
    source_id bigint not null,
    buyer_id text not null references users(id) on delete cascade,
    seller_id text not null references users(id) on delete cascade,
    title text not null,
    href text not null,
    created_at timestamptz not null default clock_timestamp()
);
create index if not exists status_notifications_buyer on status_notifications(buyer_id, created_at desc);
create index if not exists status_notifications_seller on status_notifications(seller_id, created_at desc);
alter table status_notifications enable row level security;

create or replace function record_status_notification() returns trigger
language plpgsql as $$
begin
    if TG_OP = 'UPDATE' then
        if NEW.status is not distinct from OLD.status then
            return NEW;
        end if;
    end if;
    if TG_TABLE_NAME = 'orders' then
        insert into status_notifications(category, source_id, buyer_id, seller_id, title, href)
        select 'Orders', NEW.id, NEW.buyer_id, s.owner_id,
            'Order #' || NEW.id || ': ' || NEW.status, '#profile'
        from stores s where s.id = NEW.store_id;
    else
        insert into status_notifications(category, source_id, buyer_id, seller_id, title, href)
        values ('Appointments', NEW.id, NEW.buyer_id, NEW.seller_id,
            coalesce(NEW.data->>'title', 'Appointment') || ': ' || NEW.status, '#calendar');
    end if;
    return NEW;
end;
$$;

drop trigger if exists order_status_notification on orders;
create trigger order_status_notification after insert or update of status on orders
for each row execute function record_status_notification();
drop trigger if exists booking_status_notification on appointment_bookings;
create trigger booking_status_notification after insert or update of status on appointment_bookings
for each row execute function record_status_notification();

-- Older transitions were not recorded. Seed only the current known status once.
insert into status_notifications(category, source_id, buyer_id, seller_id, title, href, created_at)
select 'Orders', o.id, o.buyer_id, s.owner_id,
    'Order #' || o.id || ': ' || o.status, '#profile', o.updated_at
from orders o join stores s on s.id = o.store_id
where not exists (select 1 from status_notifications n where n.category = 'Orders' and n.source_id = o.id);
insert into status_notifications(category, source_id, buyer_id, seller_id, title, href, created_at)
select 'Appointments', b.id, b.buyer_id, b.seller_id,
    coalesce(b.data->>'title', 'Appointment') || ': ' || b.status, '#calendar', b.updated_at
from appointment_bookings b
where not exists (select 1 from status_notifications n where n.category = 'Appointments' and n.source_id = b.id);
