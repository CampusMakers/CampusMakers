begin;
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
commit;
