# Testing

| Command | Covers | Needs |
|---|---|---|
| `pnpm test` | Phone, money, hours, permissions, validation, mobile session storage | nothing |
| `pnpm test:db` | RLS for every role, tenant isolation, racing requests, payment rules | local Supabase |
| `pnpm test:e2e` | The full owner, admin, staff and visitor journey in a browser | local Supabase and `pnpm build` |

`pnpm test:db` reads these variables. `pnpm supabase status` prints the values:

```
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=…
SUPABASE_SECRET_KEY=…
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

Both database suites write test records. Run them against a local stack only, then `pnpm db:reset`.

For browser tests, install Chromium once with `pnpm --filter @ketedei/web exec playwright install chromium`.

## Phase 1 results, 28 December 2026

25 unit, 36 database and 10 browser tests passed. They ran against PostgreSQL 16 with Supabase Auth 2.180 and PostgREST 13 started individually, because Docker images were not reachable. The full Supabase CLI stack uses PostgreSQL 17 and has not been run yet.

The mobile app type-checks and bundles for Android and iOS. It has not been opened on a phone or simulator.

## Acceptance criteria

| # | Criterion | Status |
|---|---|---|
| 1 | Register and log in | Done on web; mobile not tried on a device |
| 2 | Owner registers a salon | Done |
| 3 | Admin verifies salons | Done |
| 4 | Discover verified salons | Partly: list and page work; search and nearby in Phase 2 |
| 5, 6 | Book, receive a serial | Phase 2 |
| 7, 8, 9 | Live tracking, call next, turn alerts | Phase 3 |
| 10, 11 | Appointments, conflicts prevented | Phase 2; the conflict constraint is in place and tested |
| 12 | Manage barbers | Phase 2 |
| 13 | Manage services | Done |
| 14 | Walk-ins | Phase 3 |
| 15 | Cancel bookings | Phase 2 |
| 16, 17 | Reviews, analytics | Phase 4 |
| 18 | Multi-tenant security | Done for Phase 1 data; retest as features arrive |
| 19 | Web and mobile share logic | Done for Phase 1 |
| 20 | Phone, tablet and desktop | Done for Phase 1 web screens |
