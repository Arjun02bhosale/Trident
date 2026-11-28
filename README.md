# Trident — Project Management

A project management web app for three organisations — **Rubik's Work**, **Logica Work** and **Neutrinowork** — with an **Admin** role and a **User** role.

- **Admins** create projects in any organisation, create user accounts, and decide which projects each user can open.
- **Users** see only the projects they've been given, and can edit them: details, tasks (Kanban), PDFs and meetings.

Every permission is enforced on the backend (`verifyToken`, `requireAdmin`, `requireProjectAccess`), not just in the UI.

```
/
├── backend/    Node + Express REST API, MongoDB (Mongoose), Cloudinary for PDFs
├── frontend/   React (Vite), Tailwind + shadcn-style Radix UI, TanStack Query
└── render.yaml Render Blueprint for the API
```

---

## Tech stack

| Layer | Choices |
| --- | --- |
| Frontend | React 18 + Vite, React Router 6, Axios, TanStack Query 5 |
| UI | Tailwind CSS, shadcn-style components on Radix UI, lucide-react, framer-motion |
| Features | @dnd-kit (Kanban), react-big-calendar (meetings), react-hook-form + zod (forms), react-hot-toast |
| Backend | Node 18+, Express 4, Mongoose 8, zod validation |
| Auth | JWT bearer tokens, bcrypt (bcryptjs, 12 rounds) |
| Security | helmet, CORS allow-list (`CLIENT_URL`), express-rate-limit (global + login) |
| Files | multer (memory storage) → Cloudinary (`raw` resources). PDF only, 10 MB max |
| Hosting | Frontend on Netlify, API on Render, DB on MongoDB Atlas |

### Design

Each organisation has its own colour — saffron for Rubik's Work, cobalt for Logica Work, violet for Neutrinowork — and the interface re-tints to that colour (buttons, focus rings, active tabs, the calendar) while you work inside that organisation's projects. Typography is Bricolage Grotesque for headings and Geist for text. Light and dark themes are both supported (toggle in the top bar; the choice is remembered).

---

## Local setup

**Prerequisites:** Node 18+ (20 recommended), a MongoDB Atlas cluster (free tier is fine) or a local MongoDB, and a Cloudinary account (free tier is fine) if you want PDF uploads.

### 1. Backend

```bash
cd backend
cp .env.example .env        # then fill in the values (see table below)
npm install
npm run seed                # creates the 3 organisations + the default admin
npm run dev                 # http://localhost:5000  (nodemon)
```

Check it's up: `curl http://localhost:5000/health` → `{"status":"ok","db":"connected",...}`

### 2. Frontend

```bash
cd frontend
cp .env.example .env        # VITE_API_URL=http://localhost:5000
npm install
npm run dev                 # http://localhost:5173
```

Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from the backend `.env`.

### Seeding

`npm run seed` (in `backend/`) is idempotent:

- Upserts the three organisations (by slug: `rubiks-work`, `logica-work`, `neutrinowork`).
- Creates the default admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` if no user with that email exists.
- `npm run seed -- --reset-admin` resets that admin's password back to `ADMIN_PASSWORD` (useful if you're locked out).

The server also runs the same seeding on every start, so a fresh database is ready on first boot even if you never run the script.

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `PORT` | no | `5000` | Render sets this automatically |
| `NODE_ENV` | no | `production` | Hides internal error details in production |
| `MONGO_URI` | **yes** | `mongodb+srv://user:pass@cluster.mongodb.net/pm` | MongoDB Atlas connection string |
| `JWT_SECRET` | **yes** | 64+ random chars | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime |
| `CLIENT_URL` | **yes in prod** | `https://your-site.netlify.app` | CORS allow-list. Comma-separate several origins. No trailing slash |
| `CLOUDINARY_CLOUD_NAME` | for uploads | `my-cloud` | From the Cloudinary dashboard |
| `CLOUDINARY_API_KEY` | for uploads | `1234567890` | |
| `CLOUDINARY_API_SECRET` | for uploads | `abc...` | |
| `ADMIN_NAME` | no | `Administrator` | Name of the seeded admin |
| `ADMIN_EMAIL` | for seeding | `admin@yourcompany.com` | Default admin login |
| `ADMIN_PASSWORD` | for seeding | a strong password | Change it after first login by editing yourself in Team & access |

