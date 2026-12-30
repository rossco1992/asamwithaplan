# Mobile web preview (demo mode)

A browser preview of the real Expo app in `artifacts/marrymap-mobile`, so you
can click through onboarding, the journey map, milestones, tasks, date changes,
and the partner flow without rebuilding a native binary or supplying Clerk,
Postgres, or OpenAI credentials.

This is **not** the Netlify beta site in [`netlify-beta.md`](netlify-beta.md)
(that still needs real credentials and leaves the public landing page alone).
The public site at asamwithaplan.com stays on `landing/` via the root
`netlify.toml`.

## How it works

- Start or build with `EXPO_PUBLIC_DEMO_MODE=1`.
- Clerk is not mounted; a local demo session stands in for sign-in.
- `/api` calls are answered in-memory with sample plan data and the same
  journey scheduling math the API uses.
- Onboarding starts with an **event type** picker (wedding, birthday, baby
  shower). Shared fields stay date / location / headcount / vibe; each type
  supplies its own questions, milestones, and copy. This is preview-only —
  production onboarding and the real API are unchanged.
- Production, TestFlight, and the `/app/` PWA build never set the flag, so
  real authentication and the real API stay unchanged.

## Run locally (one command)

From the repo root:

```bash
pnpm demo
```

Then open the URL Expo prints (usually `http://localhost:8081`). Resize the
browser to a phone width, or leave it wide — the preview centers a phone-sized
frame on larger screens.

## Build a hostable folder

```bash
pnpm demo:build
```

Writes a static site to `artifacts/marrymap-mobile/dist-demo/`. Serve it with
any static host (`npx serve artifacts/marrymap-mobile/dist-demo`, Netlify drop,
etc.). Deep links need an SPA fallback to `index.html`.

## Trying the partner flow

1. Complete onboarding as Sam (or skip ahead with join code `DEMOJOIN`).
2. Open the couple sheet, create an invite (`SAMPLAN1`).
3. Use **View as Alex** in the demo banner, or sign out and join with
   `DEMOJOIN` / the invite code from a fresh preview session.

## Trying a failed AI plan

The journey map opens as soon as a wedding exists; only **Sam's plan** waits
on AI. In the preview banner, tap **Break plan**, then open **Sam's plan** to
see the failure state and **Try again** (calls the same `/timelines/:id/retry`
path as production).

## What this preview does not cover

- Native push reminders (`expo-notifications`) — unsupported on web
- Real Clerk sign-in / SSO
- Live OpenAI generation — sample week-by-week tasks are fixed (failure/retry
  UI is simulated via **Break plan**)
- Quote comparison and PDF upload
- Persistence across reloads beyond the current tab session
- Talking to the real API or database
