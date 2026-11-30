-- Railodex: a shared catalogue of models that fills itself.
--
-- Every time someone saves a piece with a maker and a catalogue number, its model data
-- (never prices, places, notes or who owns it) goes into `catalog_models`. The next
-- person who types "Roco 73845" gets the form filled in instantly.

-- "Märklin 37577", "marklin 37 577" and "MARKLIN-37577" all become "marklin37577".
create function public.catalog_key(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    translate(lower(coalesce(t, '')), 'äöüßáàâéèêíìîóòôúùûñç', 'aousaaaeeeiiiooouuunc'),
    '[^a-z0-9]', '', 'g'
  );
$$;

create table public.catalog_models (
  id           uuid primary key default gen_random_uuid(),
  maker_key    text not null,
  ref_key      text not null,
  manufacturer text not null,
  catalog_ref  text not null,
  ean          text,
  kind         text,
  traction     text,
  system       text,
  scale        text,
  epoch        text,
  railway      text,
  road_number  text,
  name         text,
  details      jsonb not null default '{}'::jsonb,
  -- How many pieces taught us this model: more means more trustworthy.
  seen         integer not null default 1,
  updated_at   timestamptz not null default now(),
  unique (maker_key, ref_key)
);
create index catalog_models_ref_idx on public.catalog_models (ref_key);
create index catalog_models_ean_idx on public.catalog_models (ean) where ean is not null;

-- Nobody reads or writes the table directly; only through the functions below.
alter table public.catalog_models enable row level security;
grant select, insert, update, delete on public.catalog_models to service_role;

-- ─────────────────────────────────────────────────────────────
-- Learning: runs after a piece is saved. Fields already known are kept
-- (the first answer wins) and empty ones get filled in.
-- ─────────────────────────────────────────────────────────────
create function public.catalog_learn()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  model_details jsonb := jsonb_strip_nulls(jsonb_build_object(
    'livery', new.details ->> 'livery',
    'wheelArrangement', new.details ->> 'wheelArrangement',
    'protocol', new.details ->> 'protocol',
    'decoder', new.details ->> 'decoder',
    'sound', new.details -> 'sound',
    'current', new.details ->> 'current',
    'interface', new.details ->> 'interface',
    'lengthMm', new.details -> 'lengthMm',
    'modelYear', new.details -> 'modelYear',
    'coupler', new.details ->> 'coupler',
    'transmission', new.details ->> 'transmission',
    'pantographs', new.details -> 'pantographs',
    'wagonSubtype', new.details ->> 'wagonSubtype',
    'functions', new.details -> 'functions'
  ));
begin
  if public.catalog_key(new.manufacturer) = '' or public.catalog_key(new.catalog_ref) = '' then
    return new;
  end if;
  -- Editing a piece shouldn't count it twice.
  if tg_op = 'UPDATE'
     and public.catalog_key(old.manufacturer) = public.catalog_key(new.manufacturer)
     and public.catalog_key(old.catalog_ref) = public.catalog_key(new.catalog_ref)
     and old.details is not distinct from new.details
     and row(old.kind, old.scale, old.epoch, old.railway, old.road_number, old.name, old.traction, old.system)
         is not distinct from row(new.kind, new.scale, new.epoch, new.railway, new.road_number, new.name, new.traction, new.system) then
    return new;
  end if;

  begin
    insert into public.catalog_models as c (
      maker_key, ref_key, manufacturer, catalog_ref, ean, kind, traction, system,
      scale, epoch, railway, road_number, name, details
    ) values (
      public.catalog_key(new.manufacturer), public.catalog_key(new.catalog_ref),
      left(new.manufacturer, 200), left(new.catalog_ref, 60),
      nullif(new.details ->> 'ean', ''), new.kind, new.traction, new.system,
      new.scale, new.epoch, new.railway, new.road_number, left(new.name, 200), model_details
    )
    on conflict (maker_key, ref_key) do update set
      ean         = coalesce(c.ean, excluded.ean),
      kind        = coalesce(c.kind, excluded.kind),
      traction    = coalesce(c.traction, excluded.traction),
      system      = coalesce(c.system, excluded.system),
      scale       = coalesce(c.scale, excluded.scale),
      epoch       = coalesce(c.epoch, excluded.epoch),
      railway     = coalesce(c.railway, excluded.railway),
      road_number = coalesce(c.road_number, excluded.road_number),
      name        = coalesce(c.name, excluded.name),
      details     = excluded.details || c.details,
      seen        = c.seen + case when tg_op = 'INSERT' then 1 else 0 end,
      updated_at  = now();
  exception when others then
    -- The catalogue is a nice extra; it must never stop someone saving their piece.
    null;
  end;
  return new;
