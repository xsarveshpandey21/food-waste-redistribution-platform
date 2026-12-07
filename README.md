# FoodShare — Food Waste Redistribution Platform

**A geo-aware surplus food and logistics network (MERN).** Restaurants, hostels and caterers list surplus food; nearby NGOs find and request it on a map; volunteers pick it up and deliver it; administrators moderate the platform.

```
client/   React 18 + Vite, React Router 6 (data router, lazy routes), TanStack Query, Tailwind, Leaflet, Recharts, MSW
server/   Node + Express 4, MongoDB + Mongoose 8 (2dsphere geo queries), JWT auth, Zod validation, node-cron, Swagger
docs/     screenshots of every tab + FoodShare-App-Walkthrough.pdf (Hinglish walkthrough)
```

---

## 1. Quick start

Requirements: Node 18+ (tested on Node 26 / npm 11). MongoDB is optional — a local in-memory-backed server is included.

```bash
npm install                      # installs root, server and client (npm workspaces)
cp server/.env.example server/.env
cp client/.env.example client/.env

npm run db:local                 # terminal 1: local MongoDB on 127.0.0.1:27017 (data kept in server/.mongo-data)
npm run seed                     # once: demo users, donations, requests, deliveries, notifications, complaints
npm run dev                      # terminal 2: API on http://localhost:5000, web app on http://localhost:5173
```

Using MongoDB Atlas instead? Skip `db:local` and set `MONGO_URI` in `server/.env`.

**Frontend only (no backend):** `npm run dev:mock` runs the whole UI against Mock Service Worker with seeded demo data. The login page then shows one-click demo accounts.

### Demo accounts (password `Demo@1234` unless stated)

| Role | Email | Notes |
|---|---|---|
| Admin | `admin@foodshare.test` / `Admin@123` | created only by the seed script |
| Admin | `admin@demo.test` | |
| Donor | `donor@demo.test` | Annapurna Restaurant, Hazratganj (also `clarks@demo.test`, `hostel@demo.test`) |
| NGO / Recipient | `ngo@demo.test` | Seva Food Bank (also `rotighar@demo.test`, `asha@demo.test`) |
| Volunteer | `volunteer@demo.test` | Ravi Kumar (also `neha@demo.test`, `vikas@demo.test`) |

### Useful URLs

- Web app: http://localhost:5173
- API: http://localhost:5000/api (health: `/api/health`)
- API docs (Swagger UI): http://localhost:5000/api/docs — raw spec at `/api/docs.json`

### Scripts (run from the repository root)

| Command | What it does |
|---|---|
| `npm run dev` | API (nodemon) + web app (Vite) together |
| `npm run dev:mock` | web app only, mock API in the browser |
| `npm run db:local` | local MongoDB for development |
| `npm run seed` | wipe and reseed the database |
| `npm test` | server tests (Jest + Supertest, 47) then client tests (Vitest + Testing Library, 47) |
| `npm run lint` | ESLint for both workspaces |
| `npm run build` | production build of the web app into `client/dist` |

---

## 2. Environment variables

**server/.env**

| Variable | Example | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `production` disables verbose logging |
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/foodshare` | MongoDB connection string |
| `JWT_SECRET` | long random string | token signing secret — never commit the real one |
| `JWT_EXPIRES_IN` | `7d` | token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | allowed CORS origin (comma-separate several) |
| `BCRYPT_ROUNDS` | `12` | password hashing cost |

**client/.env**

| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000/api` | API base URL |
| `VITE_USE_MOCK` | `false` | `true` = Mock Service Worker with demo data, no backend needed |
| `VITE_MAP_TILE_URL` | `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` | map tiles (any OSM-compatible provider) |
| `VITE_THEME` | `color` | `color` (green accent) or `mono` (strict black and white) |

### Theme switching

- **Light / dark:** the moon/sun button in the header. The choice is saved in `localStorage` and applied before first paint (no flash). It follows the OS setting until you choose.
- **Colour / mono palette:** set `VITE_THEME=mono` for a strict black-and-white theme. Status badges stay distinguishable without colour: every status has its own icon and border style.
- All colours are CSS variables in `client/src/styles/theme.css`; Tailwind reads them (`rgb(var(--accent) / <alpha-value>)`).

---

## 3. How the workflow works

