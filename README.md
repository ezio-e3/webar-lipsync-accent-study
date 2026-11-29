# Listening study: accent familiarity × lip-sync fidelity in WebAR

Source code for the MSc thesis experiment. Participants watched a lecture
presented by a virtual presenter in mobile web augmented reality (WebAR), on
their own phones, under a 2 × 2 within-subject design:

- **Accent:** familiar vs unfamiliar
- **Lip-sync:** synchronised vs degraded (200 ms audio lead)

The eight clips are consecutive sections of one research-methods lecture.
The measures were a detection-response task (DRT, ISO 17488-style) for
cognitive load, Raw NASA-TLX (1 to 7) and multiple-choice comprehension
questions.

## Contents

| Path | What it is |
|---|---|
| `src/app/experiment/` | Participant-facing experiment flow (consent, checks, trials, questionnaires, debrief) |
| `src/components/` | WebAR view (three.js, device orientation), DRT probe, screens |
| `src/lib/` | Experiment state machine, counterbalancing (Williams Latin square), offline queue and sync, gaze calibration (MediaPipe), timing |
| `src/config/` | Stimulus, presentation, questionnaire and comprehension-question configuration |
| `src/app/api/` | Server-side API routes that write to the database |
| `sql/schema.sql` | Database schema (Supabase / PostgreSQL) with row-level security |
| `analysis/` | R analysis scripts and the verified analysis report |
| `docs/` | Data dictionary, methodology brief, technical decisions, deployment notes |

## Running locally

1. `npm install`
2. Copy `.env.local.example` to `.env.local` and fill in your own Supabase
   project URL and service-role key. Create the tables with `sql/schema.sql`.
3. Put the stimulus videos in `public/videos/`. The file names are listed
   in `src/config/stimulusConfig.json`. The videos are not included in this
   repository.
4. `npm run dev`

Built with Next.js 16, React 19, three.js, MediaPipe Tasks Vision and Supabase.
The study was deployed on Vercel.

## Not included

- Credentials and environment files
- Participant data and database exports
- Stimulus videos
