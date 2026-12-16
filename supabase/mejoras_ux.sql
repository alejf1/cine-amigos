-- Aplicado el 15/12/2026 en Supabase (migraciones "mejoras_ux_tablas" y "quiero_ver_clave_propia").

-- Fecha de carga de cada película (para "Más recientes" y "Mi año").
-- Las existentes se completaron con la fecha de su notificación de alta (286 de 307).
alter table public.peliculas add column if not exists created_at timestamptz default now();

-- Fecha en que se marcó como vista (las anteriores quedan sin fecha).
alter table public.vistas add column if not exists created_at timestamptz default now();

-- Lista "Quiero verla". Clave propia (id) para que Supabase no la tome como
-- tabla intermedia entre películas y usuarios (eso volvería ambiguas otras consultas).
create table if not exists public.quiero_ver (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  pelicula_id uuid not null references public.peliculas(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (usuario_id, pelicula_id)
);

-- Comentarios cortos por película.
create table if not exists public.comentarios (
  id uuid primary key default gen_random_uuid(),
  pelicula_id uuid not null references public.peliculas(id) on delete cascade,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  texto text not null check (char_length(trim(texto)) between 1 and 500),
  spoiler boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comentarios_pelicula_idx on public.comentarios (pelicula_id, created_at);

-- Mismo nivel de acceso que el resto de la app (login por PIN, sin Supabase Auth).
alter table public.quiero_ver enable row level security;
alter table public.comentarios enable row level security;
create policy quiero_ver_app on public.quiero_ver for all to anon, authenticated using (true) with check (true);
create policy comentarios_app on public.comentarios for all to anon, authenticated using (true) with check (true);
