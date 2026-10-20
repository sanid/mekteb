-- Substitute teachers.
--
-- A group's teacher (or an admin) hands the group to a colleague for a date
-- range. The substitution is an ordinary `teacher_group_links` row with
-- `substitute_from` / `substitute_until` set, so every existing access path
-- (RLS helpers, teacher pages, the API) treats the substitute as a teacher of
-- the group — but only inside the range:
--
-- * `is_active` of a substitution row is derived from the dates: set on
--   write by a trigger, and re-evaluated daily by
--   `public.refresh_substitutions()` (called from the app's cron).
-- * `app.is_teacher_of_group()` and `app.teacher_has_student()` also check
--   the dates directly, so RLS is exact even before the daily refresh runs.
-- * The substitute is notified (`group.substitute`).

alter table public.teacher_group_links
  add column if not exists substitute_from date,
  add column if not exists substitute_until date,
  add column if not exists handover_note text check (handover_note is null or char_length(handover_note) <= 1000),
  add column if not exists handed_over_by uuid references auth.users(id) on delete set null;

alter table public.teacher_group_links
  add constraint teacher_group_links_substitute_range
    check (
      (substitute_from is null and substitute_until is null)
      or (substitute_from is not null and substitute_until is not null
          and substitute_until >= substitute_from
          and substitute_until - substitute_from <= 180)
    );

-- Whether a link is in force today: regular links always, substitutions
-- only inside their range.
create or replace function app.link_in_force(p_from date, p_until date)
returns boolean
language sql
stable
as $$
  select p_until is null or current_date between p_from and p_until;
$$;

create or replace function app.is_teacher_of_group(target_group uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app
as $$
  select exists (
    select 1
    from public.teacher_group_links tgl
    join public.teacher_profiles tp on tp.id = tgl.teacher_profile_id
    where tgl.group_id = target_group
      and tgl.is_active
      and app.link_in_force(tgl.substitute_from, tgl.substitute_until)
      and tp.is_active
      and tp.profile_id = auth.uid()
  );
$$;

create or replace function app.teacher_has_student(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app
as $$
  select exists (
    select 1
    from public.group_enrollments ge
    join public.teacher_group_links tgl on tgl.group_id = ge.group_id and tgl.is_active
    join public.teacher_profiles tp on tp.id = tgl.teacher_profile_id
    where ge.student_profile_id = target_student
      and ge.is_active
      and app.link_in_force(tgl.substitute_from, tgl.substitute_until)
      and tp.is_active
      and tp.profile_id = auth.uid()
  );
$$;

-- is_active follows the range for substitution rows.
create or replace function app.substitution_set_active()
returns trigger
language plpgsql
as $$
begin
  if new.substitute_until is not null then
    new.is_active := current_date between new.substitute_from and new.substitute_until;
  end if;
  return new;
end;
$$;

create trigger teacher_group_links_substitution_active
before insert or update on public.teacher_group_links
for each row execute function app.substitution_set_active();

-- Daily refresh (the app's cron calls this with the service role).
create or replace function public.refresh_substitutions()
returns integer
language sql
security definer
set search_path = public
as $$
  with changed as (
    update public.teacher_group_links
       set is_active = current_date between substitute_from and substitute_until,
           updated_at = now()
     where substitute_until is not null
       and is_active is distinct from (current_date between substitute_from and substitute_until)
    returning 1
  )
  select count(*)::int from changed;
$$;

revoke all on function public.refresh_substitutions() from public, anon, authenticated;
grant execute on function public.refresh_substitutions() to service_role;

-- ---------------------------------------------------------------------------
-- Notification to the substitute
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'notification_type' and e.enumlabel = 'substitution'
  ) then
    alter type app.notification_type add value 'substitution';
  end if;
end $$;

create or replace function app.notify_substitution()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile    uuid;
  v_group_name text;
  v_by_name    text;
begin
  if new.substitute_until is null then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and old.substitute_from is not distinct from new.substitute_from
     and old.substitute_until is not distinct from new.substitute_until then
    return new;
  end if;

  select profile_id into v_profile from public.teacher_profiles where id = new.teacher_profile_id;
  select name into v_group_name from public.groups where id = new.group_id;
  select coalesce(display_name, full_name) into v_by_name from public.profiles where id = new.handed_over_by;

  if v_profile is null or not app.notification_enabled(new.mosque_id, v_profile, 'substitution') then
    return new;
  end if;

  insert into public.notification_queue (
    mosque_id, recipient_profile_id, channel, subject, body, status, is_read,
    template_key, template_params
  ) values (
    new.mosque_id, v_profile, 'email',
    'You are substituting in ' || coalesce(v_group_name, 'a group'),
    'You teach ' || coalesce(v_group_name, 'a group') || ' from ' || new.substitute_from::text
      || ' to ' || new.substitute_until::text || '.'
      || case when new.handover_note is not null and new.handover_note <> '' then ' Note: ' || new.handover_note else '' end,
    'sent', false,
    'group.substitute',
    jsonb_build_object(
      'group', v_group_name,
      'groupId', new.group_id,
      'from', new.substitute_from,
      'until', new.substitute_until,
      'by', v_by_name,
      'note', new.handover_note
    )
  );
  return new;
end;
$$;

revoke all on function app.notify_substitution() from public;
grant execute on function app.notify_substitution() to service_role;

create trigger trg_notify_substitution
after insert or update of substitute_from, substitute_until on public.teacher_group_links
for each row execute function app.notify_substitution();
