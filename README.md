# Kete Dei · কেটে দেই

**Your Style. Your Time.** A multi-salon booking and live-queue platform for Bangladesh.

**Status: Phase 4 of 6.** Live at https://kete-dei.vercel.app. Salons, barbers, search, live serials, appointments, cancelling, rescheduling, walk-ins, calling, live updates, turn alerts, payment records, revenue, customers, reviews, complaints and the full admin area work on the web. Online payment through bKash, Nagad or SSLCommerz is not built: it needs merchant accounts. The mobile app is Phase 5.

## Run it

You need Node 22, pnpm 10 and Docker Desktop.

```bash
pnpm install
pnpm db:start
pnpm db:reset
cp apps/web/.env.example apps/web/.env.local
pnpm supabase status      # copy the publishable and secret keys into .env.local
pnpm dev                  # http://localhost:3000
```

Confirmation and reset emails arrive in the local mailbox at http://127.0.0.1:54324.

| Development account | Role |
|---|---|
| admin@ketedei.test | Super admin |
| owner@ketedei.test | Owns one verified and one waiting salon |
| barber@ketedei.test | Has an invitation to accept |
| customer@ketedei.test | Customer |

All four use the password `KeteDei-dev-2026`. They exist only in local seed data.

## Mobile

```bash
cp apps/mobile/.env.example apps/mobile/.env   # publishable key only
pnpm dev:mobile
```

On a real phone, replace `127.0.0.1` and `localhost` with your computer's network address. The mobile app has sign-in, sign-up and account screens; the rest is Phase 5.

## Read next

[Architecture](docs/architecture.md) · [Database](docs/database.md) · [API](docs/api.md) · [Testing and acceptance status](docs/testing.md) · [Going live](docs/deploy.md)
