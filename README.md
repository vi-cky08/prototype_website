# Prototype Design

## Hosting

The React/Vite site deploys to GitHub Pages from the `main` branch through
`.github/workflows/deploy.yml`. The project site URL is:

https://vi-cky08.github.io/prototype_website/

The frontend uses the Supabase publishable key. It is designed to be public;
authorization is enforced by Row Level Security and the Edge Function. Never
put a Supabase secret key or service-role key in frontend code.

## Supabase setup

The Supabase project is `nxklojjyppnchummwkzg` in `eu-west-1`. The schema and
RLS policies are recorded in `supabase/migrations`. The profile row is created
automatically when a Supabase Auth user signs up.

In Supabase Authentication URL Configuration, set the Site URL to:

`https://vi-cky08.github.io/prototype_website/`

Add these Redirect URLs:

- `https://vi-cky08.github.io/**`
- `http://localhost:5173/**`

The first account must be promoted once to the initial superadmin. Register
with the intended owner email, confirm the email if confirmation is enabled,
then run this query in the Supabase SQL editor, replacing the address:

```sql
update public.profiles
set role = 'superadmin', status = 'approved', is_active = true
where lower(email) = lower('owner@example.com')
  and role is null
  and status = 'pending';
```

After that, the superadmin can create administrators in the site. The
`create-admin` Edge Function checks the signed-in user's database role and
uses Supabase's server-side secret key to create Auth accounts. The secret
key is never included in the frontend.

For local development, copy `.env.example` to `.env` and run:

```sh
npm ci
npm run dev
```

The Supabase profile table mirrors the previous MongoDB user fields and
approval states. Passwords are stored and verified by Supabase Auth rather
than copied into the profile table.
