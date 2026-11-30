-- Fixes from the November 2026 app review.
--
-- 1. Users could clear their own forced password rotation.
--    `profiles_self_update` lets a user update their own row, and the table
--    grant covered every column — so a user still on an admin-issued
--    temporary password could PATCH `must_rotate_password = false` straight
--    through PostgREST and keep a password the admin knows. The flag is
--    only ever cleared by the service role after a real password change
--    (change-password action, /api/v1/auth/change-password,
--    /api/v1/auth/reset-password), so authenticated users get UPDATE on the
--    editable profile columns only.
--
-- 2. `profiles.locale`: the language a user reads, so email (which has no
--    request and no device token to ask) can be written in it. Set by the
--    web language switcher and PATCH /api/v1/account/profile.
--
-- 3. Assistants could not see parents or other staff as message contacts:
--    `messaging_contacts` only checked `role = 'teacher'`, although
--    assistants hold the same staff permissions (20260817000003).

-- ── 2. profiles.locale ──────────────────────────────────────────────────────

alter table public.profiles
  add column if not exists locale text
  constraint profiles_locale_check check (locale in ('de', 'en', 'bs', 'tr'));

comment on column public.profiles.locale is
  'Language the user reads (de/en/bs/tr); null = unknown. Used for email.';

-- ── 1. Column-level UPDATE on profiles ──────────────────────────────────────

revoke update on public.profiles from anon, authenticated;
grant update (full_name, display_name, phone, avatar_url, locale, updated_at)
  on public.profiles to authenticated;

-- ── 3. Assistants in messaging contacts ─────────────────────────────────────

create or replace function app.messaging_contacts(p_mosque_id uuid)
returns table (profile_id uuid, role text, name text)
language plpgsql
security definer
set search_path = public, app
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_is_teacher boolean;
  v_is_parent boolean;
  v_teacher_profile_id uuid;
  v_parent_profile_id uuid;
begin
  if v_uid is null then
    return;
  end if;

  -- Caller must be a member of this mosque.
  if not exists (
    select 1 from public.memberships m
    where m.user_id = v_uid
      and m.mosque_id = p_mosque_id
      and m.is_active
  ) then
    return;
  end if;

  -- Assistants count as teachers here, as everywhere else.
  select bool_or(m.role = 'mosque_admin'),
         bool_or(m.role in ('teacher', 'assistant')),
         bool_or(m.role = 'parent')
    into v_is_admin, v_is_teacher, v_is_parent
  from public.memberships m
  where m.user_id = v_uid
    and m.mosque_id = p_mosque_id
    and m.is_active;

  -- Admins see everyone in their mosque. Assistants are listed as teachers:
  -- the client knows the three contact roles, not the membership enum.
  if v_is_admin then
    return query
    select p.id as profile_id,
           case when m.role = 'assistant' then 'teacher' else m.role::text end as role,
           coalesce(p.display_name, p.full_name, '') as name
    from public.memberships m
    join public.profiles p on p.id = m.user_id
    where m.mosque_id = p_mosque_id
      and m.is_active
      and m.user_id <> v_uid
      and m.role in ('mosque_admin', 'teacher', 'assistant', 'parent');
    return;
  end if;

  -- Everyone else: admins are always included.
  return query
  select p.id as profile_id,
         'mosque_admin'::text as role,
         coalesce(p.display_name, p.full_name, '') as name
  from public.memberships m
  join public.profiles p on p.id = m.user_id
  where m.mosque_id = p_mosque_id
    and m.is_active
    and m.role = 'mosque_admin'
    and m.user_id <> v_uid;

  if v_is_teacher then
    select tp.id into v_teacher_profile_id
    from public.teacher_profiles tp
    where tp.profile_id = v_uid
      and tp.mosque_id = p_mosque_id
      and tp.is_active
    limit 1;

    if v_teacher_profile_id is not null then
      -- Parents of students enrolled in this teacher's groups.
      return query
      select distinct pp.profile_id,
             'parent'::text as role,
             coalesce(p.display_name, p.full_name, '') as name
      from public.teacher_group_links tgl
      join public.group_enrollments ge
        on ge.group_id = tgl.group_id and ge.is_active
      join public.parent_student_links psl
        on psl.student_profile_id = ge.student_profile_id
      join public.parent_profiles pp on pp.id = psl.parent_profile_id and pp.is_active
      join public.profiles p on p.id = pp.profile_id
      where tgl.teacher_profile_id = v_teacher_profile_id
        and tgl.is_active
        and pp.profile_id <> v_uid;
    end if;

    -- Peer teachers and assistants in the same mosque.
    return query
    select distinct p.id as profile_id,
           'teacher'::text as role,
           coalesce(p.display_name, p.full_name, '') as name
    from public.memberships m
    join public.profiles p on p.id = m.user_id
    where m.mosque_id = p_mosque_id
      and m.is_active
      and m.role in ('teacher', 'assistant')
      and m.user_id <> v_uid;
  end if;

  if v_is_parent then
    select pp.id into v_parent_profile_id
    from public.parent_profiles pp
    where pp.profile_id = v_uid
      and pp.mosque_id = p_mosque_id
      and pp.is_active
    limit 1;

    if v_parent_profile_id is not null then
      -- Teachers (and assistants) assigned to groups my children are in.
      return query
      select distinct tp.profile_id,
             'teacher'::text as role,
             coalesce(p.display_name, p.full_name, '') as name
      from public.parent_student_links psl
      join public.group_enrollments ge
        on ge.student_profile_id = psl.student_profile_id and ge.is_active
      join public.teacher_group_links tgl
        on tgl.group_id = ge.group_id and tgl.is_active
      join public.teacher_profiles tp on tp.id = tgl.teacher_profile_id and tp.is_active
      join public.profiles p on p.id = tp.profile_id
      where psl.parent_profile_id = v_parent_profile_id
        and tp.profile_id <> v_uid;
    end if;
  end if;
end;
$$;
