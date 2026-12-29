# Maya ERP Web Admin handoff

This document is the starting point for a new developer or coding chat. It describes the standalone website repository, the latest completed work, production constraints, and safe next steps.

## Repository and current release

- Repository: https://github.com/Rohitsengar02/weberpadmin
- Branch: `main`
- Latest completed code: commit `07d98b6` (portal access, navigation, lab CRUD fixes).
- Previous performance and admin UI work: `de84d72`.
- This checkout's configured Git remote points to a different monorepo. To fetch the standalone site, clone the URL above. To push from a checkout that has the wrong `origin`, specify the standalone URL explicitly.
- App root is the repository root. It is the extracted `mayacollage/webadmin` Next.js application.

Clone and start:

```bash
git clone https://github.com/Rohitsengar02/weberpadmin.git
cd weberpadmin
npm ci
cp .env.example .env.local # only if the repository supplies the template
# Put valid, privately managed values in .env.local. Never commit it.
npm run dev
```

For a production build, use `npm run build` and `npm run start`. The project uses Next.js 16, React, TypeScript, Tailwind CSS, PostgreSQL through Neon, optional Upstash Redis, JWT cookies, and bcrypt password verification. The exact scripts are in `package.json`. Local development needs a working `DATABASE_URL` and `JWT_SECRET`. Redis is optional for one process.

## Project structure

```text
weberpadmin/
├── docs/                 PostgreSQL migration and system design notes
├── migrations/           Candidate SQL migrations; review before applying
├── public/               Logos, campus imagery and other static assets
├── scripts/              Import, export, cache and database maintenance tools
├── src/
│   ├── app/
│   │   ├── api/          Next.js API route handlers, grouped by domain
│   │   ├── dashboard/    Admin pages
│   │   ├── office/       Office and accounts workspace
│   │   ├── staff/        Faculty/staff workspace
│   │   ├── library/      Book catalog, lending, borrowers and student lookup
│   │   ├── lab/          Labs, inventory, circulation and subject assignments
│   │   ├── login/        Shared role-aware sign-in
│   │   └── role-selection/
│   ├── components/       Shared navigation, portal frame and interface components
│   └── lib/              PostgreSQL, authentication, caching, fee and domain helpers
├── package.json
└── next.config.ts
```

Common API paths include `/api/auth`, `/api/students`, `/api/applications`, `/api/attendance`, `/api/finance`, `/api/labs`, `/api/lab-inventory`, `/api/library`, `/api/staff`, `/api/users`, `/api/transport`, `/api/timetable`, and `/api/reports`. Dynamic route files under each domain handle record IDs.

## Panels and authentication

The role selection offers Admin, Office, Staff, Library and Lab. Successful sign-in verifies the user's database password and role, sets an HTTP-only `auth_token` JWT cookie, and routes to the role's portal. The proxy checks the token, portal access and API role before requests reach pages or handlers. Existing handlers retain their own record access checks.

Recent read-only inspection of production users found 1 Admin account, 21 Staff accounts and 1 Library account. No Office or Lab Assistant accounts were found then. These counts can change. Get current emails from authenticated User Management. Passwords are hashes in PostgreSQL and cannot be recovered. Reset a forgotten password through the account management workflow.

The code honors `WEBADMIN_ADMIN_ONLY=1` by restricting access to Admin. Set it to `0` (or remove it) in the service environment to use other panels. Check the actual Hostinger systemd service environment before changing it.

## Data and production boundaries

PostgreSQL is the intended source of truth. The application's configured Neon/PostgreSQL service already contains the existing production records. Previous inspection confirmed core tables for users, students, applications, courses, branches, attendance, timetables, finance, labs and buses. Keep the live records intact.

At the last read-only schema inspection, these supporting tables were absent: `books`, `book_loans` (and its `library_circulation` view), `library_settings`, `notices`, `leave_requests`, `faculty_assignments`, `exams`, `holidays` and `inquiries`. The candidate schema is documented in `migrations/staging-admin-domains.sql`. Its presence in a migration does not mean it has been applied. The non-admin UI now shows a clear setup state for panels that depend on missing tables. Library student lookup reads the existing student rows.

Do not run seed, import, repair, reset, cleanup, backup-restore or migration scripts against production unless the user specifically authorizes the operation and a reviewed plan preserves current data. User instruction for this project is to keep the working production data untouched. Use an isolated database for CRUD checks. Inspect migration SQL and verify table counts before any future production data work.

For safe local integration, create or provision a dedicated staging database. Set `DATABASE_URL` to it, set a unique `JWT_SECRET`, and use `CACHE_MODE=memory`. To prevent accidental writes when pointing at a production-data preview, `POSTGRES_READ_ONLY=1` enables a read-only shared PostgreSQL pool and the proxy rejects non-auth write calls. It is not a substitute for using a read-only database role, and any route using another driver should be reviewed too.

### Environment variable names

Use names only here. Values belong in the Hostinger service environment or a private local `.env.local`, never in this file or Git.

