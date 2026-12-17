-- Update Dezember 2026: grobe Menge bei Resten („etwa die Hälfte“, „100 ml“)
-- Im Supabase-Dashboard unter SQL Editor einmal ausführen.
alter table public.vorrat add column if not exists menge text;
select 'Update fertig' as ergebnis;
