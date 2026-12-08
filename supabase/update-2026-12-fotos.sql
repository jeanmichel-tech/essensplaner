-- Fotos zu Rezepten
-- rezepte.bild: Link (Cookidoo, Claude) oder kleines Vorschaubild als data:-URL
-- fotos: großes eigenes Foto, wird erst beim Öffnen des Rezepts geladen
alter table public.rezepte add column if not exists bild text check (bild is null or length(bild) < 60000);

create table if not exists public.fotos (
  rezept_id    uuid primary key references public.rezepte (id) on delete cascade,
  bild         text not null check (bild like 'data:image/%' and length(bild) < 700000),
  geaendert_am timestamptz not null default now()
);
alter table public.fotos enable row level security;
drop policy if exists haushalt_zugriff on public.fotos;
create policy haushalt_zugriff on public.fotos for all to anon using (public.ist_haushalt()) with check (public.ist_haushalt());
revoke all on public.fotos from anon, authenticated;
grant select, insert, update, delete on public.fotos to anon;
