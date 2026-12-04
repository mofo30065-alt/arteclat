-- Art Éclat — 1/6 : extensions, schéma privé, types énumérés (spec section 17)

create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
-- pg_cron est activé en phase 8 (relances et expiration des réservations).

-- Schéma « private » : fonctions internes, non exposé par l'API REST.
create schema if not exists private;
revoke all on schema private from public;
-- Les politiques RLS appellent private.is_admin() : anon et authenticated
-- ont besoin de l'usage du schéma (pas de ses tables, il n'y en a pas).
grant usage on schema private to anon, authenticated, service_role;

create type public.artwork_status as enum ('draft', 'available', 'reserved', 'sold', 'hidden');
create type public.artwork_kind as enum ('unique', 'edition');
create type public.category_kind as enum ('catalogue', 'theme', 'format', 'prix', 'artiste', 'selection');
create type public.order_status as enum (
  'pending_payment', 'payment_partial', 'paid', 'preparing', 'shipped', 'delivered',
  'cancelled', 'withdrawal_requested', 'refunded'
);
