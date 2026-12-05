-- Railodex: the 3D storeroom ("Almacén", a Pro feature).
--
-- Every user can set up one storeroom made of identical shelving units:
--   racks  = shelving units, side by side (A, B, C...)
--   bays   = modules along each unit (1, 2, 3...)
--   levels = shelves inside each module, counted from the floor (1 = lowest)
-- A piece can sit on one shelf of one module: the three shelf_* columns of items.
-- Many pieces can share a shelf.

-- ─────────────────────────────────────────────────────────────
-- The storeroom. One per user, so the user id is the key.
-- Keep the maximums in sync with WAREHOUSE_MAX in src/lib/warehouse.ts.
-- ─────────────────────────────────────────────────────────────
create table public.warehouses (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name       text not null default 'Almacén' check (char_length(name) between 1 and 60),
  racks      smallint not null check (racks between 1 and 12),
  bays       smallint not null check (bays between 1 and 12),
  levels     smallint not null check (levels between 1 and 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger warehouses_set_updated_at
before update on public.warehouses
for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.warehouses to authenticated, service_role;
alter table public.warehouses enable row level security;

create policy "almacén: ver el mío" on public.warehouses
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "almacén: crear el mío" on public.warehouses
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "almacén: editar el mío" on public.warehouses
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "almacén: borrar el mío" on public.warehouses
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ─────────────────────────────────────────────────────────────
-- Where each piece is: the three numbers go together (all set or all empty).
-- ─────────────────────────────────────────────────────────────
alter table public.items
  add column shelf_rack  smallint check (shelf_rack between 1 and 12),
  add column shelf_bay   smallint check (shelf_bay between 1 and 12),
  add column shelf_level smallint check (shelf_level between 1 and 8),
  add constraint items_shelf_all_or_none check (
    (shelf_rack is null and shelf_bay is null and shelf_level is null)
    or (shelf_rack is not null and shelf_bay is not null and shelf_level is not null)
  );

create index items_user_shelf_idx on public.items (user_id, shelf_rack, shelf_bay, shelf_level)
  where shelf_rack is not null;
