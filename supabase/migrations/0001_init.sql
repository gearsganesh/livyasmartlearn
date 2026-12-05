-- LivyaSmart: initial schema, security policies and business functions.
-- Run once in Supabase Dashboard -> SQL Editor (or `supabase db push`).


-- ---------------------------------------------------------------- enums
create type public.user_role      as enum ('client', 'doctor', 'staff', 'admin');
create type public.verify_status  as enum ('pending', 'approved', 'rejected');
create type public.content_status as enum ('draft', 'pending_review', 'published', 'rejected', 'archived');
create type public.lesson_type    as enum ('video', 'article', 'pdf');
create type public.order_item     as enum ('course', 'batch', 'consultation');
create type public.order_status   as enum ('pending', 'paid', 'failed', 'refunded');
create type public.consult_status as enum ('confirmed', 'completed', 'cancelled', 'no_show');
create type public.reg_status     as enum ('registered', 'attended', 'cancelled', 'no_show');

-- ---------------------------------------------------------------- tables
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        public.user_role not null default 'client',
  full_name   text not null default '',
  avatar_url  text,
  created_at  timestamptz not null default now()
);

-- Private contact details: only the user and staff can read them.
create table public.profile_private (
  id     uuid primary key references public.profiles(id) on delete cascade,
  phone  text,
  city   text
);

create table public.doctor_profiles (
  id                   uuid primary key references public.profiles(id) on delete cascade,
  specialization       text not null default '',
  qualifications       text not null default '',
  registration_no      text not null default '',
  bio                  text not null default '',
  years_experience     int  not null default 0 check (years_experience >= 0),
  consultation_fee     numeric(10,2) not null default 0 check (consultation_fee >= 0),
  verification_status  public.verify_status not null default 'pending',
  verification_note    text,
  revenue_share_pct    numeric(5,2) not null default 70 check (revenue_share_pct between 0 and 100),
  created_at           timestamptz not null default now()
);

create table public.categories (
  id    uuid primary key default gen_random_uuid(),
  name  text not null unique,
  slug  text not null unique
);

