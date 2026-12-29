# A Sam with a plan

AI wedding-planning app: couples enter their wedding details and get a
generated week-by-week timeline plus vendor-quote comparison.

This project has **no dependency on Replit** — it runs on any machine or host
with Node, Postgres, and API keys for Clerk (auth) and OpenAI.

## Stack

- **Frontend:** React 19 + Vite + Tailwind, Clerk for auth (`artifacts/marrymap`)
- **API:** Express 5, Drizzle ORM (`artifacts/api-server`)
- **DB:** PostgreSQL (`lib/db`)
- **AI:** OpenAI (`lib/integrations-openai-ai-server`)
- pnpm workspace, Node 24+, TypeScript 5.9

## Wedding state model

The current MVP intentionally supports one current wedding per authenticated
user. `GET /api/timelines/current` resolves that wedding from the Clerk session
and returns its timeline status, so browser storage is not the source of truth.
The dashboard therefore restores on a new browser or device after sign-in.

`POST /api/timelines/generate` reuses an existing wedding instead of creating a
second one. Both generation and current-wedding resolution choose the most
recent row deterministically if legacy data contains duplicates. Supporting
multiple weddings will require an explicit active-wedding field and selection
workflow; it is not implicit in the current data model.

## What you need to supply

Replit used to broker these; now you bring your own (all have free tiers):

- **Postgres** — local (Docker) or hosted (Neon, Supabase, RDS, …)
- **Clerk** — a Clerk application → `pk_...` / `sk_...` keys ([dashboard](https://dashboard.clerk.com))
- **OpenAI** — an API key ([platform](https://platform.openai.com/api-keys))

## Local development

Two processes: Vite (frontend) and the Express API. Vite proxies `/api` to the
API server so the browser sees one origin.

```bash
pnpm install

cp artifacts/api-server/.env.example artifacts/api-server/.env   # fill in
cp artifacts/marrymap/.env.example   artifacts/marrymap/.env     # fill in
```

Values that must line up across the two files:

- api-server `PORT=3001` ⇄ frontend `API_PROXY_TARGET=http://localhost:3001`
- `CLERK_PUBLISHABLE_KEY` (api) == `VITE_CLERK_PUBLISHABLE_KEY` (frontend)

Create the schema, then run both:

```bash
pnpm db:push                          # creates all tables

# terminal 1 — API (loads .env via node --env-file)
pnpm --filter api-server dev:local
# terminal 2 — frontend
pnpm --filter marrymap dev            # open http://localhost:5173
```

## Production (single Node server)

The API server also serves the built frontend, so production is **one process
on one port**.

```bash
pnpm install --prod=false

# Build both. The frontend needs its build-time env inlined:
PORT=8080 BASE_PATH=/ VITE_CLERK_PUBLISHABLE_KEY=pk_live_... \
  pnpm build:web

# Apply DB schema (once, and after schema changes)
DATABASE_URL=postgres://... pnpm db:push

# Run — set the runtime env, then start
PORT=8080 \
DATABASE_URL=postgres://... \
OPENAI_API_KEY=sk-... \
CLERK_SECRET_KEY=sk_live_... \
CLERK_PUBLISHABLE_KEY=pk_live_... \
  pnpm start
```

The server serves the frontend from `artifacts/marrymap/dist/public` by default
(override with `STATIC_DIR`). Deep links fall back to `index.html` for
client-side routing. Health check: `GET /api/healthz`.

This runs as-is on any Node host — a VPS, Docker, Render, Railway, Fly, etc.

## Environment reference

**api-server** (`artifacts/api-server/.env`)

| Var                        | Required    | Notes                                 |
| -------------------------- | ----------- | ------------------------------------- |
| `PORT`                     | yes         | Server port                           |
| `DATABASE_URL`             | yes         | Postgres connection string            |
| `OPENAI_API_KEY`           | yes         | OpenAI key                            |
| `OPENAI_BASE_URL`          | no          | Only for a proxy / compatible gateway |
| `CLERK_SECRET_KEY`         | yes         | Clerk secret key                      |
| `CLERK_PUBLISHABLE_KEY`    | yes         | Clerk publishable key                 |
| `CLERK_AUTHORIZED_PARTIES` | recommended | Comma-separated allowed app origins   |
| `STATIC_DIR`               | no          | Override built-frontend path          |

**frontend** (`artifacts/marrymap/.env`, build-time)

| Var                          | Required  | Notes                                     |
| ---------------------------- | --------- | ----------------------------------------- |
| `PORT`                       | yes (dev) | Vite dev server port                      |
| `BASE_PATH`                  | yes       | App base path — use `/`                   |
| `VITE_CLERK_PUBLISHABLE_KEY` | yes       | Same as api `CLERK_PUBLISHABLE_KEY`       |
| `API_PROXY_TARGET`           | no        | Dev only; default `http://localhost:3001` |

## Useful scripts

- `pnpm test` — run the deterministic API integration and authorization suites
- `pnpm typecheck` — full workspace typecheck
- `pnpm build:web` — build frontend + API for production
- `pnpm run ci` — run the same test, typecheck, and production-build gate as CI
- `DATABASE_URL=postgres://... pnpm ai:report` — print 30-day AI reliability
  and cost metrics as JSON (set `AI_REPORT_SINCE_DAYS` to change the window)
- `pnpm start` — run the single production server
- `pnpm db:push` — sync the Drizzle schema to `DATABASE_URL`
- [`docs/authorization-audit.md`](docs/authorization-audit.md) — API ownership
  boundaries and enforcement matrix
- [`docs/netlify-beta.md`](docs/netlify-beta.md) — deploy the private beta app
  as a second Netlify site without replacing the public landing page
- [`docs/mobile-web-preview.md`](docs/mobile-web-preview.md) — browser preview
  of the mobile app with sample data (`pnpm demo`), no Clerk/Postgres/OpenAI
- `pnpm demo` — start the mobile web preview (sample wedding data, phone frame)
- `pnpm demo:build` — static export of that preview for hosting

## Automated testing

The API uses Node's built-in test runner with `tsx` for TypeScript test files.
The critical-flow suite starts the real Express routers on an ephemeral local
port, provides deterministic in-memory database responses, and replaces OpenAI
completion calls with queued fixtures. It therefore needs no live Postgres,
Clerk, or OpenAI credentials.

Run the complete local/CI gate with non-production placeholder values:

```bash
PORT=4173 \
BASE_PATH=/ \
VITE_CLERK_PUBLISHABLE_KEY=pk_test_validation \
pnpm run ci
```

## AI reliability and cost reporting

Timeline generation and quote parsing write one `ai_workflow_runs` row per
attempt. Each row and its matching structured log include the workflow, model,
success or failure, safe failure category, latency, token usage, estimated
cost, attempt number, request ID, and run ID. Prompts, quote text, credentials,
and provider error messages are deliberately excluded from telemetry.

Timeline retries are bounded at 10 retries (11 total attempts). The original
HTTP request ID and a unique run ID travel with background jobs so dispatch,
execution, and completion logs can be correlated. Provider, timeout, JSON
parsing, output-validation, and application failures use separate categories.

Run the aggregate report against a configured database:

```bash
DATABASE_URL=postgres://... AI_REPORT_SINCE_DAYS=30 pnpm ai:report
```

The JSON report groups by workflow and model and shows success rate, p95
latency, total estimated cost, cost per completed workflow, unpriced attempts,
and categorized failures. GPT-5 nano estimates use the published standard text
token prices checked on 2026-09-08; review
[the model pricing page](https://developers.openai.com/api/docs/models/gpt-5-nano)
when changing models or pricing.
