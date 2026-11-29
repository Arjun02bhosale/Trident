# Overload — Projects, organisations and leads

Overload (formerly Trident) runs projects, organisation workspaces and sales leads for **Rubik's Work**, **Logica Work** and **Neutrinowork**. Roles are **per organisation**: the same person can be an admin of one organisation, a plain member of another, and a project admin or a regular member on each project.

- **Organisation admins** see only the organisations they administer. There they create projects, manage people and invitations, and use the organisation workspace (notes, calendar, meetings, todo) and the **lead tracker**.
- **Members** see only the projects they're on, and work in them: details, todo (Kanban + list), checklist, notes, calendar, meetings and files.
- Every permission is enforced by the API from the database (`verifyToken`, `requireOrgAdmin`, `requireOrgScope`, `requireProjectAccess`, `requireProjectAdmin`) — hiding a button is never the only check.

```
/
├── backend/    Node + Express REST API, MongoDB (Mongoose), Cloudinary for files, Resend/SMTP for email
├── frontend/   React (Vite), Tailwind + shadcn-style Radix UI, TanStack Query
└── render.yaml Render Blueprint for the API
```

The GitHub repository and internal identifiers (Render service `trident-pm-api`, database names, env vars) keep their original names; only the product shown to people is renamed.

---

## Tech stack

| Layer | Choices |
| --- | --- |
| Frontend | React 18 + Vite, React Router 6, Axios, TanStack Query 5 |
| UI | Tailwind CSS, shadcn-style components on Radix UI, lucide-react, framer-motion |
| Features | @dnd-kit (task + lead boards), react-big-calendar (calendar, meetings), react-hook-form + zod, react-hot-toast |
| Backend | Node 18+, Express 4, Mongoose 8, zod validation |
| Auth | JWT bearer tokens, bcrypt (bcryptjs, 12 rounds), per-organisation memberships |
| Security | helmet, CORS allow-list (`CLIENT_URL`), express-rate-limit (global, login, invitation links) |
| Files | multer (memory) → Cloudinary `raw` + `authenticated`. Any type except executables/scripts, content-sniffed, 10 MB default |
| Email | Resend HTTP API (works on Render free tier) or any SMTP server via nodemailer |
| Hosting | Frontend on Netlify, API on Render, DB on MongoDB Atlas |

### Design

Each organisation has its own brand colour, stored on the organisation (`organisation.theme`) — **blue** for Rubik's Work, **yellow** for Logica Work, violet for Neutrinowork. While you work inside an organisation the whole interface re-tints to it (buttons, focus rings, active tabs, badges, calendar). Light colours such as yellow get dark text on top and a darker "ink" shade for coloured text, so contrast stays readable in light and dark mode. Typography is Bricolage Grotesque for headings and Geist for text.

---

## Features

| Area | What it does |
| --- | --- |
| **Organisation access** | `/organisations` lists only the caller's organisations, each with `myRole`. Other organisations return 404 by URL or API. Admin rights never carry across organisations. |
| **Project roles** | Project members are `user` or project `admin` (manager). Org admins act as project admins on every project in their org; anyone (including an org admin) can be added as a regular member so they can be assigned work. |
| **Notes · Calendar · Meetings · Todo** | Available in every project (all members) and in each organisation workspace (org admins only). Same collections, separated by scope: project records have `project`, org records have `organisation` and `project: null`. |
| **Todo** | Kanban + list, priority, due date, assignee, subtasks, completed-at, "assigned to me" / "created by me" filters. |
| **Calendar** | Month / week / day / agenda. Events with participants, plus meetings and todo due dates overlaid. |
| **Meetings** | Schedule, edit, cancel; attendees from authorised members; links with a Join button; upcoming and previous lists. |
| **Project checklists** | Pick a project type (Website, ERP…) when creating a project; its template loads for review/editing; items are saved per project and track who completed them and when. New types = new template entry. |
| **Lead tracker** | Per organisation, admins only. Pipeline (drag between New → Contacted → Meeting Scheduled → Proposal Sent → Negotiation → Won/Lost) and table view with inline status, owner, priority, value and follow-up editing. Search, filters, sorting, history and notes per lead. |
| **Files** | Documents, spreadsheets, slides, images, video, audio, archives. Executables and scripts are refused by extension *and* content; known formats must match their magic bytes. Downloads and previews go through an access-checked endpoint. |
| **Invitations** | Admins invite by email to an organisation (+ optional projects) with a role. Token links (hashed in the DB, single-use, 7-day expiry); new people register, existing accounts log in and accept. Resend / revoke from Team & access. |