create table public.courses (
  id            uuid primary key default gen_random_uuid(),
  doctor_id     uuid not null references public.doctor_profiles(id) on delete restrict,
  category_id   uuid references public.categories(id) on delete set null,
  title         text not null,
  subtitle      text not null default '',
  description   text not null default '',
  thumbnail_url text,
  language      text not null default 'English',
  level         text not null default 'All levels',
  price         numeric(10,2) not null default 0 check (price >= 0),
  currency      text not null default 'INR',
  status        public.content_status not null default 'draft',
  review_note   text,
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.course_sections (
  id         uuid primary key default gen_random_uuid(),
  course_id  uuid not null references public.courses(id) on delete cascade,
  title      text not null,
  position   int  not null default 0
);

create table public.lessons (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid not null references public.courses(id) on delete cascade,
  section_id    uuid not null references public.course_sections(id) on delete cascade,
  title         text not null,
  type          public.lesson_type not null default 'video',
  media_path    text,               -- object path in bucket course-media: <course_id>/<file>
  duration_sec  int not null default 0,
  is_preview    boolean not null default false,
  position      int not null default 0
);

create table public.lesson_bodies (
  lesson_id  uuid primary key references public.lessons(id) on delete cascade,
  body       text not null default ''
);

create table public.offline_batches (
  id           uuid primary key default gen_random_uuid(),
  doctor_id    uuid not null references public.doctor_profiles(id) on delete restrict,
  course_id    uuid references public.courses(id) on delete set null,
  title        text not null,
  description  text not null default '',
  venue        text not null default '',
  address      text not null default '',
  city         text not null default '',
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  capacity     int not null default 20 check (capacity > 0),
  price        numeric(10,2) not null default 0 check (price >= 0),
  currency     text not null default 'INR',
  status       public.content_status not null default 'draft',
  review_note  text,
  created_at   timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.availability_slots (
  id          uuid primary key default gen_random_uuid(),
  doctor_id   uuid not null references public.doctor_profiles(id) on delete cascade,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  is_booked   boolean not null default false,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (doctor_id, starts_at)
);

create table public.orders (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete restrict,
  item_type            public.order_item not null,
  item_id              uuid not null,
  doctor_id            uuid references public.doctor_profiles(id),
  title                text not null default '',
  amount               numeric(10,2) not null,
  currency             text not null default 'INR',
  doctor_share         numeric(10,2) not null default 0,
  platform_fee         numeric(10,2) not null default 0,
  status               public.order_status not null default 'pending',
  payment_provider     text,
  provider_order_id    text,
  provider_payment_id  text,
  created_at           timestamptz not null default now(),
  paid_at              timestamptz
);

create table public.enrollments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  course_id    uuid not null references public.courses(id) on delete cascade,
  order_id     uuid references public.orders(id),
  enrolled_at  timestamptz not null default now(),
  unique (user_id, course_id)
);

create table public.lesson_progress (
  user_id            uuid not null references public.profiles(id) on delete cascade,
  lesson_id          uuid not null references public.lessons(id) on delete cascade,
  course_id          uuid not null references public.courses(id) on delete cascade,
  last_position_sec  int not null default 0,
  completed_at       timestamptz,
  updated_at         timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table public.batch_registrations (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references public.offline_batches(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  order_id    uuid references public.orders(id),
  status      public.reg_status not null default 'registered',
  created_at  timestamptz not null default now(),
  unique (batch_id, user_id)
);

create table public.consultations (
  id            uuid primary key default gen_random_uuid(),
  doctor_id     uuid not null references public.doctor_profiles(id),
  client_id     uuid not null references public.profiles(id),
  slot_id       uuid unique references public.availability_slots(id),
  order_id      uuid references public.orders(id),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  status        public.consult_status not null default 'confirmed',
  meeting_url   text,
  client_note   text,
  doctor_notes  text,
  created_at    timestamptz not null default now()
);

create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  rating      int not null check (rating between 1 and 5),
  comment     text not null default '',
  created_at  timestamptz not null default now(),
  unique (course_id, user_id)
);

create table public.payouts (
  id          uuid primary key default gen_random_uuid(),
  doctor_id   uuid not null references public.doctor_profiles(id),
  amount      numeric(10,2) not null check (amount > 0),
  reference   text not null default '',
  note        text not null default '',
  paid_at     timestamptz not null default now(),
  created_by  uuid references public.profiles(id)
);

create table public.app_settings (
  key    text primary key,
  value  text not null
);
insert into public.app_settings(key, value) values
  ('payments_mode', 'test'),          -- 'test' | 'live'
  ('default_revenue_share_pct', '70');

insert into public.categories(name, slug) values
  ('Nutrition & Diet', 'nutrition'),
  ('Women''s Health', 'womens-health'),
  ('Fitness & Rehab', 'fitness-rehab'),
  ('Mental Wellness', 'mental-wellness'),
  ('Child Care', 'child-care'),
  ('Lifestyle Diseases', 'lifestyle-diseases'),
  ('Ayurveda & Yoga', 'ayurveda-yoga'),
  ('Medical Professionals', 'professionals');

create index on public.courses (status, category_id);
create index on public.courses (doctor_id);
create index on public.lessons (course_id, position);
create index on public.offline_batches (status, starts_at);
create index on public.availability_slots (doctor_id, starts_at);
create index on public.orders (user_id);
create index on public.orders (doctor_id, status);
create index on public.consultations (doctor_id, starts_at);
create index on public.consultations (client_id, starts_at);

-- ---------------------------------------------------------------- helper functions
create or replace function public.current_role_name() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role in ('staff','admin'))
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- True for SQL run outside the API (SQL Editor, migrations, service jobs): no JWT in the request.
create or replace function public.is_backend() returns boolean
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}') = '{}'
         or coalesce(current_setting('request.jwt.claims', true)::json->>'role', '') = 'service_role'
$$;

create or replace function public.owns_course(p_course uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.courses where id = p_course and doctor_id = auth.uid())
$$;

