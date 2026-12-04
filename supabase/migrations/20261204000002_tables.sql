-- Art Éclat — 2/6 : tables (spec section 17, ajustements notés dans docs/DECISIONS.md)
-- Montants en centimes (integer). Toutes les tables principales ont created_at / updated_at.

-- ---------------------------------------------------------------------------
-- Comptes
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  first_name text,
  last_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Profil 1-1 avec auth.users. Le rôle admin ne se modifie que côté serveur (script admin:create).';

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table public.artists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  bio_html text,
  photo_path text,
  disciplines text[] not null default '{}',
  links jsonb,
  featured boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  kind public.category_kind not null,
  name text not null,
  slug text not null unique,
  eyebrow text,
  heading text,
  subheading text,
  intro_html text,
  image_path text,
  rule jsonb, -- ex. {"max_price_cents":30000} | {"format":"grand"} | {"tag":"street-art"}
  parent_id uuid references public.categories on delete set null,
  sort_order int not null default 0,
  visible boolean not null default true,
  source_handle text, -- identifiant d'origine, pour retrouver les images de catégorie
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.artworks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  artist_id uuid not null references public.artists,
  catalogue_id uuid not null references public.categories,
  kind public.artwork_kind not null default 'unique',
  edition_size int check (edition_size is null or edition_size > 0),
  edition_number text,
  stock int not null default 1 check (stock >= 0),
  type_label text,
  technique text,
  support text,
  signature text,
  colors text[] not null default '{}',
  style text,
  subject text,
  width_cm numeric check (width_cm is null or width_cm > 0),
  height_cm numeric check (height_cm is null or height_cm > 0),
  depth_cm numeric check (depth_cm is null or depth_cm > 0),
  format text check (format in ('petit', 'moyen', 'grand', 'tres-grand')),
  orientation text check (orientation in ('portrait', 'paysage', 'carre')),
  price_cents int not null check (price_cents >= 0),
  compare_at_cents int check (compare_at_cents is null or compare_at_cents >= 0),
  reference text,
  certificate_number text,
  summary_html text,
  description_html text,
  accordions jsonb, -- [{title, html}]
  tags text[] not null default '{}',
  status public.artwork_status not null default 'available',
  reserved_until timestamptz,
  reserved_order_id uuid, -- clé étrangère ajoutée après la table orders
  published_at timestamptz default now(),
  seo_title text,
  seo_description text,
  source_url text unique, -- clé d'idempotence de l'import
  search tsvector, -- maintenu par trigger (unaccent, config french)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_piece_stock check (kind = 'edition' or stock <= 1)
);
create index artworks_search_idx on public.artworks using gin (search);
create index artworks_status_published_idx on public.artworks (status, published_at desc);
create index artworks_artist_idx on public.artworks (artist_id);
create index artworks_catalogue_idx on public.artworks (catalogue_id);
create index artworks_price_idx on public.artworks (price_cents);
create index artworks_title_trgm_idx on public.artworks using gin (title extensions.gin_trgm_ops);

create table public.artwork_images (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks on delete cascade,
  path text not null,
  width int,
  height int,
  alt text,
  position int not null default 0,
  is_in_situ boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (artwork_id, path)
);
create index artwork_images_artwork_idx on public.artwork_images (artwork_id, position);

create table public.artwork_categories (
  artwork_id uuid not null references public.artworks on delete cascade,
  category_id uuid not null references public.categories on delete cascade,
  position int not null default 0,
  primary key (artwork_id, category_id)
);
create index artwork_categories_category_idx on public.artwork_categories (category_id, position);

-- ---------------------------------------------------------------------------
-- Commandes
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique, -- AE-26-00123
  payment_reference text not null unique, -- AE2600123
  access_token text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  user_id uuid references auth.users on delete set null,
  email text not null,
  phone text,
  first_name text,
  last_name text,
  shipping_address jsonb not null,
  billing_address jsonb not null,
  company jsonb,
  status public.order_status not null default 'pending_payment',
  subtotal_cents int not null check (subtotal_cents >= 0),
  shipping_cents int not null check (shipping_cents >= 0),
  discount_cents int not null default 0 check (discount_cents >= 0),
  total_cents int not null check (total_cents >= 0),
  amount_received_cents int not null default 0,
  gift_card_code text,
  reserved_until timestamptz not null,
  paid_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  carrier text,
  tracking_number text,
  tracking_url text,
  customer_note text,
  invoice_number text unique,
  proforma_path text,
  invoice_path text,
  reminder_48h_sent_at timestamptz,
  reminder_last_day_sent_at timestamptz,
  accepted_terms_at timestamptz not null,
  terms_version text not null,
  marketing jsonb, -- gclid, utm_*, page d'arrivée
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id);
create index orders_status_idx on public.orders (status, reserved_until);
create index orders_email_idx on public.orders (lower(email));

