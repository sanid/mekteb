-- Homework templates and rubrics.
--
-- * `homework_templates`: reusable homework (title, instructions, lesson,
--   rubric) shared by the mosque's staff. Anyone on staff can use them; only
--   the author or an admin can change or delete one.
-- * `homework_assignments.rubric`: up to 8 named criteria. Every criterion is
--   scored on the same three levels (1 = needs work, 2 = good, 3 = excellent)
--   to keep scoring quick at the end of a lesson.
-- * `homework_rubric_scores`: one row per student and homework; `scores[i]`
--   is the level for `rubric[i]`. Teachers of the group (and admins) write;
--   the student and their parents read.

alter table public.homework_assignments
  add column if not exists rubric text[] not null default '{}'
    check (cardinality(rubric) <= 8);

create table public.homework_templates (
  id          uuid        primary key default gen_random_uuid(),
  mosque_id   uuid        not null references public.mosques(id) on delete cascade,
  title       text        not null check (char_length(title) between 1 and 200),
  body        text,
  lesson_id   uuid        references public.lessons(id) on delete set null,
  rubric      text[]      not null default '{}' check (cardinality(rubric) <= 8),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by  uuid        references auth.users(id) on delete set null
);

create index homework_templates_mosque_idx on public.homework_templates (mosque_id, title);

create trigger set_updated_at
before update on public.homework_templates
for each row execute function app.set_updated_at();

create table public.homework_rubric_scores (
  id                 uuid        primary key default gen_random_uuid(),
  mosque_id          uuid        not null references public.mosques(id) on delete cascade,
  homework_id        uuid        not null references public.homework_assignments(id) on delete cascade,
  student_profile_id uuid        not null references public.student_profiles(id) on delete cascade,
  scores             smallint[]  not null,
  comment            text        check (comment is null or char_length(comment) <= 500),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by         uuid        references auth.users(id) on delete set null,
  unique (homework_id, student_profile_id)
);

create index homework_rubric_scores_mosque_idx on public.homework_rubric_scores (mosque_id);
create index homework_rubric_scores_student_idx on public.homework_rubric_scores (student_profile_id);

create trigger set_updated_at
before update on public.homework_rubric_scores
for each row execute function app.set_updated_at();

-- Invariants: same mosque everywhere; one score (1–3) per rubric criterion.
create or replace function app.homework_template_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.lesson_id is not null and not exists (
    select 1 from public.lessons where id = new.lesson_id and mosque_id = new.mosque_id
  ) then
    raise exception 'homework_templates: lesson must belong to the same mosque';
  end if;
  return new;
end;
$$;

revoke all on function app.homework_template_guard() from public;

create trigger homework_templates_guard
before insert or update on public.homework_templates
for each row execute function app.homework_template_guard();

create or replace function app.rubric_score_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mosque uuid;
  v_rubric text[];
  v_student_mosque uuid;
begin
  select mosque_id, rubric into v_mosque, v_rubric from public.homework_assignments where id = new.homework_id;
  select mosque_id into v_student_mosque from public.student_profiles where id = new.student_profile_id;
  if v_mosque is distinct from new.mosque_id or v_student_mosque is distinct from new.mosque_id then
    raise exception 'homework_rubric_scores: homework and student must belong to the same mosque';
  end if;
  if cardinality(v_rubric) = 0 or cardinality(new.scores) <> cardinality(v_rubric) then
    raise exception 'homework_rubric_scores: one score per rubric criterion is required';
  end if;
  if exists (select 1 from unnest(new.scores) s where s not between 1 and 3) then
    raise exception 'homework_rubric_scores: scores must be between 1 and 3';
  end if;
  return new;
end;
$$;

revoke all on function app.rubric_score_guard() from public;

create trigger homework_rubric_scores_guard
before insert or update on public.homework_rubric_scores
for each row execute function app.rubric_score_guard();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.homework_templates enable row level security;
alter table public.homework_rubric_scores enable row level security;

create policy homework_templates_select
  on public.homework_templates for select
  to authenticated
  using (app.is_staff(mosque_id) or app.has_role(mosque_id, 'mosque_admin') or app.is_platform_owner());

create policy homework_templates_insert
  on public.homework_templates for insert
  to authenticated
  with check (
    (app.is_staff(mosque_id) or app.has_role(mosque_id, 'mosque_admin'))
    and created_by = auth.uid()
  );

create policy homework_templates_update
  on public.homework_templates for update
  to authenticated
  using (created_by = auth.uid() or app.has_role(mosque_id, 'mosque_admin'))
  with check (created_by = auth.uid() or app.has_role(mosque_id, 'mosque_admin'));

create policy homework_templates_delete
  on public.homework_templates for delete
  to authenticated
  using (created_by = auth.uid() or app.has_role(mosque_id, 'mosque_admin') or app.is_platform_owner());

create policy homework_rubric_scores_select
  on public.homework_rubric_scores for select
  to authenticated
  using (
    app.is_platform_owner()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.teacher_has_student(student_profile_id)
    or app.parent_has_student(student_profile_id)
    or exists (
      select 1 from public.student_profiles sp
      where sp.id = student_profile_id and sp.profile_id = auth.uid()
    )
  );

create policy homework_rubric_scores_write
  on public.homework_rubric_scores for all
  to authenticated
  using (
    app.has_role(mosque_id, 'mosque_admin')
    or exists (
      select 1 from public.homework_assignments h
      where h.id = homework_id and app.is_teacher_of_group(h.group_id)
    )
  )
  with check (
    app.has_role(mosque_id, 'mosque_admin')
    or exists (
      select 1 from public.homework_assignments h
      where h.id = homework_id and app.is_teacher_of_group(h.group_id)
    )
  );

grant select, insert, update, delete on public.homework_templates, public.homework_rubric_scores to authenticated;
grant all on public.homework_templates, public.homework_rubric_scores to service_role;
