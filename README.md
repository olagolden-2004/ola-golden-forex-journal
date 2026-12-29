# OLA GOLDEN FOREX JOURNAL

Professional dark navy and gold trading journal, built with React + Vite and installable as a PWA.

## Run locally
1. Install Node.js.
2. Run `npm install`
3. Copy `.env.example` to `.env` and add Supabase project URL and anon key.
4. Run `npm run dev`

## Supabase cloud setup
1. Create a Supabase project.
2. Open SQL Editor and run `supabase/schema.sql`.
3. Copy Project URL and anon/public key into Vercel Environment Variables:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
4. Redeploy.

The dashboard and journal can be previewed without Supabase; records are then saved in this browser only. Cloud sync requires a signed-in Supabase user. Authentication UI and screenshot uploads are planned for the next build stage.

## Deploy
Import this repository into Vercel. Framework: Vite. Build command: `npm run build`. Output directory: `dist`.
