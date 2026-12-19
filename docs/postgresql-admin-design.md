# Web Admin PostgreSQL design and cutover status

## What exists today

The inventory below covers the Next.js application in `mayacollage/webadmin`. Other clients and the Render service have independent release cycles. A server-side proxy to Render still counts as a dependency when its handler reads or writes MongoDB.

A metadata-only inspection of the configured database found these 16 public tables:

| Area | Tables |
|---|---|
| Identity and admissions | users, applications, students |
| Academics | branches, courses, attendance, timetables |
| Finance | fee_alerts, fee_categories, fee_transactions, payouts |
| Labs | labs, lab_inventory, lab_issues, subject_lab_mappings |
| Transport | buses |

The presence of a table establishes schema coverage. Confirm keys, field coverage, counts and balances before treating it as a complete copy of a MongoDB collection. In particular, keep the existing string IDs, fee component history, and attendance dates intact. The repo contains import and repair utilities with write access. Running them is unnecessary for this inventory.

## Storage and request flow

Browser → authenticated Next.js handler → parameterized SQL → pooled Neon PostgreSQL. The preview uses WebSockets over TLS for SQL sessions and can run with `CACHE_MODE=memory`. A process started with `POSTGRES_READ_ONLY=1` opens its shared SQL pool with read-only transactions by default. This applies to the shared pool only. A dedicated database role with SELECT privileges is the stronger boundary for a production-data preview.

For a mutation, authorize the account and resource on the server, validate the input, write all related rows in one PostgreSQL transaction, then return the committed result. Generate identifiers on the server. Use unique constraints to reject duplicates. For operations that can be retried, such as a payment or a book return, persist a request identifier with the result.

## Hostinger performance design

Caddy forwards HTTPS requests to the Next.js service on the VPS. Short reads use Neon HTTP when the default transport is selected. Explicit transport settings and read-only previews use the pool. Transactions share a pool capped at 12 connections per process. Budget for all replicas together when increasing this limit.

Sign-in reads one user and verifies the password on the server. After an administrator signs in, the browser starts fetching the report during dashboard navigation. One SQL statement assembles the core dashboard metrics. Charts load separately. The student directory returns 48 records on first load and fetches more on demand. Course groups load their members when opened. Fee status filters reconcile historical fee structures before pagination, so those scans can take longer. Finance still loads the active roster for its account calculations.

The first directory page, dashboard report and finance bundle each have a 15-second process cache. Concurrent requests for the same snapshot share the database operation. Manual refresh bypasses that cache. Filtered directory results come directly from PostgreSQL. Routes using Upstash limit their wait for a cache read to 180 ms.

Use one second as a target for the time from a click to the first usable records. Record cold and warm visits separately in the browser Network and Performance panels. The login, report and directory responses include Server-Timing headers. Measure the 95th percentile from the regions where staff use the portal. A slow first visit can include a Neon wake-up or network latency between the VPS and database.

For larger cohorts, measure query plans on a staging copy and introduce cursor pagination and separate finance summaries as needed. Before adding replicas, distribute invalidations after commit as described below. Short-lived snapshots currently expire independently on each process.

## Data needed for the production cutover

| Feature | Proposed storage and invariant | Reconciliation before switching the route |
|---|---|---|
| Books, circulation, fines | books and book_loans. Issue or return under a row lock in one transaction. Keep historical due dates, statuses, fines and verification state. | Compare ISBNs, open loans, available counts, borrower IDs and unpaid totals. |
| Library policy | library_settings with a single active policy | Compare lending limits, due-day calculations and fine caps. |
| Notices and inbox | notices referencing author and optional course, branch and recipient | Check scheduled visibility and recipient filters against the existing API. Coordinate independent Render and mobile writers at cutover. |
| Leave and faculty assignments | leave_requests and faculty_assignments referencing users and courses | Compare approval histories, date ranges, faculty assignments and role boundaries. |
| Exams and holidays | exams with ordered date-sheet entries. Holidays unique by branch and campus-local date. | Compare publication state, term assignments and calendar dates. |
| Inquiries | inquiries retaining status, source, contact details and creation time | Compare all status totals and preserve original IDs. |
| Attendance restore | attendance_archive with original row identity, reset batch, reason and timestamp | Restore a reset batch exactly once on staging and compare per-class attendance totals. |