create or replace function public.is_enrolled(p_course uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.enrollments where course_id = p_course and user_id = auth.uid())
$$;

create or replace function public.course_is_published(p_course uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.courses where id = p_course and status = 'published')
$$;

create or replace function public.owns_batch(p_batch uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.offline_batches where id = p_batch and doctor_id = auth.uid())
$$;

create or replace function public.is_registered(p_batch uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.batch_registrations where batch_id = p_batch and user_id = auth.uid())
$$;

-- Can the current user open this lesson's media/body?
create or replace function public.can_access_lesson(p_lesson uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = p_lesson and (
      c.doctor_id = auth.uid()
      or public.is_staff()
      or (c.status = 'published' and (l.is_preview or public.is_enrolled(c.id)))
    ))
$$;

-- Same rule for a storage object path "<course_id>/..."
create or replace function public.can_access_media(p_path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_course uuid;
begin
  begin
    v_course := split_part(p_path, '/', 1)::uuid;
  exception when others then return false;
  end;
  return public.owns_course(v_course) or public.is_staff()
      or (public.course_is_published(v_course) and (
            public.is_enrolled(v_course)
            or exists(select 1 from public.lessons where course_id = v_course and media_path = p_path and is_preview)));
end $$;

-- ---------------------------------------------------------------- triggers
-- New auth user -> profile (+ doctor profile when signing up as doctor).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_role public.user_role;
begin
  v_role := case when new.raw_user_meta_data->>'role' = 'doctor' then 'doctor' else 'client' end;
  insert into public.profiles(id, role, full_name)
    values (new.id, v_role, coalesce(new.raw_user_meta_data->>'full_name', ''));
  insert into public.profile_private(id, phone) values (new.id, new.raw_user_meta_data->>'phone');
  if v_role = 'doctor' then
    insert into public.doctor_profiles(id, revenue_share_pct)
      values (new.id, coalesce((select value::numeric from public.app_settings where key = 'default_revenue_share_pct'), 70));
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only admins may change roles.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not (public.is_admin() or public.is_backend()) then
    raise exception 'Only an admin can change roles';
  end if;
  if new.role = 'doctor' then
    insert into public.doctor_profiles(id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile();

-- Doctors cannot verify themselves or change their own revenue share.
create or replace function public.guard_doctor_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_staff() or public.is_backend()) then
    if new.verification_status is distinct from old.verification_status
       and not (old.verification_status = 'rejected' and new.verification_status = 'pending') then
      raise exception 'Verification status is set by LivyaSmart staff';
    end if;
    if new.revenue_share_pct is distinct from old.revenue_share_pct then
      raise exception 'Revenue share is set by LivyaSmart staff';
    end if;
    new.verification_note := old.verification_note;
  end if;
  return new;
end $$;
create trigger doctor_profiles_guard before update on public.doctor_profiles
  for each row execute function public.guard_doctor_profile();

-- Doctors move their content only between draft / pending_review / archived.
create or replace function public.guard_content_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not (public.is_staff() or public.is_backend()) then
      new.status := 'draft';
      new.review_note := null;
    end if;
  elsif new.status is distinct from old.status and not (public.is_staff() or public.is_backend()) then
    if new.status not in ('draft', 'pending_review', 'archived') then
      raise exception 'Only LivyaSmart staff can publish or reject';
    end if;
    if new.status = 'pending_review' and not exists(
        select 1 from public.doctor_profiles where id = new.doctor_id and verification_status = 'approved') then
      raise exception 'Your doctor profile must be verified before you can submit for review';
    end if;
  end if;
  if tg_op = 'UPDATE' and not (public.is_staff() or public.is_backend()) then
    new.review_note := old.review_note;
  end if;
  if tg_table_name = 'courses' then
    new.updated_at := now();
    if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
      new.published_at := now();
    end if;
  end if;
  return new;
end $$;
create trigger courses_guard before insert or update on public.courses
  for each row execute function public.guard_content_status();
create trigger batches_guard before insert or update on public.offline_batches
  for each row execute function public.guard_content_status();

-- ---------------------------------------------------------------- row level security
alter table public.profiles            enable row level security;
alter table public.profile_private     enable row level security;
alter table public.doctor_profiles     enable row level security;
alter table public.categories          enable row level security;
alter table public.courses             enable row level security;
alter table public.course_sections     enable row level security;
alter table public.lessons             enable row level security;
alter table public.lesson_bodies       enable row level security;
alter table public.offline_batches     enable row level security;
alter table public.availability_slots  enable row level security;
alter table public.orders              enable row level security;
alter table public.enrollments         enable row level security;
alter table public.lesson_progress     enable row level security;
alter table public.batch_registrations enable row level security;
alter table public.consultations       enable row level security;
alter table public.reviews             enable row level security;
alter table public.payouts             enable row level security;
alter table public.app_settings        enable row level security;

-- profiles: names/avatars are public (needed for doctor cards and reviews)
create policy "profiles readable" on public.profiles for select using (true);
create policy "own profile update" on public.profiles for update using (id = auth.uid() or public.is_staff());

create policy "own private" on public.profile_private for select using (id = auth.uid() or public.is_staff());
create policy "own private update" on public.profile_private for update using (id = auth.uid());

create policy "doctor public" on public.doctor_profiles for select
  using (verification_status = 'approved' or id = auth.uid() or public.is_staff());
create policy "doctor self update" on public.doctor_profiles for update using (id = auth.uid() or public.is_staff());

create policy "categories readable" on public.categories for select using (true);
create policy "categories staff" on public.categories for all using (public.is_staff()) with check (public.is_staff());

create policy "courses readable" on public.courses for select
  using (status = 'published' or doctor_id = auth.uid() or public.is_staff() or public.is_enrolled(id));
create policy "courses doctor insert" on public.courses for insert with check (doctor_id = auth.uid());
create policy "courses doctor update" on public.courses for update
  using (doctor_id = auth.uid() or public.is_staff()) with check (doctor_id = auth.uid() or public.is_staff());
create policy "courses doctor delete draft" on public.courses for delete
  using ((doctor_id = auth.uid() and status = 'draft') or public.is_admin());

create policy "sections readable" on public.course_sections for select
  using (public.course_is_published(course_id) or public.owns_course(course_id) or public.is_staff() or public.is_enrolled(course_id));
create policy "sections owner write" on public.course_sections for all
  using (public.owns_course(course_id) or public.is_staff()) with check (public.owns_course(course_id) or public.is_staff());

create policy "lessons readable" on public.lessons for select
  using (public.course_is_published(course_id) or public.owns_course(course_id) or public.is_staff() or public.is_enrolled(course_id));
create policy "lessons owner write" on public.lessons for all
  using (public.owns_course(course_id) or public.is_staff()) with check (public.owns_course(course_id) or public.is_staff());

create policy "bodies readable" on public.lesson_bodies for select using (public.can_access_lesson(lesson_id));
create policy "bodies owner write" on public.lesson_bodies for all
  using (exists(select 1 from public.lessons l where l.id = lesson_id and (public.owns_course(l.course_id) or public.is_staff())))
  with check (exists(select 1 from public.lessons l where l.id = lesson_id and (public.owns_course(l.course_id) or public.is_staff())));

create policy "batches readable" on public.offline_batches for select
  using (status = 'published' or doctor_id = auth.uid() or public.is_staff()
         or public.is_registered(id));
create policy "batches doctor insert" on public.offline_batches for insert with check (doctor_id = auth.uid());
create policy "batches doctor update" on public.offline_batches for update
  using (doctor_id = auth.uid() or public.is_staff()) with check (doctor_id = auth.uid() or public.is_staff());
create policy "batches doctor delete draft" on public.offline_batches for delete
  using ((doctor_id = auth.uid() and status = 'draft') or public.is_admin());

create policy "slots readable" on public.availability_slots for select using (true);
create policy "slots doctor write" on public.availability_slots for insert with check (doctor_id = auth.uid());
create policy "slots doctor delete" on public.availability_slots for delete using (doctor_id = auth.uid() and not is_booked);

create policy "orders own" on public.orders for select
  using (user_id = auth.uid() or public.is_staff() or doctor_id = auth.uid());
create policy "orders staff update" on public.orders for update using (public.is_staff());

create policy "enrollments readable" on public.enrollments for select
  using (user_id = auth.uid() or public.owns_course(course_id) or public.is_staff());

create policy "progress own" on public.lesson_progress for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_access_lesson(lesson_id));
create policy "progress doctor read" on public.lesson_progress for select using (public.owns_course(course_id) or public.is_staff());

