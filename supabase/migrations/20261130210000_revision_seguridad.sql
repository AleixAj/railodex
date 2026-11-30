-- Railodex: fixes from reviewing the loans / sharing / catalogue changes.

-- ─────────────────────────────────────────────────────────────
-- 1. Shared photos: only the exact photos the shared page shows.
-- Before, an active link opened every file in the owner's folder (sold
-- pieces included) to anyone who knew their user id.
-- ─────────────────────────────────────────────────────────────
drop policy if exists "item-photos: ver las compartidas" on storage.objects;
drop function if exists public.has_share(text);

create function public.is_shared_photo(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.item_photos p
    join public.items i on i.id = p.item_id
    join public.shares s on s.user_id = i.user_id
    where i.status <> 'vendida'
      -- Each photo is stored twice: the full one and a "_t" thumbnail.
      and p_name in (p.path, regexp_replace(p.path, '\.webp$', '_t.webp'))
  );
$$;

revoke execute on function public.is_shared_photo(text) from public;
grant execute on function public.is_shared_photo(text) to anon;

create policy "item-photos: ver las compartidas" on storage.objects
  for select to anon
  using (bucket_id = 'item-photos' and public.is_shared_photo(name));

-- ─────────────────────────────────────────────────────────────
-- 2. Catalogue: don't copy the piece's own name. It's free text people
-- write for themselves ("Regalo del abuelo") and doesn't belong in a
-- catalogue everyone sees. The app builds a label from the model data.
-- ─────────────────────────────────────────────────────────────
update public.catalog_models set name = null where name is not null;

create or replace function public.catalog_learn()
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
  -- Editing a piece without touching its model data shouldn't count it again.
  if tg_op = 'UPDATE'
     and public.catalog_key(old.manufacturer) = public.catalog_key(new.manufacturer)
     and public.catalog_key(old.catalog_ref) = public.catalog_key(new.catalog_ref)
     and old.details is not distinct from new.details
     and row(old.kind, old.scale, old.epoch, old.railway, old.road_number, old.traction, old.system)
         is not distinct from row(new.kind, new.scale, new.epoch, new.railway, new.road_number, new.traction, new.system) then
    return new;
  end if;

  begin
    insert into public.catalog_models as c (
      maker_key, ref_key, manufacturer, catalog_ref, ean, kind, traction, system,
      scale, epoch, railway, road_number, details
    ) values (
      public.catalog_key(new.manufacturer), public.catalog_key(new.catalog_ref),
      left(new.manufacturer, 200), left(new.catalog_ref, 60),
      nullif(new.details ->> 'ean', ''), new.kind, new.traction, new.system,
      new.scale, new.epoch, new.railway, new.road_number, model_details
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

revoke execute on function public.catalog_learn() from public, anon, authenticated;