Without the Cloudinary variables the app still runs; uploads return a clear `503` message.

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

PDFs are stored as `raw` resources under `pm-app/projects/<projectId>/`, so Cloudinary's "PDF delivery" restriction for image-type assets doesn't apply.

### 3. Backend on Render

**Option A — Blueprint (uses `render.yaml`)**

1. Push this repo to GitHub.
2. Render → **New → Blueprint** → pick the repo. Render reads `render.yaml`.
3. Fill in the prompted secrets: `MONGO_URI`, `CLIENT_URL` (use a placeholder like `http://localhost:5173` for now), `CLOUDINARY_*`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. `JWT_SECRET` is generated for you.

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
2. Netlify → **Add new site → Import an existing project** → GitHub → pick `Trident` and the branch to deploy (`main`).
3. Leave the build settings empty. The root [`netlify.toml`](netlify.toml) already sets base `frontend`, command `npm run build`, publish `dist` and Node 20.
4. Click **Deploy**. The SPA fallback (`netlify.toml` + `public/_redirects`) makes deep links like `/projects/123` work on refresh.

To point the site at another backend without a commit, set `VITE_API_URL` under **Site configuration → Environment variables** and redeploy. Netlify's value overrides `.env.production`. The URL is baked in at build time, so any change needs a new deploy.

### 5. Connect the two

On Render, set `CLIENT_URL` to your Netlify URL (e.g. `https://trident-pm.netlify.app`, no trailing slash) and redeploy. If you add a custom domain later, add it too: `CLIENT_URL=https://trident-pm.netlify.app,https://pm.yourcompany.com`.

### Free-tier cold starts

Render's free instances sleep after ~15 minutes idle; the first request can take 30–60 s. The frontend pings `/health` on load and, if any request takes longer than 3.5 s, shows a "Waking up the server…" banner with a timer until the API responds. Requests time out after 90 s.

---

## Roles and permissions

| Action | Admin | User |
| --- | --- | --- |
| See projects | All, in every organisation | Only projects assigned to them |
| Create / delete projects | ✅ | ❌ |
| Edit project name, client, description | ✅ | ✅ (assigned only) |
| Move a project to another organisation | ✅ | ❌ |
| Tasks, PDFs, meetings (add / edit / delete) | ✅ | ✅ (assigned only) |
| Create / edit / delete users, grant or revoke access | ✅ | ❌ |

Enforced in `backend/middleware/auth.js`:

- `verifyToken` — validates the JWT and loads the user from the DB (deleted users are rejected immediately).
- `requireAdmin` — 403 unless `role === 'admin'`.
- `requireProjectAccess` — loads `:id`; 404 if missing, 403 unless admin or in `assignedUsers`.

Extra rules: task assignees and meeting attendees must have access to the project; removing someone's access unassigns their tasks; admins can't delete themselves or remove their own admin role.

---

## API reference

All endpoints are prefixed with `/api` and (except login) need `Authorization: Bearer <token>`. Errors always look like `{ "error": { "message": "...", "details": [{ "field", "message" }] } }`.