create policy "registrations readable" on public.batch_registrations for select
  using (user_id = auth.uid() or public.is_staff() or public.owns_batch(batch_id));
create policy "registrations doctor update" on public.batch_registrations for update
  using (public.is_staff() or public.owns_batch(batch_id));

create policy "consultations readable" on public.consultations for select
  using (client_id = auth.uid() or doctor_id = auth.uid() or public.is_staff());
create policy "consultations doctor update" on public.consultations for update
  using (doctor_id = auth.uid() or public.is_staff());

create policy "reviews readable" on public.reviews for select using (true);
create policy "reviews enrolled insert" on public.reviews for insert
  with check (user_id = auth.uid() and public.is_enrolled(course_id));
create policy "reviews own update" on public.reviews for update using (user_id = auth.uid());
create policy "reviews own delete" on public.reviews for delete using (user_id = auth.uid() or public.is_staff());

create policy "payouts readable" on public.payouts for select using (doctor_id = auth.uid() or public.is_staff());
create policy "payouts staff write" on public.payouts for insert with check (public.is_staff());

create policy "settings readable" on public.app_settings for select using (true);
create policy "settings admin" on public.app_settings for update using (public.is_admin());

-- ---------------------------------------------------------------- purchasing
-- Grants access for a paid order. Internal: not callable by app users.
create or replace function public.fulfill_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders; s public.availability_slots; v_cid uuid;
begin
  select * into o from public.orders where id = p_order for update;
  if o.status <> 'paid' then raise exception 'Order is not paid'; end if;

  if o.item_type = 'course' then
    insert into public.enrollments(user_id, course_id, order_id)
      values (o.user_id, o.item_id, o.id) on conflict (user_id, course_id) do nothing;
  elsif o.item_type = 'batch' then
    insert into public.batch_registrations(batch_id, user_id, order_id)
      values (o.item_id, o.user_id, o.id)
      on conflict (batch_id, user_id) do update set status = 'registered', order_id = excluded.order_id;
  elsif o.item_type = 'consultation' then
    select * into s from public.availability_slots where id = o.item_id for update;
    update public.availability_slots set is_booked = true where id = s.id;
    v_cid := gen_random_uuid();
    insert into public.consultations(id, doctor_id, client_id, slot_id, order_id, starts_at, ends_at, meeting_url)
      values (v_cid, s.doctor_id, o.user_id, s.id, o.id, s.starts_at, s.ends_at,
              'https://meet.jit.si/livyasmart-' || replace(v_cid::text, '-', ''));
  end if;
