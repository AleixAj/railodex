-- Railodex: recycle bin, boxes (sets) and hours of use.
--
-- 1. Papelera: deleting a piece moves it to the bin for 30 days instead of erasing it.
-- 2. Cajas: pieces sold together in one box (a set of three coaches with one reference).
-- 3. Horas de uso: running sessions per loco, to service it by hours and not only by date.

-- ─────────────────────────────────────────────────────────────
-- 1. Recycle bin
--
-- A piece in the bin has deleted_at set. The select policy hides it, so every page,
-- count, statistic and embedded join (photos, history, trains…) leaves it out
-- without the app having to remember a filter. The bin itself is read, emptied and
-- restored only through the functions below.
-- ─────────────────────────────────────────────────────────────
alter table public.items add column deleted_at timestamptz;

create index items_user_deleted_idx on public.items (user_id, deleted_at) where deleted_at is not null;

drop policy "items: ver las mías" on public.items;
create policy "items: ver las mías" on public.items
  for select to authenticated using ((select auth.uid()) = user_id and deleted_at is null);

-- Pieces in the bin don't count towards the free plan's 100.
create or replace function public.enforce_item_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('items:' || new.user_id::text));
  if (select count(*) from public.items where user_id = new.user_id and deleted_at is null) >= 100 then
    raise exception 'Límite de 100 piezas del plan Gratis' using errcode = 'P0001', hint = 'plan_limit';
  end if;
  return new;
end;
$$;

-- Move one of your pieces to the bin.
create function public.trash_item(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.items set deleted_at = now()
  where id = p_id and user_id = (select auth.uid()) and deleted_at is null;
$$;

-- Take it back out. Refused past the free plan limit, like adding a new one.
create function public.restore_item(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Hay que haber iniciado sesión';
  end if;
  perform pg_advisory_xact_lock(hashtext('items:' || v_user::text));
  if (select count(*) from public.items where user_id = v_user and deleted_at is null) >= 100 then
    raise exception 'Límite de 100 piezas del plan Gratis' using errcode = 'P0001', hint = 'plan_limit';
  end if;
  update public.items set deleted_at = null
  where id = p_id and user_id = v_user and deleted_at is not null;
end;
$$;

-- What's in your bin, newest first, with the first photo for the list.
create function public.my_trash()
returns table (
  id uuid,
  kind text,
  name text,
  manufacturer text,
  catalog_ref text,
  scale text,
  deleted_at timestamptz,
  photo text
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.kind, i.name, i.manufacturer, i.catalog_ref, i.scale, i.deleted_at,
    (select p.path from public.item_photos p where p.item_id = i.id order by p.position limit 1)
  from public.items i
  where i.user_id = (select auth.uid()) and i.deleted_at is not null
  order by i.deleted_at desc;
$$;

-- Erase pieces from the bin for good: the ones in p_ids, or, with null, the ones that
-- have been there more than 30 days. Returns the paths of their photos and documents,
-- because Supabase doesn't let SQL delete stored files: the app removes them next.
create function public.purge_trash(p_ids uuid[] default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_ids uuid[];
  v_files jsonb;
begin
  if v_user is null then
    raise exception 'Hay que haber iniciado sesión';
  end if;
  select coalesce(array_agg(i.id), '{}') into v_ids
  from public.items i
  where i.user_id = v_user
    and i.deleted_at is not null
    and (case when p_ids is null then i.deleted_at < now() - interval '30 days' else i.id = any (p_ids) end);
  if cardinality(v_ids) = 0 then
    return jsonb_build_object('photos', '[]'::jsonb, 'docs', '[]'::jsonb);
  end if;
  select jsonb_build_object(
    'photos', coalesce((select jsonb_agg(p.path) from public.item_photos p where p.item_id = any (v_ids)), '[]'::jsonb),
    'docs', coalesce((select jsonb_agg(d.path) from public.item_documents d where d.item_id = any (v_ids)), '[]'::jsonb)
  ) into v_files;
  delete from public.items where id = any (v_ids);
  return v_files;
end;
$$;

revoke execute on function public.trash_item(uuid) from public, anon;
revoke execute on function public.restore_item(uuid) from public, anon;
revoke execute on function public.my_trash() from public, anon;
revoke execute on function public.purge_trash(uuid[]) from public, anon;
grant execute on function public.trash_item(uuid) to authenticated;
grant execute on function public.restore_item(uuid) to authenticated;
grant execute on function public.my_trash() to authenticated;
grant execute on function public.purge_trash(uuid[]) to authenticated;

-- The shared page and its photos run as the owner (security definer), so they skip
-- RLS: leave pieces in the bin out by hand.
create or replace function public.shared_collection(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'owner', coalesce((select u.raw_user_meta_data ->> 'name' from auth.users u where u.id = s.user_id), ''),
    'show_values', s.show_values,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id,
        'kind', i.kind,
        'traction', i.traction,
        'system', i.system,
        'name', i.name,
        'manufacturer', i.manufacturer,
        'catalog_ref', i.catalog_ref,
        'scale', i.scale,
        'epoch', i.epoch,
        'railway', i.railway,
        'road_number', i.road_number,
        'protocol', i.details ->> 'protocol',
        'livery', i.details ->> 'livery',
        'value', case when s.show_values then coalesce(i.estimated_value, i.purchase_price) end,
        'photos', coalesce((
          select jsonb_agg(p.path order by p.position) from public.item_photos p where p.item_id = i.id
        ), '[]'::jsonb)
      ) order by i.created_at desc)
      from public.items i
      where i.user_id = s.user_id and i.status <> 'vendida' and i.deleted_at is null
    ), '[]'::jsonb)
  )
  from public.shares s
  where s.token = p_token;
