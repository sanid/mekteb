-- Hifz motivation: daily practice log and spaced revision of saved ayahs.
--
-- * `quran_practice_log`: at most one row per student and day. Written when
--   the student saves an ayah, when a teacher raises their memorised pages,
--   or when the student taps "I practised today". Streaks and badges are
--   computed from it in the app; there is no public leaderboard.
-- * `quran_saved_ayahs.review_count` / `next_review_on`: a simple spaced
--   repetition schedule (1, 3, 7, 14, 30, 60 days) for the "revise today"
--   list. New bookmarks are due the next day.

create table public.quran_practice_log (
  id                 uuid        primary key default gen_random_uuid(),
  mosque_id          uuid        not null references public.mosques(id) on delete cascade,
  student_profile_id uuid        not null references public.student_profiles(id) on delete cascade,
  practiced_on       date        not null default current_date,
  source             text        not null default 'manual' check (source in ('manual', 'saved_ayah', 'hifz', 'review')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by         uuid        references auth.users(id) on delete set null,
  unique (student_profile_id, practiced_on)
);

create index quran_practice_log_mosque_idx on public.quran_practice_log (mosque_id);

create trigger set_updated_at
before update on public.quran_practice_log
for each row execute function app.set_updated_at();

create or replace function app.check_practice_log_mosque()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select mosque_id from public.student_profiles where id = new.student_profile_id) is distinct from new.mosque_id then
    raise exception 'quran_practice_log: student must belong to the same mosque';
  end if;
  if new.practiced_on > current_date or new.practiced_on < current_date - 1 then
    raise exception 'quran_practice_log: practice can only be logged for today or yesterday';
  end if;
  return new;
end;
$$;

revoke all on function app.check_practice_log_mosque() from public;

create trigger quran_practice_log_guard
before insert on public.quran_practice_log
for each row execute function app.check_practice_log_mosque();

alter table public.quran_practice_log enable row level security;

create policy quran_practice_log_select
  on public.quran_practice_log for select
  to authenticated
  using (
    app.is_platform_owner()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.teacher_has_student(student_profile_id)
    or app.parent_has_student(student_profile_id)
    or exists (select 1 from public.student_profiles sp where sp.id = student_profile_id and sp.profile_id = auth.uid())
  );

-- Students log their own practice; the automatic paths run as security
-- definer triggers below.
create policy quran_practice_log_insert_self
  on public.quran_practice_log for insert
  to authenticated
  with check (
    exists (select 1 from public.student_profiles sp where sp.id = student_profile_id and sp.profile_id = auth.uid())
  );

grant select, insert on public.quran_practice_log to authenticated;
grant all on public.quran_practice_log to service_role;

-- Automatic logging --------------------------------------------------------

create or replace function app.log_practice(p_student uuid, p_source text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.quran_practice_log (mosque_id, student_profile_id, source)
  select sp.mosque_id, sp.id, p_source
  from public.student_profiles sp
  where sp.id = p_student
  on conflict (student_profile_id, practiced_on) do nothing;
$$;

revoke all on function app.log_practice(uuid, text) from public;

create or replace function app.practice_from_saved_ayah()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student uuid;
begin
  for v_student in select id from public.student_profiles where profile_id = new.user_id and is_active loop
    perform app.log_practice(v_student, 'saved_ayah');
  end loop;
  return new;
end;
$$;

revoke all on function app.practice_from_saved_ayah() from public;

create trigger trg_practice_from_saved_ayah
after insert on public.quran_saved_ayahs
for each row execute function app.practice_from_saved_ayah();

create or replace function app.practice_from_hifz()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.pages_memorized > old.pages_memorized then
    perform app.log_practice(new.student_profile_id, 'hifz');
  end if;
  return new;
end;
$$;

revoke all on function app.practice_from_hifz() from public;

create trigger trg_practice_from_hifz
after insert or update of pages_memorized on public.hifz_progress
for each row execute function app.practice_from_hifz();

-- Spaced revision of saved ayahs -------------------------------------------

alter table public.quran_saved_ayahs
  add column if not exists review_count integer not null default 0 check (review_count >= 0),
  add column if not exists next_review_on date not null default (current_date + 1);
