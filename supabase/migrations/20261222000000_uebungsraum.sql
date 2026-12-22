-- =====================================================================
-- hornlab · Übungsraum: Lernstand und Protokoll (docs/intern.md)
-- Einspielen: Supabase-Dashboard → SQL Editor → diesen Inhalt ausführen
--            (oder mit der Supabase CLI: `supabase db push`).
--
-- Jede Person sieht und ändert nur ihre eigenen Zeilen (Row Level Security).
-- Einträge enthalten Gesundheitsdaten (Schmerz, Zustand des Ansatzes):
-- Ohne Einwilligung nimmt die Datenbank keine an, der Widerruf löscht sie.
-- Prüfen: supabase/pruefen.sql
-- =====================================================================

create table public.lernstand (
  person          uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  lektion         text not null default '00' check (lektion ~ '^\d{2}$'),
  einwilligung_am timestamptz
);
comment on column public.lernstand.einwilligung_am is 'Einwilligung, Einträge mit Gesundheitsdaten zu speichern (Art. 9 DSGVO). Nur über einwilligen() und einwilligung_widerrufen().';

create table public.uebungsprotokoll (
  id          uuid primary key,
  person      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tag         date not null,
  lektion     text not null check (lektion ~ '^\d{2}$'),
  minuten     smallint not null check (minuten between 0 and 600),
  gefuehl     smallint check (gefuehl between 0 and 2),
  notiz       text not null default '' check (char_length(notiz) <= 1000),
  schmerz     boolean not null default false,
  ansatz      text not null default 'frisch' check (ansatz in ('frisch', 'muede', 'weh')),
  angelegt_am timestamptz not null default now()
);
create index uebungsprotokoll_person_tag on public.uebungsprotokoll (person, tag desc);

alter table public.lernstand enable row level security;
alter table public.uebungsprotokoll enable row level security;

-- Supabase gibt neuen Tabellen von sich aus alle Rechte: erst alles weg, dann nur, was der Übungsraum braucht
revoke all on public.lernstand, public.uebungsprotokoll from anon, authenticated;
grant select on public.lernstand, public.uebungsprotokoll to authenticated;
grant insert (lektion), update (lektion) on public.lernstand to authenticated;
grant insert (id, tag, lektion, minuten, gefuehl, notiz, schmerz, ansatz), delete on public.uebungsprotokoll to authenticated;

create policy "Eigener Lernstand: lesen" on public.lernstand for select to authenticated using (person = (select auth.uid()));
create policy "Eigener Lernstand: anlegen" on public.lernstand for insert to authenticated with check (person = (select auth.uid()));
create policy "Eigener Lernstand: ändern" on public.lernstand for update to authenticated
  using (person = (select auth.uid())) with check (person = (select auth.uid()));

create policy "Eigenes Protokoll: lesen" on public.uebungsprotokoll for select to authenticated using (person = (select auth.uid()));
create policy "Eigenes Protokoll: löschen" on public.uebungsprotokoll for delete to authenticated using (person = (select auth.uid()));
create policy "Eigenes Protokoll: schreiben, nur mit Einwilligung" on public.uebungsprotokoll for insert to authenticated
  with check (
    person = (select auth.uid())
    and exists (select 1 from public.lernstand l where l.person = (select auth.uid()) and l.einwilligung_am is not null)
  );

-- Einwilligung geben: der Zeitpunkt kommt von der Datenbank, nicht aus dem Browser
create function public.einwilligen() returns void
language sql security definer set search_path = '' as $$
  insert into public.lernstand (person, einwilligung_am) values (auth.uid(), now())
  on conflict (person) do update set einwilligung_am = coalesce(public.lernstand.einwilligung_am, excluded.einwilligung_am);
$$;

-- Widerruf: Einträge und Einwilligung in einem Schritt weg
create function public.einwilligung_widerrufen() returns void
language sql security definer set search_path = '' as $$
  delete from public.uebungsprotokoll where person = auth.uid();
  update public.lernstand set einwilligung_am = null where person = auth.uid();
$$;

-- Eigenes Konto löschen; Lernstand und Protokoll gehen über „on delete cascade“ mit
create function public.konto_loeschen() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on function public.einwilligen(), public.einwilligung_widerrufen(), public.konto_loeschen() from public, anon;
grant execute on function public.einwilligen(), public.einwilligung_widerrufen(), public.konto_loeschen() to authenticated;
