# Duka Manager

Production shop management for a family-run general shop in Kenya. Built mobile-first as
an installable PWA. Money is integer cents (KES × 100) end-to-end. Africa/Nairobi for any
date grouping.

> Currently at **Milestone M1 — Foundation**. See the build spec for the full roadmap.

## Stack

Next.js 14 (App Router) · TypeScript strict · Tailwind + shadcn-style primitives ·
Drizzle ORM · Neon Postgres · Auth.js v5 (credentials) · Vitest.

## Local development

```bash
npm install
cp .env.example .env.local        # then edit
# 1. Create a Neon database, paste the pooled URL into DATABASE_URL.
# 2. Generate a secret:  openssl rand -base64 32  -> AUTH_SECRET.
npm run db:generate               # produces SQL migrations from schema
npm run db:migrate                # ensures pg_trgm + applies migrations
npm run db:seed                   # creates the singleton settings row + first user
npm run dev
```

Visit http://localhost:3000 and sign in with `SEED_USER_EMAIL` / `SEED_USER_PASSWORD`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Next dev server |
| `npm run build` | Production build |
| `npm run test` | Run Vitest once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run db:generate` | Generate SQL migrations from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` (also creates `pg_trgm`) |
| `npm run db:push` | Push schema directly without migration files (dev only) |
| `npm run db:studio` | Open Drizzle Studio |
| `npm run db:seed` | Seed the singleton `app_settings` row and the initial user |

## Environment variables

See `.env.example`. Minimum to boot M1: `DATABASE_URL`, `AUTH_SECRET`, `SEED_USER_EMAIL`,
`SEED_USER_PASSWORD`.

## Deploy (Vercel)

1. Import the repo, set the env vars above (production values).
2. First deploy: run `npm run db:migrate` and `npm run db:seed` against the production
   Neon URL from your machine. Neon's branching feature is recommended for staging.
3. Subsequent deploys: just push. Migrations are not auto-applied — run `db:migrate`
   intentionally when schema changes ship.

Neon free tier includes 7-day point-in-time recovery; the JSON backup feature in M10
adds belt-and-suspenders.

## Money math invariants

- All money fields are integer **cents**. Floats never touch money.
- All weights are integer grams.
- Cost basis is **frozen** at sale time — `sale_items.unit_cost_cents` is the permanent
  source of truth for that line.
- Restocks of `each` items use **weighted-average** cost.
- Repacks allocate parent cost by **weight ratio** at repack time.

See `src/lib/money.ts` and the upcoming `src/lib/stock.ts`. Tests under `*.test.ts`.

## Project structure (M1)

```
src/
├── app/
│   ├── (auth)/login/        Public sign-in page
│   ├── (app)/               Authenticated app shell
│   │   ├── layout.tsx       Sidebar (desktop) + bottom nav (mobile)
│   │   ├── page.tsx         Dashboard
│   │   └── ...              Sell, Stock, Customers, M-PESA, Reports, Settings
│   └── api/auth/[...]       Auth.js handlers
├── components/              UI primitives + nav + theme
├── db/
│   ├── schema.ts            Drizzle schema (full §4 of the spec)
│   ├── client.ts            Neon HTTP driver
│   ├── migrate.ts           Run migrations + pg_trgm
│   └── seed.ts              First user + app_settings
├── lib/
│   ├── auth.ts              Auth.js v5 config
│   ├── money.ts             cents helpers, weighted-avg cost, margin
│   └── cn.ts                tailwind-merge helper
└── middleware.ts            Auth gate for non-public routes
```

## Roadmap

M1 Foundation · M2 Catalog · M3 Repacks & loose-pack · M4 Sell (online) · M5 Customers ·
M6 Offline & PWA · M7 Family · M8 M-PESA agent · M9 Reports · M10 Backup & polish ·
M11 Android SMS listener (separate project).
