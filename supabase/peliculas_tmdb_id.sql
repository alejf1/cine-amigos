-- Aplicado el 15/12/2026 en Supabase (migración "peliculas_tmdb_id").
alter table public.peliculas add column if not exists tmdb_id integer;
comment on column public.peliculas.tmdb_id is 'ID de la película en TMDB. La app lo completa sola la primera vez que se abre la ficha.';
