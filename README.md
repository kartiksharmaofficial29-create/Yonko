# WAPOL — Industrial Maintenance Intelligence & Work Order Platform

**WAPOL** (powered by the RepairRadar platform) is a multi-tenant maintenance triage, work order, and dispatch platform built for manufacturing plants and industrial facilities.

In plain terms, WAPOL helps factory teams turn everyday machine problem reports into organized repair tickets, match the right technician based on real skills and availability, track every repair step, notify the right people in real time, and export clean PDF, Excel, and CSV audit reports.

---

## 1. Key Highlights & Core Rules

- **Multi-Tenant Company Isolation**: Each registered company workspace is strictly isolated (`Organization` boundary + optional PostgreSQL Row-Level Security). Every logged-in user sees their company name clearly in the console across all three roles (**Admin**, **Supervisor**, and **Technician**).
- **Human-in-the-Loop Triage**: Plain-language fault descriptions (with up to 3 evidence photos) are analyzed by Google Gemini (or an offline local spaCy/scikit-learn fallback) to **suggest** fault category, priority, and auto-corrected spelling. Supervisors always review and confirm before creating a ticket.
- **Skill-Based Technician Dispatch**: Supervisors see ranked technicians with match scores and explanations, and manually assign the ticket. Admins and Supervisors can manage technician skills and create custom skills for their plant.
- **End-to-End Work Order & Audit Trail**: Every action—fault report submission, NLP review, assignment, technician status change, work notes, and final closure—is logged and downloadable as formatted **PDF**, **Excel (`.xlsx`)**, or **CSV** reports.
- **Two Dedicated Portals**:
  - **Admin Console (`port 5174`)**: Company registration, Admin signup (email/password or Google OAuth), Admin login, staff/supervisor provisioning, machine management, technician skills, supervisor activity logs, and analytics.
  - **Field App (`port 5173`)**: Login-only portal for Supervisors and Technicians to report faults, triage issues, assign/execute work orders, and update daily availability.
- **Responsive Across All Screens**: Designed and optimized for mobile (`320px–480px`), tablet (`768px–1024px`), laptop (`1280px`), and large desktop monitors (`1440px–2560px`).

---

## 2. Technology Stack

### Backend (`backend/`)
- **Framework**: Python 3.11+ / Django 6.x / Django REST Framework
- **Database**: PostgreSQL (Neon Serverless pooled `DATABASE_URL` + direct `DIRECT_DATABASE_URL` for migrations) or local SQLite (`USE_SQLITE_DEV=True`)
- **Authentication**: `djangorestframework-simplejwt` with app-scoped JWT tokens (`admin` vs `field`), HttpOnly cookies, token rotation/blacklisting, and **Google OAuth 2.0** (`google-auth`)
- **NLP Pipeline**: Google Gemini API (`google-genai`) + local deterministic spaCy / scikit-learn fallback + automated spelling normalization
- **Exports & Media**: ReportLab / formatted PDF audit & analytics exports, styled OpenPyXL Excel (`.xlsx`) & CSV exports, Pillow server-side image sanitization, optional S3 / Cloudflare R2 private storage
- **API Docs**: OpenAPI 3.0 / Swagger UI via `drf-spectacular` (`/api/schema/swagger-ui/`)

### Frontend (`repairradar-frontend/`)
- **Framework**: React 19 + TypeScript + Vite 6
- **Styling & UI**: Tailwind CSS, Radix UI primitives, Lucide React icons, Recharts, Sonner notifications
- **Typography**: Consistent `'Inter'` UI typography across dashboards, forms, and auth flows
- **State & Networking**: TanStack React Query v5 + Axios (app-scope header injection, CSRF cookie forwarding, concurrent-safe token refresh)
- **Forms & Validation**: React Hook Form + Zod
- **Testing**: Vitest 5 + Testing Library (`@testing-library/react`, `@testing-library/jest-dom`)

---

## 3. Repository Structure

