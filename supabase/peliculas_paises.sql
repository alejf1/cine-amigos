-- Países de origen de cada película (códigos ISO de 2 letras), para el "Mapa cinéfilo".
-- null: todavía no se averiguó · '{}': se buscó y TMDB no tiene el dato.
alter table public.peliculas add column if not exists paises text[];
