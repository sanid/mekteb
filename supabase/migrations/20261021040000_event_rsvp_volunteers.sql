-- Mosque events: RSVP and volunteer sign-ups.
--
-- Builds on `calendar_events` (role-based `visibility`) instead of adding a
-- second events table:
--
-- * `location`, `rsvp_enabled` and `announce` on the event. With `announce`,
--   everyone the event is visible to gets an `event.new` notification when
--   it is created.
-- * `event_rsvps`: one answer per person and event (yes / no / maybe plus a
--   guest count), only for events the person can see and that take RSVPs.
-- * `event_volunteer_slots` (admin-defined tasks with a capacity) and
--   `event_volunteer_signups`. Signing up is for adult members (parents,
--   teachers, admins), not students; capacity is enforced here. Who signed up
--   is visible to admins only; everyone else sees counts via
--   `public.event_volunteer_counts()`.

alter table public.calendar_events
  add column if not exists location text,
  add column if not exists rsvp_enabled boolean not null default false,
  add column if not exists announce boolean not null default false,
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid(),
  add column if not exists updated_by uuid references auth.users(id) on delete set null;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'rsvp_response') then
    create type app.rsvp_response as enum ('yes', 'no', 'maybe');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- RSVPs
-- ---------------------------------------------------------------------------

create table public.event_rsvps (
  id          uuid        primary key default gen_random_uuid(),
  mosque_id   uuid        not null references public.mosques(id) on delete cascade,
  event_id    uuid        not null references public.calendar_events(id) on delete cascade,
  profile_id  uuid        not null references auth.users(id) on delete cascade default auth.uid(),
  response    app.rsvp_response not null,
  guests      integer     not null default 0 check (guests between 0 and 20),
  note        text        check (note is null or char_length(note) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by  uuid        references auth.users(id) on delete set null,
  unique (event_id, profile_id)
);

create index event_rsvps_mosque_id_idx on public.event_rsvps (mosque_id);

create trigger set_updated_at
before update on public.event_rsvps
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Volunteer slots + sign-ups
-- ---------------------------------------------------------------------------

create table public.event_volunteer_slots (
  id          uuid        primary key default gen_random_uuid(),
  mosque_id   uuid        not null references public.mosques(id) on delete cascade,
  event_id    uuid        not null references public.calendar_events(id) on delete cascade,
  title       text        not null check (char_length(title) between 1 and 120),
  capacity    integer     not null default 1 check (capacity between 1 and 500),
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by  uuid        references auth.users(id) on delete set null
);

create index event_volunteer_slots_event_idx on public.event_volunteer_slots (event_id, sort_order);

create trigger set_updated_at
before update on public.event_volunteer_slots
for each row execute function app.set_updated_at();

create table public.event_volunteer_signups (
  id          uuid        primary key default gen_random_uuid(),
  mosque_id   uuid        not null references public.mosques(id) on delete cascade,
  slot_id     uuid        not null references public.event_volunteer_slots(id) on delete cascade,
  profile_id  uuid        not null references auth.users(id) on delete cascade default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by  uuid        references auth.users(id) on delete set null,
  unique (slot_id, profile_id)
);

create index event_volunteer_signups_mosque_id_idx on public.event_volunteer_signups (mosque_id);

-- ---------------------------------------------------------------------------
-- Invariants
-- ---------------------------------------------------------------------------

create or replace function app.check_event_child_mosque()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mosque uuid;
begin
  if tg_table_name = 'event_volunteer_signups' then
    select mosque_id into v_mosque from public.event_volunteer_slots where id = new.slot_id;
  else
    select mosque_id into v_mosque from public.calendar_events where id = new.event_id;
  end if;
  if v_mosque is distinct from new.mosque_id then
    raise exception '%: parent row must belong to the same mosque', tg_table_name;
  end if;
  return new;
end;
$$;

revoke all on function app.check_event_child_mosque() from public;

create trigger event_rsvps_mosque_check
before insert or update on public.event_rsvps
for each row execute function app.check_event_child_mosque();
create trigger event_volunteer_slots_mosque_check
before insert or update on public.event_volunteer_slots
for each row execute function app.check_event_child_mosque();
create trigger event_volunteer_signups_mosque_check
before insert or update on public.event_volunteer_signups
for each row execute function app.check_event_child_mosque();

-- RSVPs only for events that take them.
create or replace function app.check_rsvp_enabled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.calendar_events where id = new.event_id and rsvp_enabled) then
    raise exception 'rsvp_closed' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function app.check_rsvp_enabled() from public;

create trigger event_rsvps_enabled_check
before insert on public.event_rsvps
for each row execute function app.check_rsvp_enabled();

-- Slot capacity; the slot row lock serialises concurrent sign-ups.
create or replace function app.check_volunteer_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_capacity integer;
begin
  select capacity into v_capacity from public.event_volunteer_slots where id = new.slot_id for update;
  if (select count(*) from public.event_volunteer_signups where slot_id = new.slot_id) >= v_capacity then
    raise exception 'slot_full' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function app.check_volunteer_capacity() from public;

create trigger event_volunteer_signups_capacity_check
before insert on public.event_volunteer_signups
for each row execute function app.check_volunteer_capacity();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.event_rsvps enable row level security;
alter table public.event_volunteer_slots enable row level security;
alter table public.event_volunteer_signups enable row level security;

