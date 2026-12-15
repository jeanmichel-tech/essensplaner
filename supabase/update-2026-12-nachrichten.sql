-- Update für bestehende Datenbanken (Dezember 2026):
-- Kleine Nachrichten an die anderen im Haushalt („Ich koche heute für uns“).
-- Einmal im SQL-Editor von Supabase ausführen. Mehrfaches Ausführen schadet nicht.

create table if not exists public.nachrichten (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 1 and 500),
  von text not null,
  an text,                                   -- leer = an alle außer dem Absender
  erstellt_am timestamptz not null default now(),
  gelesen_von text[] not null default '{}'
);

alter table public.nachrichten enable row level security;
drop policy if exists haushalt_zugriff on public.nachrichten;
create policy haushalt_zugriff on public.nachrichten for all to anon
  using (public.ist_haushalt()) with check (public.ist_haushalt());
revoke all on public.nachrichten from anon, authenticated;
grant select, insert, update, delete on public.nachrichten to anon;

notify pgrst, 'reload schema';

select 'Update fertig' as ergebnis;
