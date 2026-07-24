# CreatorMe

India-first creator support platform: fans support creators with **UPI**, unlock posts, and chat. Creators keep **100%** — no platform cut on UPI payments.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- Turso (libSQL) for data
- Session cookies + bcrypt auth
- UPI deep links + QR codes

## Setup

1. Copy env template and fill values (never commit secrets):

```bash
cp .env.example .env.local
```

Required variables:

| Variable | Description |
|---|---|
| `TURSO_DATABASE_URL` | Turso database URL |
| `TURSO_AUTH_TOKEN` | Turso auth token |
| `SESSION_SECRET` | Long random string for session cookies |

Optional (for seeding an admin on migrate):

| Variable | Description |
|---|---|
| `ADMIN_EMAIL` | Admin login email |
| `ADMIN_PASSWORD` | Admin password (8+ chars) |
| `ADMIN_NAME` | Display name |

2. Install & migrate:

```bash
npm install
npm run db:migrate
```

3. Run:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy on Vercel

1. Import this GitHub repo in Vercel.
2. Add the same environment variables in **Project Settings → Environment Variables**.
3. Deploy. No build command changes needed (`next build`).

After first deploy, run migrations locally (or via a one-off script) against the same Turso database:

```bash
npm run db:migrate
```

## Flow

1. Creator registers → Dashboard → set **UPI ID** + support price → publish locked posts
2. Fan pays via UPI QR / app → pastes **UTR**
3. Creator confirms payment → fan unlocks posts and can message the creator

Fans track support payments on **Account**. Admins use **`/admin`** after an admin user is seeded.

## Secrets

- `.env.local` and `tursocreds.txt` are gitignored
- Only `.env.example` (placeholders) is committed

## Test

With the dev server running and admin env set:

```bash
npm run test:e2e
```
