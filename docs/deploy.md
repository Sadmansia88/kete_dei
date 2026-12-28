# Going live

## 1. Supabase

1. Create a project in Mumbai (`ap-south-1`), the region nearest to Bangladesh. `apps/web/vercel.json` runs the web server in Mumbai too, so keep the two together.
2. Apply the migrations, without the seed data:
   ```bash
   pnpm supabase login
   pnpm supabase link --project-ref <project-ref>
   pnpm supabase db push
   ```
3. In the Auth URL settings, set the site URL to the live address.
4. Paste `supabase/templates/confirmation.html` and `recovery.html` into the matching email templates.
5. Connect an SMTP sender before inviting the public. Supabase's built-in sender is meant for testing and is tightly limited.

## 2. Vercel

Import the GitHub repository, set **Root Directory** to `apps/web`, and add:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key, marked Sensitive |
| `SITE_URL` | Only for a custom domain; otherwise Vercel's production address is used |

## 3. The site's address, for reminders

Run once in the SQL editor, so the database's clock knows where to deliver push alerts:

```sql
insert into private.settings values ('site_url', 'https://kete-dei.vercel.app')
on conflict (key) do update set value = excluded.value;
```

## 4. First admin

Register on the live site, confirm the email, then run the SQL in [Architecture](architecture.md#sessions-and-roles).