- Required: `DATABASE_URL`, `JWT_SECRET`.
- Optional cache: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, or `CACHE_MODE=memory`.
- Optional deployment controls: `POSTGRES_READ_ONLY`, `POSTGRES_TRANSPORT`, `WEBADMIN_ADMIN_ONLY`.
- Check source for any integration-specific variables before enabling that integration.

Database, Redis, Cloudinary and other keys shared in earlier chat are credentials. They are intentionally omitted here. Rotate exposed secrets and store replacements privately. Do not paste them into another chat, issue or commit.

## Fees and financial data

The fee system stores student fee structures in the PostgreSQL `students` table, including `fees`, `total_fee`, `paid_fee` and related balances. Completed payment records live in `fee_transactions`. Other finance tables include `fee_categories`, `fee_alerts` and `payouts`. Course defaults and semester structures live in `courses`. `src/lib/directoryFees.ts` is the shared fee reconciliation logic used by the student directory.

The app shows actual amounts read from the database. It does not have a single fixed project price, hosting fee, or universal student fee schedule. Fees vary by student/course records. Review financial amounts only within authorized account access. Do not put live student fee data into a handoff document or test fixture. See `docs/postgresql-admin-design.md` for the data and performance design.

## Work completed

1. Extracted the webadmin website into the standalone GitHub repository, preserving its original files.
2. Reworked Admin login, dashboard and student directory to a blue-and-white theme. Dashboard charts load on demand. The roster uses a paginated SQL response with search, filters, fees and expanded course groups. Login begins dashboard loading during navigation.
3. Added short-lived bounded in-process report, finance and directory snapshots, shared concurrent reads, Neon HTTP reads where configured, and timing headers on key endpoints. Redis is optional for a single process.
4. Added a consistent responsive shell for Office, Staff, Library and Lab, role-aware sign-in and navigation. Added Library student lookup and Staff assigned-student detail pages.
5. Fixed Lab subject assignment create, edit and remove flows against live course and branch catalog data. Fixed Library circulation request fields and removal of a destructive “clear all books” action.
6. Added production-safe documentation to `docs/postgresql-admin-design.md`.

Validation previously completed on synthetic or isolated fixtures: production build, desktop/mobile UI flow, role sign-in, admin account CRUD, lab inventory and mapping CRUD, library lending and return, inquiry CRUD, leave submission/review, and read-only production query sizes. Results demonstrate fixture behavior. They do not establish successful Hostinger deployment or complete production data coverage.

## Current gaps and next work

- The new commits are in GitHub `main`. Hostinger deployment was not completed. SSH to the VPS on port 22 was refused from the prior workspace. Deploy from the VPS terminal after checking its current directory, Git remote, service user, environment and service configuration.
- Non-admin accounts need to exist in the `users` table with the correct roles. Current role counts are only historical observations.
- Missing library, notice, leave, inquiry, exam, holiday and assignment tables need a deliberate data and migration plan. Do not apply the candidate schema to production blindly.
- Continue auditing every Office, Staff, Library and Lab page/API for accurate role scope, real database-backed values, working forms and clear unavailable/error states. Never use invented demo data to hide missing records.
- Test the new `src/proxy.ts` role/API permissions with representative allowed and denied requests before expanding its rules. Keep accountant scope restricted to accounts/reports/settings.
- Confirm dashboard and student performance from a real Hostinger browser session after deployment. The under-one-second goal was measured locally on selected API responses, not established for end-to-end login on the VPS.
- Compare migrations against production metadata on a read-only connection and use a separate staging database for each write test. Preserve IDs, financial history, enrollment records and existing balances.

## Hostinger notes

The documented service used in the prior deployment was `weberpadmin.service`, running the app from `/home/mayaerp/weberpadmin` on localhost port 3000 behind Caddy for `mayaerp.tech`. Confirm these details on the server first. The last attempted direct SSH connection was refused, so do not claim the website is running the current GitHub release until a successful deployment and HTTP check confirm it.

From the VPS terminal, after verifying the paths and service user:

```bash
cd /home/mayaerp/weberpadmin
sudo -u mayaerp -H git pull --ff-only origin main
sudo -u mayaerp -H npm ci
sudo -u mayaerp -H npm run build
sudo systemctl restart weberpadmin
sudo systemctl --no-pager --full status weberpadmin
curl --fail --silent --show-error --output /dev/null --write-out '%{http_code}\n' https://mayaerp.tech/role-selection
```

Do not echo environment-file contents into chat or logs. Do not run migrations as part of a routine application deploy.

## Prompt for the next coding chat

Clone `https://github.com/Rohitsengar02/weberpadmin.git`, read `AGENTS.md`, `README.md`, this handoff file and `docs/postgresql-admin-design.md`, then inspect the current Git state and code before making changes. Work from the latest `main`. Continue the unfinished non-admin portal audit. Preserve the existing blue-and-white theme and role boundaries. Use PostgreSQL-backed records and existing APIs, fix real gaps, and test writes only against an isolated database. Do not change or delete any production records. Never expose secrets, passwords, student PII or financial data in the handoff or test output. Report exactly what is implemented, tested, and still blocked.
