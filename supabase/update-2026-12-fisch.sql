-- Eigene Fisch-Einstellung pro Rezept (null = automatisch erkennen)
alter table public.rezepte add column if not exists fisch boolean;
