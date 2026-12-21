# LivyaSmart

A medical learning marketplace. Doctors publish video courses, run offline classes and hold
one-to-one video assessments; clients buy and attend; LivyaSmart staff approve content and manage payments.

- Product logic, roles, lifecycles and money flow: [`docs/PRODUCT.md`](docs/PRODUCT.md)
- Database setup: [`supabase/README.md`](supabase/README.md)

## Stack
Expo (React Native) with Expo Router and TypeScript. One codebase for Android, iOS and web.
Supabase handles Postgres with row-level security, Auth and Storage.

## Run it
```bash
npm install
cp .env.example .env      # set the Supabase URL and publishable key
npx expo start            # press w for web, a for Android
```
First run `supabase/migrations/0001_init.sql`, then `0002_roles.sql`, in the Supabase SQL Editor (see `supabase/README.md`).

## Roles
One sign-in for everyone; the app opens the portal for the account's role. New sign-ups are **clients**.
`ganesh@curesectors.in` is the default **admin**. Admins upgrade users to **provider** (role `doctor` in the database) or **admin** in Admin → Users.

## App structure (`src/app`)
| Path | Who | What |
|---|---|---|
| `(auth)/` | everyone | sign in, sign up (every new account is a client) |
| `(client)/` | clients | Explore, My Learning, Sessions, Account |
| `(doctor)/` | providers | Dashboard & earnings, Courses, Schedule (slots and offline classes), Account |
| `(admin)/` | staff, admin | Overview, Approvals, Users (change client / provider / admin access), Finance (orders, refunds, payouts), Settings |
| `course/[id]`, `learn/[id]` | all | course page, purchase, player |
| `batch/[id]`, `doctor/[id]`, `consultation/[id]` | all | offline class, doctor profile and 1:1 booking, video call |
| `studio/…` | doctors | course builder (sections, lessons, video/PDF upload), offline class editor, doctor profile |
| `admin/doctor/[id]` | staff | doctor verification and revenue share |

The database enforces every rule (roles, who can publish, prices, seats, access to videos), so the app cannot bypass them.

## Status
Phase 1 is done. Payments run in **test mode** until the Razorpay Edge Function (phase 2) is added. See the roadmap in `docs/PRODUCT.md`.
