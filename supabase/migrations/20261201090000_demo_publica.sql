-- Railodex: the public demo ("Ver la demo sin cuenta" on the login page).
--
-- Each visitor gets an anonymous Supabase account filled with the example collection.
-- They can change anything in it, with three limits: no file uploads, no share link
-- and nothing learned into the shared catalogue. Their accounts are deleted after a day.

-- ─────────────────────────────────────────────────────────────
-- 1. No uploads. Storage would fill up with files nobody can delete later
-- (the demo photos are static files, not storage). Restrictive policies add
-- this condition on top of the "your own folder" ones.
-- ─────────────────────────────────────────────────────────────
create policy "demo: sin subir archivos" on storage.objects
  as restrictive for insert to authenticated
  with check (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));

create policy "demo: sin reemplazar archivos" on storage.objects
  as restrictive for update to authenticated
  using (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));

-- ─────────────────────────────────────────────────────────────
-- 2. No share link: a public page for a throwaway account makes no sense.
-- ─────────────────────────────────────────────────────────────
create policy "demo: sin enlace para compartir" on public.shares
  as restrictive for insert to authenticated
  with check (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));

-- ─────────────────────────────────────────────────────────────
-- 3. The shared catalogue only learns from real accounts.
-- ─────────────────────────────────────────────────────────────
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
  -- Demo visitors' pieces are the example collection or experiments: keep them out.
  if exists (select 1 from auth.users u where u.id = new.user_id and u.is_anonymous) then
    return new;
  end if;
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

-- ─────────────────────────────────────────────────────────────
-- 4. Delete demo accounts after a day. Everything they made goes with them
-- (on delete cascade), and they never have files in storage.
-- ─────────────────────────────────────────────────────────────
create extension if not exists pg_cron;

select cron.schedule(
  'borrar-demos',
  '17 * * * *',
  $$delete from auth.users where is_anonymous and created_at < now() - interval '1 day'$$
);