---

## Local setup

**Prerequisites:** Node 18+ (20 recommended), MongoDB (Atlas or local), and optionally a Cloudinary account (uploads) and a Resend account (emails).

### 1. Backend

```bash
cd backend
cp .env.example .env        # then fill in the values (see table below)
npm install
npm run seed                # organisations, migrations, checklist templates, default admin
npm run dev                 # http://localhost:5000  (nodemon)
```

For local uploads without Cloudinary set `FILE_STORAGE=local` (files go to `backend/uploads/`, git-ignored).
`npm run seed:demo` (development only) adds three demo accounts that cover the role combinations — see `backend/utils/seedDemo.js`.

Check it's up: `curl http://localhost:5000/health` → `{"status":"ok","db":"connected",...}`

> macOS: port 5000 is often taken by AirPlay Receiver. Use `PORT=5050` and point `VITE_API_URL` at it.

### 2. Frontend

```bash
cd frontend
cp .env.example .env        # VITE_API_URL=http://localhost:5000
npm install
npm run dev                 # http://localhost:5173
```

Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from the backend `.env`.

### Seeding and migrations

`npm run seed` (in `backend/`) is idempotent:

- Upserts the organisations (by slug) and sets their brand theme if none is stored.
- Runs pending data migrations (see below).
- Inserts missing checklist templates (`utils/checklistTemplates.js`).
- Creates the default admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (admin of every organisation) if missing. `npm run seed -- --reset-admin` resets its password and restores its admin access.

The server runs the same steps on every start. `npm run migrate` runs only the migrations.

### Tests

