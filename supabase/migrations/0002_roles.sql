-- LivyaSmart: three roles from user profiling.
--   * Everyone who signs up is a client (learner). The sign-up form can no longer pick a role.
--   * The owner account (app_settings.owner_admin_email, default ganesh@curesectors.in) is admin
--     from the moment it signs up, and cannot be demoted from the app.
--   * Admins promote clients to provider (role 'doctor' in the database) or admin from Admin → Users.
-- Run once in the Supabase SQL Editor after 0001_init.sql. Safe to run again.

insert into public.app_settings(key, value)
values ('owner_admin_email', 'ganesh@curesectors.in')
on conflict (key) do nothing;

create or replace function public.owner_admin_email() returns text
language sql stable security definer set search_path = public as $$
  select lower(coalesce((select value from public.app_settings where key = 'owner_admin_email'), 'ganesh@curesectors.in'))
$$;

-- New auth user -> profile. The role in the sign-up metadata is ignored.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_role public.user_role;
begin
  v_role := case when lower(new.email) = public.owner_admin_email() then 'admin' else 'client' end;
  insert into public.profiles(id, role, full_name)
    values (new.id, v_role, coalesce(new.raw_user_meta_data->>'full_name', ''));
  insert into public.profile_private(id, phone) values (new.id, new.raw_user_meta_data->>'phone');
  return new;
end $$;

-- Only admins change roles. Promotion to provider by an admin counts as verification.
-- The owner admin cannot be demoted, and nobody can demote themself (so the last admin stays).
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role then
    if not (public.is_admin() or public.is_backend()) then
      raise exception 'Only an admin can change roles';
    end if;
    if old.role = 'admin' and not public.is_backend() then
      if (select lower(email) from auth.users where id = old.id) = public.owner_admin_email() then
        raise exception 'The owner admin account cannot be demoted';
      end if;
      if old.id = auth.uid() then
        raise exception 'You cannot remove your own admin rights';
      end if;
    end if;
    if new.role = 'doctor' then
      insert into public.doctor_profiles(id, revenue_share_pct, verification_status)
        values (new.id,
                coalesce((select value::numeric from public.app_settings where key = 'default_revenue_share_pct'), 70),
                'approved')
        on conflict (id) do update set verification_status = 'approved', verification_note = null;
    end if;
  end if;
  return new;
end $$;

-- Admin user list with emails (profiles has no email; auth.users is not readable from the app).
create or replace function public.admin_users(p_search text default null, p_role public.user_role default null)
returns table (id uuid, full_name text, email text, phone text, role public.user_role, created_at timestamptz, last_sign_in_at timestamptz, is_owner boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  return query
    select p.id, p.full_name, u.email::text, pp.phone, p.role, p.created_at, u.last_sign_in_at,
           lower(u.email) = public.owner_admin_email()
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.profile_private pp on pp.id = p.id
    where (p_role is null or p.role = p_role)
      and (coalesce(trim(p_search), '') = ''
           or p.full_name ilike '%' || trim(p_search) || '%'
           or u.email ilike '%' || trim(p_search) || '%')
    order by p.created_at desc
    limit 500;
end $$;
revoke all on function public.admin_users(text, public.user_role) from public, anon;
grant execute on function public.admin_users(text, public.user_role) to authenticated;

create or replace function public.role_counts() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  return (select coalesce(json_object_agg(role, n), '{}'::json)
          from (select role, count(*) n from public.profiles group by role) t);
end $$;
grant execute on function public.role_counts() to authenticated;

-- Learner counts for course cards (shown as "1,204 learners", like other course marketplaces).
-- Enrollments are private per user, so the count comes from a definer function.
create or replace function public.course_learner_count(p_course uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from public.enrollments where course_id = p_course
$$;
grant execute on function public.course_learner_count(uuid) to anon, authenticated;

create or replace view public.course_cards with (security_invoker = true) as
select c.id, c.title, c.subtitle, c.thumbnail_url, c.price, c.currency, c.level, c.language,
       c.category_id, c.doctor_id, c.status, c.published_at,
       p.full_name as doctor_name, d.specialization,
       (select count(*) from public.lessons l where l.course_id = c.id) as lesson_count,
       (select round(avg(rating)::numeric, 1) from public.reviews r where r.course_id = c.id) as rating,
       (select count(*) from public.reviews r where r.course_id = c.id) as rating_count,
       public.course_learner_count(c.id) as learner_count,
       (select coalesce(sum(duration_sec), 0) from public.lessons l where l.course_id = c.id) as duration_sec
from public.courses c
join public.profiles p on p.id = c.doctor_id
left join public.doctor_profiles d on d.id = c.doctor_id;

-- If the owner already has an account, make it admin now.
update public.profiles set role = 'admin'
where id in (select id from auth.users where lower(email) = public.owner_admin_email())
  and role <> 'admin';
