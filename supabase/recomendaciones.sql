-- Recomendaciones entre integrantes: "Recomendársela a…"
create table if not exists public.recomendaciones (
  id uuid primary key default gen_random_uuid(),
  pelicula_id uuid not null references public.peliculas(id) on delete cascade,
  de_usuario uuid not null references public.usuarios(id) on delete cascade,
  para_usuario uuid not null references public.usuarios(id) on delete cascade,
  mensaje text check (char_length(mensaje) <= 200),
  created_at timestamptz not null default now(),
  unique (pelicula_id, de_usuario, para_usuario)
);
create index if not exists recomendaciones_para on public.recomendaciones (para_usuario);
alter table public.recomendaciones enable row level security;
create policy recomendaciones_app on public.recomendaciones for all to anon, authenticated using (true) with check (true);

-- Al recomendar: aviso a quien la recibe y la película va a su "Quiero verla" (si no la vio)
create or replace function public.notify_recomendacion() returns trigger
language plpgsql security definer set search_path = public as $$
declare titulo text;
begin
  select p.titulo into titulo from peliculas p where p.id = NEW.pelicula_id;
  if not exists (select 1 from vistas where usuario_id = NEW.para_usuario and pelicula_id = NEW.pelicula_id and estado = 'vista') then
    insert into quiero_ver (usuario_id, pelicula_id) values (NEW.para_usuario, NEW.pelicula_id)
      on conflict (usuario_id, pelicula_id) do nothing;
  end if;
  perform avisar(NEW.para_usuario, 'recomendacion', 'recomendaciones',
    nombre_usuario(NEW.de_usuario) || ' te recomendó ''' || titulo || '''', NEW.de_usuario, NEW.pelicula_id,
    jsonb_build_object('mensaje', NEW.mensaje, 'recomendacion_id', NEW.id));
  return NEW;
end $$;
drop trigger if exists notify_on_recomendacion on public.recomendaciones;
create trigger notify_on_recomendacion after insert on public.recomendaciones for each row execute function notify_recomendacion();

-- Al puntuar: además del aviso a quien la subió, avisar a quienes te la recomendaron
create or replace function public.notify_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record; r record;
begin
  -- Puntuaciones con fecha vieja (importadas, p. ej. desde Letterboxd) no avisan a nadie
  if NEW.created_at < now() - interval '1 day' then return NEW; end if;
  select titulo, agregado_por into p from peliculas where id = NEW.pelicula_id;
  perform avisar(p.agregado_por, 'puntuo_tu_pelicula', 'puntuaciones',
    nombre_usuario(NEW.usuario_id) || ' le puso ' || NEW.rating || '★ a ''' || p.titulo || ''', que subiste vos',
    NEW.usuario_id, NEW.pelicula_id, jsonb_build_object('rating', NEW.rating));
  for r in select distinct de_usuario from recomendaciones where para_usuario = NEW.usuario_id and pelicula_id = NEW.pelicula_id loop
    perform avisar(r.de_usuario, 'recomendacion_vista', 'recomendaciones',
      nombre_usuario(NEW.usuario_id) || ' vio ''' || p.titulo || ''', que le recomendaste: le puso ' || NEW.rating || '★',
      NEW.usuario_id, NEW.pelicula_id, jsonb_build_object('rating', NEW.rating));
  end loop;
  return NEW;
end $$;
