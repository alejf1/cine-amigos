-- Aplicado el 15/12/2026 en el proyecto cine-amigos.
-- Tablas de un registro de libros que la app no usa (11 libros, 9 lecturas,
-- 7 puntuaciones, todas de un mismo usuario). Borradas a pedido del dueño.
drop table if exists public.ratings_libros;
drop table if exists public.lecturas;
drop table if exists public.libros;
