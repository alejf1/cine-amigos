-- ID de TMDB de cada película, para "Dónde verla en Argentina".
-- Las nuevas lo guardan al agregarse; las viejas, la primera vez que alguien abre su ficha.
alter table public.peliculas add column if not exists tmdb_id integer;
comment on column public.peliculas.tmdb_id is 'ID de la película en TMDB (para saber en qué plataformas de Argentina está)';
