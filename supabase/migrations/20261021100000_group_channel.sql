-- Read-only group channel.
--
-- Students have no messaging. This gives each group a one-way channel:
-- teachers of the group (and admins) post; enrolled students and their
-- parents read. Nobody but staff can write — there are no replies, so a
-- student can never message anyone through it.
--
-- `group_channel_reads` remembers when each reader last opened a group's
-- channel, for unread counts.

create table public.group_channel_posts (
  id          uuid        primary key default gen_random_uuid(),
  mosque_id   uuid        not null references public.mosques(id) on delete cascade,
  group_id    uuid        not null references public.groups(id) on delete cascade,
  author_id   uuid        not null references auth.users(id) on delete cascade default auth.uid(),
  -- Snapshot of the author's name: readers (students) cannot read staff
  -- profiles under RLS, and the name should not change under old posts.
  author_name text,
  body        text        not null check (char_length(body) between 1 and 4000),
  link_url    text        check (link_url is null or (link_url ~* '^https?://' and char_length(link_url) <= 2000)),
  edited_at   timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by  uuid        references auth.users(id) on delete set null
);

create index group_channel_posts_group_idx on public.group_channel_posts (group_id, created_at desc);
create index group_channel_posts_mosque_idx on public.group_channel_posts (mosque_id);

create trigger set_updated_at
before update on public.group_channel_posts
for each row execute function app.set_updated_at();

create or replace function app.group_channel_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select mosque_id from public.groups where id = new.group_id) is distinct from new.mosque_id then
    raise exception 'group_channel_posts: group must belong to the same mosque';
  end if;
  if tg_op = 'INSERT' then
    select coalesce(display_name, full_name) into new.author_name from public.profiles where id = new.author_id;
  else
    new.author_id := old.author_id;
    new.author_name := old.author_name;
    new.group_id := old.group_id;
    if new.body is distinct from old.body or new.link_url is distinct from old.link_url then
      new.edited_at := now();
    end if;
  end if;
  return new;
end;
$$;

revoke all on function app.group_channel_guard() from public;

create trigger group_channel_posts_guard
before insert or update on public.group_channel_posts
for each row execute function app.group_channel_guard();

-- Caller is an active student enrolled in the group.
create or replace function app.student_in_group(target_group uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_enrollments ge
    join public.student_profiles sp on sp.id = ge.student_profile_id
    where ge.group_id = target_group
      and ge.is_active
      and sp.is_active
      and sp.profile_id = auth.uid()
  );
$$;

revoke all on function app.student_in_group(uuid) from public;
grant execute on function app.student_in_group(uuid) to authenticated;

alter table public.group_channel_posts enable row level security;

create policy group_channel_posts_select
  on public.group_channel_posts for select
  to authenticated
  using (
    app.is_platform_owner()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.is_teacher_of_group(group_id)
    or app.parent_has_group(group_id)
    or app.student_in_group(group_id)
  );

create policy group_channel_posts_insert
  on public.group_channel_posts for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and (app.is_teacher_of_group(group_id) or app.has_role(mosque_id, 'mosque_admin'))
  );

create policy group_channel_posts_update
  on public.group_channel_posts for update
  to authenticated
  using (
    (author_id = auth.uid() and app.is_teacher_of_group(group_id))
    or app.has_role(mosque_id, 'mosque_admin')
  )
  with check (
    (author_id = auth.uid() and app.is_teacher_of_group(group_id))
    or app.has_role(mosque_id, 'mosque_admin')
  );

create policy group_channel_posts_delete
  on public.group_channel_posts for delete
  to authenticated
  using (
    (author_id = auth.uid() and app.is_teacher_of_group(group_id))
    or app.has_role(mosque_id, 'mosque_admin')
    or app.is_platform_owner()
  );

create table public.group_channel_reads (
  profile_id    uuid        not null references auth.users(id) on delete cascade,
  group_id      uuid        not null references public.groups(id) on delete cascade,
  mosque_id     uuid        not null references public.mosques(id) on delete cascade,
  last_read_at  timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (profile_id, group_id)
);

create trigger set_updated_at
before update on public.group_channel_reads
for each row execute function app.set_updated_at();

alter table public.group_channel_reads enable row level security;

create policy group_channel_reads_own
  on public.group_channel_reads for all
  to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

grant select, insert, update, delete on public.group_channel_posts, public.group_channel_reads to authenticated;
grant all on public.group_channel_posts, public.group_channel_reads to service_role;

-- Notification to the group's students and parents --------------------------

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'notification_type' and e.enumlabel = 'group_post'
  ) then
    alter type app.notification_type add value 'group_post';
  end if;
end $$;

create or replace function app.notify_group_post()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group_name  text;
  v_author_name text;
  v_excerpt     text := left(new.body, 140);
  v_recipient   record;
begin
  select name into v_group_name from public.groups where id = new.group_id;
  select coalesce(display_name, full_name) into v_author_name from public.profiles where id = new.author_id;

  for v_recipient in
    select sp.profile_id
    from public.group_enrollments ge
    join public.student_profiles sp on sp.id = ge.student_profile_id
    where ge.group_id = new.group_id and ge.is_active and sp.profile_id is not null
    union
    select pp.profile_id
    from public.group_enrollments ge
    join public.parent_student_links psl on psl.student_profile_id = ge.student_profile_id and psl.mosque_id = new.mosque_id
    join public.parent_profiles pp on pp.id = psl.parent_profile_id
    where ge.group_id = new.group_id and ge.is_active
  loop
    if not app.notification_enabled(new.mosque_id, v_recipient.profile_id, 'group_post') then
      continue;
    end if;
    insert into public.notification_queue (
      mosque_id, recipient_profile_id, channel, subject, body, status, is_read,
      template_key, template_params
    ) values (
      new.mosque_id, v_recipient.profile_id, 'email',
      'New post in ' || coalesce(v_group_name, 'your group'),
      coalesce(v_author_name, 'Your teacher') || ': ' || v_excerpt,
      'sent', false,
      'group.post',
      jsonb_build_object('group', v_group_name, 'groupId', new.group_id, 'author', v_author_name, 'excerpt', v_excerpt)
    );
  end loop;
  return new;
end;
$$;

revoke all on function app.notify_group_post() from public;
grant execute on function app.notify_group_post() to service_role;

create trigger trg_notify_group_post
after insert on public.group_channel_posts
for each row execute function app.notify_group_post();
