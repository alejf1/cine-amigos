-- =====================================================================
-- Cine-Amigos · Historial de puntuaciones y permiso para quitar una
-- Aplicado el 15/12/2026 en Supabase (migración "historial_puntuaciones").
-- =====================================================================

-- 1. Tabla de historial.
--    Se crea copiando los tipos de usuario_id y pelicula_id de "ratings",
--    así coinciden con los de tu base (sean uuid o números).
create table if not exists public.ratings_historial as
  select usuario_id, pelicula_id from public.ratings where false;

alter table public.ratings_historial
  add column if not exists id bigint generated always as identity primary key,
  add column if not exists rating_anterior smallint,
  add column if not exists rating_nuevo smallint,
  add column if not exists accion text not null default 'modificar'
    check (accion in ('crear', 'modificar', 'eliminar')),
  add column if not exists creado_en timestamptz not null default now();

create index if not exists ratings_historial_peli_usuario_idx
  on public.ratings_historial (pelicula_id, usuario_id, creado_en desc);

-- 2. Trigger: cada vez que se crea, cambia o borra una puntuación,
--    la base guarda el movimiento sola (no depende de la app).
create or replace function public.registrar_historial_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into ratings_historial (usuario_id, pelicula_id, rating_anterior, rating_nuevo, accion)
    values (new.usuario_id, new.pelicula_id, null, new.rating, 'crear');
    return new;
  elsif tg_op = 'UPDATE' then
    if new.rating is distinct from old.rating then
      insert into ratings_historial (usuario_id, pelicula_id, rating_anterior, rating_nuevo, accion)
      values (new.usuario_id, new.pelicula_id, old.rating, new.rating, 'modificar');
    end if;
    return new;
  else -- DELETE
    insert into ratings_historial (usuario_id, pelicula_id, rating_anterior, rating_nuevo, accion)
    values (old.usuario_id, old.pelicula_id, old.rating, null, 'eliminar');
    return old;
  end if;
end;
$$;

drop trigger if exists ratings_historial_trg on public.ratings;
create trigger ratings_historial_trg
  after insert or update or delete on public.ratings
  for each row execute function public.registrar_historial_rating();

-- 3. Permisos del historial: la app sólo puede leerlo.
--    Nadie puede escribirlo ni borrarlo desde la app; sólo el trigger.
alter table public.ratings_historial enable row level security;

drop policy if exists ratings_historial_leer on public.ratings_historial;
create policy ratings_historial_leer on public.ratings_historial
  for select to anon, authenticated using (true);

revoke all on public.ratings_historial from anon, authenticated;
grant select on public.ratings_historial to anon, authenticated;

-- 4. Permitir quitar una puntuación.
--    Si "ratings" tiene RLS activado y ninguna política de borrado,
--    se agrega una con el mismo alcance que ya tienen crear y modificar.
--    (Cuando se migre a Supabase Auth, esto se restringe a "sólo la propia".)
do $$
begin
  if exists (
       select 1 from pg_tables
       where schemaname = 'public' and tablename = 'ratings' and rowsecurity
     )
     and not exists (
       select 1 from pg_policies
       where schemaname = 'public' and tablename = 'ratings'
         and cmd in ('DELETE', 'ALL')
     ) then
    create policy ratings_borrar on public.ratings
      for delete to anon, authenticated using (true);
  end if;
end;
$$;

grant delete on public.ratings to anon, authenticated;
