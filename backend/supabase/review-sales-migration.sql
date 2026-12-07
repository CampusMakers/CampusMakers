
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
