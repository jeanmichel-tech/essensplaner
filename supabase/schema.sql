-- Abendessen-Plan: Tabellen und Zugriffsregeln
-- Einmal komplett im Supabase SQL Editor ausführen (Run).
-- Danach unten den Haushalts-Code erzeugen (letzter Abschnitt).

-- ─────────────────────────────────────────────────────────────
-- 1) Haushalts-Code
--    Nur wer diesen Code im Link hat, darf lesen und schreiben.
--    Die App schickt ihn bei jeder Anfrage im Header "x-haushalt" mit.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.haushalt (
  code text primary key check (length(code) >= 24)
);
alter table public.haushalt enable row level security;
-- Keine Policy und keine Rechte: Der Code ist von außen nicht lesbar.
revoke all on public.haushalt from anon, authenticated;

create or replace function public.ist_haushalt()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.haushalt
    where code = coalesce(current_setting('request.headers', true)::json ->> 'x-haushalt', '')
  );
$$;

-- Für die Prüfung beim App-Start ("Ist der Code richtig?")
create or replace function public.haushalt_ok()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select public.ist_haushalt(); $$;

revoke all on function public.ist_haushalt() from public;
revoke all on function public.haushalt_ok() from public;
grant execute on function public.ist_haushalt() to anon;
grant execute on function public.haushalt_ok() to anon;

-- ─────────────────────────────────────────────────────────────
-- 2) Tabellen
-- ─────────────────────────────────────────────────────────────
create table if not exists public.rezepte (
  id          uuid primary key default gen_random_uuid(),
  titel       text not null,
  zutaten     jsonb not null default '[]',   -- [{"menge": "200 g", "name": "Mehl"}]
  schritte    jsonb not null default '[]',   -- ["Wasser kochen", "..."]
  dauer_min   integer check (dauer_min is null or dauer_min between 0 and 1440),
  geraete     text[] not null default '{}',  -- Herd, Pfanne, Topf, Ofen, Airfryer, Thermomix, Grill
  portionen   integer not null default 2 check (portionen between 1 and 24),  -- Mengen gelten für so viele Personen
  tags        text[] not null default '{}',
  quelle      text,
  fisch       boolean,                       -- null = automatisch aus Zutaten, true/false = selbst festgelegt
  bild        text check (bild is null or length(bild) < 60000),  -- Bildlink oder kleines eigenes Vorschaubild (data:)
  erstellt_am timestamptz not null default now()
);
create unique index if not exists rezepte_titel_eindeutig on public.rezepte (lower(titel));

create table if not exists public.bewertungen (
  rezept_id    uuid not null references public.rezepte (id) on delete cascade,
  person       text not null,
  sterne       integer not null check (sterne between 1 and 5),
  notiz        text,
  geaendert_am timestamptz not null default now(),
  primary key (rezept_id, person)
);

create table if not exists public.gegessen (
  id        uuid primary key default gen_random_uuid(),
  datum     date not null,
  rezept_id uuid not null references public.rezepte (id) on delete cascade
);
create index if not exists gegessen_datum on public.gegessen (datum desc);

create table if not exists public.vorrat (
  zutat  text primary key,
  status text not null check (status in ('da', 'fast leer', 'leer')),
  basis  boolean,                    -- Grundvorrat: null = Wort-Regel, true/false = selbst festgelegt
  seit   date default current_date,  -- für Reste: verfallen nach 7 Tagen
  menge  text                        -- grobe Menge eines Rests, z. B. „etwa die Hälfte“ oder „100 ml“
);

-- Großes eigenes Foto, wird erst beim Öffnen des Rezepts geladen
create table if not exists public.fotos (
  rezept_id    uuid primary key references public.rezepte (id) on delete cascade,
  bild         text not null check (bild like 'data:image/%' and length(bild) < 700000),
  geaendert_am timestamptz not null default now()
);

create table if not exists public.wochenplan (
  datum     date primary key,
  rezept_id uuid references public.rezepte (id) on delete set null,  -- leer = "frei"
  fuer      text,                                   -- leer = zusammen, sonst isst nur diese Person
  fisch_ok  boolean not null default false          -- Fisch an diesem Abend erlaubt
);

create table if not exists public.einkauf_abgehakt (
  woche date not null,   -- Montag der Woche
  zutat text not null,   -- Zutatenname in Kleinbuchstaben
  primary key (woche, zutat)
);

create table if not exists public.nachrichten (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 1 and 500),
  von text not null,
  an text,                                   -- leer = an alle außer dem Absender
  erstellt_am timestamptz not null default now(),
  gelesen_von text[] not null default '{}'
);

create table if not exists public.einkauf_extra (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  menge text not null default '',
  von text,
  erstellt_am timestamptz not null default now(),
  gekauft_am timestamptz                       -- leer = steht noch auf der Liste
);

create table if not exists public.personen (
  name text primary key check (char_length(name) between 1 and 60),
  mag_nicht text[] not null default '{}',   -- z. B. {Knoblauch, Champignons}
  geaendert_am timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- 3) Zugriffsregeln: alles nur mit gültigem Haushalts-Code
-- ─────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['rezepte','bewertungen','gegessen','vorrat','wochenplan','einkauf_abgehakt','fotos','nachrichten','personen','einkauf_extra'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists haushalt_zugriff on public.%I', t);
    execute format(
      'create policy haushalt_zugriff on public.%I for all to anon using (public.ist_haushalt()) with check (public.ist_haushalt())', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to anon', t);
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 4) Haushalts-Code erzeugen
--    Ergebnis (32 Zeichen) kopieren und gut aufheben.
--    Er kommt in den Link: https://…github.io/essensplaner/#k=DEIN_CODE
--    Nicht in den Code, nicht in Git, nicht öffentlich posten.
-- ─────────────────────────────────────────────────────────────
insert into public.haushalt (code)
select replace(gen_random_uuid()::text, '-', '')
where not exists (select 1 from public.haushalt)
returning code;

-- Code später noch einmal ansehen:   select code from public.haushalt;
-- Code wechseln (alter Link geht dann nicht mehr):
--   delete from public.haushalt;
--   insert into public.haushalt (code) values (replace(gen_random_uuid()::text, '-', '')) returning code;