```bash
cd backend
npm test          # 30 end-to-end API tests against a throwaway `overload_test` database (local MongoDB)
```

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `PORT` | no | `5000` | Render sets this automatically |
| `NODE_ENV` | no | `production` | Hides internal error details in production |
| `MONGO_URI` | **yes** | `mongodb+srv://user:pass@cluster.mongodb.net/pm` | MongoDB connection string |
| `JWT_SECRET` | **yes** | 64+ random chars | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime |
| `CLIENT_URL` | **yes in prod** | `https://your-site.netlify.app` | CORS allow-list. Comma-separate several origins. No trailing slash |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | for uploads | | From the Cloudinary dashboard |
| `FILE_STORAGE` | no | `cloudinary` | `local` = development only (Render's disk is wiped on deploy) |
| `UPLOAD_MAX_MB` | no | `10` | Max size per file (1–100). Cloudinary free plan: 10 MB for raw files |
| `APP_URL` | **yes in prod** | `https://your-site.netlify.app` | Frontend URL used in invitation links. Defaults to the first `CLIENT_URL` |
| `INVITE_EXPIRY_DAYS` | no | `7` | Invitation lifetime (1–30) |
| `EMAIL_FROM` | for email | `Overload <invites@yourdomain.com>` | Sender. With Resend, the domain must be verified |
| `RESEND_API_KEY` | for email | `re_...` | Resend API key (recommended on Render) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | alternative | | Any SMTP server. Render's free tier blocks SMTP ports — use Resend there |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | for seeding | | Default admin (admin of every organisation) |

Without Cloudinary the app still runs; uploads return a clear `503`. Without an email provider, invitations still work: the admin sees the link and shares it by hand.

### Frontend (`frontend/.env`)

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `VITE_API_URL` | **yes** | `https://trident-pm-api.onrender.com` | Backend base URL — no trailing slash, no `/api`. Local dev: `frontend/.env` (git-ignored). Production: `frontend/.env.production` (committed, public) |

---

## Deployment

Deploy the **backend first** (you need its URL for the frontend), then the frontend, then come back and set `CLIENT_URL` on the backend.

### 1. MongoDB Atlas

1. Create a free M0 cluster at <https://cloud.mongodb.com>.
2. **Database Access** → add a database user with a password.
3. **Network Access** → add `0.0.0.0/0` (Render's free tier has no static outbound IP).
4. **Connect → Drivers** → copy the connection string, put the password in it and add a database name, e.g. `.../trident?retryWrites=true&w=majority`. That's `MONGO_URI`.

### 2. Cloudinary

1. Sign up at <https://cloudinary.com>.
2. Dashboard → copy **Cloud name**, **API Key**, **API Secret**.

Files are stored as `raw` resources under `pm-app/projects/<projectId>/`. New uploads use Cloudinary's `authenticated` delivery type, so they can only be fetched through a signed URL the API builds after checking project access (files uploaded before Overload keep their original public URL). Cloudinary's free plan limits raw files to 10 MB — raise `UPLOAD_MAX_MB` only if your plan allows bigger files.

### 3. Backend on Render

**Option A — Blueprint (uses `render.yaml`)**

1. Push this repo to GitHub.
2. Render → **New → Blueprint** → pick the repo. Render reads `render.yaml`.
3. Fill in the prompted secrets: `MONGO_URI`, `CLIENT_URL` (use a placeholder like `http://localhost:5173` for now), `APP_URL` (your Netlify URL), `CLOUDINARY_*`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and for invitation emails `RESEND_API_KEY` + `EMAIL_FROM`. `JWT_SECRET` is generated for you.

**Option B — manual Web Service**

1. Render → **New → Web Service** → connect the repo.
2. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
3. **Environment** → add every backend variable from the table above (`NODE_ENV=production`).

After the first deploy, open `https://<your-service>.onrender.com/health` — you should see `"db":"connected"`. The organisations and admin are seeded automatically on boot.

### 4. Frontend on Netlify

1. Check the backend URL in [`frontend/.env.production`](frontend/.env.production). It defaults to `https://trident-pm-api.onrender.com`; change it if Render gave your service a different URL, then commit and push.
2. Netlify → **Add new site → Import an existing project** → GitHub → pick the `Trident` repository and the branch to deploy (`main`).
3. Leave the build settings empty. The root [`netlify.toml`](netlify.toml) already sets base `frontend`, command `npm run build`, publish `dist` and Node 20.
4. Click **Deploy**. The SPA fallback (`netlify.toml` + `public/_redirects`) makes deep links like `/projects/123` work on refresh.

To point the site at another backend without a commit, set `VITE_API_URL` under **Site configuration → Environment variables** and redeploy. Netlify's value overrides `.env.production`. The URL is baked in at build time, so any change needs a new deploy.

### 5. Connect the two

On Render, set `CLIENT_URL` to your Netlify URL (e.g. `https://trident-pm.netlify.app`, no trailing slash) and redeploy. If you add a custom domain later, add it too: `CLIENT_URL=https://trident-pm.netlify.app,https://pm.yourcompany.com`.

### Free-tier cold starts

Render's free instances sleep after ~15 minutes idle; the first request can take 30–60 s. The frontend pings `/health` on load and, if any request takes longer than 3.5 s, shows a "Waking up the server…" banner with a timer until the API responds. Requests time out after 90 s.

---

## Roles and permissions

Roles live in the `memberships` collection (one row per user × organisation: `role` = `admin` | `user`, `status` = `active` | `suspended`). Project membership is `Project.assignedUsers`; project admins are `Project.managers`. `User.role` / `User.organisations` are kept in sync for older clients but are **never** used for permission checks.

| Feature | Organisation admin | Organisation member | Project member |
| --- | --- | --- | --- |
| See the organisation | ✅ | ✅ | via membership |
| Manage the organisation (projects, people, invitations) | ✅ | ❌ | ❌ |
| Organisation notes / calendar / meetings / todo | ✅ | ❌ | ❌ |
| Organisation lead tracker | ✅ | ❌ | ❌ |
| Open projects | all in the org | only assigned | only assigned |
| Project notes / calendar / meetings / todo / files | ✅ | ✅ (assigned) | ✅ |
| Tick checklist items | ✅ | ✅ (assigned) | ✅ |
| Edit checklist items, manage project members | ✅ | project admins only | project admins only |
| Create / delete projects, move between orgs | ✅ (move needs admin of both) | ❌ | ❌ |

Rules worth knowing:

- An organisation you're not a member of returns **404** (not 403), so it can't be discovered.
- Only active members of an organisation can be added to its projects; everyone else is invited.
- Team & access only shows people in organisations you administer, and only those memberships. You can change someone's name, email or password (or delete the account) only if they belong to no organisation you don't manage — otherwise "Delete" just removes them from your organisations.
- You can't remove your own admin role, and every organisation keeps at least one admin.
- Org-level todo assignees, meeting attendees, event participants and lead owners must be admins of that organisation (others couldn't see the item).

---

## API reference

All endpoints are prefixed with `/api` and (except login and invitation links) need `Authorization: Bearer <token>`. Errors look like `{ "error": { "message": "...", "details": [{ "field", "message" }] } }`.

**Auth & organisations**

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| POST | `/auth/login` | public (20 / 15 min) | → `{ token, user }`; `user.memberships = [{ organisation, role }]` |
| GET | `/auth/me` | any | → `{ user }` with memberships |
| GET | `/organisations` | any | only your organisations, each with `myRole` and `theme` |
| GET | `/organisations/:orgId` | member | |
| GET | `/organisations/:orgId/members` | org admin | active members with `orgRole` |

**Organisation workspace** (org admin; same shapes as the project routes below)

`/organisations/:orgId/notes`, `/events`, `/meetings`, `/tasks` — `GET`, `POST`, `PATCH /:id`, `DELETE /:id`

**Lead tracker** (org admin)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/organisations/:orgId/leads?q=&status=&owner=&priority=` | |
| POST | `/organisations/:orgId/leads` | `{ name, companyName?, contactPerson?, email?, phone?, source?, interestedService?, owner?, status?, priority?, value?, expectedCloseDate?, nextFollowUp?, description? }` |
| GET | `/organisations/:orgId/leads/:leadId` | → `{ lead, activity }` |
| PATCH | `/organisations/:orgId/leads/:leadId` | any subset; status/owner/priority/value/dates are recorded in history |
| DELETE | `/organisations/:orgId/leads/:leadId` | |
| POST | `/organisations/:orgId/leads/:leadId/notes` | `{ message }` |

**Invitations**

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET / POST | `/organisations/:orgId/invitations` | org admin | `{ email, role, projectIds? }` → `{ invitation, emailSent, acceptUrl? }` (`acceptUrl` only when the email couldn't be sent) |
| POST | `/organisations/:orgId/invitations/:id/resend` | org admin | new token + expiry; old link stops working |
| DELETE | `/organisations/:orgId/invitations/:id` | org admin | revoke |
| GET | `/invitations/:token` | public (rate-limited) | preview: organisation, role, inviter, expiry, `accountExists` |
| POST | `/invitations/:token/accept` | logged in as the invited email | |
| POST | `/invitations/:token/register` | public | `{ name, password }` → `{ token, user }` |

**Users (Team & access)** — any org admin, scoped to organisations they administer

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/users` | each with `memberships`, `projects` (+`projectRole`), `manageable` |
| POST | `/users` | `{ name, email, password, memberships: [{ organisation, role }], projectIds? }` (legacy `role` + `organisations` still accepted) |
| PATCH | `/users/:id` | any of the above; memberships/projects only change inside your organisations |
| DELETE | `/users/:id` | removes from your organisations; deletes the account if none are left |

**Projects**

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/projects?organisation=<id>` | any | org admins: all projects in their orgs; others: assigned. Each has `myRole`, `taskStats`, `checklistStats` |
| POST | `/projects` | org admin of `organisation` | `{ name, clientName, organisation, description?, assignedUserIds?, managerIds?, projectType?, checklist? }` |
| GET / PATCH | `/projects/:id` | project access | moving organisations needs admin of both |
| DELETE | `/projects/:id` | org admin | also deletes tasks, meetings, notes, events, checklist and files |
| GET | `/projects/:id/candidates` | project admin | active members of the project's organisation |
| POST | `/projects/:id/assign` | project admin | `{ userIds, role? }` |
| PATCH / DELETE | `/projects/:id/assign/:userId` | project admin | `{ role }` / remove |
| GET / POST | `/projects/:id/tasks` | project access | `{ title, description?, status?, priority?, assignee?, dueDate?, subtasks?, order? }`; `?mine=assigned|created` |
| PATCH / DELETE | `/projects/:id/tasks/:taskId` | project access | |
| GET / POST / PATCH / DELETE | `/projects/:id/notes[/:noteId]` | project access | `{ title, content?, pinned? }` |
| GET / POST / PATCH / DELETE | `/projects/:id/events[/:eventId]` | project access | `{ title, start, end, allDay?, participants?, description? }` |
| GET / POST / PATCH / DELETE | `/projects/:id/meetings[/:meetingId]` | project access | `{ title, startTime, endTime, link?, attendees?, description? }` |
| GET | `/projects/:id/checklist` | project access | |
| POST / DELETE | `/projects/:id/checklist[/:itemId]` | project admin | |
| PATCH | `/projects/:id/checklist/:itemId` | project access | `done` for everyone; `title`/`order` project admins only |
| GET / POST | `/projects/:id/files` | project access | `multipart/form-data`, field `files` (1–10 files) |
| GET | `/projects/:id/files/:fileId/download[?inline=1]` | project access | streams the file; inline only for safe preview types |
| DELETE | `/projects/:id/files/:fileId` | project access | |
| GET | `/checklist-templates` | any | |
| GET | `/health` | public | Render health check |

---

## Database changes

All changes are additive; no existing field was removed or renamed.

| Collection | Change |
| --- | --- |
| `memberships` (new) | `user`, `organisation`, `role`, `status`, `addedBy`; unique index on (`user`, `organisation`) |
| `organisations` | + `theme { primary, foreground, ink }` |
| `projects` | + `managers` (project admins), `projectType` |
| `tasks` | `project` now optional; + `organisation`, `priority`, `subtasks[]`, `completedAt`, `createdBy` (exactly one of `project` / `organisation`) |
| `meetings` | `project` now optional; + `organisation` |
| `notes`, `calendarevents` (new) | scoped to a project or an organisation; created/updated by |
| `checklisttemplates`, `checklistitems` (new) | reusable templates; per-project items with `done`, `completedBy`, `completedAt` |
| `leads`, `leadactivities` (new) | lead fields + pipeline order; history of creation, status moves, field changes and notes |
| `invitations` (new) | `email`, `organisation`, `role`, `projects`, `tokenHash` (SHA-256), `status`, `expiresAt`, accepted/revoked metadata |
| `projectfiles` | + `mimeType`, `extension`, `storage`, `deliveryType`; `url` only for legacy public files |
| `migrations` (new) | which data migrations have run |

**Migrations** (`backend/utils/migrations.js`, run on start and by `npm run migrate`, each once):

1. `2026-11-29-001-organisation-memberships` — old global admins become admins of **every** organisation (they could see all of them before, so nothing is lost); old users become members of their organisations and of the organisation of every project they were on.
2. `2026-11-29-002-task-scope-defaults` — default `priority`/`subtasks` on existing tasks, `organisation: null` on existing tasks and meetings, file type fields on existing files.

---

## How to test it

1. `npm run seed:demo` in `backend/` (development), then log in as `prasen@demo.test` — admin of Rubik's Work, member of Logica Work. Neutrinowork is not visible, and `/organisations/neutrinowork` is "not found".
2. Rubik's Work is blue, Logica Work yellow; switch between them and watch the interface re-tint. In Logica Work there's no Create button and the workspace says it's admins-only.
3. **Create project** → choose *Website Development* → review/edit the checklist → create. Tick items in the **Checklist** tab and see who completed them.
4. In the project try **Todo** (priority, subtasks), **Notes**, **Calendar** (events plus meetings and due dates), **Meetings** (upcoming / previous) and **Files** (PDF, DOCX, XLSX, images, ZIP, video; an `.exe` is refused).
5. **Workspace** and **Lead tracker** in the sidebar: add leads, drag them across the pipeline, switch to **Table** and change status / owner / priority / value / follow-up inline — the pipeline follows.
6. **Team & access → Invite by email**: without an email provider you get the link; open it in a private window, register, and you land in the organisation.
7. Log in as `uma@demo.test` (member): only assigned projects, no workspace, leads or Team & access; other projects' URLs say "You don't have access".

### Project structure

```
backend/
  config/        env.js, db.js, cloudinary.js
  models/        User, Organisation, Membership, Project, Task, Meeting, Note, CalendarEvent,
                 ChecklistTemplate, ChecklistItem, Lead, LeadActivity, Invitation, ProjectFile, Migration, scope.js
  middleware/    auth.js (verifyToken, requireOrgMember/Admin, requireOrgScope, requireProjectAccess/Admin),
                 validate.js, upload.js, error.js
  controllers/   auth, organisation, user, project, task, meeting, note, event, checklist, lead, invitation, file
  routes/        auth, organisation, user, project, scoped (shared project/org modules), invitation, checklist
  utils/         access.js (memberships), storage.js, fileTypes.js, email.js, migrations.js, seed.js,
                 seedDemo.js, checklistTemplates.js, schemas.js (zod), members.js, scoped.js, token.js, …
  tests/         api.test.js (node:test end-to-end)
  app.js         Express app (security, routes, errors)
  server.js      DB connect → seed → migrate → listen

frontend/src/
  api/           axios client and endpoint modules (scope.js = project / organisation scope helpers)
  components/    ui/, common/, layout/, projects/, project-detail/, tasks/, meetings/, workspace/ (notes, calendar),
                 leads/, users/
  context/       AuthContext (per-organisation roles), ThemeContext
  hooks/         TanStack Query hooks per resource, crud.js factory, useOrgAccent
  lib/           utils, constants (statuses, priorities, lead pipeline, organisation themes), calendar
  pages/         Login, AdminDashboard, AdminUsers, UserDashboard, ProjectDetail, OrganisationWorkspace,
                 AcceptInvite, NotFound
  routes/        ProtectedRoute / PublicOnlyRoute / HomeRedirect
```
