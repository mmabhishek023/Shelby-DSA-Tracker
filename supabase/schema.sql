-- Shelby DSA — Single-User Supabase PostgreSQL Schema (Flexible 3-Level Hierarchy, No Auth, RLS Disabled)
-- Run this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

create extension if not exists "pgcrypto";

-- 1. Settings (single row id = 1)
create table if not exists public.settings (
  id int primary key default 1,
  leetcode_username text,
  updated_at timestamptz not null default now()
);

insert into public.settings (id, leetcode_username)
values (1, null)
on conflict (id) do nothing;

-- 2. Topics (Level 1)
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

-- 3. Patterns (Level 2)
create table if not exists public.patterns (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references public.topics(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

alter table if exists public.patterns alter column topic_id drop not null;

-- 4. Sub-Patterns (Level 3)
create table if not exists public.sub_patterns (
  id uuid primary key default gen_random_uuid(),
  pattern_id uuid not null references public.patterns(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

-- 5. Questions (attachable at Topic, Pattern, OR Sub-Pattern level)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references public.topics(id) on delete cascade,
  pattern_id uuid references public.patterns(id) on delete cascade,
  sub_pattern_id uuid references public.sub_patterns(id) on delete cascade,
  leetcode_no int not null,
  title text not null,
  title_slug text not null,
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  leetcode_url text generated always as ('https://leetcode.com/problems/' || title_slug || '/') stored,
  comfort_level text not null default 'medium' check (comfort_level in ('hard', 'medium', 'easy', 'mastered')),
  next_revision_date date,
  revision_count int not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- Ensure existing questions table supports nullable topic_id / pattern_id / sub_pattern_id
alter table if exists public.questions add column if not exists topic_id uuid references public.topics(id) on delete cascade;
alter table if exists public.questions add column if not exists pattern_id uuid references public.patterns(id) on delete cascade;
alter table if exists public.questions alter column sub_pattern_id drop not null;

-- 6. Sunday Contests
create table if not exists public.sunday_contests (
  id uuid primary key default gen_random_uuid(),
  contest_date date not null default current_date,
  question_ids uuid[] not null,
  completed_ids uuid[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'completed')),
  created_at timestamptz not null default now()
);

alter table if exists public.sunday_contests add column if not exists completed_ids uuid[] not null default '{}';
alter table if exists public.sunday_contests add column if not exists status text not null default 'active';

-- Helpful indexes
create index if not exists idx_patterns_topic on public.patterns(topic_id);
create index if not exists idx_sub_patterns_pattern on public.sub_patterns(pattern_id);
create index if not exists idx_questions_topic on public.questions(topic_id);
create index if not exists idx_questions_pattern on public.questions(pattern_id);
create index if not exists idx_questions_sub_pattern on public.questions(sub_pattern_id);
create index if not exists idx_questions_revision_date on public.questions(next_revision_date);
create index if not exists idx_sunday_contests_date on public.sunday_contests(contest_date desc);

-- Explicitly disable RLS for personal single-user mode
alter table public.settings disable row level security;
alter table public.topics disable row level security;
alter table public.patterns disable row level security;
alter table public.sub_patterns disable row level security;
alter table public.questions disable row level security;
alter table public.sunday_contests disable row level security;
