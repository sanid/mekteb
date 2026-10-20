-- Group capacity and waitlist.
--
-- * `groups.capacity` (null = unlimited) caps active enrolments. The cap is
--   enforced here, not just in the UI, so every path (roster, bulk enrol, CSV
--   import, teacher-created students) respects it. Over-capacity inserts fail
--   with the message `group_full`, which the app maps to a translated error.
-- * An enrollment request can be put on a group's waitlist
--   (`enrollment_requests.waitlist_group_id`). The queue is first come, first
--   served by `created_at`.

alter table public.groups
  add column if not exists capacity integer check (capacity is null or capacity > 0);

alter table public.enrollment_requests
  add column if not exists waitlist_group_id uuid references public.groups(id) on delete set null;

create index if not exists enrollment_requests_waitlist_idx
  on public.enrollment_requests (waitlist_group_id, created_at)
  where waitlist_group_id is not null and status = 'pending';

-- Invariant: the waitlisted group belongs to the request's mosque.
create or replace function app.check_enrollment_request_group()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.waitlist_group_id is not null and not exists (
    select 1 from public.groups g where g.id = new.waitlist_group_id and g.mosque_id = new.mosque_id
  ) then
    raise exception 'enrollment_requests: waitlist group must belong to the same mosque';
  end if;
  return new;
end;
$$;

revoke all on function app.check_enrollment_request_group() from public;

create trigger enrollment_requests_group_check
before insert or update of waitlist_group_id on public.enrollment_requests
for each row execute function app.check_enrollment_request_group();

-- Capacity guard. Locks the group row so two concurrent enrolments cannot
-- both take the last seat.
create or replace function app.check_group_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_capacity integer;
  v_active   integer;
begin
  if not new.is_active then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.is_active and old.group_id = new.group_id then
    return new;
  end if;

  select capacity into v_capacity from public.groups where id = new.group_id for update;
  if v_capacity is null then
    return new;
  end if;

  select count(*) into v_active
  from public.group_enrollments
  where group_id = new.group_id and is_active and id <> new.id;

  if v_active >= v_capacity then
    raise exception 'group_full' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function app.check_group_capacity() from public;

create trigger group_enrollments_capacity_check
before insert or update of is_active, group_id on public.group_enrollments
for each row execute function app.check_group_capacity();