| Method | Path | Access | Body / query |
| --- | --- | --- | --- |
| POST | `/auth/login` | public (20 req / 15 min) | `{ email, password }` → `{ token, user }` |
| GET | `/auth/me` | any | → `{ user }` |
| GET | `/organisations` | any | → `{ organisations }` |
| GET | `/users` | admin | → `{ users }` (each with `projects`) |
| POST | `/users` | admin | `{ name, email, password, role, organisations[], projectIds[]? }` |
| PATCH | `/users/:id` | admin | any of the above; `password` optional; `projectIds` replaces access |
| DELETE | `/users/:id` | admin | |
| GET | `/projects?organisation=<id>` | any | admin: all; user: assigned only. Includes `taskStats` |
| POST | `/projects` | admin | `{ name, clientName, organisation, description?, assignedUserIds[]? }` |
| GET | `/projects/:id` | access | includes `taskStats`, `fileCount`, `upcomingMeetings` |
| PATCH | `/projects/:id` | access | `{ name?, clientName?, description?, organisation? (admin) }` |
| DELETE | `/projects/:id` | admin | also deletes tasks, meetings and PDFs (Cloudinary too) |
| POST | `/projects/:id/assign` | admin | `{ userIds: [] }` |
| DELETE | `/projects/:id/assign/:userId` | admin | |
| GET / POST | `/projects/:id/tasks` | access | `{ title, description?, status?, assignee?, dueDate?, order? }` |
| PATCH / DELETE | `/projects/:id/tasks/:taskId` | access | partial task; `status` + `order` for Kanban moves |
| GET | `/projects/:id/files` | access | |
| POST | `/projects/:id/files` | access | `multipart/form-data`, field `files` (1–10 PDFs, ≤10 MB each) |
| DELETE | `/projects/:id/files/:fileId` | access | |
| GET / POST | `/projects/:id/meetings` | access | `{ title, startTime, endTime, description?, link?, attendees[]? }` |
| PATCH / DELETE | `/projects/:id/meetings/:meetingId` | access | partial meeting |
| GET | `/health` | public | Render health check |

Task statuses: `To Do`, `In Progress`, `Pending`, `Completed`.

---

## How to test it

1. Log in as the admin. You land on **/admin** with the three organisation tiles — switch between them and watch the accent colour change.
2. **Team & access → Add user**: create a user (password ≥ 8 chars).
3. Back on **Projects**, pick an organisation → **Create project** and give that user access (or do it later from the card's **⋯ → Manage access**, or from the user's edit dialog).
4. Open the project:
   - **Tasks** — add tasks, drag them between columns, switch to **List** and change status inline, filter by assignee.
   - **Files** — drop in PDFs (try a `.txt` or a >10 MB file to see the rejection), preview, download, delete.
   - **Meetings** — click a day in the calendar to schedule, click an event to edit or cancel; upcoming meetings show on the right with a **Join** button when there's a link.
5. Log out and log in as the user. You see only the assigned project, grouped under its organisation, and can edit it — but there's no Create/Delete or Team page. Try opening another project's URL directly: you get "You don't have access".
6. Toggle dark mode from the top bar.

### Project structure

```
backend/
  config/        env.js, db.js, cloudinary.js
  models/        User, Organisation, Project, Task, ProjectFile, Meeting
  middleware/    auth.js (verifyToken, requireAdmin, requireProjectAccess), validate.js, upload.js, error.js
  controllers/   auth, organisation, user, project, task, file, meeting
  routes/        auth, organisation, user, project (tasks/files/meetings nested)
  utils/         schemas.js (zod), seed.js, members.js, token.js, ApiError.js, asyncHandler.js
  app.js         Express app (security, routes, errors)
  server.js      DB connect → seed → listen

frontend/src/
  api/           axios client (token + 401 + cold-start interceptors) and endpoint modules
  components/    ui/ (shadcn-style), common/, layout/, projects/, tasks/, meetings/, users/, project-detail/
  context/       AuthContext, ThemeContext
  hooks/         TanStack Query hooks per resource, useOrgAccent
  lib/           utils, constants (statuses, organisation themes)
  pages/         Login, AdminDashboard, AdminUsers, UserDashboard, ProjectDetail, NotFound
  routes/        ProtectedRoute / PublicOnlyRoute / HomeRedirect
```
