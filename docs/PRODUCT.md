# LivyaSmart: product and platform logic

LivyaSmart is a marketplace for medical learning. Doctors publish video courses, run
offline (in-person) classes and hold one-to-one video assessments. Clients sign up, pay
through the app and take part. LivyaSmart runs the platform: it approves doctors and
content, takes the payments, keeps a commission and pays the doctors their share.

## 1. Roles

| Role | Who | Signs up how |
|---|---|---|
| `client` | Learners, patients, students | Self sign-up (default role) |
| `doctor` | Content providers | Self sign-up as "doctor". Starts as **pending** and can only build drafts until staff approve the doctor's credentials |
| `staff` | LivyaSmart operations team | Promoted by an admin |
| `admin` | LivyaSmart owners | First admin is set once in SQL (see `supabase/README.md`); after that admins promote others |

A user has one role. The database decides the role: the app reads it but cannot change it
(a trigger blocks role changes made by anyone who is not an admin).

## 2. What a user can do, by interface

### Client app
- Browse and search the catalogue: courses, offline classes, doctors.
- Course page: outline, preview lessons, doctor, price, reviews.
- **Buy** a course → lifetime access. Watch lessons, resume where they stopped, mark lessons complete, see progress.
- **Register** for an offline class (a "batch": venue, date, seats, price).
- **Book a 1:1 assessment**: pick a free slot from a doctor's calendar, pay, and join the video call from the app at the time.
- My Learning: enrolled courses with progress. Sessions: upcoming classes and assessments.
- Rate and review a course after enrolling.
- Order history.

### Doctor app
- Onboarding: specialisation, qualifications, medical registration number, bio, consultation fee → submitted for verification.
- **Courses**: create a course → add sections → add lessons (video upload, article, or PDF) → mark preview lessons → **submit for review**. Staff publish it. Editing a published course is allowed; the price and status stay controlled.
- **Offline classes**: create batches (venue, city, date/time, seats, price) → submit → see the registrations list and mark attendance.
- **1:1 assessments**: publish availability slots, see bookings, join the call, write assessment notes for the client.
- **Earnings**: gross sales, the doctor's share (revenue share %, set by admin, default 70%), paid out and pending.

### Admin & staff console
- Overview: users, doctors, courses, revenue, pending approvals.
- **Approvals queue**: doctors waiting for verification, courses and batches waiting for review → approve or reject with a note.
- Users: search, change roles (admin only), see each user's enrolments and orders.
- Orders: all payments, status, refunds.
- Payouts: record payouts to doctors.
- Catalogue: categories.
- Settings: platform commission, payment mode.

## 3. Lifecycles

**Doctor:** `pending → approved | rejected`. Only approved doctors' content can be published and only they can receive bookings.

**Course / offline batch:** `draft → pending_review → published` (or `rejected` back to the doctor with notes) → `archived`.
Doctors may move their own items between `draft`, `pending_review` and `archived`. Only staff can set `published` or `rejected`.

**Order:** `pending → paid → (refunded)` or `pending → failed`.
The price always comes from the database, never from the app. When an order becomes
`paid`, the database itself grants access:
- course → `enrollments` row
- batch → `batch_registrations` row (seat count checked)
- slot → `consultations` row, slot marked booked, video room link generated

**Consultation:** `confirmed → completed | cancelled | no_show`.

## 4. Money flow

1. The client pays LivyaSmart (planned: Razorpay, INR).
2. Each paid order stores `doctor_share` (= amount × the doctor's revenue share %) and the platform fee.
3. Staff record **payouts** to doctors; doctor earnings = sum of shares − payouts.

**Payment mode** (`app_settings.payments_mode`):
- `test`: purchases are marked paid at once so the whole flow can be tried without a gateway. **The current default, for development only.**
- `live`: the app creates a `pending` order; a Supabase Edge Function creates the Razorpay order, verifies the payment signature with the secret key, and only then marks it paid. (Phase 2. The secret key never goes into the app.)

Free items (price 0) are granted at once in both modes.

## 5. Content security
- Course videos and PDFs are in a **private** storage bucket (`course-media`), under `<course_id>/...`.
  Only the course's doctor can upload. Only enrolled clients, the doctor and staff can read, and preview lessons are open to all.
  The app plays them through short-lived signed URLs.
- Article text is in `lesson_bodies`, readable under the same rule.
- Thumbnails and avatars are in the public bucket `public-assets`.
- Every table has row-level security. The publishable key in the app can only do what these policies allow.

## 6. Video calls
Phase 1: each consultation gets a unique Jitsi Meet room (`https://meet.jit.si/livyasmart-<id>`), opened from the app.
Phase 2: switch to a provider with tokens and recording consent (100ms, Daily or Agora) through an Edge Function.

## 7. Roadmap
- **Phase 1 (this code):** auth with roles, catalogue, course builder with video upload, test-mode purchasing, player and progress, offline batches, slots and 1:1 bookings, approvals console, earnings.
- **Phase 2:** Razorpay in live mode (Edge Function plus webhook), email/push notifications, completion certificates (PDF), coupons, refunds workflow, doctor payout reports.
- **Phase 3:** live webinars, quizzes and assessments in courses, chat between client and doctor, subscriptions or bundles, analytics, Play Store / App Store release with EAS.

## 8. Tech
- **App:** Expo (React Native) with Expo Router and TypeScript. One codebase gives Android, iOS and web; the admin console works best on web.
- **Backend:** Supabase (Postgres + RLS, Auth, Storage, later Edge Functions).
- **Schema:** `supabase/migrations/*.sql`.
