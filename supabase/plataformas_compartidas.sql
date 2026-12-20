-- Disponibilidad en plataformas de Argentina, compartida por todo el grupo (para filtrar sin consultar TMDB película por película)
create table if not exists public.plataformas_peliculas (
  pelicula_id uuid primary key references public.peliculas(id) on delete cascade,
  incluida text[] not null default '{}',   -- suscripción
  gratis text[] not null default '{}',     -- gratis (con o sin anuncios)
  alquiler text[] not null default '{}',   -- alquiler o compra
  identificada boolean not null default true, -- false: no se pudo identificar en TMDB
  actualizado timestamptz not null default now()
);
alter table public.plataformas_peliculas enable row level security;
create policy plataformas_peliculas_app on public.plataformas_peliculas for all to anon, authenticated using (true) with check (true);

-- Plataformas que tiene cada integrante (ids de la lista de la app: netflix, prime, disney…)
alter table public.usuarios add column if not exists plataformas text[];
