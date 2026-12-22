-- =====================================================================
-- hornlab · Zugriffsregeln prüfen (nach jeder Migration im SQL Editor ausführen)
-- Legt zwei Testkonten an, prüft und nimmt alles wieder zurück (rollback).
-- Alles gut: letzte Zeile „Alle Prüfungen bestanden“. Sonst bricht es mit der Prüfung ab, die nicht stimmt.
-- =====================================================================
begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@pruefung.invalid'),
  ('00000000-0000-4000-8000-00000000000b', 'b@pruefung.invalid');

create function pg_temp.soll(gut boolean, was text) returns void language plpgsql as $$
begin if gut is not true then raise exception 'Prüfung fehlgeschlagen: %', was; end if; end $$;
-- true, wenn die Anweisung an den Rechten oder Regeln scheitert
create function pg_temp.verboten(anweisung text) returns boolean language plpgsql as $$
begin execute anweisung; return false; exception when insufficient_privilege then return true; end $$;
create function pg_temp.als(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000000000' || person, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000' || person, true);
$$;

-- Person A
set local role authenticated;
select pg_temp.als('a');
select pg_temp.soll(pg_temp.verboten($q$insert into public.uebungsprotokoll (id, tag, lektion, minuten) values (gen_random_uuid(), current_date, '01', 5)$q$), 'ohne Einwilligung kein Eintrag');
insert into public.lernstand (lektion) values ('01');
select pg_temp.soll(pg_temp.verboten($q$update public.lernstand set einwilligung_am = now()$q$), 'Einwilligung nur über einwilligen()');
select public.einwilligen();
insert into public.uebungsprotokoll (id, tag, lektion, minuten, schmerz) values ('00000000-0000-4000-8000-0000000000e1', current_date, '01', 5, true);
select pg_temp.soll((select count(*) = 1 from public.uebungsprotokoll), 'eigenen Eintrag lesen');
select pg_temp.soll((select lektion = '01' from public.lernstand), 'Einwilligung lässt die Lektion stehen');
select pg_temp.soll(pg_temp.verboten($q$insert into public.uebungsprotokoll (id, person, tag, lektion, minuten) values (gen_random_uuid(), '00000000-0000-4000-8000-00000000000b', current_date, '01', 5)$q$), 'kein Eintrag für andere');

-- Person B sieht und löscht nichts von A
select pg_temp.als('b');
select public.einwilligen();
select pg_temp.soll((select count(*) = 0 from public.uebungsprotokoll), 'fremde Einträge unsichtbar');
select pg_temp.soll((select count(*) = 1 from public.lernstand), 'fremder Lernstand unsichtbar');
delete from public.uebungsprotokoll;
select public.einwilligung_widerrufen();

-- ohne Anmeldung geht nichts
set local role anon;
select pg_temp.soll(pg_temp.verboten('select 1 from public.uebungsprotokoll'), 'anon liest kein Protokoll');
select pg_temp.soll(pg_temp.verboten('select 1 from public.lernstand'), 'anon liest keinen Lernstand');
select pg_temp.soll(pg_temp.verboten('select public.konto_loeschen()'), 'anon ruft konto_loeschen() nicht auf');

-- A hat noch alles; Widerruf und Löschen des Kontos räumen auf
set local role authenticated;
select pg_temp.als('a');
select pg_temp.soll((select count(*) = 1 from public.uebungsprotokoll), 'Widerruf von B lässt A in Ruhe');
select public.einwilligung_widerrufen();
select pg_temp.soll((select count(*) = 0 from public.uebungsprotokoll), 'Widerruf löscht die Einträge');
select pg_temp.soll((select einwilligung_am is null from public.lernstand), 'Widerruf nimmt die Einwilligung zurück');
select public.konto_loeschen();
reset role;
select pg_temp.soll((select count(*) = 1 from auth.users where email like '%@pruefung.invalid'), 'nur das eigene Konto gelöscht');
select pg_temp.soll((select count(*) = 0 from public.lernstand where person = '00000000-0000-4000-8000-00000000000a'), 'Lernstand mit dem Konto gelöscht');

select 'Alle Prüfungen bestanden' as ergebnis;
rollback;