## Caching and loading

Start with bounded per-process caching for shared catalogs. The staff directory uses a 30-second TTL and user edits invalidate its key. Process-local invalidation reaches one instance. For multiple instances, distribute invalidations after commit and use short TTLs as a fallback. Include role, campus, filters and cursor in keys for scoped data. Keep passwords, session responses and authorization decisions out of shared caches.

The current finance bundle loads students and transactions together. Split it into a summary query and paginated detail queries before increasing concurrency. For each list, order by a stable pair such as (created_at, id), return a cursor, and select only the columns shown. Use a separate export endpoint for full reports. Check query plans and existing indexes on staging before introducing an index.

Dashboard navigation has a route-segment skeleton. Client-side data fetching also needs an explicit initial loading state. Preserve displayed rows during background refresh and show failures separately from empty results. Timetable PDF and image export code loads on demand.

## Realtime design

A business write inserts a small event into an outbox in the same transaction. Each event contains its topic, resource ID and authorization scope. Exclude row contents. A worker reads committed outbox rows and publishes invalidations. Use a direct PostgreSQL connection for LISTEN/NOTIFY wake-ups and a pooled connection for normal queries. Periodically scan undelivered rows as a fallback. Mark delivery after publishing and tolerate duplicate delivery. An increasing sequence allocated before commit is insufficient as a high-water mark with concurrent writers.

One subscriber per application instance fans events out through authenticated Server-Sent Events. The server checks scope before delivery. Browsers debounce related invalidations and refetch the visible query. On reconnect, refetch the current snapshot before resuming updates. Keep unsubmitted form edits local. This database-wide stream requires schema and service work on staging before activation.

## Verification and release

1. Load a sanitized source export into an isolated staging database. Compare source IDs to existing PostgreSQL IDs and produce a conflict report. Preserve live rows when an ID or natural key conflicts.
2. Exercise every route with synthetic role-specific accounts. Include simultaneous circulation attempts, duplicate payment requests, attendance restore, expired sessions and reconnects. Compare old and new JSON responses for dates, aliases, empty lists and pagination.
3. Benchmark cold and warm navigation separately using the same representative dataset. Capture database time, response bytes, browser render time and p95 latency. Repeat with concurrent users. The current source scan establishes no speedup figure.
4. Switch one reconciled domain at a time. Coordinate the remaining Render writers with the browser cutover. Keep rollback routing available until reconciliation passes. Remove the runtime MongoDB dependency after the last route and external writer have moved.

## Page and API inventory

Source paths are listed for every page and API. The MongoDB marker reflects direct imports and dynamic imports in each handler. Helpers and remote services require separate review.

| Page group | Pages |
|---|---|
| academics | `/academics/branches/[id]/edit`, `/academics/branches/new`, `/academics/courses/[id]/edit`, `/academics/courses/new` |
| admissions | `/admissions/new` |
| dashboard | `/dashboard/academics/attendance`, `/dashboard/academics/branches/[id]`, `/dashboard/academics/courses/[id]`, `/dashboard/academics`, `/dashboard/academics/timetable`, `/dashboard/admissions/[id]`, `/dashboard/admissions`, `/dashboard/exams`, `/dashboard/finance/course-fees/[id]`, `/dashboard/finance`, `/dashboard/inquiries`, `/dashboard/lab/circulation`, `/dashboard/lab/inventory`, `/dashboard/lab/manage`, `/dashboard/lab/mapping`, `/dashboard/lab`, `/dashboard/leaves`, `/dashboard/library`, `/dashboard/notices`, `/dashboard`, `/dashboard/reports`, `/dashboard/seed-data`, `/dashboard/students/[id]/edit`, `/dashboard/students/[id]`, `/dashboard/students/create`, `/dashboard/students`, `/dashboard/students/promote`, `/dashboard/transport`, `/dashboard/users/[id]/details`, `/dashboard/users/[id]`, `/dashboard/users/create`, `/dashboard/users` |
| lab | `/lab/circulation`, `/lab/inventory`, `/lab/manage`, `/lab/mapping`, `/lab` |
| library | `/library/books`, `/library/circulation`, `/library/fines`, `/library/members`, `/library` |
| login | `/login` |
| office | `/office/admissions/[id]`, `/office/admissions`, `/office/attendance`, `/office/exams`, `/office/finance`, `/office/inquiries`, `/office/lab`, `/office/leaves`, `/office/notices`, `/office`, `/office/reports`, `/office/settings`, `/office/staff/[id]/details`, `/office/staff/[id]`, `/office/staff/create`, `/office/staff`, `/office/students/[id]/edit`, `/office/students/[id]`, `/office/students/create`, `/office/students`, `/office/timetable`, `/office/transport` |
| onboarding | `/onboarding` |
| Home | `/` |
| role-selection | `/role-selection` |
| staff | `/staff/attendance`, `/staff/exams/exams`, `/staff/exams`, `/staff/leave`, `/staff/notices`, `/staff`, `/staff/profile`, `/staff/students`, `/staff/timetable` |

