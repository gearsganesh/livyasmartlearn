# Supabase setup

Project: `https://qmgriwqqgfdjilopjigc.supabase.co`

## 1. Create the database
Supabase Dashboard → **SQL Editor** → New query → paste all of
[`migrations/0001_init.sql`](migrations/0001_init.sql) → **Run**.

This creates the tables, row-level security, the purchase functions and the two storage buckets
(`course-media`, private, and `public-assets`, public).

## 2. Auth settings
Dashboard → Authentication → Sign In / Providers → Email:
- For development you can turn **Confirm email** off, so new users can sign in at once.
  Leave it on for production.
- Authentication → URL Configuration: add your app's web URL (e.g. `http://localhost:8081`) to the redirect URLs.

## 3. Roles (run `migrations/0002_roles.sql`)
SQL Editor → paste all of [`migrations/0002_roles.sql`](migrations/0002_roles.sql) → **Run**.

- Everyone who signs up becomes a **client**. The sign-up form has no role choice.
- `ganesh@curesectors.in` is **admin** automatically (on sign-up, or at once if the account already exists).
  To use another owner address: `update public.app_settings set value = 'you@example.com' where key = 'owner_admin_email';`
- Admins change people to **Provider** (stored as role `doctor`) or **Admin** in Admin → Users. Promotion to provider
  also marks the provider profile as verified. The owner admin cannot be demoted, and admins cannot demote themselves.

## 4. Payments
`app_settings.payments_mode` is `test`: every purchase is marked paid at once. Switch to `live` only after the
Razorpay Edge Function (phase 2) is deployed:

```sql
update public.app_settings set value = 'live' where key = 'payments_mode';
```

## 5. Storage upload limit
Dashboard → Storage → Settings: raise the global file size limit (free plan maximum 50 MB) to fit lecture videos;
on a paid plan, use larger limits or resumable uploads.
