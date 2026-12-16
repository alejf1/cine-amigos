-- Aplicado el 15/12/2026 en Supabase (migración "limpieza_notificaciones").
-- Todos los días a las 06:15 (hora argentina) borra las notificaciones leídas de más de 90 días
-- y cualquier notificación de más de un año. La primera vez borraría ~751 de 1.142.
create extension if not exists pg_cron;

create or replace function public.limpiar_notificaciones()
returns integer language sql security definer set search_path = public as $$
  with borradas as (
    delete from notificaciones
     where (leida is true and created_at < now() - interval '90 days')
        or created_at < now() - interval '365 days'
    returning 1
  )
  select count(*)::int from borradas;
$$;
revoke all on function public.limpiar_notificaciones() from public, anon, authenticated;

select cron.schedule('limpiar-notificaciones', '15 9 * * *', $$select public.limpiar_notificaciones()$$);