end;
$$;

create trigger items_catalog_learn
after insert or update on public.items
for each row execute function public.catalog_learn();

-- ─────────────────────────────────────────────────────────────
-- Looking up: by "maker + reference", by the reference alone, or by EAN.
-- Best matches first. Only for logged-in users.
-- ─────────────────────────────────────────────────────────────
create function public.catalog_lookup(q text)
returns setof public.catalog_models
language sql
stable
security definer
set search_path = ''
as $$
  select c.*
  from public.catalog_models c
  where length(public.catalog_key(q)) >= 3
    and (
      c.maker_key || c.ref_key = public.catalog_key(q)
      or c.ref_key = public.catalog_key(q)
      or c.ean = regexp_replace(q, '\D', '', 'g')
      or (c.maker_key || c.ref_key) like public.catalog_key(q) || '%'
    )
  order by
    (c.maker_key || c.ref_key = public.catalog_key(q) or c.ean = regexp_replace(q, '\D', '', 'g')) desc,
    c.seen desc
  limit 6;
$$;

revoke execute on function public.catalog_lookup(text) from public, anon;
grant execute on function public.catalog_lookup(text) to authenticated;
revoke execute on function public.catalog_learn() from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Start it with the pieces that already exist.
-- ─────────────────────────────────────────────────────────────
-- One row per model; when several pieces share it, the oldest one's data wins.
insert into public.catalog_models (
  maker_key, ref_key, manufacturer, catalog_ref, ean, kind, traction, system,
  scale, epoch, railway, road_number, name, details, seen
)
select distinct on (public.catalog_key(i.manufacturer), public.catalog_key(i.catalog_ref))
  public.catalog_key(i.manufacturer), public.catalog_key(i.catalog_ref),
  left(i.manufacturer, 200), left(i.catalog_ref, 60),
  nullif(i.details ->> 'ean', ''), i.kind, i.traction, i.system,
  i.scale, i.epoch, i.railway, i.road_number, left(i.name, 200),
  jsonb_strip_nulls(jsonb_build_object(
    'livery', i.details ->> 'livery',
    'wheelArrangement', i.details ->> 'wheelArrangement',
    'protocol', i.details ->> 'protocol',
    'decoder', i.details ->> 'decoder',
    'sound', i.details -> 'sound',
    'current', i.details ->> 'current',
    'interface', i.details ->> 'interface',
    'lengthMm', i.details -> 'lengthMm',
    'modelYear', i.details -> 'modelYear',
    'coupler', i.details ->> 'coupler',
    'transmission', i.details ->> 'transmission',
    'pantographs', i.details -> 'pantographs',
    'wagonSubtype', i.details ->> 'wagonSubtype',
    'functions', i.details -> 'functions'
  )),
  count(*) over (partition by public.catalog_key(i.manufacturer), public.catalog_key(i.catalog_ref))
from public.items i
where public.catalog_key(i.manufacturer) <> '' and public.catalog_key(i.catalog_ref) <> ''
order by public.catalog_key(i.manufacturer), public.catalog_key(i.catalog_ref), i.created_at
on conflict (maker_key, ref_key) do nothing;
