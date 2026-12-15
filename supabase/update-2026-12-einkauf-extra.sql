-- Update für bestehende Datenbanken (Dezember 2026):
-- Eigene Einträge auf der Einkaufsliste („Ich brauche noch …“: Karotten, Klopapier …).
-- Einmal im SQL-Editor von Supabase ausführen. Mehrfaches Ausführen schadet nicht.

create table if not exists public.einkauf_extra (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  menge text not null default '',
  von text,
  erstellt_am timestamptz not null default now(),
  gekauft_am timestamptz                       -- leer = steht noch auf der Liste
);

alter table public.einkauf_extra enable row level security;
drop policy if exists haushalt_zugriff on public.einkauf_extra;
create policy haushalt_zugriff on public.einkauf_extra for all to anon
  using (public.ist_haushalt()) with check (public.ist_haushalt());
revoke all on public.einkauf_extra from anon, authenticated;
grant select, insert, update, delete on public.einkauf_extra to anon;

notify pgrst, 'reload schema';

select 'Update fertig' as ergebnis;
