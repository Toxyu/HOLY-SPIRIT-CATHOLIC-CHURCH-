create table if not exists public.church_media_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 180),
  excerpt text not null default '' check (char_length(excerpt) <= 1200),
  body text not null default '' check (char_length(body) <= 30000),
  post_type text not null check (post_type in ('blog','gallery','video','story','activity')),
  group_slug text references public.church_groups(slug) on delete set null,
  category text not null default 'Community',
  media jsonb not null default '[]'::jsonb check (jsonb_typeof(media) = 'array'),
  event_starts_at timestamptz,
  event_ends_at timestamptz,
  published boolean not null default false,
  published_at timestamptz,
  expires_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint church_media_event_range check (event_ends_at is null or event_starts_at is null or event_ends_at > event_starts_at)
);
create index if not exists church_media_posts_public_idx on public.church_media_posts (published, published_at desc) where archived_at is null;
create index if not exists church_media_posts_group_idx on public.church_media_posts (group_slug, event_starts_at desc) where archived_at is null;
alter table public.church_media_posts enable row level security;
drop policy if exists church_media_public_read on public.church_media_posts;
create policy church_media_public_read on public.church_media_posts for select to anon, authenticated using (published = true and archived_at is null and (expires_at is null or expires_at > now()) and (published_at is null or published_at <= now()));
drop policy if exists church_media_admin_read on public.church_media_posts;
create policy church_media_admin_read on public.church_media_posts for select to authenticated using (private.is_church_admin());
drop policy if exists church_media_admin_insert on public.church_media_posts;
create policy church_media_admin_insert on public.church_media_posts for insert to authenticated with check (private.is_church_admin() and created_by = auth.uid());
drop policy if exists church_media_admin_update on public.church_media_posts;
create policy church_media_admin_update on public.church_media_posts for update to authenticated using (private.is_church_admin()) with check (private.is_church_admin());
drop policy if exists church_media_admin_delete on public.church_media_posts;
create policy church_media_admin_delete on public.church_media_posts for delete to authenticated using (private.is_church_admin());
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('church-media','church-media',true,104857600,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']) on conflict (id) do update set public=true,file_size_limit=104857600,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists church_media_admin_upload on storage.objects;
create policy church_media_admin_upload on storage.objects for insert to authenticated with check (bucket_id='church-media' and private.is_church_admin());
drop policy if exists church_media_admin_update_files on storage.objects;
create policy church_media_admin_update_files on storage.objects for update to authenticated using (bucket_id='church-media' and private.is_church_admin()) with check (bucket_id='church-media' and private.is_church_admin());
drop policy if exists church_media_admin_delete_files on storage.objects;
create policy church_media_admin_delete_files on storage.objects for delete to authenticated using (bucket_id='church-media' and private.is_church_admin());
create or replace function public.set_church_media_post_timestamps() returns trigger language plpgsql set search_path=public as $$ begin if tg_op='INSERT' then new.created_at:=coalesce(new.created_at,now()); new.updated_at:=now(); if new.published then new.published_at:=coalesce(new.published_at,now()); end if; else new.updated_at:=now(); if new.published and not old.published then new.published_at:=now(); end if; end if; return new; end $$;
revoke all on function public.set_church_media_post_timestamps() from public, anon, authenticated;
drop trigger if exists church_media_posts_timestamps on public.church_media_posts;
create trigger church_media_posts_timestamps before insert or update on public.church_media_posts for each row execute function public.set_church_media_post_timestamps();