$$;

create or replace function public.is_shared_photo(p_name text)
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
      and i.deleted_at is null
      and p_name in (p.path, regexp_replace(p.path, '\.webp$', '_t.webp'))
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- 2. Boxes (sets)
--
-- The (box_id, user_id) foreign key makes sure a piece can only go into a box of
-- the same user. Deleting the box just takes the pieces out of it.
-- ─────────────────────────────────────────────────────────────
create table public.item_boxes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 200),
  notes      text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create index item_boxes_user_idx on public.item_boxes (user_id);

alter table public.items add column box_id uuid;
alter table public.items
  add constraint items_box_fk foreign key (box_id, user_id)
  references public.item_boxes (id, user_id) on delete set null (box_id);
create index items_box_idx on public.items (box_id) where box_id is not null;

create function public.enforce_box_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('boxes:' || new.user_id::text));
  if (select count(*) from public.item_boxes where user_id = new.user_id) >= 200 then
    raise exception 'Máximo 200 cajas' using errcode = 'P0001', hint = 'box_limit';
  end if;
  return new;
end;
$$;

create trigger item_boxes_enforce_limit
before insert on public.item_boxes
for each row execute function public.enforce_box_limit();

grant select, insert, update, delete on public.item_boxes to authenticated, service_role;
alter table public.item_boxes enable row level security;

create policy "cajas: ver las mías" on public.item_boxes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "cajas: crear las mías" on public.item_boxes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cajas: editar las mías" on public.item_boxes
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "cajas: borrar las mías" on public.item_boxes
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ─────────────────────────────────────────────────────────────
-- 3. Hours of use: one row per running session.
-- ─────────────────────────────────────────────────────────────
create table public.item_runs (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.items (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ran_on     date not null default current_date,
  minutes    integer not null check (minutes between 1 and 1440),
  notes      text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create index item_runs_item_idx on public.item_runs (item_id, ran_on desc);
create index item_runs_user_idx on public.item_runs (user_id);

create function public.enforce_run_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('runs:' || new.item_id::text));
  if (select count(*) from public.item_runs where item_id = new.item_id) >= 2000 then
    raise exception 'Máximo 2000 sesiones por pieza' using errcode = 'P0001', hint = 'run_limit';
  end if;
  return new;
end;
$$;

create trigger item_runs_enforce_limit
before insert on public.item_runs
for each row execute function public.enforce_run_limit();

grant select, insert, update, delete on public.item_runs to authenticated, service_role;
alter table public.item_runs enable row level security;

create policy "uso: ver el mío" on public.item_runs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "uso: crear el mío" on public.item_runs
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );
create policy "uso: editar el mío" on public.item_runs
  for update to authenticated using ((select auth.uid()) = user_id) with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );
create policy "uso: borrar el mío" on public.item_runs
  for delete to authenticated using ((select auth.uid()) = user_id);
