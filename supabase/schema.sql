-- 40: Einladung mit persönlichen Links – im SELBEN Supabase-Projekt wie Gamefrens (Präfix b40_).
-- Einmal im Supabase-Dashboard unter "SQL Editor" einfügen und "Run" klicken. Mehrfaches Ausführen schadet nicht.
--
-- Sicherheitskonzept: Alle Tabellen sind für den Browser gesperrt. Der Browser darf nur drei Funktionen
-- aufrufen, und jede verlangt einen Schlüssel:
--   b40_invite(key)    Gast-Schlüssel  → nur die Daten dieses Gastes und die Eckdaten der Feier
--   b40_answer(key, …) Gast-Schlüssel  → Antwort dieses Gastes speichern
--   b40_overview(key)  Admin-Schlüssel → alle Gäste und Antworten (Gastgeber-Übersicht)
-- Gäste anlegen (b40_add_guest) geht nur hier im SQL-Editor, nicht aus dem Browser.
-- Persönliche Daten (Namen, Datum, Adresse) stehen nur in diesen Tabellen, nie im Repository.

-- ---------- Tabellen ----------

-- Eckdaten der Feier (genau eine Zeile) und der Admin-Schlüssel für die Übersicht.
create table if not exists public.b40_event (
  id          int primary key default 1 check (id = 1),
  title       text not null default 'Mein 40. Geburtstag',
  host        text not null default '',          -- Name des Geburtstagskinds (für Demo und Texte)
  starts_at   timestamptz,                       -- Beginn
  ends_at     timestamptz,                       -- Ende (optional)
  place       text not null default '',          -- z. B. „Bei uns im Garten“
  address     text not null default '',          -- Anschrift, mehrzeilig möglich
  map_url     text not null default '',          -- Link zur Karte (optional)
  info        text not null default '',          -- weitere Infos, mehrzeilig (Essen, Übernachtung …)
  contact     text not null default '',          -- Kontakt für Rückfragen (optional)
  rsvp_until  date,                              -- Antwort bis (optional)
  -- Texte der Demo (persönlich, daher nicht im Repository). Platzhalter: {dir} → dir/euch, {dich} → dich/euch,
  -- {du} → du/ihr, {name} → Name des Gastes. Absätze mit Leerzeile trennen.
  intro       text not null default '',          -- blaue Zeile vor der Fanfare
  episode     text not null default '',          -- z. B. „Episode XL“
  crawl_title text not null default '',          -- Überschrift des Lauftexts
  crawl       text not null default '',          -- Lauftext
  admin_key   text not null default translate(rtrim(encode(decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '='), '+/', '-_')
);
insert into public.b40_event (id) values (1) on conflict (id) do nothing;

-- Gäste: ein Eintrag je Link (Person oder Haushalt).
-- Anonym: name = 'Du' (oder 'Ihr'), zuordnen über die Nummer nr (G1, G2, …) und eine eigene Liste außerhalb der Datenbank.
create table if not exists public.b40_guests (
  id          uuid primary key default gen_random_uuid(),
  nr          int,                               -- laufende Nummer, angezeigt als G1, G2, …
  key         text not null unique default translate(rtrim(encode(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '='), '+/', '-_'),
  name        text not null check (length(name) between 1 and 80),
  max_people  int not null default 1 check (max_people between 1 and 20),
  active      boolean not null default true,     -- false = Link gesperrt
  opened_at   timestamptz,                       -- erster Aufruf
  seen_at     timestamptz,                       -- letzter Aufruf
  created_at  timestamptz not null default now()
);

-- Antworten: höchstens eine je Gast, jederzeit änderbar.
create table if not exists public.b40_rsvp (
  guest_id    uuid primary key references public.b40_guests (id) on delete cascade,
  status      text not null check (status in ('yes', 'maybe', 'no')),
  people      int not null default 1 check (people between 0 and 20),
  name        text not null default '' check (length(name) <= 80),     -- Name, wie der Gast ihn eingetragen hat
  message     text not null default '' check (length(message) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- Umstellung v9: Nummer je Gast, Platzhalternamen „Gast 01“ … → „Du“ ----------
alter table public.b40_guests add column if not exists nr int;
-- Nummer aus „Gast 01“ … übernehmen (passt zur eigenen Liste), übrige Gäste nach Anlagezeit hinten anhängen
update public.b40_guests set nr = substring(name from '^Gast (\d+)$')::int
  where nr is null and name ~ '^Gast \d+$';
update public.b40_guests g set nr = x.nr
  from (select id, (select coalesce(max(nr), 0) from public.b40_guests)
                   + row_number() over (order by created_at, name) as nr
        from public.b40_guests where nr is null) x
  where g.id = x.id;
create unique index if not exists b40_guests_nr on public.b40_guests (nr);
update public.b40_guests set name = 'Du' where name ~ '^Gast \d+$';

alter table public.b40_event  enable row level security;
alter table public.b40_guests enable row level security;
alter table public.b40_rsvp   enable row level security;
revoke all on public.b40_event  from anon, authenticated;
revoke all on public.b40_guests from anon, authenticated;
revoke all on public.b40_rsvp   from anon, authenticated;

-- ---------- Hilfen ----------

-- Eckdaten der Feier als JSON (ohne Admin-Schlüssel).
create or replace function public.b40_event_json()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'title', title, 'host', host, 'starts_at', starts_at, 'ends_at', ends_at,
    'place', place, 'address', address, 'map_url', map_url, 'info', info,
    'contact', contact, 'rsvp_until', rsvp_until,
    'intro', intro, 'episode', episode, 'crawl_title', crawl_title, 'crawl', crawl)
  from public.b40_event where id = 1;
$$;

-- ---------- Für den Browser ----------

-- Einladung öffnen: Gast, Feier und bisherige Antwort. Merkt sich den ersten und letzten Aufruf.
create or replace function public.b40_invite(p_key text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  g public.b40_guests;
  r public.b40_rsvp;
begin
  select * into g from public.b40_guests where key = p_key and active;
  if not found then
    raise exception 'invalid_key' using errcode = 'P0001';
  end if;
  update public.b40_guests set opened_at = coalesce(opened_at, now()), seen_at = now() where id = g.id;
  select * into r from public.b40_rsvp where guest_id = g.id;
  return jsonb_build_object(
    'name', g.name,
    'max_people', g.max_people,
    'event', public.b40_event_json(),
    'rsvp', case when r.guest_id is null then null else jsonb_build_object(
      'status', r.status, 'people', r.people, 'name', r.name, 'message', r.message, 'updated_at', r.updated_at) end);
end;
$$;

-- Antwort speichern oder ändern. Bei Absage zählt die Personenzahl 0.
create or replace function public.b40_answer(p_key text, p_status text, p_people int default 1,
                                             p_name text default '', p_message text default '')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  g public.b40_guests;
  n int;
begin
  select * into g from public.b40_guests where key = p_key and active;
  if not found then
    raise exception 'invalid_key' using errcode = 'P0001';
  end if;
  if p_status is null or p_status not in ('yes', 'maybe', 'no') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  n := case when p_status = 'no' then 0 else least(greatest(coalesce(p_people, 1), 1), g.max_people) end;
  insert into public.b40_rsvp as x (guest_id, status, people, name, message)
  values (g.id, p_status, n, left(trim(coalesce(p_name, '')), 80), left(trim(coalesce(p_message, '')), 500))
  on conflict (guest_id) do update
    set status = excluded.status, people = excluded.people, name = excluded.name,
        message = excluded.message, updated_at = now();
  return jsonb_build_object('status', p_status, 'people', n, 'updated_at', now());
end;
$$;

-- Gastgeber-Übersicht: alle Gäste mit Link, Aufruf und Antwort.
create or replace function public.b40_overview(p_admin_key text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_admin_key is null or length(p_admin_key) < 20
     or not exists (select 1 from public.b40_event where id = 1 and admin_key = p_admin_key) then
    raise exception 'invalid_key' using errcode = 'P0001';
  end if;
  return jsonb_build_object(
    'event', public.b40_event_json(),
    'guests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'nr', g.nr, 'name', g.name, 'key', g.key, 'max_people', g.max_people, 'active', g.active,
        'opened_at', g.opened_at, 'seen_at', g.seen_at,
        'status', r.status, 'people', r.people, 'answer_name', r.name, 'message', r.message,
        'updated_at', r.updated_at) order by g.nr nulls last, g.name)
      from public.b40_guests g left join public.b40_rsvp r on r.guest_id = g.id), '[]'::jsonb));
end;
$$;

-- ---------- Nur im SQL-Editor ----------

-- Gast anlegen mit der nächsten Nummer, gibt „G51: <Link>“ zurück.
-- Beispiele: select public.b40_add_guest();  select public.b40_add_guest('Du', 2);  select public.b40_add_guest('Markus');
create or replace function public.b40_add_guest(p_name text default 'Du', p_max_people int default 1)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  n int;
  k text;
begin
  select coalesce(max(nr), 0) + 1 into n from public.b40_guests;
  insert into public.b40_guests (nr, name, max_people)
  values (n, coalesce(nullif(trim(p_name), ''), 'Du'), p_max_people)
  returning key into k;
  return 'G' || n || ': https://0x46unky.github.io/40/#k=' || k;
end;
$$;

-- Alle Links auflisten: select * from public.b40_links;
drop view if exists public.b40_links;
create view public.b40_links with (security_invoker = true) as
  select 'G' || nr as nr, name, max_people, active, 'https://0x46unky.github.io/40/#k=' || key as link
  from public.b40_guests order by b40_guests.nr nulls last, name;
revoke all on public.b40_links from anon, authenticated;

-- ---------- Rechte ----------
revoke execute on function public.b40_event_json()                       from public, anon, authenticated;
revoke execute on function public.b40_invite(text)                       from public, anon, authenticated;
revoke execute on function public.b40_answer(text, text, int, text, text) from public, anon, authenticated;
revoke execute on function public.b40_overview(text)                     from public, anon, authenticated;
revoke execute on function public.b40_add_guest(text, int)               from public, anon, authenticated;

grant execute on function public.b40_invite(text)                        to anon;
grant execute on function public.b40_answer(text, text, int, text, text) to anon;
grant execute on function public.b40_overview(text)                      to anon;
