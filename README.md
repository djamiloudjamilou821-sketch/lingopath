# LingoPath — Full-Stack Duolingo Clone

A production-ready, mobile-first, gamified language learning web application built with **Next.js 14 (App Router, TypeScript, Tailwind CSS)**, **Supabase (PostgreSQL, Auth, Row Level Security)**, **Cloud/Browser TTS**, and **PWA Offline Sync**.

## Supported Courses (6 Languages)

Each language includes **2 Units × 3 Lessons × 5 Exercises** (180 total exercises seeded):
1. **Spanish** (`es`)
2. **English** (`en`)
3. **Hausa** (`ha`)
4. **Zarma (Niger)** (`dje`)
5. **Mandarin Chinese** (`zh`)
6. **French** (`fr`)

Exercise types mixed across lessons:
- **Multiple Choice** (4 selectable card options)
- **Word-Bank Translation** (tap shuffled tiles to build the sentence)
- **Fill-in-the-Blank** (complete the sentence with selectable chips)

## Architecture & Key Features

- **Tactile Gamified UI**: Rounded buttons with 3D bottom borders, emerald/coral/amber/sky status palette, bottom tabs on mobile, side navigation on desktop.
- **Google OAuth + Automatic Profile Trigger**: Signs in with Google via Supabase Auth and automatically creates a `profiles` row via the `on_auth_user_created` PostgreSQL trigger.
- **Row Level Security (RLS)**: Public read-only curriculum tables; strict per-user write/read isolation on progress, quest progress, and friendships.
- **Audio & TTS (`/api/tts`)**: Supports **OpenAI TTS**, **Google Cloud TTS**, or **ElevenLabs** via `.env` with bounded in-memory caching. Gracefully falls back to the browser's `speechSynthesis` API when `TTS_API_KEY` is blank or offline.
- **Offline Support (PWA)**: Service worker (`public/sw.js`), Web App Manifest (`public/manifest.json`), IndexedDB course pack storage, and an automatic offline sync queue (`POST /api/sync`) with idempotent `client_event_id` deduplication.

## Folder Structure

```text
lingopath/
├── public/
│   ├── icons/ (icon-192.svg, icon-512.svg)
│   ├── manifest.json
│   ├── offline.html
│   └── sw.js
├── supabase/
│   ├── migrations/001_initial_schema.sql
│   └── seed.sql
├── src/
│   ├── app/
│   │   ├── (app)/
│   │   │   ├── layout.tsx
│   │   │   ├── learn/page.tsx
│   │   │   ├── lesson/[lessonId]/page.tsx
│   │   │   ├── leaderboards/page.tsx
│   │   │   ├── quests/page.tsx
│   │   │   ├── friends/page.tsx
│   │   │   └── profile/page.tsx
│   │   ├── api/
│   │   │   ├── courses/[courseId]/offline-pack/route.ts
│   │   │   ├── hearts/refill/route.ts
│   │   │   ├── quests/claim/route.ts
│   │   │   ├── sync/route.ts
│   │   │   └── tts/route.ts
│   │   ├── auth/callback/route.ts
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   ├── lib/
│   │   ├── supabase/ (client.ts, server.ts, admin.ts, middleware.ts)
│   │   ├── audio.ts
│   │   ├── offline-db.ts
│   │   └── utils.ts
│   ├── middleware.ts
│   └── types/database.ts
├── .env.example
├── next.config.mjs
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── vercel.json
```

---

## Step 1: Create the Supabase Project & Run SQL

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard.
3. Copy and run **`supabase/migrations/001_initial_schema.sql`**. This creates all tables, enums, indexes, RLS policies, the `handle_new_user()` profile trigger, and the `weekly_leaderboard` view.
4. Copy and run **`supabase/seed.sql`**. This idempotently seeds all 6 courses, 12 units, 36 lessons, 180 exercises, and 3 daily quests.
5. Go to **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY`

---

## Step 2: Enable Google OAuth (Google Cloud Console + Supabase)

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project.
2. Configure **OAuth consent screen** (External, add your app name and email).
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID** (Web application).
4. Add your **Authorized redirect URI**:
   - `https://<YOUR-SUPABASE-PROJECT-REF>.supabase.co/auth/v1/callback`
5. Copy the **Client ID** and **Client Secret**.
6. In Supabase Dashboard, go to **Authentication → Providers → Google**, toggle **Enable Sign in with Google**, and paste the Client ID and Client Secret.
7. In **Authentication → URL Configuration**:
   - Set **Site URL** to your production URL (or `http://localhost:3000` for local dev).
   - Add **Redirect URLs**:
     - `http://localhost:3000/auth/callback`
     - `https://<YOUR-VERCEL-DOMAIN>/auth/callback`

---

## Step 3: Local Development

```bash
npm install
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
# Optionally set TTS_PROVIDER (openai | google | elevenlabs) and TTS_API_KEY
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Step 4: Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add these **Environment Variables** in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (your deployed Vercel URL)
   - `TTS_PROVIDER` (`openai`, `google`, or `elevenlabs` — optional)
   - `TTS_API_KEY` (optional; leave blank for browser `speechSynthesis` fallback)
4. Click **Deploy**.
5. Add your final Vercel domain callback URL (`https://your-app.vercel.app/auth/callback`) to Supabase **Authentication → URL Configuration**.

---

## Verification Commands

```bash
npm run typecheck
npm run lint
npm run build
```
