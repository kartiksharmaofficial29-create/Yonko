# RepairRadar Frontend

**RepairRadar: Industrial Maintenance Intelligence**

RepairRadar converts plain-language machine fault reports into structured, supervisor-reviewed maintenance tickets, surfaces explainable internal technician matches, and tracks repair resolution end-to-end.

Core principle: **Supervisors review and decide every dispatch.**

---

## Tech Stack

- **Framework**: React 19 + TypeScript + Vite
- **Routing**: React Router v7 (lazy-loaded route chunks + SPA fallback)
- **Styling & UI**: Tailwind CSS + customized Radix UI primitives
- **State & Networking**: TanStack Query v5 + Axios (JWT + concurrent-safe refresh interceptor)
- **Forms & Validation**: React Hook Form + Zod
- **Charts**: Recharts
- **Motion**: `animejs` v4 (workflow state transition preview)

---

## Environment Configuration

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Description | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Base URL of the existing Django REST API | `http://localhost:8000` |
| `VITE_GOOGLE_CLIENT_ID` | Optional Google OAuth client ID (hidden if unset) | `your-google-client-id` |

---

## Local Development

```bash
npm install
npm run dev
```

Type-check and build for production:

```bash
npm run typecheck
npm run build
```

---

## Routes & Role Permissions

| Route | Access | Description |
|---|---|---|
| `/` | Public | RepairRadar product landing page & triage visualization |
| `/privacy` | Public | Privacy Policy page |
| `/terms` | Public | Terms & Conditions page |
| `/login` | Public | Account login (plus optional Google SSO if configured) |
| `/register` | Public | Supervisor registration (role fixed server-side/hidden) |
| `/forgot-password` | Public | Password reset initiation |
| `/reset-password` | Public | Password reset confirmation via token |
| `/dashboard` | Supervisor, Technician, Admin | Role-tailored operations overview |
| `/reports` | Supervisor, Admin | Fault report archive |
| `/reports/new` | Supervisor, Admin | Fault report intake + NLP triage + confirmation gate |
| `/tickets` | Supervisor, Technician, Admin | Work order table with search, filters, sorting, pagination |
| `/tickets/:id` | Supervisor, Technician, Admin | Work order dossier + technician matching + workflow timeline |
| `/machines` | Supervisor, Admin | Machine asset registry, detail drawer, CRUD |
| `/technicians` | Admin | Technician provisioning, workload drawer, user/admin creation |
| `/knowledge-base` | Supervisor, Technician, Admin | Technical reference library (Admin write, all read) |
| `/analytics` | Supervisor, Admin | Maintenance metrics, charts, and CSV export |
| `/profile` | Supervisor, Technician, Admin | User profile, optional photo, password rotation, sign out |

---

## Backend API Endpoints Consumed (`/api/v1/`)

All endpoints are centralized in `src/api/endpoints.ts`:

- `/api/v1/auth/` (`register/`, `login/`, `google/`, `logout/`, `token/refresh/`, `me/`, `change-password/`, `forgot-password/`, `reset-password/`, `users/`)
- `/api/v1/machines/` (`/` and `/:id/`, `/:id/tickets/`)
- `/api/v1/technicians/` (`/` and `/:id/`, `/:id/workload/`)
- `/api/v1/fault-reports/` (`/` and `/:id/`, `analyze/`, `/:id/analyze/`, `/:id/convert-to-ticket/`)
- `/api/v1/tickets/` (`/` and `/:id/`, `/:id/technician-matches/`, `/:id/assign/`, `/:id/status/`, `/:id/notes/`)
- `/api/v1/knowledge-base/` (`/` and `/:id/`)
- `/api/v1/dashboard/`
- `/api/v1/analytics/` (`/` and `export/`)

---

## Custom Domain & Vercel Deployment

`vercel.json` is preconfigured with SPA rewrites so direct navigation and browser refreshes on nested routes resolve to `/index.html`, alongside `<link rel="canonical" href="https://repairradar.app/" />` and `/favicon.svg` in `index.html`.

1. Connect the `repairradar-frontend` directory in Vercel.
2. Attach your custom domain in Vercel Project Settings -> Domains and update the canonical URL in `index.html` to match your domain.
3. Set environment variables (`VITE_API_BASE_URL`, optional `VITE_GOOGLE_CLIENT_ID`).
4. Framework preset: **Vite** (`npm run build`, output directory `dist`).
