-- Aplicado el 16/12/2026 en Supabase. Unifica directores guardados en su
-- alfabeto original para que "Del mismo director" los relacione (30 películas).
with mapa(original, latino) as (values
  ('Кирилл Соколов','Kirill Sokolov'), ('ภาคภูมิ วงศ์ภูมิ','Parkpoom Wongpoom'),
  ('김수진','Kim Soo-jin'), ('나홍진','Na Hong-jin'), ('남동협','Nam Dong-hyub'),
  ('장재현','Jang Jae-hyun'), ('ゆりやんレトリィバァ','Yuriyan Retriever'),
  ('三宅隆太','Ryūta Miyake'), ('下津優太','Yuta Shimotsu'), ('中田秀夫','Hideo Nakata'),
  ('佐藤寿保','Hisayasu Satō'), ('周星馳','Stephen Chow'), ('清水崇','Takashi Shimizu'),
  ('白石晃士','Kōji Shiraishi'), ('矢口史靖','Shinobu Yaguchi'), ('解孟儒','Shieh Meng-ju'))
update peliculas p set director = m.latino from mapa m where p.director = m.original;
