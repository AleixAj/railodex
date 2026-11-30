-- Railodex: loans, documents, a read-only share link, email reminder settings
-- and deleting your own account.

-- ─────────────────────────────────────────────────────────────
-- Loans: who has the piece and when it should come back.
-- Old loans stay as history; only one can be open per piece.
-- ─────────────────────────────────────────────────────────────
create table public.item_loans (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references public.items (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  borrower    text not null check (char_length(borrower) between 1 and 120),
  contact     text check (contact is null or char_length(contact) <= 200),
  lent_on     date not null default current_date,
  due_on      date check (due_on is null or due_on >= lent_on),
  returned_on date check (returned_on is null or returned_on >= lent_on),
  notes       text check (notes is null or char_length(notes) <= 1000),
  created_at  timestamptz not null default now()
);
create unique index item_loans_one_open_idx on public.item_loans (item_id) where returned_on is null;
create index item_loans_item_idx on public.item_loans (item_id, lent_on desc);
create index item_loans_user_idx on public.item_loans (user_id);

-- ─────────────────────────────────────────────────────────────
-- Documents: instructions, invoices, certificates...
-- Files live in the private bucket `item-docs`: <user_id>/<item_id>/<uuid>.<ext>
-- ─────────────────────────────────────────────────────────────
create table public.item_documents (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.items (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path       text not null,
  name       text not null check (char_length(name) between 1 and 200),
  mime       text not null,
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now()
);
create index item_documents_item_idx on public.item_documents (item_id, created_at);
create index item_documents_user_idx on public.item_documents (user_id);

create function public.enforce_document_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('docs:' || new.item_id::text));
  if (select count(*) from public.item_documents where item_id = new.item_id) >= 10 then
    raise exception 'Máximo 10 documentos por pieza' using errcode = 'P0001', hint = 'document_limit';
  end if;
  return new;
end;
$$;

create trigger item_documents_enforce_limit
before insert on public.item_documents
for each row execute function public.enforce_document_limit();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-docs', 'item-docs', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "item-docs: ver los míos" on storage.objects
  for select to authenticated
  using (bucket_id = 'item-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "item-docs: subir los míos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'item-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "item-docs: borrar los míos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'item-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ─────────────────────────────────────────────────────────────
-- Share link: one per user. Deleting the row turns the link off.
-- ─────────────────────────────────────────────────────────────
create table public.shares (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token       text not null unique check (char_length(token) between 20 and 64),
  show_values boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Per-user settings (for now, only the email reminders)
-- ─────────────────────────────────────────────────────────────
create table public.user_settings (
  user_id          uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  email_reminders  boolean not null default false,
  last_reminder_on date,
  updated_at       timestamptz not null default now()
);

create trigger user_settings_set_updated_at
before update on public.user_settings
for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Grants and RLS: your own rows only
-- ─────────────────────────────────────────────────────────────
grant select, insert, update, delete on public.item_loans     to authenticated, service_role;
grant select, insert, update, delete on public.item_documents to authenticated, service_role;
grant select, insert, update, delete on public.shares         to authenticated, service_role;
grant select, insert, update, delete on public.user_settings  to authenticated, service_role;

alter table public.item_loans     enable row level security;
alter table public.item_documents enable row level security;
alter table public.shares         enable row level security;
alter table public.user_settings  enable row level security;

create policy "préstamos: ver los míos" on public.item_loans
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "préstamos: crear los míos" on public.item_loans
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );
create policy "préstamos: editar los míos" on public.item_loans
  for update to authenticated using ((select auth.uid()) = user_id) with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );
create policy "préstamos: borrar los míos" on public.item_loans
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "documentos: ver los míos" on public.item_documents
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "documentos: crear los míos" on public.item_documents
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );
create policy "documentos: borrar los míos" on public.item_documents
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "compartir: ver el mío" on public.shares
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "compartir: crear el mío" on public.shares
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "compartir: editar el mío" on public.shares
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "compartir: borrar el mío" on public.shares
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "ajustes: ver los míos" on public.user_settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "ajustes: crear los míos" on public.user_settings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "ajustes: editar los míos" on public.user_settings
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ─────────────────────────────────────────────────────────────
-- The shared collection, for whoever has the link (no login).
-- Leaves out where pieces are kept, notes, purchase details and sold pieces;
-- prices only if the owner chose to show them.
-- ─────────────────────────────────────────────────────────────
create function public.shared_collection(p_token text)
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
      where i.user_id = s.user_id and i.status <> 'vendida'
    ), '[]'::jsonb)
  )
  from public.shares s
  where s.token = p_token;
$$;

revoke execute on function public.shared_collection(text) from public;
grant execute on function public.shared_collection(text) to anon, authenticated;

-- Photos of someone with an active link can be read without logging in. The paths
-- are random uuids that only the shared page hands out, and turning the link off
-- closes this again.
create function public.has_share(p_user text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.shares s where s.user_id::text = p_user);
$$;

revoke execute on function public.has_share(text) from public;
grant execute on function public.has_share(text) to anon, authenticated;

create policy "item-photos: ver las compartidas" on storage.objects
  for select to anon
  using (bucket_id = 'item-photos' and public.has_share((storage.foldername(name))[1]));

-- ─────────────────────────────────────────────────────────────
-- Delete your own account. Everything with user_id goes with it
-- (on delete cascade). The app removes the stored files first,
-- because Supabase doesn't allow deleting them from SQL.
-- ─────────────────────────────────────────────────────────────
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Hay que haber iniciado sesión';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
