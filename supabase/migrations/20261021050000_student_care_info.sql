-- Student care info: emergency contacts, allergies/medical notes, photo consent.
--
-- One row per student, filled in by a parent (or an admin). Health data is
-- special-category data under GDPR Art. 9, so access is as narrow as the
-- purpose allows:
--   read   — the student's parents, mosque admins, and teachers of a group the
--            student is actively enrolled in (they need to act in an
--            emergency); not the student, not other parents
--   write  — the student's parents and mosque admins
-- Rows go away with the student (cascade), and are part of the GDPR export.

create table public.student_care_info (
  id                     uuid        primary key default gen_random_uuid(),
  mosque_id              uuid        not null references public.mosques(id) on delete cascade,
  student_profile_id     uuid        not null unique references public.student_profiles(id) on delete cascade,
  -- [{ "name": "...", "relation": "...", "phone": "..." }], at most 3
  emergency_contacts     jsonb       not null default '[]'::jsonb
    check (jsonb_typeof(emergency_contacts) = 'array' and jsonb_array_length(emergency_contacts) <= 3),
  allergies              text        check (allergies is null or char_length(allergies) <= 500),
  medical_notes          text        check (medical_notes is null or char_length(medical_notes) <= 1000),
  photo_consent          boolean,
  photo_consent_set_by   uuid        references auth.users(id) on delete set null,
  photo_consent_set_at   timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by             uuid        references auth.users(id) on delete set null
);

create index student_care_info_mosque_id_idx on public.student_care_info (mosque_id);

create trigger set_updated_at
before update on public.student_care_info
for each row execute function app.set_updated_at();

-- Invariants: same mosque as the student; consent changes are stamped with
-- who and when, server-side, so they cannot be back-dated by a client.
create or replace function app.student_care_info_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mosque uuid;
begin
  select mosque_id into v_mosque from public.student_profiles where id = new.student_profile_id;
  if v_mosque is distinct from new.mosque_id then
    raise exception 'student_care_info: student must belong to the same mosque';
  end if;
  if tg_op = 'INSERT' or new.photo_consent is distinct from old.photo_consent then
    if new.photo_consent is null then
      new.photo_consent_set_by := null;
      new.photo_consent_set_at := null;
    else
      new.photo_consent_set_by := auth.uid();
      new.photo_consent_set_at := now();
    end if;
  else
    new.photo_consent_set_by := old.photo_consent_set_by;
    new.photo_consent_set_at := old.photo_consent_set_at;
  end if;
  return new;
end;
$$;

revoke all on function app.student_care_info_guard() from public;

create trigger student_care_info_guard
before insert or update on public.student_care_info
for each row execute function app.student_care_info_guard();

alter table public.student_care_info enable row level security;

create policy student_care_info_select
  on public.student_care_info for select
  to authenticated
  using (
    app.is_platform_owner()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.parent_has_student(student_profile_id)
    or app.teacher_has_student(student_profile_id)
  );

create policy student_care_info_insert
  on public.student_care_info for insert
  to authenticated
  with check (
    app.has_role(mosque_id, 'mosque_admin')
    or app.parent_has_student(student_profile_id)
  );

create policy student_care_info_update
  on public.student_care_info for update
  to authenticated
  using (
    app.has_role(mosque_id, 'mosque_admin')
    or app.parent_has_student(student_profile_id)
  )
  with check (
    app.has_role(mosque_id, 'mosque_admin')
    or app.parent_has_student(student_profile_id)
  );

create policy student_care_info_delete
  on public.student_care_info for delete
  to authenticated
  using (app.has_role(mosque_id, 'mosque_admin') or app.is_platform_owner());

grant select, insert, update, delete on public.student_care_info to authenticated;
grant all on public.student_care_info to service_role;