end $$;
revoke all on function public.fulfill_order(uuid) from public, anon, authenticated;

-- Creates an order with the price taken from the database.
-- Free items, or any item while payments_mode = 'test', are paid and granted at once.
-- Otherwise the order stays 'pending' for the payment gateway (phase 2).
create or replace function public.purchase_item(p_item_type public.order_item, p_item_id uuid)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_price numeric(10,2); v_currency text := 'INR'; v_doctor uuid; v_title text;
  v_share numeric; v_mode text; v_taken int; v_cap int;
  o public.orders;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;

  if p_item_type = 'course' then
    select price, currency, doctor_id, title into v_price, v_currency, v_doctor, v_title
      from public.courses where id = p_item_id and status = 'published';
    if not found then raise exception 'Course is not available'; end if;
    if exists(select 1 from public.enrollments where user_id = v_uid and course_id = p_item_id) then
      raise exception 'You are already enrolled in this course';
    end if;

  elsif p_item_type = 'batch' then
    select price, currency, doctor_id, title, capacity into v_price, v_currency, v_doctor, v_title, v_cap
      from public.offline_batches where id = p_item_id and status = 'published' and starts_at > now()
      for update;
    if not found then raise exception 'This class is not open for registration'; end if;
    if exists(select 1 from public.batch_registrations
              where batch_id = p_item_id and user_id = v_uid and status <> 'cancelled') then
      raise exception 'You are already registered for this class';
    end if;
    select count(*) into v_taken from public.batch_registrations where batch_id = p_item_id and status <> 'cancelled';
    if v_taken >= v_cap then raise exception 'This class is full'; end if;

  elsif p_item_type = 'consultation' then
    select s.doctor_id, d.consultation_fee into v_doctor, v_price
      from public.availability_slots s join public.doctor_profiles d on d.id = s.doctor_id
      where s.id = p_item_id and not s.is_booked and s.starts_at > now() and d.verification_status = 'approved'
      for update of s;
    if not found then raise exception 'This slot is no longer available'; end if;
    if v_doctor = v_uid then raise exception 'You cannot book your own slot'; end if;
    select '1:1 assessment with Dr. ' || full_name into v_title from public.profiles where id = v_doctor;
  end if;

  select revenue_share_pct into v_share from public.doctor_profiles where id = v_doctor;
  select value into v_mode from public.app_settings where key = 'payments_mode';

  insert into public.orders(user_id, item_type, item_id, doctor_id, title, amount, currency,
                            doctor_share, platform_fee, status, payment_provider, paid_at)
  values (v_uid, p_item_type, p_item_id, v_doctor, coalesce(v_title, ''), v_price, coalesce(v_currency, 'INR'),
          round(v_price * coalesce(v_share, 70) / 100, 2),
          v_price - round(v_price * coalesce(v_share, 70) / 100, 2),
          case when v_price = 0 or v_mode = 'test' then 'paid' else 'pending' end::public.order_status,
          case when v_price = 0 then 'free' when v_mode = 'test' then 'test' else null end,
          case when v_price = 0 or v_mode = 'test' then now() end)
  returning * into o;

  if o.status = 'paid' then
    perform public.fulfill_order(o.id);
  end if;
  return o;
