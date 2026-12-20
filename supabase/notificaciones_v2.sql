-- Notificaciones v2: más tipos de aviso, preferencias por usuario y datos para agrupar y navegar.

-- Datos extra de cada aviso (comentario, emoji, noche, plataforma, puntuación…)
alter table public.notificaciones add column if not exists datos jsonb not null default '{}'::jsonb;
create index if not exists notificaciones_usuario_fecha on public.notificaciones (usuario_id, created_at desc);

-- Avisos que cada uno apagó: peliculas, comentarios, reacciones, puntuaciones, noches, plataformas
alter table public.usuarios add column if not exists avisos_off text[] not null default '{}';

create or replace function public.nombre_usuario(uid uuid) returns text
language sql stable set search_path = public as $$
  select coalesce((select nombre from usuarios where id = uid), 'Alguien')
$$;

create or replace function public.nombre_plataforma(pid text) returns text
language sql immutable as $$
  select case pid
    when 'netflix' then 'Netflix' when 'prime' then 'Prime Video' when 'disney' then 'Disney+'
    when 'hbo' then 'HBO Max' when 'paramount' then 'Paramount+' when 'apple' then 'Apple TV'
    when 'mubi' then 'MUBI' when 'crunchyroll' then 'Crunchyroll' when 'vix' then 'ViX'
    when 'flow' then 'Flow' when 'dgo' then 'DGO' when 'telecentro' then 'Telecentro Play'
    when 'movistar' then 'Movistar TV' when 'claro' then 'Claro video' when 'qubit' then 'Qubit.tv'
    when 'cinear' then 'Cine.Ar Play' when 'pluto' then 'Pluto TV' when 'mercadoplay' then 'Mercado Play'
    when 'youtube' then 'YouTube' when 'googleplay' then 'Google Play' else pid end
$$;

