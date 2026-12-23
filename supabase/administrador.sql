-- Administrador principal: sólo esa persona puede crear, modificar y eliminar perfiles.
-- La app ya no puede tocar la tabla usuarios directamente (salvo "mis plataformas" y "mis avisos");
-- todo lo demás pasa por funciones que verifican que quien lo pide es el administrador.

alter table public.usuarios add column if not exists es_admin boolean not null default false;
update public.usuarios set es_admin = true where id = '6b381fcf-36da-45ca-921a-d34bf71a158b'; -- Ale

create unique index if not exists usuarios_pin_unico on public.usuarios (pin);

revoke insert, update, delete, truncate on public.usuarios from anon, authenticated;
grant update (plataformas, avisos_off) on public.usuarios to anon, authenticated;

-- Verifica que quien pide la acción es el administrador (con su PIN)
create or replace function public.exigir_admin(p_admin uuid, p_pin text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from usuarios where id = p_admin and pin = p_pin and es_admin) then
    raise exception 'Sólo el administrador puede hacer esto' using errcode = '42501';
  end if;
end $$;

create or replace function public.validar_perfil(p_id uuid, p_nombre text, p_pin text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_nombre is null or length(trim(p_nombre)) < 2 or length(trim(p_nombre)) > 30 then
    raise exception 'El nombre tiene que tener entre 2 y 30 letras' using errcode = '22023';
  end if;
  if exists (select 1 from usuarios where lower(trim(nombre)) = lower(trim(p_nombre)) and id is distinct from p_id) then
    raise exception 'Ya hay alguien con ese nombre' using errcode = '23505';
  end if;
  if p_pin is not null then
    if p_pin !~ '^[0-9]{4}$' then
      raise exception 'El PIN tiene que ser de 4 números' using errcode = '22023';
    end if;
    if exists (select 1 from usuarios where pin = p_pin and id is distinct from p_id) then
      raise exception 'Ese PIN ya lo usa otra persona' using errcode = '23505';
    end if;
  end if;
end $$;

create or replace function public.admin_crear_usuario(p_admin uuid, p_admin_pin text, p_nombre text, p_pin text)
returns uuid language plpgsql security definer set search_path = public as $$
declare nuevo uuid;
begin
  perform exigir_admin(p_admin, p_admin_pin);
  if p_pin is null then raise exception 'Falta el PIN' using errcode = '22023'; end if;
  perform validar_perfil(null, p_nombre, p_pin);
  insert into usuarios (nombre, pin) values (trim(p_nombre), p_pin) returning id into nuevo;
  return nuevo;
end $$;

create or replace function public.admin_editar_usuario(p_admin uuid, p_admin_pin text, p_id uuid, p_nombre text, p_pin text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform exigir_admin(p_admin, p_admin_pin);
  perform validar_perfil(p_id, p_nombre, p_pin);
  update usuarios set nombre = trim(p_nombre), pin = coalesce(p_pin, pin) where id = p_id;
  if not found then raise exception 'Ese perfil ya no existe' using errcode = 'P0002'; end if;
end $$;

-- Borra el perfil y lo suyo (vistas, puntuaciones, comentarios, listas…).
-- Las películas que subió quedan en la app, sin autor.
create or replace function public.admin_eliminar_usuario(p_admin uuid, p_admin_pin text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform exigir_admin(p_admin, p_admin_pin);
  if p_id = p_admin then raise exception 'No podés eliminar tu propio perfil' using errcode = '42501'; end if;
  delete from vistas where usuario_id = p_id;
  update peliculas set agregado_por = null where agregado_por = p_id;
  update notificaciones set origin_usuario_id = null where origin_usuario_id = p_id;
  delete from usuarios where id = p_id;
  if not found then raise exception 'Ese perfil ya no existe' using errcode = 'P0002'; end if;
end $$;

revoke execute on function public.exigir_admin(uuid, text), public.validar_perfil(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_crear_usuario(uuid, text, text, text),
  public.admin_editar_usuario(uuid, text, uuid, text, text),
  public.admin_eliminar_usuario(uuid, text, uuid) to anon, authenticated;
