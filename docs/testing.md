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

## Results, 28 December 2026

35 unit, 88 database and 44 browser tests passed. They ran against PostgreSQL 16 with Supabase Auth 2.180 and PostgREST 13 started individually, because Docker images were not reachable. Photo uploads were tested against a small stand-in for Supabase Storage that applies the same database policies. Live updates were tested against a small stand-in for Supabase Realtime that uses the same listening rules. Push alerts were tested up to the point where they leave our server; no real phone has received one yet.

The mobile app type-checks. It has not been opened on a phone or simulator, and has no booking screens yet.

## Acceptance criteria

| # | Criterion | Status |
|---|---|---|
| 1 | Register and log in | Done on web; mobile not tried on a device |
| 2 | Owner registers a salon | Done |
| 3 | Admin verifies salons | Done |
| 4 | Discover verified salons | Done |
| 5, 6 | Book, receive a serial | Done: 60 simultaneous requests, no duplicate or missing number |
| 7, 8, 9 | Live tracking, call next, turn alerts | Done on the web; push alerts still need a check on a real phone |
| 10, 11 | Appointments, conflicts prevented | Done: 20 people racing for one time, one wins |
| 12 | Manage barbers | Done |
| 13 | Manage services | Done |
| 14 | Walk-ins | Done |
| 15 | Cancel bookings | Done, and appointments can be moved |
| 16, 17 | Reviews, analytics | Done; totals are checked against the rows they come from |
| 18 | Multi-tenant security | Done for Phases 1 to 4; retest as features arrive |
| 19 | Web and mobile share logic | Done for Phase 1 |
| 20 | Phone, tablet and desktop | Done for all web screens so far, in both languages |