end $$;
grant execute on function public.purchase_item(public.order_item, uuid) to authenticated;

-- Client cancels their own consultation (>= 12h before) or batch registration; frees the slot/seat.
create or replace function public.cancel_booking(p_kind text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.consultations;
begin
  if p_kind = 'consultation' then
    select * into c from public.consultations where id = p_id and client_id = auth.uid() and status = 'confirmed';
    if not found then raise exception 'Booking not found'; end if;
    if c.starts_at < now() + interval '12 hours' then
      raise exception 'Bookings can be cancelled up to 12 hours before the start';
    end if;
    update public.consultations set status = 'cancelled' where id = p_id;
    update public.availability_slots set is_booked = false where id = c.slot_id;
  elsif p_kind = 'batch' then
    update public.batch_registrations set status = 'cancelled'
      where id = p_id and user_id = auth.uid() and status = 'registered';
    if not found then raise exception 'Registration not found'; end if;
  else
    raise exception 'Unknown booking type';
  end if;
  -- Refunds are handled by staff from the console.
end $$;
grant execute on function public.cancel_booking(text, uuid) to authenticated;

-- Staff mark an order refunded (after refunding in the payment gateway) and access is removed.
create or replace function public.refund_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders; c public.consultations;
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found or o.status <> 'paid' then raise exception 'Only paid orders can be refunded'; end if;
  update public.orders set status = 'refunded' where id = p_order;
  if o.item_type = 'course' then
    delete from public.enrollments where order_id = p_order;
  elsif o.item_type = 'batch' then
    update public.batch_registrations set status = 'cancelled' where order_id = p_order;
  elsif o.item_type = 'consultation' then
    select * into c from public.consultations where order_id = p_order;
    if found then
      update public.consultations set status = 'cancelled' where id = c.id;
      update public.availability_slots set is_booked = false where id = c.slot_id and c.starts_at > now();
    end if;
  end if;
end $$;
grant execute on function public.refund_order(uuid) to authenticated;

-- ---------------------------------------------------------------- reporting
create or replace function public.doctor_earnings(p_doctor uuid default auth.uid())
returns table(gross numeric, doctor_share numeric, paid_out numeric, balance numeric, orders bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_doctor <> auth.uid() and not public.is_staff() then raise exception 'Not allowed'; end if;
  return query
  with s as (
    select coalesce(sum(amount),0) g, coalesce(sum(o.doctor_share),0) ds, count(*) n
    from public.orders o where o.doctor_id = p_doctor and o.status = 'paid'),
  p as (select coalesce(sum(amount),0) po from public.payouts where doctor_id = p_doctor)
  select s.g, s.ds, p.po, s.ds - p.po, s.n from s, p;
end $$;
grant execute on function public.doctor_earnings(uuid) to authenticated;

create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  return json_build_object(
    'clients',          (select count(*) from public.profiles where role = 'client'),
    'doctors',          (select count(*) from public.doctor_profiles where verification_status = 'approved'),
    'pending_doctors',  (select count(*) from public.doctor_profiles where verification_status = 'pending'),
    'courses',          (select count(*) from public.courses where status = 'published'),
    'pending_courses',  (select count(*) from public.courses where status = 'pending_review'),
    'pending_batches',  (select count(*) from public.offline_batches where status = 'pending_review'),
    'enrollments',      (select count(*) from public.enrollments),
    'revenue',          (select coalesce(sum(amount),0) from public.orders where status = 'paid'),
    'platform_fee',     (select coalesce(sum(platform_fee),0) from public.orders where status = 'paid'),
    'upcoming_consultations', (select count(*) from public.consultations where status = 'confirmed' and starts_at > now())
  );
end $$;
grant execute on function public.admin_stats() to authenticated;

-- Public course cards with doctor name, rating and lesson count.
create or replace view public.course_cards with (security_invoker = true) as
select c.id, c.title, c.subtitle, c.thumbnail_url, c.price, c.currency, c.level, c.language,
       c.category_id, c.doctor_id, c.status, c.published_at,
       p.full_name as doctor_name, d.specialization,
       (select count(*) from public.lessons l where l.course_id = c.id) as lesson_count,
       (select round(avg(rating)::numeric, 1) from public.reviews r where r.course_id = c.id) as rating,
       (select count(*) from public.reviews r where r.course_id = c.id) as rating_count
from public.courses c
join public.profiles p on p.id = c.doctor_id
left join public.doctor_profiles d on d.id = c.doctor_id;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public) values
  ('course-media', 'course-media', false),
  ('public-assets', 'public-assets', true)
on conflict (id) do nothing;

create policy "media read" on storage.objects for select
  using (bucket_id = 'course-media' and public.can_access_media(name));
create policy "media upload" on storage.objects for insert
  with check (bucket_id = 'course-media' and public.owns_course(split_part(name, '/', 1)::uuid));
create policy "media update" on storage.objects for update
  using (bucket_id = 'course-media' and public.owns_course(split_part(name, '/', 1)::uuid));
create policy "media delete" on storage.objects for delete
  using (bucket_id = 'course-media' and (public.owns_course(split_part(name, '/', 1)::uuid) or public.is_staff()));

-- public-assets: anyone reads; users write under their own folder "<user_id>/..."
create policy "assets read" on storage.objects for select using (bucket_id = 'public-assets');
create policy "assets upload" on storage.objects for insert
  with check (bucket_id = 'public-assets' and split_part(name, '/', 1) = auth.uid()::text);
create policy "assets update" on storage.objects for update
  using (bucket_id = 'public-assets' and split_part(name, '/', 1) = auth.uid()::text);
create policy "assets delete" on storage.objects for delete
  using (bucket_id = 'public-assets' and split_part(name, '/', 1) = auth.uid()::text);

-- ---------------------------------------------------------------- API grants (RLS above still applies)
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
