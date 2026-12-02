# December to Remember: Santa's $5 Million Sleigh Run

**Capital Vacations · Branson In-House Sales Competition Web App**

A real-time Christmas sports-broadcast sales scoreboard and mobile-friendly manager volume tracker built with React, TypeScript, Express, Server-Sent Events (SSE), and persistent SQLite storage (plus optional Supabase/PostgreSQL schema parity migrations).

---

## Quick Start (Local Office PC / Shared LAN)

### Prerequisites
- **Node.js 24+** (`node -v` → v24.x — uses Node 24's built-in `node:sqlite` for zero-dependency persistent storage)

### 1. Install & Configure
```bash
npm install
copy .env.example .env
```

Edit `.env` to set your production manager password and session secret before launching live:
```env
PORT=3001
HOST=0.0.0.0
DB_PATH=./data/sleigh-run.sqlite
MANAGER_USERNAME=manager
MANAGER_PASSWORD=choose-a-strong-office-password
MANAGER_DISPLAY_NAME=Branson Sales Manager
SESSION_SECRET=replace-with-a-long-random-string
```

> **Default local credentials** (when `.env` is not customized):
> - Username: `manager`
> - Password: `branson-sleigh-run`

### 2. Build & Run
```bash
# Build frontend and server
npm run build

# Start production server (serves both Manager App and /tv route on port 3001)
npm start
```

For development with hot-reload:
```bash
npm run dev
```

### 3. Routes
- **Manager App (Phone or Laptop):** `http://<host-ip>:3001/`
  - Tabs: **Enter Volume** (default) · **Live Tracker** · **Advent Calendar** · **History & Settings**
- **Read-Only Office TV Display:** `http://<host-ip>:3001/tv`
  - Zero manager controls, fullscreen-ready for `1920×1080` and `1280×720` with no scrolling.
- **Isolated Demo TV Display:** `http://<host-ip>:3001/tv?mode=demo`

### 4. Run Automated Tests
```bash
npm test
```
Runs unit tests (`tests/scoring.test.ts`) and full end-to-end HTTP + SQLite + SSE acceptance tests (`tests/acceptance.test.ts`).

---

## Database Migrations & Seeds

- **SQLite (Active by Default):**
  - Migrations: `db/migrations/001_initial_schema.sql`
  - Seeds: `db/seeds/001_initial_seed.sql` (Team Rudolph, Team Blitzen, 10 reps with permanent IDs, 22 selling dates, 22 Advent challenges, default display settings)
  - Executed automatically on server startup; persisted to `./data/sleigh-run.sqlite` (WAL mode, ACID transactions).
- **Supabase / PostgreSQL Parity (Optional Cloud Deployment):**
  - Schema + Row Level Security + redacted public views: `supabase/migrations/001_initial_schema.sql`
  - Seed data: `supabase/seed.sql`

---

## First Morning in the Office Checklist

1. **Start the Server & Sign In**
   - Launch the app on the office host PC (or cloud URL) and open the Manager App on your phone or laptop (`http://<host>:3001/`).
   - Sign in with your manager username and password (update `MANAGER_PASSWORD` and `SESSION_SECRET` in `.env` before Day 1).
2. **Confirm the 22 Selling Dates**
   - Open **History & Settings → 22 Selling Dates Schedule (America/Chicago)**.
   - Verify or adjust the 22 actual selling dates for the Branson office (weekends and closures are skipped automatically; the Advent Calendar automatically opens the matching door each selling morning).
   - Tap **Save 22 Selling Dates**.
3. **Optional: Set Daily Advent Prizes**
   - Open **Advent Calendar** to preview all 22 daily challenges privately.
   - Leave daily prizes blank or enter optional prizes on any upcoming door (future door titles, rules, and prizes stay hidden from `/tv` until their scheduled selling date).
4. **Rehearse in Demo Mode**
   - Switch to **Demo Mode** (top header pill or **History & Settings → Demo Mode**).
   - Open `/tv?mode=demo` on the office TV (or preview in **Live Tracker**).
   - Load **Near Tier 1 Unlock ($1.98M)** and log a sample `$25,000` sale in **Enter Volume** to preview the live sleigh glide and polo gift-box unlock.
   - Optionally load **Day 6 Reindeer Roll Call Test** to verify the two rows of three Christmas bulbs and live completion.
   - Switch back to **Live Mode** — confirm Live Mode starts at **$0** for both teams and all 10 reps.
5. **Put the Live Board on the Office TV**
   - On the TV browser (or casting laptop), open `http://<host>:3001/tv` and press **F11** (or use **Live Tracker → Enter Fullscreen** if casting a tab).
   - Confirm audio defaults to **Muted** (toggle Sleigh Bells audio on in **Live Tracker** if desired).
   - The first time the TV opens on Selling Day 1, today's Advent Door animates open automatically and pins beside the standings.
6. **Record the First Live Sale**
   - On your phone or laptop in **Enter Volume** (Live Mode), verify the banner shows **Live Mode** and **Selling Day 1**.
   - Tap a rep under **A. ADD A SALE**, enter the dollar amount, verify the preview (`"Austin · Team Blitzen · Add $32,500"`), and tap **Save Sale**.
   - Watch the office TV immediately roll the counters, glide the sleigh, and spotlight the delivery!

---

## Credentials & Deployment Notes for the Owner

- **Manager Credentials:** Change `MANAGER_USERNAME`, `MANAGER_PASSWORD`, and `SESSION_SECRET` in `.env` before exposing the app to the office network or public internet.
- **Network / Cloud Hosting:**
  - *Office LAN:* Run `npm start` on an office PC connected to the same Wi-Fi as the TV and manager phones; allow inbound TCP port `3001` in Windows Firewall.
  - *Cloud Node Host (Render, Railway, Fly.io, VPS):* Attach a persistent volume mounted to `DB_PATH` (e.g., `/data/sleigh-run.sqlite`), set `COOKIE_SECURE=true` behind HTTPS, and configure the environment variables in `.env.example`.
  - *Optional Supabase Deployment:* Apply `supabase/migrations/001_initial_schema.sql` and `supabase/seed.sql` to a Supabase project if migrating storage to managed Postgres.