-- "Can see the event" is delegated to calendar_events' own select policy:
-- the subquery runs with the caller's RLS.

create policy event_rsvps_select
  on public.event_rsvps for select
  to authenticated
  using (
    profile_id = auth.uid()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.is_platform_owner()
  );

create policy event_rsvps_insert
  on public.event_rsvps for insert
  to authenticated
  with check (
    profile_id = auth.uid()
    and exists (select 1 from public.calendar_events e where e.id = event_id)
  );

create policy event_rsvps_update
  on public.event_rsvps for update
  to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

create policy event_rsvps_delete
  on public.event_rsvps for delete
  to authenticated
  using (
    profile_id = auth.uid()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.is_platform_owner()
  );

create policy event_volunteer_slots_select
  on public.event_volunteer_slots for select
  to authenticated
  using (exists (select 1 from public.calendar_events e where e.id = event_id));

create policy event_volunteer_slots_admin
  on public.event_volunteer_slots for all
  to authenticated
  using (app.has_role(mosque_id, 'mosque_admin') or app.is_platform_owner())
  with check (app.has_role(mosque_id, 'mosque_admin') or app.is_platform_owner());

create policy event_volunteer_signups_select
  on public.event_volunteer_signups for select
  to authenticated
  using (
    profile_id = auth.uid()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.is_platform_owner()
  );

create policy event_volunteer_signups_insert
  on public.event_volunteer_signups for insert
  to authenticated
  with check (
    profile_id = auth.uid()
    and app.is_member(mosque_id)
    and exists (select 1 from public.event_volunteer_slots s where s.id = slot_id)
  );

create policy event_volunteer_signups_delete
  on public.event_volunteer_signups for delete
  to authenticated
  using (
    profile_id = auth.uid()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.is_platform_owner()
  );

grant select, insert, update, delete on public.event_rsvps, public.event_volunteer_slots, public.event_volunteer_signups to authenticated;
grant all on public.event_rsvps, public.event_volunteer_slots, public.event_volunteer_signups to service_role;

-- Mirrors calendar_events_select for use inside security-definer code.
create or replace function app.can_see_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.calendar_events e
    where e.id = p_event_id
      and (
        app.is_platform_owner()
        or app.has_role(e.mosque_id, 'mosque_admin')
        or (app.is_member(e.mosque_id) and (
              e.visibility = 'all'
              or exists (
                select 1 from public.memberships m
                where m.user_id = auth.uid() and m.mosque_id = e.mosque_id and m.is_active
                  and position(m.role::text in e.visibility) > 0)))
        or (app.is_student(e.mosque_id) and (e.visibility = 'all' or position('student' in e.visibility) > 0))
      )
  );
$$;

-- Sign-up counts per slot of an event the caller can see.
create or replace function public.event_volunteer_counts(p_event_id uuid)
returns table (slot_id uuid, taken integer)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, count(v.id)::int
  from public.event_volunteer_slots s
  left join public.event_volunteer_signups v on v.slot_id = s.id
  where s.event_id = p_event_id
    and app.can_see_event(p_event_id)
  group by s.id;
$$;

revoke all on function app.can_see_event(uuid) from public;
grant execute on function app.can_see_event(uuid) to authenticated, service_role;
revoke all on function public.event_volunteer_counts(uuid) from public;
grant execute on function public.event_volunteer_counts(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Announcement fan-out
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'notification_type' and e.enumlabel = 'event'
  ) then
    alter type app.notification_type add value 'event';
  end if;
end $$;

create or replace function app.notify_event_announced()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recipient record;
begin
  if not new.announce then
    return new;
  end if;

  for v_recipient in
    select distinct m.user_id as profile_id
    from public.memberships m
    where m.mosque_id = new.mosque_id
      and m.is_active
      and (new.visibility = 'all' or position(m.role::text in new.visibility) > 0)
    union
    select sp.profile_id
    from public.student_profiles sp
    where sp.mosque_id = new.mosque_id
      and sp.profile_id is not null
      and (new.visibility = 'all' or position('student' in new.visibility) > 0)
  loop
    if v_recipient.profile_id = new.created_by then
      continue;
    end if;
    if not app.notification_enabled(new.mosque_id, v_recipient.profile_id, 'event') then
      continue;
    end if;

    insert into public.notification_queue (
      mosque_id, recipient_profile_id, channel, subject, body, status, is_read,
      template_key, template_params
    ) values (
      new.mosque_id, v_recipient.profile_id, 'email',
      'New event: ' || new.title,
      new.title || ' on ' || new.date::text || ' at ' || to_char(new.start_time, 'HH24:MI')
        || case when new.location is not null and new.location <> '' then ', ' || new.location else '' end
        || '.',
      'sent', false,
      'event.new',
      jsonb_build_object(
        'eventId', new.id,
        'title', new.title,
        'date', new.date,
        'startTime', to_char(new.start_time, 'HH24:MI'),
        'location', new.location,
        'rsvp', new.rsvp_enabled
      )
    );
  end loop;

  return new;
end;
$$;

revoke all on function app.notify_event_announced() from public;
grant execute on function app.notify_event_announced() to service_role;

create trigger trg_notify_event_announced
after insert on public.calendar_events
for each row execute function app.notify_event_announced();