| API | Methods | Direct MongoDB dependency |
|---|---|---|
| `/api/admin/leaves` | GET, PATCH | — |
| `/api/admin/notices` | GET, POST | — |
| `/api/applications/[id]` | GET, PATCH, DELETE | — |
| `/api/applications` | GET, POST | — |
| `/api/attendance/analytics` | GET | — |
| `/api/attendance/reset` | DELETE | — |
| `/api/attendance/restore` | POST | — |
| `/api/attendance` | GET, POST | — |
| `/api/auth/login` | POST | — |
| `/api/auth/logout` | POST, GET | — |
| `/api/auth/me` | GET | — |
| `/api/backup/postgres` | GET, POST | — |
| `/api/branches/[id]` | GET, PATCH, DELETE | — |
| `/api/branches` | GET, POST | — |
| `/api/clean` | GET (retired) | — |
| `/api/courses/[id]/fees` | PUT | — |
| `/api/courses/[id]` | GET, PATCH, DELETE | — |
| `/api/courses` | GET, POST | — |
| `/api/exams` | GET, POST, PUT, DELETE | — |
| `/api/faculty` | GET | — |
| `/api/finance/alerts` | GET, POST | — |
| `/api/finance/bundle` | GET | — |
| `/api/finance/categories` | GET, POST, PUT, DELETE | — |
| `/api/finance/payouts` | GET, POST | — |
| `/api/finance/receipts` | GET | — |
| `/api/finance/stats` | GET | — |
| `/api/finance/student-account/[id]` | GET | — |
| `/api/finance/student-account` | GET | — |
| `/api/finance/transactions/[id]` | DELETE | — |
| `/api/finance/transactions` | GET, POST | — |
| `/api/holidays` | GET, POST, DELETE | — |
| `/api/inquiries/[id]` | DELETE | — |
| `/api/inquiries/[id]/status` | PATCH | — |
| `/api/inquiries` | GET, POST | — |
| `/api/lab-inventory/[id]` | PUT, DELETE | — |
| `/api/lab-inventory` | GET, POST, PUT, DELETE | — |
| `/api/lab-issues/[id]` | PUT | — |
| `/api/lab-issues` | GET, POST, PUT, DELETE | — |
| `/api/lab-mapping` | GET, POST, PUT, DELETE | — |
| `/api/labs/[id]` | PUT, DELETE | — |
| `/api/labs` | GET, POST, PUT, DELETE | — |
| `/api/labs/stats` | GET | — |
| `/api/library/books/[id]` | PATCH, DELETE | — |
| `/api/library/books` | GET, POST, PUT, DELETE | — |
| `/api/library/circulation` | GET | — |
| `/api/library/issue` | POST | — |
| `/api/library/members` | GET | — |
| `/api/library/pay-fine/[id]` | PUT | — |
| `/api/library/return/[id]` | PUT, DELETE | — |
| `/api/library/seed` | POST | — |
| `/api/library/stats` | GET | — |
| `/api/library/students/search` | GET | — |
| `/api/library/verify` | POST | — |
| `/api/library-settings` | GET, POST | — |
| `/api/reports` | GET | — |
| `/api/seed/students` | GET, POST | — |
| `/api/seed/upload` | POST | — |
| `/api/staff/attendance/history` | GET | — |
| `/api/staff/attendance` | GET, POST | — |
| `/api/staff/attendance/students` | GET | — |
| `/api/staff/dashboard` | GET | — |
| `/api/staff/exams` | GET | — |
| `/api/staff/leave` | GET, POST | — |
| `/api/staff/my-students` | GET | — |
| `/api/staff/notices` | GET, POST | — |
| `/api/staff/profile` | GET, PATCH | — |
| `/api/staff/timetable` | GET | — |
| `/api/students/[id]/change-password` | POST | — |
| `/api/students/[id]` | GET, PUT, DELETE | — |
| `/api/students/batch-update` | PUT | — |
| `/api/students` | GET, POST | — |
| `/api/subject-lab-mapping` | GET, POST, PUT, DELETE | — |
| `/api/subjects` | GET | — |
| `/api/timetable/list` | GET | — |
| `/api/timetable` | GET, POST, DELETE | — |
| `/api/timetables` | GET, POST | — |
| `/api/transport/assign-student` | POST | — |
| `/api/transport/bus/[busId]` | PUT, DELETE | — |
| `/api/transport/bus` | POST | — |
| `/api/transport/buses` | GET | — |
| `/api/transport/month-payment` | POST | — |
| `/api/transport/seed` | POST | — |
| `/api/transport/students/search` | GET | — |
| `/api/transport/toggle-payment` | POST | — |
| `/api/transport/unassign-student` | POST | — |
| `/api/users/[id]/change-password` | POST | — |
| `/api/users/[id]` | GET, PUT, DELETE | — |
| `/api/users` | GET, POST | — |
| `/api/users/events` | GET | — |
| `/api/users/staff` | GET | — |