```text
Yonko/
├── .github/workflows/             # CI security audit & test workflows
├── backend/                       # Django REST API backend
│   ├── apps/
│   │   ├── accounts/              # Custom User, onboarding, Google OAuth, RBAC, staff management
│   │   ├── analytics/             # Overview metrics, KPIs, ActivityLog, Notifications, PDF/XLSX/CSV exports
│   │   ├── common/                # Middleware, security headers, RLS helpers, Excel export, validators
│   │   ├── knowledge_base/        # Maintenance SOPs, guides, and troubleshooting references
│   │   ├── machines/              # Plant equipment registry & status tracking
│   │   ├── nlp_engine/            # Gemini & local spaCy/heuristic fault analysis pipeline
│   │   ├── organizations/         # Multi-tenant company models & workspace boundaries
│   │   ├── reports/               # Fault reports, evidence photo upload/re-encoding, review flow
│   │   ├── technicians/           # Technician profiles, availability status, org-scoped custom skills
│   │   └── tickets/               # Work order lifecycle, state machine, assignments, per-ticket audits
│   ├── config/                    # Django settings (base, development, production, test) & URLs
│   ├── scripts/                   # Admin/data helper scripts
│   ├── tests/                     # Backend unit, integration & security regression tests (65 tests)
│   ├── requirements.txt           # Core production dependencies
│   ├── requirements-dev.txt       # Audit/dev dependencies (e.g. pip-audit)
│   └── manage.py
├── repairradar-frontend/          # React + Vite TypeScript frontend (Admin + Field builds)
│   ├── public/                    # Static assets & landing illustrations
│   ├── src/
│   │   ├── api/                   # Typed Axios client, endpoints & domain API services
│   │   ├── components/            # Auth, Landing, Layout (AppShell, Notifications), Common & UI primitives
│   │   ├── config/                # App target switch (admin vs field portal)
│   │   ├── hooks/                 # Debounce, document title, and UI hooks
│   │   ├── pages/
│   │   │   ├── app/               # Dashboard Overview, Tickets, Fault Reports, Machines, Staff, Technicians, Analytics, Profile
│   │   │   ├── auth/              # Login, Admin Onboarding, Google OAuth Callback, Complete Profile, Password Reset
│   │   │   └── public/            # Product Landing Page, Privacy, Terms, Not Found
│   │   ├── routes/                # AppRouter & role-based ProtectedRoute guards
│   │   ├── store/                 # AuthContext & session management
│   │   ├── test/                  # Vitest unit, workflow & UI test suites (53+ tests)
│   │   └── utils/                 # Export helpers & ticket workflow rules
│   ├── .env.admin                 # Admin mode target config (port 5174)
│   ├── .env.field                 # Field mode target config (port 5173)
│   ├── package.json
│   └── tailwind.config.ts
└── README.md
```

---

## 4. Roles & What Each Role Can Do

| Role | How They Join | Where They Log In | What They Can Do |
|---|---|---|---|
| **Admin** | Step 1: Register Company → Step 2: Admin Signup (`/onboarding`, email or Google OAuth + Enter Name page) | Admin Console (`port 5174`) | Full company setup, create/manage Supervisors & Technicians, add/edit custom Technician Skills, register/deactivate Machines, manage Knowledge Base, view Supervisor Activity & Audit Trails, download PDF/XLSX/CSV reports, view Analytics & Notifications |
| **Supervisor** | Created by their Company Admin | Field App (`port 5173`) | Submit Fault Reports with up to 3 photos, trigger & edit NLP triage suggestions, convert reports to Work Orders, view Technician skill match scores, assign/reassign Technicians, edit Technician Skills, execute formal ticket closure, download Audit/Analytics reports, view Notifications |
| **Technician** | Created by their Company Admin | Field App (`port 5173`) | View **only** their assigned Work Orders (strict IDOR protection), update task progress (`Assigned → In Progress → Resolved`), log work/resolution notes, download Work Order PDF Audit reports, update daily Availability Status, read Knowledge Base & Notifications |

---

## 5. Environment Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and fill in your credentials:

```bash
cd backend
cp .env.example .env
```

Main variables:

```ini
# Django Core
DEBUG=True
SECRET_KEY=replace-with-a-strong-random-secret
ALLOWED_HOSTS=localhost,127.0.0.1,0.0.0.0
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174
FRONTEND_URL=http://localhost:5174

# Database (PostgreSQL / Neon or SQLite dev toggle)
USE_SQLITE_DEV=True
DATABASE_URL=postgresql://user:password@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require
DIRECT_DATABASE_URL=postgresql://user:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require

# Google Gemini NLP Triage
GEMINI_API_KEY=your-gemini-api-key

# Google OAuth 2.0 (Admin Console Only)
GOOGLE_OAUTH_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=your-google-client-secret
```

### Frontend (`repairradar-frontend/.env`)

Copy `repairradar-frontend/.env.example` to `repairradar-frontend/.env`:

```ini
VITE_API_BASE_URL=http://localhost:8000
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

> **Google Cloud Console Setup (for Admin Google OAuth)**:
> - **Authorized JavaScript origins**: `http://localhost:5174` (and your production Admin domain)
> - **Authorized redirect URIs**: `http://localhost:5174/auth/google/callback` (and `https://<your-admin-domain>/auth/google/callback`)
> - Never place `GOOGLE_OAUTH_CLIENT_SECRET` in any frontend `.env` file.

---

## 6. Setup & Running Locally

### 1. Start the Backend (`backend/`)