-- Inserta un aviso salvo que sea para quien lo provocó o que la persona haya apagado ese tipo
create or replace function public.avisar(
  destino uuid, tipo text, clave text, mensaje text, origen uuid, pelicula uuid, extra jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if destino is null or destino = origen then return; end if;
  if exists (select 1 from usuarios where id = destino and clave = any(avisos_off)) then return; end if;
  insert into notificaciones (tipo, mensaje, usuario_id, origin_usuario_id, pelicula_id, datos)
  values (tipo, mensaje, destino, origen, pelicula, extra);
end $$;

-- 1) Película agregada: a todos menos a quien la subió
create or replace function public.notify_movie_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare u record;
begin
  for u in select id from usuarios loop
    perform avisar(u.id, 'agrego_pelicula', 'peliculas',
      nombre_usuario(NEW.agregado_por) || ' agregó ''' || NEW.titulo || '''', NEW.agregado_por, NEW.id);
  end loop;
  return NEW;
end $$;

-- 2) Comentario: a quien subió la película, a quienes la vieron y a quienes ya comentaron
create or replace function public.notify_comentario() returns trigger
language plpgsql security definer set search_path = public as $$
declare u record; titulo text; subio uuid;
begin
  select p.titulo, p.agregado_por into titulo, subio from peliculas p where p.id = NEW.pelicula_id;
  for u in
    select subio as id
    union select usuario_id from vistas where pelicula_id = NEW.pelicula_id and estado = 'vista'
    union select usuario_id from comentarios where pelicula_id = NEW.pelicula_id and id <> NEW.id
  loop
    perform avisar(u.id, 'comentario', 'comentarios',
      nombre_usuario(NEW.usuario_id) || ' comentó en ''' || titulo || '''', NEW.usuario_id, NEW.pelicula_id,
      jsonb_build_object('comentario_id', NEW.id,
        'extracto', case when NEW.spoiler then null else left(NEW.texto, 90) end, 'spoiler', NEW.spoiler));
  end loop;
  return NEW;
end $$;
drop trigger if exists notify_on_comentario on public.comentarios;
create trigger notify_on_comentario after insert on public.comentarios for each row execute function notify_comentario();

-- 3) Reacción a tu comentario (si la sacan antes de que la veas, el aviso desaparece)
create or replace function public.notify_reaccion() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; titulo text;
begin
  if TG_OP = 'DELETE' then
    delete from notificaciones where tipo = 'reaccion' and leida = false and datos->>'reaccion_id' = OLD.id::text;
    return OLD;
  end if;
  select * into c from comentarios where id = NEW.comentario_id;
  select p.titulo into titulo from peliculas p where p.id = c.pelicula_id;
  perform avisar(c.usuario_id, 'reaccion', 'reacciones',
    nombre_usuario(NEW.usuario_id) || ' reaccionó ' || NEW.emoji || ' a tu comentario en ''' || titulo || '''',
    NEW.usuario_id, c.pelicula_id,
    jsonb_build_object('comentario_id', c.id, 'reaccion_id', NEW.id, 'emoji', NEW.emoji));
  return NEW;
end $$;
drop trigger if exists notify_on_reaccion on public.reacciones;
create trigger notify_on_reaccion after insert or delete on public.reacciones for each row execute function notify_reaccion();

-- 4) Puntuaron una película que subiste vos (sólo la primera vez que la puntúan)
create or replace function public.notify_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select titulo, agregado_por into p from peliculas where id = NEW.pelicula_id;
  perform avisar(p.agregado_por, 'puntuo_tu_pelicula', 'puntuaciones',
    nombre_usuario(NEW.usuario_id) || ' le puso ' || NEW.rating || '★ a ''' || p.titulo || ''', que subiste vos',
    NEW.usuario_id, NEW.pelicula_id, jsonb_build_object('rating', NEW.rating));
  return NEW;
end $$;
drop trigger if exists notify_on_rating on public.ratings;
create trigger notify_on_rating after insert on public.ratings for each row execute function notify_rating();

-- 5) Noche de cine: cuando se arma y cuando se cierra
create or replace function public.notify_noche() returns trigger
language plpgsql security definer set search_path = public as $$
declare u record; gana record;
begin
  if TG_OP = 'INSERT' then
    for u in select id from usuarios loop
      perform avisar(u.id, 'noche_abierta', 'noches',
        nombre_usuario(NEW.creada_por) || ' armó una Noche de cine: ¡votá!', NEW.creada_por, null,
        jsonb_build_object('noche_id', NEW.id));
    end loop;
  elsif OLD.cerrada_en is null and NEW.cerrada_en is not null then
    select o.pelicula_id, p.titulo into gana
      from noche_opciones o join peliculas p on p.id = o.pelicula_id
      left join noche_votos v on v.noche_id = o.noche_id and v.pelicula_id = o.pelicula_id
     where o.noche_id = NEW.id
     group by o.pelicula_id, p.titulo, o.ctid
     order by count(v.id) desc, o.ctid
     limit 1;
    for u in select id from usuarios loop
      perform avisar(u.id, 'noche_cerrada', 'noches',
        'Se cerró la Noche de cine: ganó ''' || coalesce(gana.titulo, '—') || '''', null, gana.pelicula_id,
        jsonb_build_object('noche_id', NEW.id));
    end loop;
  end if;
  return NEW;
end $$;
drop trigger if exists notify_on_noche on public.noches;
create trigger notify_on_noche after insert or update of cerrada_en on public.noches for each row execute function notify_noche();

-- 6) Una película de tu "Quiero verla" llegó a una de tus plataformas (o a una gratis).
--    Sólo cuando cambia algo ya registrado: la primera revisión del catálogo no avisa.
create or replace function public.notify_plataforma() returns trigger
language plpgsql security definer set search_path = public as $$
declare nuevas text[]; u record; pl text; titulo text;
begin
  select array_agg(x) into nuevas from unnest(NEW.incluida || NEW.gratis) x
   where not (x = any(OLD.incluida || OLD.gratis));
  if nuevas is null then return NEW; end if;
  select p.titulo into titulo from peliculas p where p.id = NEW.pelicula_id;
  for u in
    select us.id, us.plataformas from quiero_ver q join usuarios us on us.id = q.usuario_id
     where q.pelicula_id = NEW.pelicula_id
       and not exists (select 1 from vistas v where v.pelicula_id = q.pelicula_id and v.usuario_id = q.usuario_id and v.estado = 'vista')
  loop
    select x into pl from unnest(nuevas) x
     where x = any(coalesce(u.plataformas, '{}')) or x = any(NEW.gratis) limit 1;
    if pl is not null then
      perform avisar(u.id, 'llego_a_plataforma', 'plataformas',
        '''' || titulo || ''', de tu lista Quiero verla, ya está en ' || nombre_plataforma(pl), null, NEW.pelicula_id,
        jsonb_build_object('plataforma', pl));
    end if;
  end loop;
  return NEW;
end $$;
drop trigger if exists notify_on_plataforma on public.plataformas_peliculas;
create trigger notify_on_plataforma after update on public.plataformas_peliculas for each row execute function notify_plataforma();

-- Limpieza: los avisos que se mandaban a quien subía la película
delete from public.notificaciones where tipo = 'pelicula_agregada';
