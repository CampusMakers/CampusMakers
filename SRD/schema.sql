-- WARNING: This schema is for context only and is not meant to be run.

CREATE TABLE public.campuses (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  name text NOT NULL,
  email_domain text NOT NULL UNIQUE CHECK (email_domain = lower(email_domain)),
  state text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT campuses_pkey PRIMARY KEY (id)
);
CREATE TABLE public.locations (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  campus_id bigint NOT NULL,
  name text NOT NULL,
  address text,
  city text,
  state text,
  zip text,
  latitude numeric,
  longitude numeric,
  coordinates_source text CHECK (coordinates_source = ANY (ARRAY['provided'::text, 'geocoded'::text, 'approximate'::text])),
  geocoded_at timestamp with time zone,
  CONSTRAINT locations_pkey PRIMARY KEY (id),
  CONSTRAINT locations_campus_id_fkey FOREIGN KEY (campus_id) REFERENCES public.campuses(id)
);
CREATE TABLE public.users (
  id text NOT NULL,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  username text UNIQUE,
  display_username text,
  bio text,
  campus_id bigint,
  role text NOT NULL DEFAULT 'user'::text CHECK (role = ANY (ARRAY['user'::text, 'admin'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_campus_id_fkey FOREIGN KEY (campus_id) REFERENCES public.campuses(id)
);
CREATE TABLE public.sessions (
  id text NOT NULL,
  user_id text NOT NULL,
  token text NOT NULL UNIQUE,
  expires_at timestamp with time zone NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT sessions_pkey PRIMARY KEY (id),
  CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.accounts (
  id text NOT NULL,
  user_id text NOT NULL,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamp with time zone,
  refresh_token_expires_at timestamp with time zone,
  scope text,
  password text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT accounts_pkey PRIMARY KEY (id),
  CONSTRAINT accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.verifications (
  id text NOT NULL,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT verifications_pkey PRIMARY KEY (id)
);
CREATE TABLE public.stores (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  owner_id text NOT NULL UNIQUE,
  campus_id bigint NOT NULL,
  name text NOT NULL,
  description text,
  school_email text NOT NULL,
  verified_at timestamp with time zone,
  inactive_since timestamp with time zone,
  stripe_account_id text UNIQUE,
  stripe_charges_enabled boolean NOT NULL DEFAULT false,
  stripe_payouts_enabled boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT stores_pkey PRIMARY KEY (id),
  CONSTRAINT stores_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id),
  CONSTRAINT stores_campus_id_fkey FOREIGN KEY (campus_id) REFERENCES public.campuses(id)
);
CREATE TABLE public.store_payment_methods (
  store_id bigint NOT NULL,
  method USER-DEFINED NOT NULL,
  CONSTRAINT store_payment_methods_pkey PRIMARY KEY (store_id, method),
  CONSTRAINT store_payment_methods_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id)
);
CREATE TABLE public.availability (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  store_id bigint NOT NULL,
  location_id bigint NOT NULL,
  starts_at timestamp with time zone NOT NULL,
  ends_at timestamp with time zone NOT NULL,
  CONSTRAINT availability_pkey PRIMARY KEY (id),
  CONSTRAINT availability_location_id_fkey FOREIGN KEY (location_id) REFERENCES public.locations(id),
  CONSTRAINT availability_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id)
);
CREATE TABLE public.categories (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  name text NOT NULL UNIQUE,
  CONSTRAINT categories_pkey PRIMARY KEY (id)
);
CREATE TABLE public.listings (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  store_id bigint NOT NULL,
  category_id bigint,
  type USER-DEFINED NOT NULL DEFAULT 'product'::listing_type,
  title text NOT NULL,
  description text,
  quantity integer CHECK (quantity >= 0),
  price numeric NOT NULL CHECK (price >= 0::numeric),
  inactive_since timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  moderation_status text NOT NULL DEFAULT 'pending'::text CHECK (moderation_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])),
  review_round integer NOT NULL DEFAULT 1,
  rejection_count integer NOT NULL DEFAULT 0,
  rejection_reason text,
  rejection_description text,
  sale_price numeric,
  appeal_explanation text,
  is_draft boolean NOT NULL DEFAULT false,
  draft_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  color text CHECK (color IS NULL OR char_length(color) <= 100),
  CONSTRAINT listings_pkey PRIMARY KEY (id),
  CONSTRAINT listings_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id),
  CONSTRAINT listings_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id)
);
CREATE TABLE public.listing_images (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  listing_id bigint NOT NULL,
  url text NOT NULL,
  position smallint NOT NULL DEFAULT 0,
  CONSTRAINT listing_images_pkey PRIMARY KEY (id),
  CONSTRAINT listing_images_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id)
);
CREATE TABLE public.saved_listings (
  user_id text NOT NULL,
  listing_id bigint NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT saved_listings_pkey PRIMARY KEY (user_id, listing_id),
  CONSTRAINT saved_listings_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT saved_listings_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id)
);
CREATE TABLE public.orders (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  buyer_id text,
  store_id bigint,
  status USER-DEFINED NOT NULL DEFAULT 'pending'::order_status,
  payment_method USER-DEFINED NOT NULL,
  paid_at timestamp with time zone,
  pickup_location_id bigint,
  pickup_at timestamp with time zone,
  pickup_pin text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  cancellation_reason text CHECK (cancellation_reason = ANY (ARRAY['changed_mind'::text, 'ordered_by_mistake'::text, 'no_longer_needed'::text, 'pickup_conflict'::text, 'other'::text])),
  cancellation_details text CHECK (char_length(cancellation_details) <= 500),
  cancelled_by text CHECK (cancelled_by = ANY (ARRAY['buyer'::text, 'seller'::text, 'system'::text])),
  CONSTRAINT orders_pkey PRIMARY KEY (id),
  CONSTRAINT orders_buyer_id_fkey FOREIGN KEY (buyer_id) REFERENCES public.users(id),
  CONSTRAINT orders_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id),
  CONSTRAINT orders_pickup_location_id_fkey FOREIGN KEY (pickup_location_id) REFERENCES public.locations(id)
);
CREATE TABLE public.order_items (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  order_id bigint NOT NULL,
  listing_id bigint,
  title text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric NOT NULL CHECK (unit_price >= 0::numeric),
  CONSTRAINT order_items_pkey PRIMARY KEY (id),
  CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT order_items_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id)
);
CREATE TABLE public.payments (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  order_id bigint NOT NULL,
  stripe_checkout_session_id text NOT NULL UNIQUE,
  stripe_payment_intent_id text UNIQUE,
  checkout_url text,
  amount numeric NOT NULL CHECK (amount > 0::numeric),
  platform_fee numeric NOT NULL DEFAULT 0 CHECK (platform_fee >= 0::numeric),
  currency text NOT NULL,
  status USER-DEFINED NOT NULL DEFAULT 'pending'::payment_status,
  expires_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id)
);
CREATE TABLE public.stripe_events (
  id text NOT NULL,
  type text NOT NULL,
  processed_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT stripe_events_pkey PRIMARY KEY (id)
);
CREATE TABLE public.reviews (
  order_item_id bigint NOT NULL,
  rating smallint NOT NULL CHECK (rating >= 1 AND rating <= 5),
  content text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT reviews_pkey PRIMARY KEY (order_item_id),
  CONSTRAINT reviews_order_item_id_fkey FOREIGN KEY (order_item_id) REFERENCES public.order_items(id)
);
CREATE TABLE public.messages (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  sender_id text NOT NULL,
  receiver_id text NOT NULL,
  content text NOT NULL CHECK (length(TRIM(BOTH FROM content)) > 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  read_at timestamp with time zone,
  CONSTRAINT messages_pkey PRIMARY KEY (id),
  CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id),
  CONSTRAINT messages_receiver_id_fkey FOREIGN KEY (receiver_id) REFERENCES public.users(id)
);
CREATE TABLE public.follows (
  follower_id text NOT NULL,
  followee_id text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT follows_pkey PRIMARY KEY (follower_id, followee_id),
  CONSTRAINT follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES public.users(id),
  CONSTRAINT follows_followee_id_fkey FOREIGN KEY (followee_id) REFERENCES public.users(id)
);
CREATE TABLE public.posts (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  author_id text NOT NULL,
  type USER-DEFINED NOT NULL,
  caption text,
  media_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  moderation_status text NOT NULL DEFAULT 'pending'::text CHECK (moderation_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])),
  pinned boolean NOT NULL DEFAULT false,
  announcement boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  review_round integer NOT NULL DEFAULT 1,
  rejection_count integer NOT NULL DEFAULT 0,
  rejection_reason text,
  rejection_description text,
  appeal_explanation text,
  CONSTRAINT posts_pkey PRIMARY KEY (id),
  CONSTRAINT posts_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id)
);
CREATE TABLE public.tags (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  name text NOT NULL UNIQUE,
  CONSTRAINT tags_pkey PRIMARY KEY (id)
);
CREATE TABLE public.post_tags (
  post_id bigint NOT NULL,
  tag_id bigint NOT NULL,
  CONSTRAINT post_tags_pkey PRIMARY KEY (post_id, tag_id),
  CONSTRAINT post_tags_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id),
  CONSTRAINT post_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES public.tags(id)
);
CREATE TABLE public.post_likes (
  user_id text NOT NULL,
  post_id bigint NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT post_likes_pkey PRIMARY KEY (user_id, post_id),
  CONSTRAINT post_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT post_likes_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id)
);
CREATE TABLE public.post_comments (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  post_id bigint NOT NULL,
  author_id text NOT NULL,
  content text NOT NULL CHECK (length(TRIM(BOTH FROM content)) > 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  parent_id bigint,
  CONSTRAINT post_comments_pkey PRIMARY KEY (id),
  CONSTRAINT post_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id),
  CONSTRAINT post_comments_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id),
  CONSTRAINT post_comments_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.post_comments(id)
);
CREATE TABLE public.events (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  campus_id bigint NOT NULL,
  location_id bigint,
  created_by text,
  host_store_id bigint,
  title text NOT NULL,
  description text,
  starts_at timestamp with time zone NOT NULL,
  ends_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  moderation_status text NOT NULL DEFAULT 'pending'::text CHECK (moderation_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])),
  review_round integer NOT NULL DEFAULT 1,
  rejection_count integer NOT NULL DEFAULT 0,
  rejection_reason text,
  rejection_description text,
  appeal_explanation text,
  CONSTRAINT events_pkey PRIMARY KEY (id),
  CONSTRAINT events_campus_id_fkey FOREIGN KEY (campus_id) REFERENCES public.campuses(id),
  CONSTRAINT events_location_id_fkey FOREIGN KEY (location_id) REFERENCES public.locations(id),
  CONSTRAINT events_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id),
  CONSTRAINT events_host_store_id_fkey FOREIGN KEY (host_store_id) REFERENCES public.stores(id)
);
CREATE TABLE public.event_rsvps (
  event_id bigint NOT NULL,
  user_id text NOT NULL,
  status USER-DEFINED NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT event_rsvps_pkey PRIMARY KEY (event_id, user_id),
  CONSTRAINT event_rsvps_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.events(id),
  CONSTRAINT event_rsvps_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.event_vendors (
  event_id bigint NOT NULL,
  store_id bigint NOT NULL,
  booth text,
  CONSTRAINT event_vendors_pkey PRIMARY KEY (event_id, store_id),
  CONSTRAINT event_vendors_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.events(id),
  CONSTRAINT event_vendors_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id)
);
CREATE TABLE public.listing_ratings (
  listing_id bigint NOT NULL,
  user_id text NOT NULL,
  rating smallint NOT NULL CHECK (rating >= 1 AND rating <= 5),
  CONSTRAINT listing_ratings_pkey PRIMARY KEY (listing_id, user_id),
  CONSTRAINT listing_ratings_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id),
  CONSTRAINT listing_ratings_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.listing_likes (
  listing_id bigint NOT NULL,
  user_id text NOT NULL,
  CONSTRAINT listing_likes_pkey PRIMARY KEY (listing_id, user_id),
  CONSTRAINT listing_likes_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id),
  CONSTRAINT listing_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.listing_comments (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  listing_id bigint NOT NULL,
  author_id text NOT NULL,
  content text NOT NULL CHECK (length(content) >= 1 AND length(content) <= 1000),
  parent_id bigint,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT listing_comments_pkey PRIMARY KEY (id),
  CONSTRAINT listing_comments_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id),
  CONSTRAINT listing_comments_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id),
  CONSTRAINT listing_comments_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.listing_comments(id)
);
CREATE TABLE public.store_email_verifications (
  store_id bigint NOT NULL,
  school_email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT store_email_verifications_pkey PRIMARY KEY (store_id),
  CONSTRAINT store_email_verifications_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id)
);
CREATE TABLE public.moderation_votes (
  kind text NOT NULL CHECK (kind = ANY (ARRAY['posts'::text, 'listings'::text, 'events'::text])),
  content_id bigint NOT NULL,
  review_round integer NOT NULL,
  admin_id text NOT NULL,
  CONSTRAINT moderation_votes_pkey PRIMARY KEY (kind, content_id, review_round, admin_id),
  CONSTRAINT moderation_votes_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.users(id)
);
CREATE TABLE public.saved_posts (
  user_id text NOT NULL,
  post_id bigint NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT saved_posts_pkey PRIMARY KEY (user_id, post_id),
  CONSTRAINT saved_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT saved_posts_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id)
);
CREATE TABLE public.user_tag_follows (
  user_id text NOT NULL,
  tag_id bigint NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT user_tag_follows_pkey PRIMARY KEY (user_id, tag_id),
  CONSTRAINT user_tag_follows_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT user_tag_follows_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES public.tags(id)
);
CREATE TABLE public.listing_tags (
  listing_id bigint NOT NULL,
  tag_id bigint NOT NULL,
  CONSTRAINT listing_tags_pkey PRIMARY KEY (listing_id, tag_id),
  CONSTRAINT listing_tags_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id),
  CONSTRAINT listing_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES public.tags(id)
);
CREATE TABLE public.user_reports (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  reporter_id text,
  type text NOT NULL CHECK (type = ANY (ARRAY['product'::text, 'user'::text, 'app'::text, 'other'::text, 'contact'::text])),
  subject text NOT NULL CHECK (char_length(TRIM(BOTH FROM subject)) >= 1 AND char_length(TRIM(BOTH FROM subject)) <= 120),
  description text NOT NULL CHECK (char_length(TRIM(BOTH FROM description)) >= 1 AND char_length(TRIM(BOTH FROM description)) <= 2000),
  status text NOT NULL DEFAULT 'open'::text CHECK (status = ANY (ARRAY['open'::text, 'in_review'::text, 'resolved'::text, 'dismissed'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT user_reports_pkey PRIMARY KEY (id),
  CONSTRAINT user_reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES public.users(id)
);
CREATE TABLE public.seller_appointment_preferences (
  seller_id text NOT NULL,
  data jsonb NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT seller_appointment_preferences_pkey PRIMARY KEY (seller_id),
  CONSTRAINT seller_appointment_preferences_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.users(id)
);
CREATE TABLE public.seller_appointments (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  seller_id text NOT NULL,
  data jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT seller_appointments_pkey PRIMARY KEY (id),
  CONSTRAINT seller_appointments_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.users(id)
);
CREATE TABLE public.appointment_bookings (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  appointment_id bigint NOT NULL,
  seller_id text NOT NULL,
  buyer_id text NOT NULL,
  status text NOT NULL CHECK (status = ANY (ARRAY['Scheduled'::text, 'Confirmed'::text, 'Reschedule Requested'::text, 'Cancelled'::text, 'Completed'::text])),
  data jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT appointment_bookings_pkey PRIMARY KEY (id),
  CONSTRAINT appointment_bookings_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.seller_appointments(id),
  CONSTRAINT appointment_bookings_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.users(id),
  CONSTRAINT appointment_bookings_buyer_id_fkey FOREIGN KEY (buyer_id) REFERENCES public.users(id)
);
CREATE TABLE public.saved_folders (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  user_id text NOT NULL,
  name text NOT NULL CHECK (char_length(TRIM(BOTH FROM name)) >= 1 AND char_length(TRIM(BOTH FROM name)) <= 60),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT saved_folders_pkey PRIMARY KEY (id),
  CONSTRAINT saved_folders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.saved_folder_posts (
  folder_id bigint NOT NULL,
  user_id text NOT NULL,
  post_id bigint NOT NULL,
  CONSTRAINT saved_folder_posts_pkey PRIMARY KEY (folder_id, post_id),
  CONSTRAINT saved_folder_posts_user_id_post_id_fkey FOREIGN KEY (user_id) REFERENCES public.saved_posts(user_id),
  CONSTRAINT saved_folder_posts_user_id_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.saved_posts(post_id),
  CONSTRAINT saved_folder_posts_folder_id_user_id_fkey FOREIGN KEY (folder_id) REFERENCES public.saved_folders(id),
  CONSTRAINT saved_folder_posts_folder_id_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.saved_folders(user_id)
);
CREATE TABLE public.saved_folder_listings (
  folder_id bigint NOT NULL,
  user_id text NOT NULL,
  listing_id bigint NOT NULL,
  CONSTRAINT saved_folder_listings_pkey PRIMARY KEY (folder_id, listing_id),
  CONSTRAINT saved_folder_listings_folder_id_user_id_fkey FOREIGN KEY (folder_id) REFERENCES public.saved_folders(id),
  CONSTRAINT saved_folder_listings_folder_id_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.saved_folders(user_id),
  CONSTRAINT saved_folder_listings_user_id_listing_id_fkey FOREIGN KEY (user_id) REFERENCES public.saved_listings(user_id),
  CONSTRAINT saved_folder_listings_user_id_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.saved_listings(listing_id)
);
CREATE TABLE public.status_notifications (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  category text NOT NULL CHECK (category = ANY (ARRAY['Orders'::text, 'Appointments'::text])),
  source_id bigint NOT NULL,
  buyer_id text NOT NULL,
  seller_id text NOT NULL,
  title text NOT NULL,
  href text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT status_notifications_pkey PRIMARY KEY (id),
  CONSTRAINT status_notifications_buyer_id_fkey FOREIGN KEY (buyer_id) REFERENCES public.users(id),
  CONSTRAINT status_notifications_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.users(id)
);