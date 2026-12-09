do $$ begin
    create type listing_type as enum ('product', 'commission', 'service', 'digital');
exception when duplicate_object then null; end $$;

do $$ begin
    create type payment_method as enum ('cash', 'card', 'venmo', 'zelle', 'paypal', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
    create type order_status as enum ('pending', 'scheduled', 'ready', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
    create type post_type as enum ('image', 'video', 'text');
exception when duplicate_object then null; end $$;

do $$ begin
    create type rsvp_status as enum ('going', 'interested');
exception when duplicate_object then null; end $$;

create table if not exists campuses (
    id bigint generated always as identity primary key,
    name text not null,
    email_domain text not null unique check (email_domain = lower(email_domain)),
    state text,
    created_at timestamptz not null default now()
);

create table if not exists locations (
    id bigint generated always as identity primary key,
    campus_id bigint not null references campuses (id) on delete cascade,
    name text not null,
    address text,
    city text,
    state text,
    zip text,
    latitude numeric(9, 6),
    longitude numeric(9, 6),
    unique (campus_id, name)
);

create table if not exists users (
    id text primary key,
    name text not null,
    email text not null unique,
    email_verified boolean not null default false,
    image text,
    username text unique,
    display_username text,
    bio text,
    campus_id bigint references campuses (id) on delete set null,
    role text not null default 'user' check (role in ('user', 'admin')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists sessions (
    id text primary key,
    user_id text not null references users (id) on delete cascade,
    token text not null unique,
    expires_at timestamptz not null,
    ip_address text,
    user_agent text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists accounts (
    id text primary key,
    user_id text not null references users (id) on delete cascade,
    account_id text not null,
    provider_id text not null,
    access_token text,
    refresh_token text,
    id_token text,
    access_token_expires_at timestamptz,
    refresh_token_expires_at timestamptz,
    scope text,
    password text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists verifications (
    id text primary key,
    identifier text not null,
    value text not null,
    expires_at timestamptz not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists stores (
    id bigint generated always as identity primary key,
    owner_id text not null unique references users (id) on delete cascade,
    campus_id bigint not null references campuses (id),
    name text not null,
    description text,
    school_email text not null,
    verified_at timestamptz,
    inactive_since timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Shop names must be unique, regardless of capitalization or surrounding spaces.
create unique index if not exists stores_name_unique
    on stores (lower(btrim(name)));


-- Tracks pending university email verification requests.
create table if not exists store_email_verifications (
    store_id bigint primary key references stores (id) on delete cascade,
    school_email text not null,
    token_hash text not null unique,
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
);

create table if not exists store_payment_methods (
    store_id bigint not null references stores (id) on delete cascade,
    method payment_method not null,
    primary key (store_id, method)
);

create table if not exists availability (
    id bigint generated always as identity primary key,
    store_id bigint not null references stores (id) on delete cascade,
    location_id bigint not null references locations (id) on delete cascade,
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    check (ends_at > starts_at)
);

create table if not exists categories (
    id bigint generated always as identity primary key,
    name text not null unique
);

create table if not exists listings (
    id bigint generated always as identity primary key,
    store_id bigint not null references stores (id) on delete cascade,
    category_id bigint references categories (id) on delete set null,
    type listing_type not null default 'product',
    title text not null,
    description text,
    quantity integer not null default 1 check (quantity >= 0),
    price numeric(10, 2) not null check (price >= 0),
    inactive_since timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists listing_images (
    id bigint generated always as identity primary key,
    listing_id bigint not null references listings (id) on delete cascade,
    url text not null,
    position smallint not null default 0
);

create table if not exists saved_listings (
    user_id text not null references users (id) on delete cascade,
    listing_id bigint not null references listings (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, listing_id)
);

create table if not exists orders (
    id bigint generated always as identity (start with 2400) primary key,
    buyer_id text references users (id) on delete set null,
    store_id bigint references stores (id) on delete set null,
    status order_status not null default 'pending',
    payment_method payment_method not null,
    paid_at timestamptz,
    pickup_location_id bigint references locations (id) on delete set null,
    pickup_at timestamptz,
    pickup_pin text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists order_items (
    id bigint generated always as identity primary key,
    order_id bigint not null references orders (id) on delete cascade,
    listing_id bigint references listings (id) on delete set null,
    title text not null,
    quantity integer not null check (quantity > 0),
    unit_price numeric(10, 2) not null check (unit_price >= 0),
    unique (order_id, listing_id)
);

create table if not exists reviews (
    order_item_id bigint primary key references order_items (id) on delete cascade,
    rating smallint not null check (rating between 1 and 5),
    content text,
    created_at timestamptz not null default now()
);

create table if not exists messages (
    id bigint generated always as identity primary key,
    sender_id text not null references users (id) on delete cascade,
    receiver_id text not null references users (id) on delete cascade,
    content text not null check (length(trim(content)) > 0),
    created_at timestamptz not null default now(),
    read_at timestamptz,
    check (sender_id <> receiver_id)
);

create table if not exists follows (
    follower_id text not null references users (id) on delete cascade,
    followee_id text not null references users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (follower_id, followee_id),
    check (follower_id <> followee_id)
);

create table if not exists posts (
    id bigint generated always as identity primary key,
    author_id text not null references users (id) on delete cascade,
    type post_type not null,
    caption text,
    media_url text,
    created_at timestamptz not null default now(),
    check (type = 'text' or media_url is not null or caption is not null)
);

create table if not exists tags (
    id bigint generated always as identity primary key,
    name text not null unique
);

create table if not exists post_tags (
    post_id bigint not null references posts (id) on delete cascade,
    tag_id bigint not null references tags (id) on delete cascade,
    primary key (post_id, tag_id)
);

-- Connect product listings to existing Campus Makers tags.
create table if not exists listing_tags (
    listing_id bigint not null references listings(id) on delete cascade,
    tag_id bigint not null references tags(id) on delete cascade,
    primary key (listing_id, tag_id)
);

-- Improve queries for listings associated with a tag.
create index if not exists listing_tags_tag_id_idx
    on listing_tags (tag_id);

alter table listing_tags enable row level security;

-- Store tags followed by individual Campus Makers users.
create table if not exists user_tag_follows (
    user_id text not null references users(id) on delete cascade,
    tag_id bigint not null references tags(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, tag_id)
);

-- Store problem reports submitted by Campus Makers users.
create table if not exists user_reports (
    id bigint generated always as identity primary key,
    reporter_id text references users(id) on delete set null,
    type text not null check (
        type in ('product', 'user', 'app', 'other', 'contact')
    ),
    subject text not null check (
        char_length(trim(subject)) between 1 and 120
    ),
    description text not null check (
        char_length(trim(description)) between 1 and 2000
    ),
    status text not null default 'open' check (
        status in ('open', 'in_review', 'resolved', 'dismissed')
    ),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists user_reports_reporter_id_idx
    on user_reports (reporter_id);

create index if not exists user_reports_status_created_at_idx
    on user_reports (status, created_at desc);

alter table user_reports enable row level security;

-- Support looking up followers of a particular tag.
create index if not exists user_tag_follows_tag_id_idx
    on user_tag_follows (tag_id);

alter table user_tag_follows enable row level security;

create table if not exists post_likes (
    user_id text not null references users (id) on delete cascade,
    post_id bigint not null references posts (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, post_id)
);

create table if not exists post_comments (
    id bigint generated always as identity primary key,
    post_id bigint not null references posts (id) on delete cascade,
    author_id text not null references users (id) on delete cascade,
    content text not null check (length(trim(content)) > 0),
    created_at timestamptz not null default now()
);

create table if not exists events (
    id bigint generated always as identity primary key,
    campus_id bigint not null references campuses (id) on delete cascade,
    location_id bigint references locations (id) on delete set null,
    created_by text references users (id) on delete set null,
    host_store_id bigint references stores (id) on delete set null,
    title text not null,
    description text,
    starts_at timestamptz not null,
    ends_at timestamptz,
    created_at timestamptz not null default now(),
    check (ends_at is null or ends_at > starts_at)
);

create table if not exists event_rsvps (
    event_id bigint not null references events (id) on delete cascade,
    user_id text not null references users (id) on delete cascade,
    status rsvp_status not null,
    created_at timestamptz not null default now(),
    primary key (event_id, user_id)
);

create table if not exists event_vendors (
    event_id bigint not null references events (id) on delete cascade,
    store_id bigint not null references stores (id) on delete cascade,
    booth text,
    primary key (event_id, store_id)
);

-- Where a location's coordinates came from: 'provided' (entered by a user),
-- 'geocoded' (matched by OpenStreetMap Nominatim) or 'approximate' (only the
-- campus itself could be matched). geocoded_at records the last lookup so
-- locations that cannot be matched are not looked up on every request.
alter table locations add column if not exists coordinates_source text
    check (coordinates_source in ('provided', 'geocoded', 'approximate'));
alter table locations add column if not exists geocoded_at timestamptz;
update locations set coordinates_source = 'provided'
    where coordinates_source is null and latitude is not null and longitude is not null;

create index if not exists sessions_user_id_idx on sessions (user_id);
create index if not exists accounts_user_id_idx on accounts (user_id);
create index if not exists verifications_identifier_idx on verifications (identifier);
create index if not exists users_campus_id_idx on users (campus_id);
create index if not exists locations_campus_id_idx on locations (campus_id);
create index if not exists stores_campus_id_idx on stores (campus_id);
create index if not exists availability_store_id_idx on availability (store_id, starts_at);
create index if not exists listings_store_id_idx on listings (store_id);
create index if not exists listings_category_id_idx on listings (category_id);
create index if not exists listings_active_idx on listings (created_at desc) where inactive_since is null;
create index if not exists listing_images_listing_id_idx on listing_images (listing_id, position);
create index if not exists saved_listings_listing_id_idx on saved_listings (listing_id);
create index if not exists orders_buyer_id_idx on orders (buyer_id, created_at desc);
create index if not exists orders_store_id_idx on orders (store_id, created_at desc);
create index if not exists order_items_listing_id_idx on order_items (listing_id);
create index if not exists messages_pair_idx on messages (sender_id, receiver_id, created_at desc);
create index if not exists messages_receiver_idx on messages (receiver_id, created_at desc);
create index if not exists follows_followee_id_idx on follows (followee_id);
create index if not exists posts_author_id_idx on posts (author_id, created_at desc);
create index if not exists post_tags_tag_id_idx on post_tags (tag_id);
create index if not exists post_likes_post_id_idx on post_likes (post_id);
create index if not exists post_comments_post_id_idx on post_comments (post_id, created_at);
create index if not exists events_campus_id_idx on events (campus_id, starts_at);
create index if not exists event_rsvps_user_id_idx on event_rsvps (user_id);
create index if not exists event_vendors_store_id_idx on event_vendors (store_id);

alter table campuses enable row level security;
alter table locations enable row level security;
alter table users enable row level security;
alter table sessions enable row level security;
alter table accounts enable row level security;
alter table verifications enable row level security;
alter table stores enable row level security;
alter table store_payment_methods enable row level security;
alter table availability enable row level security;
alter table categories enable row level security;
alter table listings enable row level security;
alter table listing_images enable row level security;
alter table saved_listings enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table reviews enable row level security;
alter table messages enable row level security;
alter table follows enable row level security;
alter table posts enable row level security;
alter table tags enable row level security;
alter table post_tags enable row level security;
alter table post_likes enable row level security;
alter table post_comments enable row level security;
alter table events enable row level security;
alter table event_rsvps enable row level security;
alter table event_vendors enable row level security;

-- Community moderation: existing and new content waits for administrator approval.
alter table posts add column if not exists moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'approved', 'rejected'));
alter table posts add column if not exists pinned boolean not null default false;
alter table posts add column if not exists announcement boolean not null default false;
alter table posts add column if not exists metadata jsonb not null default '{}';
alter table listings add column if not exists moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'approved', 'rejected'));
create index if not exists posts_moderation_idx on posts (moderation_status, pinned desc, created_at desc);
create index if not exists listings_moderation_idx on listings (moderation_status);

create table if not exists listing_ratings (
    listing_id bigint not null references listings(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    rating smallint not null check (rating between 1 and 5),
    primary key (listing_id, user_id)
);
create table if not exists listing_likes (
    listing_id bigint not null references listings(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    primary key (listing_id, user_id)
);
create table if not exists listing_comments (
    id bigint generated always as identity primary key,
    listing_id bigint not null references listings(id) on delete cascade,
    author_id text not null references users(id) on delete cascade,
    content text not null check (length(content) between 1 and 1000),
    parent_id bigint references listing_comments(id) on delete cascade,
    created_at timestamptz not null default now()
);
alter table post_comments add column if not exists parent_id bigint references post_comments(id) on delete cascade;

-- Review rounds retain rejection history and require independent admin votes.
alter table events add column if not exists moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected'));
alter table posts add column if not exists review_round integer not null default 1;
alter table posts add column if not exists rejection_count integer not null default 0;
alter table posts add column if not exists rejection_reason text;
alter table posts add column if not exists rejection_description text;
alter table listings add column if not exists review_round integer not null default 1;
alter table listings add column if not exists rejection_count integer not null default 0;
alter table listings add column if not exists rejection_reason text;
alter table listings add column if not exists rejection_description text;
alter table events add column if not exists review_round integer not null default 1;
alter table events add column if not exists rejection_count integer not null default 0;
alter table events add column if not exists rejection_reason text;
alter table events add column if not exists rejection_description text;
create table if not exists moderation_votes (
 kind text not null check (kind in ('posts','listings','events')),
 content_id bigint not null,
 review_round integer not null,
 admin_id text not null references users(id) on delete cascade,
 primary key (kind,content_id,review_round,admin_id)
);
alter table moderation_votes enable row level security;
alter table listings add column if not exists sale_price numeric(12,2) check (sale_price >= 0 and sale_price < price);
create table if not exists saved_posts (
 user_id text not null references users(id) on delete cascade,
 post_id bigint not null references posts(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key (user_id,post_id)
);
alter table saved_posts enable row level security;

update posts set rejection_count=1 where moderation_status='rejected' and rejection_count=0;

update listings set rejection_count=1 where moderation_status='rejected' and rejection_count=0;

update events set rejection_count=1 where moderation_status='rejected' and rejection_count=0;

-- Seller explanations accompany the single allowed appeal.
alter table posts add column if not exists appeal_explanation text;
alter table listings add column if not exists appeal_explanation text;
alter table events add column if not exists appeal_explanation text;
-- Buyer cancellations: save the reason, optional details and initiator.
alter table orders add column if not exists cancellation_reason text
    check (cancellation_reason in (
        'changed_mind', 'ordered_by_mistake', 'no_longer_needed',
        'pickup_conflict', 'other'
    ));
alter table orders add column if not exists cancellation_details text
    check (char_length(cancellation_details) <= 500);
alter table orders add column if not exists cancelled_by text
    check (cancelled_by in ('buyer', 'seller', 'system'));


-- Seller drafts stay private until published for admin review.
alter table listings add column if not exists is_draft boolean not null default false;
alter table listings add column if not exists draft_details jsonb not null default '{}'::jsonb;
create index if not exists listings_store_drafts_idx on listings (store_id, created_at desc) where is_draft;

-- Optional product color, kept for published listings and drafts.
alter table listings add column if not exists color text
    check (color is null or char_length(color) <= 100);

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

create table if not exists saved_folders (
    id bigint generated always as identity primary key,
    user_id text not null references users(id) on delete cascade,
    name text not null check (char_length(trim(name)) between 1 and 60),
    created_at timestamptz not null default now(),
    unique (id, user_id)
);
create unique index if not exists saved_folders_user_name on saved_folders(user_id, lower(name));
create table if not exists saved_folder_posts (
    folder_id bigint not null,
    user_id text not null,
    post_id bigint not null,
    primary key (folder_id, post_id),
    foreign key (folder_id, user_id) references saved_folders(id, user_id) on delete cascade,
    foreign key (user_id, post_id) references saved_posts(user_id, post_id) on delete cascade
);
create table if not exists saved_folder_listings (
    folder_id bigint not null,
    user_id text not null,
    listing_id bigint not null,
    primary key (folder_id, listing_id),
    foreign key (folder_id, user_id) references saved_folders(id, user_id) on delete cascade,
    foreign key (user_id, listing_id) references saved_listings(user_id, listing_id) on delete cascade
);
alter table saved_folders enable row level security;
alter table saved_folder_posts enable row level security;
alter table saved_folder_listings enable row level security;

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
