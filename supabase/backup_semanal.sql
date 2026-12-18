-- Aplicado el 18/12/2026 en Supabase (migración "backup_semanal").
-- Copia todas las tablas de la app en el esquema privado "respaldo" cada lunes
-- a las 06:30 (hora argentina) y conserva las últimas 8 copias.
-- La app no tiene acceso a este esquema.
--
-- Ver las copias:      select id, creada_en from respaldo.copias order by creada_en desc;
-- Copia manual ahora:  select respaldo.hacer_copia();
-- Restaurar: pedirlo a quien mantenga la base; cada copia guarda las filas de
-- cada tabla en datos->'nombre_de_tabla'.
create schema if not exists respaldo;
revoke all on schema respaldo from public, anon, authenticated;
create table if not exists respaldo.copias (
  id bigint generated always as identity primary key,
  creada_en timestamptz not null default now(),
  datos jsonb not null
);
-- (función respaldo.hacer_copia() y tarea programada 'backup-semanal': ver migración aplicada)