```bash
cd backend

# Create and activate virtual environment
python -m venv venv
# Windows PowerShell: .\venv\Scripts\Activate.ps1
# macOS/Linux:        source venv/bin/activate

# Install Python packages
pip install -r requirements.txt

# Apply database migrations
python manage.py migrate

# Start Django development server
python manage.py runserver 0.0.0.0:8000
```

- API Base URL: `http://localhost:8000/api/v1/`
- Interactive Swagger Docs: `http://localhost:8000/api/schema/swagger-ui/`

### 2. Start the Frontend Portals (`repairradar-frontend/`)

```bash
cd repairradar-frontend
npm install

# Terminal A — Admin Console (port 5174)
npm run dev:admin

# Terminal B — Field App for Supervisors & Technicians (port 5173)
npm run dev:field
```

- **Admin Console**: `http://localhost:5174/` (includes `/onboarding`, Google OAuth login/signup, and `/onboarding/complete-profile`)
- **Field App**: `http://localhost:5173/` (login-only workspace for Supervisors & Technicians)

---

## 7. Application Routes

| Route | Portal | Roles | Purpose |
|---|---|---|---|
| `/` | Both | Public | Product landing page |
| `/login` | Both | Public | Animated sign-in card (Google OAuth shown on Admin Console only) |
| `/onboarding` | Admin Only | Public | Step 1: Register Company → Step 2: Admin Signup (email or Google) |
| `/auth/google/callback` | Admin Only | Public | Google OAuth verification callback |
| `/onboarding/complete-profile` | Admin Only | Public | Mandatory full-name setup after Google OAuth before entering dashboard |
| `/forgot-password`, `/reset-password` | Both | Public | Password recovery flow |
| `/privacy`, `/terms` | Both | Public | Legal & privacy documentation |
| `/dashboard` | Both | All roles | Role-tailored overview KPIs, trends, notifications, and report exports |
| `/tickets`, `/tickets/:id` | Both | All roles | Work order list, detail timeline, skill matching, and PDF Audit export |
| `/reports`, `/reports/new` | Both | Admin, Supervisor | Fault reports archive & NLP triage intake |
| `/machines` | Both | Admin, Supervisor | Machine equipment registry and fault history |
| `/technicians` | Both | Admin, Supervisor | Technician roster, skill assignment, custom skills, and availability |
| `/staff` | Admin Only | Admin | Provision and manage Supervisors & Technicians |
| `/supervisor-activity` | Admin Only | Admin | Immutable activity & compliance audit log with PDF/CSV export |
| `/knowledge-base` | Both | All roles | Maintenance SOPs & reference guides |
| `/analytics` | Both | Admin, Supervisor | Performance charts & CSV/Excel/PDF exports |
| `/profile` | Both | All roles | User profile settings, availability (technicians), and password change |

---

## 8. Running Tests & Production Builds

### Backend Tests (Django)
```bash
cd backend
python manage.py test tests --settings=config.settings.test -v 2
```
Covers authentication, multi-tenant isolation, Google OAuth rules, NLP triage & spelling normalization, fault reports, ticket state machine, IDOR protection, security audit regressions, and analytics exports.

### Frontend Typecheck, Tests & Production Builds
```bash
cd repairradar-frontend
npm run typecheck
npm test
npm run build:admin
npm run build:field
```

---

## 9. Security Architecture

- **Strict Cross-Tenant & Role Isolation**: API endpoints enforce `Organization` tenant scoping and role permissions (`IsAdmin`, `IsSupervisor`, `IsAdminOrSupervisor`). Technicians can only read or update work orders explicitly assigned to them.
- **App-Scoped Sessions**: Tokens issued for the Field App are rejected by Admin endpoints and vice versa (`X-RepairRadar-App` + JWT `app_scope` claim). Refresh tokens rotate with automatic blacklisting on logout.
- **Google OAuth Guardrails**: Restricted to the Admin Console only (`X-RepairRadar-App: field` rejected with HTTP 403), validates existing company Admins on login, enforces single-use CSRF state & signed completion tokens (`jti`), restricts callback `redirect_uri` paths/HTTPS origins, and tolerates bounded NTP clock skew (`clock_skew_in_seconds=120`).
- **Hardened Media & Headers**: Uploaded images are MIME-checked and re-encoded server-side via Pillow; `/media/` files are served with `X-Content-Type-Options: nosniff` and `Content-Disposition: attachment`; security headers and strict CSP are configured across middleware and `vercel.json`.
- **PostgreSQL Row-Level Security (Optional Defense-in-Depth)**: Supports non-superuser `wapol_app` database role bound to `current_setting('app.organization_id', true)` via `python manage.py setup_postgres_rls`.
