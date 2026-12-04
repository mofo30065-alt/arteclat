-- Art Éclat — 7 : index des clés étrangères (retour de l'analyseur de performance Supabase)
create index artist_follows_artist_idx on public.artist_follows (artist_id);
create index artist_follows_user_idx on public.artist_follows (user_id);
create index artworks_reserved_order_idx on public.artworks (reserved_order_id) where reserved_order_id is not null;
create index availability_alerts_artwork_idx on public.availability_alerts (artwork_id);
create index categories_parent_idx on public.categories (parent_id);
create index email_outbox_order_idx on public.email_outbox (order_id);
create index gift_cards_order_idx on public.gift_cards (order_id);
create index order_notes_order_idx on public.order_notes (order_id);
create index reviews_order_idx on public.reviews (order_id);
create index wishlists_artwork_idx on public.wishlists (artwork_id);
create index withdrawals_order_idx on public.withdrawals (order_id);
