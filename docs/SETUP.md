# Setup

## Requirements

- Node.js 22.18 or newer and npm. The final local checks used Node.js 26.13.1.
- Git for cloning and publishing. The browser suite needs Playwright Chromium.
- A Supabase project with its modern API keys for a persistent full installation. The disposable loopback fixture can run the full demonstration without a hosted project.

## Install the application

Run from the project root.

```sh
npm ci
```

Copy `.env.example` to `.env.local` with `cp .env.example .env.local` or PowerShell `Copy-Item .env.example .env.local`. Fill it with the target project's values using the [database guide](DATABASE.md). The environment file is ignored by Git.

| Variable | Value and use |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project API origin. HTTPS for hosted Supabase, or loopback for local development. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The project's `sb_publishable_` key. Used with RLS and authenticated sessions. |
| `SUPABASE_SECRET_KEY` | The project's server-only `sb_secret_` key for the seed and privileged checkout and order commands. |
| `NEXT_PUBLIC_APP_URL` | Exact app origin. Default `http://127.0.0.1:3000`. Use the same hostname and port in the browser and Auth settings. |
| `ORDER_SIM_SECONDS` | Seconds per simulated stage for new orders. Integer 1–3600. Default 30. |
| `CRAVZO_SMART_OPENAI_API_KEY` | Optional server-only API key. Leave blank for rule-based Smart Food Finder. |
| `CRAVZO_SMART_OPENAI_MODEL` | Optional model override. Default `gpt-4.1-mini` when the provider is enabled. |

After migrating and seeding, run `npm run check:setup`, then `npm run dev`. Open [the local app](http://127.0.0.1:3000). For the built app, run `npm run build` and `npm start`. If you pass `-- --port 3001` to either start command, update the configured app origin and Supabase callback URL to match. Restart the dev server or rebuild after public environment changes.

## Full loopback demo with disposable data

Use two terminals in the project root. Ports 3100 and 3101 must be free. Install dependencies first. Terminal 1 starts the Supabase-compatible test service and applies the real SQL migrations to a disposable PostgreSQL database.

```sh
node tests/e2e/supabase-fixture.mjs
```

Terminal 2 builds and serves Next.js with the fixture settings. The key values below are public test placeholders accepted only by the loopback fixture.

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:3101'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_cravzo_fixture'
$env:SUPABASE_SECRET_KEY = 'sb_secret_cravzo_fixture'
$env:NEXT_PUBLIC_APP_URL = 'http://127.0.0.1:3100'
$env:ORDER_SIM_SECONDS = '3'
$env:CRAVZO_SMART_OPENAI_API_KEY = 'disabled'
$env:CRAVZO_PLAYWRIGHT = '1'
npm run build
npm start -- --port 3100
```

On Bash or Zsh, use the following Terminal 2 commands.

```sh
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3101
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_cravzo_fixture
export SUPABASE_SECRET_KEY=sb_secret_cravzo_fixture
export NEXT_PUBLIC_APP_URL=http://127.0.0.1:3100
export ORDER_SIM_SECONDS=3
export CRAVZO_SMART_OPENAI_API_KEY=disabled
export CRAVZO_PLAYWRIGHT=1
npm run build
npm start -- --port 3100
```

Open [the local demonstration](http://127.0.0.1:3100). Sign up with a fictional `example.com` address to get a fixture session. Orders and users disappear when the fixture stops. Stop both terminals with Ctrl+C before starting Playwright and close the fixture shells before returning to the hosted configuration. Use the fixture only on loopback.

## Phase 1 prototype

Run `node src/server.js` from the root to start the historical SQLite prototype at port 3000. It creates `data/cravzo.sqlite` on first use. Use `PORT` for the port, `CRAVZO_DB_PATH` for the SQLite file and `CRAVZO_STAGE_SECONDS` for the simulation interval (default 15). Stop the Next.js server first if it is using the same port.
