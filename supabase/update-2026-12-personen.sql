-- Update für bestehende Datenbanken (Dezember 2026):
-- Personenzahl pro Rezept und „Wer isst“ pro Abend.
-- Einmal im SQL-Editor von Supabase ausführen. Mehrfaches Ausführen schadet nicht.

alter table public.rezepte
  add column if not exists portionen integer not null default 2;
alter table public.rezepte drop constraint if exists rezepte_portionen_check;
alter table public.rezepte
  add constraint rezepte_portionen_check check (portionen between 1 and 24);

alter table public.wochenplan
  add column if not exists fuer text,
  add column if not exists fisch_ok boolean not null default false;

-- Supabase soll die neuen Spalten sofort kennen
notify pgrst, 'reload schema';

select 'Update fertig' as ergebnis;