```
DONOR                 NGO / RECIPIENT              VOLUNTEER                  SYSTEM
list food ──────────▶ browse by distance (map)
(available)           request quantity ──────────▶ (pending)
approve ◀──────────── (other pending → rejected automatically)
(donation reserved)   choose: self-pickup ───────────────────────────────────▶ in_progress
                       or volunteer ─────────────▶ accept task (assigned)
                                                   picked up (donation collected)
                                                   delivered
                      confirm receipt ───────────────────────────────────────▶ request + donation completed
                                                                               cron every 5 min: past use-by → expired
```

**Status machines** (illegal transitions return **409 Conflict**):

- Donation: `draft → available → reserved → collected → completed`. Also `available/reserved → cancelled`, and `available → expired`.
- Request: `pending → accepted → in_progress → completed`. Also `pending → rejected | cancelled`, and `in_progress → accepted` when a volunteer withdraws.
- Delivery: `assigned → picked_up → delivered`, or `assigned → cancelled` (volunteer withdraws).

**Rules enforced by the API**

- **No double-booking:** approval is an atomic conditional update (`available → reserved` only if still available, with enough quantity). Concurrent approvals produce exactly one 200; the rest get 409 (covered by a test). A task can be accepted by only one volunteer.
- **Privacy:** before approval, NGOs see only the area name and a location rounded to about 1 km. The exact address, pickup instructions and phone numbers are revealed only to the donor, the approved NGO, the assigned volunteer and admins.
- **Validation:** an NGO can't request its own listing (403), an expired listing (409), more than the available quantity (422) or the same listing twice (409).
- **Notifications** are created on every status change (new request, approved/rejected, volunteer needed, assigned, picked up, delivered, completed, expired, complaint updates).
- **Security:** bcrypt (cost 12), JWT, helmet, CORS allow-list, rate limits (stricter on auth), `express-mongo-sanitize`, Zod validation on every input, and `passwordHash` never returned. Blocked users can't sign in.

---

## 4. Pages

| Area | Route | Purpose |
|---|---|---|
| Public | `/`, `/about`, `/how-it-works`, `/login`, `/register`, `/403`, `*` | landing with live stats, info pages, sign in, 3-step registration with map location |
| Donor | `/donor` | KPIs, expiring soon, recent activity |
| | `/donor/donations` (+ `/new`, `/:id`, `/:id/edit`) | list with tabs/search/sort; create with photo, timing, map pin, draft/publish; detail with requests, approve/reject, timeline, cancel |
| | `/donor/requests` | inbox of requests for all listings |
| | `/donor/nearby-ngos` | NGOs within a radius, on a map |
| NGO | `/recipient` | KPIs, active pickups, nearest food |
| | `/recipient/browse` | filters (distance, category, minimum quantity, expiring, sort) synced to the URL; list or clustered map; use my location |
| | `/recipient/donations/:id` | details, approximate map, request form capped at the available quantity |
| | `/recipient/requests` (+ `/:id`) | tabs by status, progress stepper, pickup choice, confirm receipt, route map, timeline |
| Volunteer | `/volunteer`, `/volunteer/available`, `/volunteer/tasks` (+ `/:id`) | open pickups sorted by distance with route maps; accept; picked-up/delivered with remarks; withdraw |
| Admin | `/admin` | KPI cards, donations-per-day line chart, users-by-role pie, requests-by-status bar |
| | `/admin/users`, `/donations`, `/requests`, `/deliveries`, `/complaints` | server-side pagination, search, sort and filters, CSV export, block/unblock, delete listing, resolve complaints with a note |
| Everyone | `/notifications`, `/profile`, `/complaints/new` | bell with unread badge (polled every 30 s), profile with map location and password change, complaints |

Screenshots of every tab are in `docs/screenshots/` (annotated copies in `docs/screenshots/annotated/`). `docs/FoodShare-App-Walkthrough.pdf` walks through each tab with arrows and a Hinglish explanation.

---

## 5. Architecture

```
 Browser (React SPA)                         Express API                          MongoDB
 ┌─────────────────────────┐   JSON/JWT   ┌──────────────────────────────┐   ┌──────────────────┐
 │ routes (lazy, RoleRoute)│ ───────────▶ │ helmet · cors · rate-limit   │   │ users (2dsphere) │
 │ TanStack Query cache    │              │ auth (JWT) · roles           │──▶│ donations(2dsph.)│
 │ RHF + Zod forms         │ ◀─────────── │ Zod validate → controllers   │   │ requests         │
 │ Leaflet maps · Recharts │  {success,   │ status machine · notify()    │   │ deliveries       │
 │ MSW (mock mode/tests)   │   data,msg}  │ node-cron expiry (5 min)     │   │ notifications    │
 └─────────────────────────┘              │ Swagger /api/docs            │   │ complaints       │
                                          └──────────────────────────────┘   └──────────────────┘
```

