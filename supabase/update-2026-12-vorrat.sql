-- Grundvorrat und Reste
alter table public.vorrat add column if not exists basis boolean;           -- null = Wort-Regel, true/false = selbst festgelegt
alter table public.vorrat add column if not exists seit date default current_date;  -- Reste verfallen nach 7 Tagen
