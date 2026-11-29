# Deployment

**Live study:** https://listening-study-xi.vercel.app (redirects to `/experiment`)
**Researcher mode:** https://listening-study-xi.vercel.app/experiment?researcher=1
(diagnostics, "skip trial", queue backup on the debrief, reset after an interrupted session)

- Vercel project: `listening-study` (account ezio-e3). The name is neutral on
  purpose, because it appears in the URL participants see.
- Deployed 2026-10-08 from the local folder with the Vercel CLI (no Git).
- Environment variables (Production + Preview, stored as Sensitive):
  `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. They are never uploaded from
  `.env.local` (`.vercelignore`).
- `vercel.json` pins the framework to Next.js (without it, a CLI-created project
  deploys as static files and every page/API returns 404).
- On the deployed site the development test pages (`/ar-demo`, `/gaze-spike`,
  `/debug-chroma`, `/preload-demo`) redirect to the study (`next.config.ts`).

## Redeploy after a change
```
cd webar-app
npx tsc --noEmit && npx eslint src && npx next build   # must pass
vercel deploy --prod --yes
```
If a change touches the database, run the new block of `sql/schema.sql` in
Supabase **before** redeploying.

## Before real data collection
1. Finish online testing.
2. Export any test data you want to keep, then run
   `sql/reset_for_data_collection.sql` (deletes ALL data and restarts the
   counterbalancing sequence at participant 1).
3. Freeze the exclusion criteria (bump `EXCLUSION_CRITERIA.version`) and
   redeploy.

## Limits to keep in mind
- **Bandwidth:** each session downloads ~175 MB of video. Vercel's free
  (Hobby) plan includes about 100 GB/month of transfer, roughly 550 sessions.
  Plenty for a pilot; check usage in the Vercel dashboard during the main
  study.
- **Supabase free tier** pauses a project after about a week with no activity.
  Open the Supabase dashboard (or run a test session) before any data
  collection day.
- Vercel's Hobby plan is for non-commercial use, which covers academic research.
