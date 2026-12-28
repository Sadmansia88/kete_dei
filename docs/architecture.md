# Architecture

```mermaid
flowchart TD
  Web["Web app (Next.js)<br/>httpOnly cookie"] --> API
  Mobile["Mobile app (Expo)<br/>bearer token"] --> API
  API["API /api/v1<br/>origin, sign-in, rate limit, validation"] -->|acts as the signed-in user| DB
  DB["Supabase PostgreSQL<br/>RLS, constraints, functions"]
  DB -. Phase 3 .-> RT["Realtime, push, SMS"]
  Pay["SSLCommerz, bKash, Nagad"] -. Phase 4, Edge Function .-> DB
```

## Decisions

1. **The database is the final guard.** The API validates and gives good errors, but RLS, grants and constraints hold even if someone calls Supabase directly.
2. **The browser never talks to Supabase.** Sign-in happens on the server and the session cookie is httpOnly. Phase 3 will give the browser a short-lived token for Realtime.
3. **The secret key does one job.** `serviceClient()` is used only by the rate limiter.
4. **Shared rules live in packages.** Web and mobile use the same Zod schemas, phone and money formatting, translations, API client and colours.
5. **Errors are codes.** The API returns `{ ok: false, error: { code, fields } }`; each app translates the code.
6. **The booking steps live in the address.** Back, refresh and signing in half-way all keep the customer's choices.
7. **Text colours differ from the brand palette.** #C9A66B on ivory has 2.0:1 contrast, so gold is a fill. `gold-ink` and `muted` are darker shades that pass 4.5:1.

## Sessions and roles

`profiles.platform_role` is `customer` or `super_admin`. Salon roles are rows in `salon_members`, so one person can own a salon, work at another and book at a third.

There is no screen for creating a super admin. Set the first one in the Supabase SQL editor:

```sql
update public.profiles set platform_role = 'super_admin'
where id = (select id from auth.users where email = 'you@example.com');
```

## Before going live

- Set `SITE_URL` to the https address. Session cookies become `Secure` only then.
- Copy the two templates in `supabase/templates` into the hosted project's email settings and connect an SMTP sender.
- Web sign-ins reach Supabase Auth from the server's address, so review the hosted project's per-IP auth limits. The app has its own limits per visitor and per email.
- The API trusts `x-forwarded-for`, which is right on Vercel. Behind another proxy, make sure that proxy overwrites the header.
- Do not load `seed.sql` into the hosted project: its passwords are public.
