-- Update für bestehende Datenbanken (Dezember 2026):
-- Was jede Person nicht mag (z. B. Knoblauch, Champignons). Gilt auf allen Handys.
-- Einmal im SQL-Editor von Supabase ausführen. Mehrfaches Ausführen schadet nicht.

create table if not exists public.personen (
  name text primary key check (char_length(name) between 1 and 60),
  mag_nicht text[] not null default '{}',
  geaendert_am timestamptz not null default now()
);

alter table public.personen enable row level security;
drop policy if exists haushalt_zugriff on public.personen;
create policy haushalt_zugriff on public.personen for all to anon
  using (public.ist_haushalt()) with check (public.ist_haushalt());
revoke all on public.personen from anon, authenticated;
grant select, insert, update, delete on public.personen to anon;

notify pgrst, 'reload schema';

select 'Update fertig' as ergebnis;