## Account-list realtime pilot

The checkout includes an optional account-list pilot. The admin page subscribes to `/api/users/events`. The handler verifies current access, shares one LISTEN connection per process with active subscribers, and sends a content-free invalidation. The page fetches a fresh authorized snapshot on connection and after a notification. A reconnect also refreshes the snapshot. This pilot does not provide durable event replay.

The SQL in `migrations/users-notifications.sql` installs the statement-level PostgreSQL trigger. Test it on an isolated database and configure a **direct, session-capable** `POSTGRES_LISTEN_URL` there. The pooled SQL URL is appropriate for queries. The preview has no listener URL and answers the subscription request with HTTP 204. No trigger was installed on the production database.


## Verification performed in this checkout

All 82 page routes, including the 32 under /dashboard, returned HTTP 200 with an HTML document on a separate loopback-only server using synthetic credentials. These checks cover initial server rendering. They do not measure client hydration, data completeness or the behavior of controls. The course-fee editor surfaced an asynchronous route-parameter warning during this run and now reads its ID with useParams.

Synthetic account create, duplicate rejection, sign-in, edit, password change, authorization and deletion were exercised in an isolated PGlite database. The proposed missing-domain schema was applied there. A separate trigger test confirmed that committed changes emitted an event and a rolled-back change emitted none. Production validation was read-only. Catalog metadata and schema tests do not establish parity with MongoDB records.


## Implementation status after the route conversion

All 90 Web Admin API route files are free of runtime MongoDB and Mongoose imports. The former Mongo-backed API domains now target the ten tables and the circulation view in the candidate schema. Legacy maintenance scripts still require MongoDB tooling. The production database has not received the candidate schema or source records. Reports distinguish unavailable notices from an empty inbox. Account-list realtime is opt-in. The database-wide event delivery described above remains a design.

Library circulation uses one atomic statement for stock reservation and loan creation, including foreign-key checks. A second return cannot increment stock again. Attendance restore now requires the batch ID from a successful reset, and a uniqueness conflict rolls back the entire restore. Only returned or unverified loan records can be removed. Office users can manage non-administrative staff roles; changes to privileged accounts require an administrator. The legacy destructive GET cleanup route returns HTTP 410.

Synthetic staging tests cover inquiry creation/status/deletion, leave ownership and approval, notice publication, lending policy, last-copy issuance, circulation statistics, member summaries and duplicate returns. The staff-directory preview responded in 1,383 ms on the first measured request, followed by 7, 4 and 4 ms with process memory warm. These local samples include framework overhead and are not production benchmarks.
