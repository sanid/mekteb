-- Login-free reading of the default curriculum ("Mein Ilmihal / Moj ilmihal").
--
-- The native app lets people read the Ilmihal without an account. The
-- content lives once in app.default_curriculum, which PostgREST cannot reach,
-- so this wrapper hands it to the /api/v1/public/library routes. Those run
-- with the service role; anon and authenticated get no direct access.

create or replace function public.get_default_curriculum(p_key text default 'ilmihal')
returns jsonb
language sql
stable
security definer
set search_path = app, public
as $$
  select data from app.default_curriculum where key = p_key;
$$;

revoke all on function public.get_default_curriculum(text) from public, anon, authenticated;
grant execute on function public.get_default_curriculum(text) to service_role;

comment on function public.get_default_curriculum(text) is
  'Returns the stored default curriculum JSON (topics with de/bs titles and bodies) for the public library API.';
