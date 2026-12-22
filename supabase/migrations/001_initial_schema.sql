-- ==============================================================================
-- LingoPath Database Schema — Initial Migration
-- Compatible with Supabase (PostgreSQL 15+)
-- ==============================================================================

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. COURSES
-- ------------------------------------------------------------------------------
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  flag_emoji text not null,
  description text not null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 2. PROFILES (1:1 with auth.users)
-- ------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  avatar_url text,
  total_xp integer not null default 0 check (total_xp >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  hearts integer not null default 5 check (hearts >= 0 and hearts <= 5),
  last_active_date date,
  active_course_id uuid references public.courses(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_username on public.profiles (lower(username));
create index if not exists idx_profiles_total_xp on public.profiles (total_xp desc);

-- ------------------------------------------------------------------------------
-- 3. UNITS
-- ------------------------------------------------------------------------------
create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  order_index integer not null,
  title text not null,
  description text not null,
  unique (course_id, order_index)
);

create index if not exists idx_units_course_order on public.units (course_id, order_index);

-- ------------------------------------------------------------------------------
-- 4. LESSONS
-- ------------------------------------------------------------------------------
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  order_index integer not null,
  title text not null,
  xp_reward integer not null default 20 check (xp_reward > 0),
  unique (unit_id, order_index)
);

create index if not exists idx_lessons_unit_order on public.lessons (unit_id, order_index);

-- ------------------------------------------------------------------------------
-- 5. EXERCISES
-- ------------------------------------------------------------------------------
create type public.exercise_type as enum (
  'multiple_choice',
  'word_bank',
  'fill_in_the_blank'
);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  order_index integer not null default 1,
  type public.exercise_type not null,
  prompt text not null,
  correct_answer text not null,
  options_json jsonb not null default '[]'::jsonb,
  translation_hint text,
  audio_text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_exercises_lesson_order on public.exercises (lesson_id, order_index);

-- ------------------------------------------------------------------------------
-- 6. USER PROGRESS
-- ------------------------------------------------------------------------------
create table if not exists public.user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  score_percent integer not null check (score_percent >= 0 and score_percent <= 100),
  unique (user_id, lesson_id)
);

create index if not exists idx_user_progress_user on public.user_progress (user_id);
create index if not exists idx_user_progress_lesson on public.user_progress (lesson_id);

-- ------------------------------------------------------------------------------
-- 7. FRIENDSHIPS
-- ------------------------------------------------------------------------------
create type public.friendship_status as enum ('pending', 'accepted', 'declined');

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);

create index if not exists idx_friendships_requester on public.friendships (requester_id);
create index if not exists idx_friendships_addressee on public.friendships (addressee_id);

-- ------------------------------------------------------------------------------
-- 8. DAILY QUESTS & USER QUEST PROGRESS
-- ------------------------------------------------------------------------------
create table if not exists public.daily_quests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  metric text not null check (metric in ('xp', 'lessons', 'perfect_lessons')),
  target_value integer not null check (target_value > 0),
  xp_bonus integer not null default 20 check (xp_bonus > 0)
);

create table if not exists public.user_quest_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quest_id uuid not null references public.daily_quests(id) on delete cascade,
  quest_date date not null default current_date,
  current_value integer not null default 0 check (current_value >= 0),
  completed boolean not null default false,
  claimed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, quest_id, quest_date)
);

create index if not exists idx_user_quest_progress_lookup
  on public.user_quest_progress (user_id, quest_date);

-- ------------------------------------------------------------------------------
-- 9. WEEKLY XP LOGS (Leaderboard + Offline Sync Idempotency)
-- ------------------------------------------------------------------------------
create table if not exists public.weekly_xp_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  xp_earned integer not null check (xp_earned > 0),
  source text not null default 'lesson',
  client_event_id text unique,
  week_start date not null default date_trunc('week', now())::date,
  created_at timestamptz not null default now()
);

create index if not exists idx_weekly_xp_week_user
  on public.weekly_xp_logs (week_start, user_id);

