-- Aplicado el 18/12/2026 en Supabase (migración "titulo_original").
-- Agrega el título en su idioma original y pasa a título internacional las
-- 18 películas que estaban guardadas solo en japonés, coreano, chino o tailandés
-- (Exit 8, Cloud, Never After Dark, Shutter, Ghost Train, Parasite, Exhuma,
-- Handsome Guys, Ju-on: The Grudge / 2 / White Ghost / Black Ghost, The Sadness,
-- Pulse, Tomie, Mudborn, The Snow White Murder Case, Journey to the West).
alter table public.peliculas add column if not exists titulo_original text;
