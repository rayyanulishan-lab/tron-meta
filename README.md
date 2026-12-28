# TRON Meta

TRON Meta is a Vite + React trading platform with Supabase authentication, storage, database logic, and Edge Functions.

## Production deployment

This repository is prepared for Vercel:

- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- SPA rewrites are included in `vercel.json`

Add the public frontend settings from `.env.example` to the Vercel project environment variables. Never add service-role keys, admin passwords, or other private secrets to the repository or browser-exposed variables.

## Backend

The Supabase project is represented in this repository by:

- `supabase/migrations/` for database schema, RLS, storage policies, and data fixes
- `supabase/functions/` for deployed Edge Functions
- `supabase/config.toml` for function JWT settings

The browser uses the Supabase publishable/anonymous key. Privileged operations stay inside Edge Functions.

## Local checks

```sh
npm install
npm run typecheck
npm run build
```