alter table public.artworks
  add constraint artworks_reserved_order_fk
  foreign key (reserved_order_id) references public.orders on delete set null;

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  artwork_id uuid references public.artworks on delete set null,
  quantity int not null default 1 check (quantity > 0),
  unit_price_cents int not null check (unit_price_cents >= 0),
  snapshot jsonb not null, -- titre, artiste, image, référence, dimensions au moment de l'achat
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_artwork_idx on public.order_items (artwork_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  type text not null,
  message text,
  data jsonb,
  visibility text not null default 'customer' check (visibility in ('customer', 'internal')),
  actor uuid,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

-- Notes internes séparées de orders : un client qui lit sa commande ne doit jamais les voir.
create table public.order_notes (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  body text not null,
  author uuid,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders,
  amount_cents int not null check (amount_cents > 0),
  received_on date not null,
  transfer_type text check (transfer_type in ('classique', 'instantane')),
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders,
  first_name text not null,
  last_name text not null,
  email text not null,
  iban text,
  declaration text not null,
  ip inet,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Visiteurs et clients
-- ---------------------------------------------------------------------------
create table public.wishlists (
  user_id uuid not null references auth.users on delete cascade,
  artwork_id uuid not null references public.artworks on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artwork_id)
);

create table public.artist_follows (
  email text not null,
  user_id uuid references auth.users on delete cascade,
  artist_id uuid not null references public.artists on delete cascade,
  created_at timestamptz not null default now(),
  primary key (email, artist_id)
);

create table public.availability_alerts (
  email text not null,
  artwork_id uuid not null references public.artworks on delete cascade,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (email, artwork_id)
);

create table public.gift_cards (
  code text primary key,
  initial_cents int not null check (initial_cents > 0),
  balance_cents int not null check (balance_cents >= 0),
  order_id uuid references public.orders on delete set null,
  expires_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  email text primary key,
  consent_at timestamptz,
  source text,
  ip inet,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  rating int not null check (rating between 1 and 5),
  body text,
  order_id uuid references public.orders on delete set null,
  published boolean not null default false,
  reviewed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Contenu du site
-- ---------------------------------------------------------------------------
create table public.home_sections (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  position int not null default 0,
  enabled boolean not null default true,
  content jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.menus (
  id uuid primary key default gen_random_uuid(),
  location text not null,
  position int not null default 0,
  content jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pages (
  slug text primary key,
  title text not null,
  body_html text,
  seo jsonb,
  kind text not null default 'content' check (kind in ('content', 'legal')),
  version int not null default 1,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.faq (
  id uuid primary key default gen_random_uuid(),
  category text,
  question text not null,
  answer_html text not null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Paramètres, journal, technique
-- ---------------------------------------------------------------------------
create table public.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
comment on table public.settings is 'Paramètres (une ligne). Tout est public sauf la clé « private ». Écriture uniquement par update_settings() et update_bank_details().';

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text,
  entity_id text,
  before jsonb,
  after jsonb,
  ip inet,
  created_at timestamptz not null default now()
);

-- Mesure d'audience interne sans cookie (docs/DECISIONS.md D1).
-- Ni IP ni cookie : visitor_hash = sha256(sel du jour + IP + user-agent), calculé par le serveur.
create table public.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  day date not null default ((now() at time zone 'Europe/Paris')::date),
  visitor_hash text not null,
  path text not null,
  artwork_id uuid references public.artworks on delete set null,
  referrer_host text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  device text check (device in ('mobile', 'tablet', 'desktop')),
  country text
);
create index page_views_day_idx on public.page_views (day);
create index page_views_path_day_idx on public.page_views (path, day);
create index page_views_artwork_idx on public.page_views (artwork_id) where artwork_id is not null;

-- File d'attente des e-mails (docs/DECISIONS.md D7) : écrite dans la même transaction que
-- l'événement, envoyée ensuite par le serveur (Resend). dedupe_key : jamais de double envoi.
create table public.email_outbox (
  id bigint generated always as identity primary key,
  template text not null,
  to_email text, -- null = ADMIN_NOTIFICATION_EMAIL
  order_id uuid references public.orders on delete set null,
  data jsonb not null default '{}',
  dedupe_key text unique,
  send_after timestamptz not null default now(),
  attempts int not null default 0,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index email_outbox_pending_idx on public.email_outbox (send_after) where sent_at is null;

-- Compteurs sans trou (numéros de commande par année, numéros de facture).
create table public.counters (
  name text primary key,
  value bigint not null default 0
);