-- ------------------------------------------------------------------------------
-- 10. UPDATED_AT TRIGGER
-- ------------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 11. AUTOMATIC PROFILE CREATION ON GOOGLE OAUTH SIGN-IN
-- ------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_name text;
  clean_name text;
  final_username text;
  default_course uuid;
begin
  -- Derive a readable, unique username from Google profile metadata or email
  base_name := coalesce(
    new.raw_user_meta_data ->> 'preferred_username',
    new.raw_user_meta_data ->> 'full_name',
    split_part(coalesce(new.email, 'learner'), '@', 1)
  );
  clean_name := lower(regexp_replace(base_name, '[^a-zA-Z0-9_]+', '', 'g'));
  if length(clean_name) < 3 then
    clean_name := 'learner';
  end if;
  final_username := left(clean_name, 18) || '_' || substr(replace(new.id::text, '-', ''), 1, 5);

  select id into default_course
  from public.courses
  where code = 'es'
  limit 1;

  insert into public.profiles (
    id,
    username,
    avatar_url,
    total_xp,
    current_streak,
    longest_streak,
    hearts,
    last_active_date,
    active_course_id
  ) values (
    new.id,
    final_username,
    new.raw_user_meta_data ->> 'avatar_url',
    0,
    0,
    0,
    5,
    current_date,
    default_course
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 12. HELPER VIEW: WEEKLY LEADERBOARD
-- ------------------------------------------------------------------------------
create or replace view public.weekly_leaderboard as
select
  p.id as user_id,
  p.username,
  p.avatar_url,
  p.current_streak,
  p.total_xp,
  coalesce(sum(w.xp_earned) filter (
    where w.week_start = date_trunc('week', now())::date
  ), 0)::integer as weekly_xp
from public.profiles p
left join public.weekly_xp_logs w on w.user_id = p.id
group by p.id, p.username, p.avatar_url, p.current_streak, p.total_xp
order by weekly_xp desc, p.total_xp desc;

-- ------------------------------------------------------------------------------
-- 13. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
alter table public.courses enable row level security;
alter table public.units enable row level security;
alter table public.lessons enable row level security;
alter table public.exercises enable row level security;
alter table public.daily_quests enable row level security;
alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;
alter table public.friendships enable row level security;
alter table public.user_quest_progress enable row level security;
alter table public.weekly_xp_logs enable row level security;

-- Public read-only curriculum & daily quest definitions
create policy "Courses are readable by everyone"
  on public.courses for select using (true);

create policy "Units are readable by everyone"
  on public.units for select using (true);

create policy "Lessons are readable by everyone"
  on public.lessons for select using (true);

create policy "Exercises are readable by everyone"
  on public.exercises for select using (true);

create policy "Daily quests are readable by everyone"
  on public.daily_quests for select using (true);

-- Profiles: authenticated users can read profiles (for leaderboards & friend search)
-- and update/insert only their own row
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- User progress: private to owner
create policy "Users can view their own progress"
  on public.user_progress for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own progress"
  on public.user_progress for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own progress"
  on public.user_progress for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Friendships: participants can view, requester can insert, addressee can update/accept
create policy "Users can view their friendships"
  on public.friendships for select
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

create policy "Users can send friend requests"
  on public.friendships for insert
  to authenticated
  with check (auth.uid() = requester_id);

create policy "Participants can update friend requests"
  on public.friendships for update
  to authenticated
  using (auth.uid() = addressee_id or auth.uid() = requester_id)
  with check (auth.uid() = addressee_id or auth.uid() = requester_id);

create policy "Participants can delete friendships"
  on public.friendships for delete
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- Daily quest progress: private to owner
create policy "Users can view their own quest progress"
  on public.user_quest_progress for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own quest progress"
  on public.user_quest_progress for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own quest progress"
  on public.user_quest_progress for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Weekly XP logs: readable by authenticated users for leaderboard, insertable only by owner
create policy "Weekly XP logs are readable by authenticated users"
  on public.weekly_xp_logs for select
  to authenticated
  using (true);

create policy "Users can insert their own XP logs"
  on public.weekly_xp_logs for insert
  to authenticated
  with check (auth.uid() = user_id);
