-- Curriculum progress: who may read and record lesson completions.
--
-- Until now only admins could record completions and teachers could only
-- read them. The curriculum heatmap lets teachers tick lessons off for the
-- students in their groups, and shows parents and students their own row.

create policy lesson_completions_teacher_write
  on public.lesson_completions for all
  to authenticated
  using (app.teacher_has_student(student_profile_id))
  with check (
    app.teacher_has_student(student_profile_id)
    and exists (
      select 1 from public.lessons l
      where l.id = lesson_id and l.mosque_id = lesson_completions.mosque_id
    )
  );

create policy lesson_completions_family_select
  on public.lesson_completions for select
  to authenticated
  using (
    app.parent_has_student(student_profile_id)
    or exists (
      select 1 from public.student_profiles sp
      where sp.id = student_profile_id and sp.profile_id = auth.uid()
    )
  );
