# 🎟️ TicketHive — Event Ticket Booking System

A full-stack event ticket booking app built test-first. Users register, browse and search upcoming
events, book tickets and cancel bookings. Admins manage the catalogue: they create, edit and delete
events and add seats.

| Layer    | Stack                                                                                 |
| -------- | ------------------------------------------------------------------------------------- |
| Backend  | Node.js · TypeScript · Express 5 · **MongoDB** (Mongoose) · JWT · bcrypt · zod       |
| Frontend | React 19 · TypeScript · Vite · Tailwind CSS v4 · React Router                         |
| Testing  | Vitest · Supertest · mongodb-memory-server · React Testing Library                    |

![Dashboard](docs/screenshots/02-dashboard.jpg)

---

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [API reference](#api-reference)
- [Business rules](#business-rules)
- [Testing and the TDD workflow](#testing-and-the-tdd-workflow)
- [Test report](#test-report)
- [Screenshots](#screenshots)
- [My AI Usage](#my-ai-usage)

---

## Features

**Users**
- Register and log in. Sessions use a JWT stored in `localStorage` and expire automatically.
- A dashboard that lists every upcoming event, soonest first, with category styling and a seat-availability indicator.
- Search by name and category, plus advanced filters for venue, date range and price range.
- A **Book** button on each event opens a dialog to choose the number of tickets and shows a live total.
  The button is **disabled when the event is sold out or has already started**.
- A **My Bookings** page with stats, tabs (all, confirmed, cancelled) and a **Cancel** button on bookings that can still be cancelled.

**Admins**
- Create, edit and delete events from the dashboard or from the **Manage Events** console. The console also lists past events.
- Add seats to any event.
- The API returns clear inline errors, for example for a duplicate event code.

**Quality**
- 121 automated tests: 95 backend tests with about 98% statement coverage, plus 26 frontend tests.
- Seat reservation is atomic, so concurrent requests can never oversell an event. A test covers this.
- The layout is responsive and works on mobile, with accessible dialogs, labels and roles.
- GitHub Actions CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests with coverage and builds for both apps on every push.

---

## Architecture

```
.
├── backend/                      Express + MongoDB REST API
│   ├── src/
│   │   ├── app.ts                HTTP composition root (routers, middleware)
│   │   ├── container.ts          Dependency wiring: repositories → services
│   │   ├── config.ts             Environment configuration
│   │   ├── server.ts             Process entry (connect, seed admin, listen)
│   │   ├── domain/types.ts       Framework-free domain types
│   │   ├── db/                   Mongoose connection + schemas/indexes
│   │   ├── repositories/         Persistence only (User, Event, Booking)
│   │   ├── services/             Business rules (Auth, Token, Event, Booking)
│   │   ├── routes/               Thin HTTP adapters + zod request validation
│   │   ├── http/                 Auth middleware, validation helper, error handler
│   │   └── scripts/seed.ts       Demo data
│   └── tests/                    Integration (Supertest) + unit tests
├── frontend/                     React SPA
│   └── src/
│       ├── api/                  Typed API client + shared types
│       ├── auth/                 AuthContext (JWT session)
│       ├── components/           EventCard, BookingDialog, BookingRow, dialogs…
│       ├── hooks/useEventAdmin   All admin catalogue operations in one hook
│       ├── lib/                  Pure UI rules (availability, formatting)
│       └── pages/                Auth, Events, My Bookings, Admin
└── docs/                         Screenshots and test output
```

**Design decisions**

- **Layered and SOLID.** Routes only parse input and shape output. Services own every business rule
  and depend on repositories passed in through their constructors. Repositories are the only code that
  knows about Mongoose. `container.ts` is the single place where objects are wired together, which makes
  it trivial to substitute an isolated database or a fake clock in tests.
- **Domain errors, not HTTP errors.** Services throw `ValidationError`, `ConflictError`,
  `ForbiddenError` and similar classes. One middleware maps them to status codes and returns a
  consistent JSON body: `{ error, code, details? }`.
- **Injectable clock.** Rules that depend on time, such as "cannot book or cancel after the event starts",
  read time from an injected `clock()`. Tests can then move time forward without any sleeps.
- **Concurrency safety without transactions.** Booking performs one conditional atomic update:
  `findOneAndUpdate({ _id, seatsAvailable: { $gte: n }, startsAt: { $gt: now } }, { $inc: { seatsAvailable: -n } })`.
  If saving the booking fails, the seats are released again. Cancellation is a conditional update
  from `confirmed` to `cancelled`, so a booking can never be refunded twice. This works on a standalone
  MongoDB server, with no replica set needed.
- **Defence in depth for unique codes.** The service checks event codes first. A unique index then
  catches races, and its duplicate-key error is converted into the same clear `409` response.

---

## Getting started

### Prerequisites

- **Node.js 20.12+** (developed on Node 22)
- **MongoDB 6+**, run in one of these ways:
  - [installed locally](https://www.mongodb.com/try/download/community), then run `mongod --dbpath ./data`
  - with Docker: `docker run -d -p 27017:27017 --name mongo mongo:7`
  - as a MongoDB Atlas connection string

> The **test suite needs no running MongoDB.** It starts an ephemeral server with `mongodb-memory-server`.
> If a `mongod` binary is on your `PATH`, the tests use it. Otherwise one is downloaded on the first run.

### 1. Clone and install

```bash
git clone https://github.com/vinay180806/TDD.git
cd TDD
cd backend && npm install && cd ../frontend && npm install && cd ..
```

### 2. Configure the backend

```bash
cp backend/.env.example backend/.env
```

| Variable         | Default                                      | Purpose                                 |
| ---------------- | -------------------------------------------- | --------------------------------------- |
| `PORT`           | `4000`                                       | API port                                |
| `MONGODB_URI`    | `mongodb://127.0.0.1:27017/ticket_booking`   | MongoDB connection string               |
| `JWT_SECRET`     | `dev-only-secret-change-me`                  | **Change in production**                |
| `JWT_EXPIRES_IN` | `1d`                                         | Token lifetime                          |
| `ADMIN_EMAIL`    | `admin@example.com`                          | Admin account created at startup        |
| `ADMIN_PASSWORD` | `Admin@12345`                                | Admin password (change it!)             |
| `CORS_ORIGIN`    | `http://localhost:5173`                      | Allowed browser origin                  |

### 3. Seed demo data (optional but recommended)

```bash
cd backend
npm run seed
```

This creates the admin account, a demo user (`demo@example.com` / `Demo@12345`) and 8 sample events.
One of the sample events is sold out and one is nearly sold out.

### 4. Run

In two terminals:

```bash
cd backend && npm run dev      # API on http://localhost:4000
```

```bash
cd frontend && npm run dev     # SPA on http://localhost:5173 (proxies /api to :4000)
```

Open **http://localhost:5173** and log in as the demo user or the admin.

> **Admin accounts.** Self-registration always creates a regular user, so nobody can grant themselves
> admin rights. The admin account is created from `ADMIN_EMAIL`/`ADMIN_PASSWORD` on every server start,
> and the operation is idempotent.

### Production build

```bash
cd backend && npm run build && npm start
```

```bash
cd frontend && npm run build   # static files in frontend/dist
```

When the frontend is hosted separately, set `VITE_API_URL` (for example `https://api.example.com/api`) at build time.

---

## API reference

All endpoints except register, login and health require `Authorization: Bearer <token>`.
Errors always have the shape `{ "error": "Human readable message", "code": "CONFLICT" }`.

| Method | Path                         | Access | Description                                                             |
| ------ | ---------------------------- | ------ | ----------------------------------------------------------------------- |
| POST   | `/api/auth/register`         | Public | `{ name, email, password }` → `201 { token, user }`                     |
| POST   | `/api/auth/login`            | Public | `{ email, password }` → `{ token, user }`                               |
| GET    | `/api/auth/me`               | User   | Current user                                                            |
| GET    | `/api/events`                | User   | Upcoming events, soonest first                                          |
| GET    | `/api/events/search`         | User   | `?name&venue&category&from&to&minPrice&maxPrice` (all optional, combined with AND) |
| GET    | `/api/events/:id`            | User   | One event                                                               |
| POST   | `/api/events`                | Admin  | Create an event → `201`                                                 |
| PUT    | `/api/events/:id`            | Admin  | Update any subset of fields                                             |
| DELETE | `/api/events/:id`            | Admin  | Delete an event and its bookings → `204`                                |
| POST   | `/api/events/:id/book`       | User   | `{ "tickets": 2 }` → `201` booking                                      |
| POST   | `/api/events/:id/add-seats`  | Admin  | `{ "seats": 50 }` → updated event                                       |
| GET    | `/api/bookings/me`           | User   | Caller's bookings, newest first, with event details                     |
| POST   | `/api/bookings/:id/cancel`   | Owner  | Cancel a booking → updated booking                                      |

**Event**: `{ id, code, name, description, venue, category, startsAt, price, seatsAvailable }`.
The category is one of `concert, conference, sports, theatre, comedy, festival, other`.

**Booking**: `{ id, userId, eventId, tickets, unitPrice, totalPrice, status, bookedAt, cancelledAt, event }`.

---

## Business rules

| Rule | How it is enforced | Response |
| ---- | ------------------ | -------- |
| Unique event code (case-insensitive) on create and update | Service check, then a unique index as the final guard | `409 An event with code 'X' already exists` |
| Ticket count is a whole number ≥ 1 | zod schema | `400 tickets: must be a whole number`, seats unchanged |
| Ticket count ≤ seats available | Service check + conditional atomic `$inc` | `409 Only N seats available` / `409 This event is sold out` |
| Events that have already started cannot be booked | Service check + `startsAt > now` in the atomic update | `409 This event has already started` |
| Booking record holds the user, event, tickets, total, timestamp and status | Price is snapshotted at booking time; the total is rounded to cents | — |
| Only the owner can cancel (admins included) | Service | `403` |
| Cancellation only before the event starts | Service | `409 Bookings cannot be cancelled after the event has started` |
| No double cancellation | Conditional `confirmed → cancelled` update | `409 This booking is already cancelled` |
| Cancelling returns the tickets | Atomic `$inc` on the event | — |
| New or updated events must be in the future | Service | `400 startsAt: must be in the future` |

---

## Testing and the TDD workflow

```bash
cd backend
npm test                 # all backend tests
npm run test:coverage    # with coverage table and HTML report in backend/coverage/
```

```bash
cd frontend
npm test
```

Both apps also have `npm run lint`. CI runs the same lint, test and build steps on every push.

**Backend tests (`backend/tests`)**
- *Integration tests* call the real Express app with Supertest against a real MongoDB engine
  (`mongodb-memory-server`). Each test file gets its own database, and collections are emptied before each test.
- *Unit tests* (`bookingService.unit.test.ts`) use fakes for repositories. They cover edge cases that are
  hard to provoke over HTTP: a race between the availability check and the reservation, rollback when
  saving a booking fails, and two concurrent cancellations.
- A concurrency test sends 12 simultaneous booking requests for 5 seats. Exactly 5 succeed and the event
  ends with 0 seats.

**Frontend tests (`frontend/src/**/*.test.ts(x)`)** cover the UI rules:
- the Book button is disabled when the event is sold out or has started;
- ticket-count validation and the live total;
- the Cancel button appears only on bookings that can still be cancelled;
- the API client sends the bearer token, maps server errors and handles session expiry.

**Red → Green → Refactor in the commit history.** Each feature started with a `test(...)` commit whose
specs failed (red). A `feat(...)` commit then made them pass (green). Refactors came with the tests
still green.

```
test(auth): specify register, login and current-user behaviour (red)
feat(auth): JWT registration, login, /me and idempotent admin seeding (green)
test(events): specify admin CRUD, unique codes and upcoming listing (red)
feat(events): admin create/update/delete, upcoming listing and unique codes (green)
test(events): specify search by name, venue, category, date and price ranges (red)
feat(events): parameterised catalogue search with validated filters (green)
test(bookings): specify booking, add-seats, my bookings and cancellation rules (red)
refactor(db): migrate persistence from SQLite to MongoDB (Mongoose)
feat(bookings): book tickets, add seats, list and cancel bookings (green)
test(frontend): ... specify booking UI rules (red)
feat(frontend): EventCard, BookingDialog, BookingRow and status helpers (green)
```

> The project first used SQLite. When the requirement changed to MongoDB, `refactor(db)` migrated the
> persistence layer. The existing auth, events and search suites stayed green across the migration and
> served as the safety net, while the booking specs were still red.

---

## Test report

Full output: [`docs/backend-test-output.txt`](docs/backend-test-output.txt) and
[`docs/frontend-test-output.txt`](docs/frontend-test-output.txt).

### Backend: 95 / 95 passing

```
 ✓ tests/config.test.ts               (2 tests)
 ✓ tests/bookingService.unit.test.ts  (8 tests)
 ✓ tests/health.test.ts               (3 tests)
 ✓ tests/auth.test.ts                 (15 tests)
 ✓ tests/events.test.ts               (25 tests)
 ✓ tests/eventSearch.test.ts          (14 tests)
 ✓ tests/bookings.test.ts             (28 tests)

 Test Files  7 passed (7)
      Tests  95 passed (95)
```

| Coverage (v8) | Statements | Branches | Functions | Lines |
| ------------- | ---------- | -------- | --------- | ----- |
| **All files** | **98.3 %** | **92.4 %** | **97.6 %** | **98.3 %** |
| routes        | 100 %      | 100 %    | 100 %     | 100 % |
| services      | 97.0 %     | 93.9 %   | 100 %     | 97.0 % |
| repositories  | 98.9 %     | 86.0 %   | 96.2 %    | 98.9 % |

### Frontend: 26 / 26 passing

```
 ✓ src/lib/eventStatus.test.ts             (8 tests)
 ✓ src/api/client.test.ts                  (5 tests)
 ✓ src/components/EventCard.test.tsx       (5 tests)
 ✓ src/components/BookingRow.test.tsx      (4 tests)
 ✓ src/components/BookingDialog.test.tsx   (4 tests)

 Test Files  5 passed (5)
      Tests  26 passed (26)
```

---

## Screenshots

| | |
|---|---|
| **Login**<br>![Login](docs/screenshots/01-login.jpg) | **Dashboard**: sold-out event with a disabled button<br>![Dashboard](docs/screenshots/02-dashboard.jpg) |
| **Event grid** with seat indicators<br>![Grid](docs/screenshots/03-event-grid.jpg) | **Search and filters**: concerts up to ₹1,200<br>![Search](docs/screenshots/10-search-filters.jpg) |
| **Booking dialog** with a live total<br>![Booking](docs/screenshots/04-booking-dialog.jpg) | **My Bookings**: confirmed and cancelled<br>![My bookings](docs/screenshots/05-my-bookings.jpg) |
| **Cancel confirmation**<br>![Cancel](docs/screenshots/06-cancel-booking.jpg) | **Admin: Manage Events**<br>![Admin](docs/screenshots/07-admin-manage-events.jpg) |
| **Admin: Add seats**<br>![Add seats](docs/screenshots/08-admin-add-seats.jpg) | **Admin: duplicate event code rejected**<br>![Duplicate code](docs/screenshots/09-admin-duplicate-code.jpg) |
| **Mobile**<br>![Mobile](docs/screenshots/11-mobile.jpg) | |

---

## My AI Usage

**Tool used:** Claude Code (Anthropic's agentic coding assistant, model Claude Opus 5.5), run from the Claude desktop app.

**How I used it**

- **Planning and architecture.** I gave Claude the full kata brief. Together we settled on the layered design:
  repositories → services → thin routes, domain errors, an injectable clock, and a composition root.
  We also chose the API shapes and the error format.
- **Writing the tests first.** For each feature, Claude drafted the failing specs from the business rules.
  For example, it wrote "tickets must be a whole number ≥ 1 and seats stay unchanged" and "cancel only
  once, only before start". Each suite was run to confirm it failed, and the red state was committed
  before any implementation existed.
- **Implementation.** Claude wrote the code that made each suite pass: the Express app, the Mongoose
  repositories, the services, the React components and pages, and the Tailwind styling.
- **Changing requirements.** Midway through, I switched the database from SQLite to MongoDB. Claude
  migrated the persistence layer in a single `refactor(db)` commit. The existing test suites proved the
  migration was safe. Claude also proposed the atomic conditional-update approach, so booking stays
  correct under concurrency without needing a replica set for transactions.
- **Hardening.** Claude suggested and wrote extra tests: the concurrency test, rollback when saving a
  booking fails, and races between the availability check and the update. It also set up
  `mongodb-memory-server` so the suite needs no external database.
- **Verification and docs.** Claude ran the app in a browser, exercised each flow (register and login,
  search, book, cancel, admin add seats, duplicate-code error, mobile layout) and captured the screenshots
  in `docs/screenshots`. It also drafted this README and the test report.
- **Tooling.** Claude drafted the ESLint config and the GitHub Actions workflow. All checks were run locally before committing.

**Transparency**

- **Co-authorship.** Every commit in this repository was made with AI assistance, so every commit message
  ends with the trailer `Co-authored-by: Claude Code <AI@users.noreply.github.com>`.
- **Full chat history.** The complete, unedited Claude Code session logs are in [`prompts/`](prompts/), as
  the `.jsonl` files Claude Code saves. There are several files because I rewound the conversation to an
  earlier point a few times, and each rewind continues in a new log file. The only changes are the
  redactions the brief allows: email addresses and my local user name in file paths. The script that did
  this is [`scripts/export-prompts.mjs`](scripts/export-prompts.mjs); it also checks that every line is
  still valid JSON.

**Reflection**

AI made a strict TDD loop cheap. Writing thorough specs first stopped being a chore, so I could spend my
attention on reviewing the rules and edge cases instead of on boilerplate. The test suite also made a
large mid-project change, the database swap, low-risk, because "green before and after" was the
acceptance criterion. I still reviewed every change. AI output needs the same scrutiny as any code
review, particularly around security (who may become an admin, account enumeration on login) and
concurrency.