**Folders**

```
server/src/  config · models · validators (Zod) · middleware · controllers · services (notify, serializers, access)
             routes · jobs (expiry cron) · docs (OpenAPI) · utils (status machine, geo, responses)
server/scripts/  seed.js · local-mongo.js         server/tests/  auth, donations/requests/deliveries workflow, API
client/src/  app (router) · components (ui, layout, map) · features (auth, donor, recipient, volunteer, admin,
             notifications, shared) · hooks · lib · services · mocks (MSW) · pages · styles · tests
```

---

## 6. Deployment

1. **Database — MongoDB Atlas:** create a free cluster, add a database user, allow your API host's IPs, and copy the connection string into `MONGO_URI`. The `2dsphere` indexes are created automatically on start.
2. **API — Render or Railway:** root directory `server`, build `npm install`, start `npm start`. Set the server env vars (`NODE_ENV=production`, a strong `JWT_SECRET`, and `CLIENT_ORIGIN=https://your-frontend.app`). Run `npm run seed` once from the host's shell for demo data. The expiry cron runs inside the API process: keep one always-on instance (on free tiers that sleep, the job catches up on wake-up).
3. **Web app — Vercel or Netlify:** root directory `client`, build `npm run build`, output `dist`. Set `VITE_API_URL=https://your-api.onrender.com/api`. Add an SPA rewrite so deep links work: Netlify `_redirects` → `/* /index.html 200`; Vercel `rewrites` → `{ "source": "/(.*)", "destination": "/" }`.
4. **Production notes:** use HTTPS everywhere; for heavy use switch map tiles to a commercial provider (OSM's public tiles have a usage policy), and the Nominatim address search to a self-hosted or paid geocoder. Photos are stored as compressed data URLs (≤1 MB) for simplicity; move them to S3/Cloudinary at scale.

---

## 7. Testing

- **Server (47 tests):** auth, role guards (403), validation (422), geo ordering by distance, filters, privacy of exact addresses, over-quantity/own/expired/duplicate requests, **concurrent approvals → exactly one succeeds**, full volunteer and self-pickup flows, the expiry job, notifications and the OpenAPI spec. Runs against an in-memory MongoDB.
- **Client (47 tests):** login validation and redirect by role, RoleRoute/ProtectedRoute guards, donation form validation, browse filters in the URL, request quantity cap, notification bell unread count, status badges, modal focus trap, and public pages. Uses MSW for the network.
- **End-to-end (manual script, verified):** in real Microsoft Edge, a donor publishes → the NGO sees only the approximate area → requests → the donor approves → the NGO sees the exact address and asks for a volunteer → the volunteer accepts, picks up and delivers → the NGO confirms receipt → the donation shows completed. Admin then blocks/unblocks a user and resolves a complaint. No console errors and no failed API calls.

---

## 8. Limitations

- Distances are straight-line (haversine), not road routes.
- Notifications are polled every 30 s, not pushed in real time.
- Local MongoDB runs standalone (no transactions); consistency relies on atomic conditional updates, which is also safe on Atlas.
- Mock mode data lives in the browser tab and resets on reload.

## 9. Future scope

- Real-time updates with Socket.IO, plus web push and SMS/WhatsApp alerts for urgent, soon-expiring food.
- Road routing and ETAs (OSRM/GraphHopper), and multi-stop route optimisation for volunteers collecting several pickups.
- Food-safety checklists with photo verification at pickup and delivery; temperature logging for cooked food.
- Ratings and trust scores for donors, NGOs and volunteers; volunteer leaderboards and certificates.
- Demand forecasting (ML) to predict surplus by day and event, and to suggest NGOs before food is even listed.
- Impact dashboard: meals saved, CO₂ avoided, and CSR reports for donors.
- Multi-language UI (Hindi and regional languages), a PWA with offline support, and native mobile apps.
- Partner integrations: restaurant POS systems and wedding/event caterers for automatic surplus listings.
