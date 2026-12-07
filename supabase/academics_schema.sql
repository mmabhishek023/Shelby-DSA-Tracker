-- Shelby Academics Hub — Supabase Schema & Private Storage Bucket Policies
-- Run in Supabase SQL Editor if these tables/bucket are not created yet.

create extension if not exists "pgcrypto";

create table if not exists public.academic_subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code_or_semester text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.academic_resources (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.academic_subjects(id) on delete cascade,
  category text not null check (category in ('notes', 'pyq')),
  resource_type text not null check (resource_type in ('pdf', 'photo', 'note')),
  title text not null,
  content text not null default '',
  year text,
  file_path text,
  file_name text,
  mime_type text,
  created_at timestamptz not null default now()
);

create index if not exists idx_academic_resources_subject on public.academic_resources(subject_id);

-- Lock down with Owner-only RLS
alter table public.academic_subjects enable row level security;
alter table public.academic_resources enable row level security;

revoke all on table public.academic_subjects from anon;
revoke all on table public.academic_resources from anon;

grant all on table public.academic_subjects to authenticated;
grant all on table public.academic_resources to authenticated;

drop policy if exists "Owner full access" on public.academic_subjects;
create policy "Owner full access" on public.academic_subjects
  for all to authenticated using (true) with check (true);

drop policy if exists "Owner full access" on public.academic_resources;
create policy "Owner full access" on public.academic_resources
  for all to authenticated using (true) with check (true);

-- Private Storage bucket: academic-files
insert into storage.buckets (id, name, public)
values ('academic-files', 'academic-files', false)
on conflict (id) do nothing;

drop policy if exists "Owner academic storage access" on storage.objects;
create policy "Owner academic storage access" on storage.objects
  for all to authenticated
  using (bucket_id = 'academic-files')
  with check (bucket_id = 'academic-files');
