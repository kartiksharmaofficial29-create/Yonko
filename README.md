# RepairRadar — Industrial Maintenance Triage & Ticketing Platform

RepairRadar is a single-factory, NLP-powered industrial maintenance triage and ticketing platform. It converts supervisor plain-language machine-fault reports into structured maintenance tickets, suggests routing categories and priorities for human review, and facilitates technician assignment, work order execution, resolution sign-off, and administrative auditing.

---

## 1. Product Boundaries & Architecture

- **Single Factory Organization**: Exactly one active factory organization (`demo-plant`) per deployment.
- **NLP Triage Guardrails**: Natural Language Processing output (powered by Gemini with local statistical fallback) is strictly labeled as **suggested**. Supervisors must review, edit, and confirm categories and priorities before work orders are generated.
- **Human Technician Assignment**: Dispatch is never automated; supervisors review matched technician proficiencies and manually assign work orders.
- **Evidence Images**: Upload up to 3 evidence images per fault report (max 5MB each, JPEG/PNG/WebP). Evidence is strictly for visual audit by technicians and supervisors.
- **Zero Fake Data**: Production dashboards, metrics, and tables render genuine database records or structured empty states. No placeholder counters, fake reviews, or mock data.
- **Visual Design**: Built with the **Industrial Maintenance Intelligence Bureau** design system (#111613 Charcoal, #1C5D43 Deep Green, #F8F8F6 Light Canvas, #FFB000 Amber, #4ADE80 Emerald).

---

## 2. Technology Stack

### Backend (`repairradar-backend`)
- **Language & Framework**: Python 3.11+ / Django 5.x / Django REST Framework
- **Database**: PostgreSQL (Neon Serverless PostgreSQL supported with pooled and direct connection switching)
- **Authentication**: SimpleJWT (`access` and `refresh` JSON Web Tokens)
- **NLP Engine**: Google Gemini API via official SDK with deterministic local spaCy / scikit-learn fallback
- **Validation**: Pydantic for NLP schema validation; Pillow for strict image verification
- **API Documentation**: OpenAPI 3.0 / Swagger via `drf-spectacular` at `/api/schema/swagger-ui/`

### Frontend (`repairradar-frontend`)
- **Language & Framework**: React 19 / TypeScript 5.8+ / Vite 6.x
- **Styling**: Tailwind CSS / Lucide React / Radix UI Primitives / Sonner notifications
- **Data Fetching**: Axios API client with multipart interceptor / TanStack React Query v5
- **Routing**: React Router v7
- **Testing**: Vitest 5.x / `@testing-library/react` / `@testing-library/jest-dom`

---

## 3. Repository Structure

```
Wapol/
├── repairradar-backend/           # Django REST API backend
│   ├── apps/
│   │   ├── accounts/              # User model, authentication, RBAC, provisioning
│   │   ├── analytics/             # Real-time metrics & ActivityLog audit trail
│   │   ├── common/                # Organization helpers, clear_demo_data command
│   │   ├── knowledge/             # SOPs, manuals, and troubleshooting guides
│   │   ├── machines/              # Factory machine registry and status
│   │   ├── nlp/                   # Gemini & local heuristic triage pipelines
│   │   ├── organizations/         # Single-tenant organization boundary
│   │   ├── reports/               # Fault reports, image upload, review flow
│   │   ├── technicians/           # Technician profiles, skill taxonomy, workloads
│   │   └── tickets/               # Work orders, state machine, assignments, closure
│   ├── config/                    # Django configuration (base, dev, prod, test)
│   ├── verify_e2e_workflow.py     # Complete 11-step end-to-end integration test
│   └── manage.py
├── repairradar-frontend/          # React + Vite TypeScript frontend
│   ├── src/
│   │   ├── api/                   # Typed Axios API client & endpoints
│   │   ├── components/            # Industrial UI design system components
│   │   ├── context/               # AuthContext & role session management
│   │   ├── pages/                 # Role-guarded application pages
│   │   │   ├── app/               # Supervisor, Technician, and Admin dashboards
│   │   │   └── auth/              # Login, supervisor registration, password reset
│   │   ├── test/                  # Vitest unit and integration test suites
│   │   └── utils/                 # State machine transition rules & helpers
│   ├── package.json
│   ├── vite.config.ts
│   └── vitest.config.ts
└── README.md
```

---

## 4. Environment Configuration

### Backend (`repairradar-backend/.env`)

Copy `repairradar-backend/.env.example` to `repairradar-backend/.env`:

```bash
cd repairradar-backend
cp .env.example .env
```

Key environment settings:

```ini
# Debug & Core
DEBUG=True
SECRET_KEY=django-insecure-replace-this-key-for-production
ALLOWED_HOSTS=localhost,127.0.0.1,0.0.0.0

# Neon PostgreSQL Database Configuration
# DATABASE_URL uses the Neon connection pooler for high-throughput queries
DATABASE_URL=postgresql://user:password@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require

# DIRECT_DATABASE_URL connects directly without PgBouncer for migrations & DDL
DIRECT_DATABASE_URL=postgresql://user:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require

# Set to True only for local zero-dependency SQLite development
USE_SQLITE_DEV=False

# Google Gemini API (for intelligent machine fault triage)
GEMINI_API_KEY=your-gemini-api-key-here

# CORS Configuration
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

> **Note on Neon Switching**: The Django configuration in `config/settings/base.py` automatically detects migration commands (`migrate`, `makemigrations`, `test`) and routes them through `DIRECT_DATABASE_URL` so that schema migrations and DDL statements never conflict with PgBouncer transaction pooling.

### Frontend (`repairradar-frontend/.env`)

```ini
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

---

## 5. Setup & Database Migrations

### Backend Setup

```bash
cd repairradar-backend

# 1. Install dependencies
pip install -r requirements.txt

# 2. Run migrations against PostgreSQL
python manage.py migrate

# 3. (Optional) Clear demo or operational data if needed
python manage.py clear_demo_data

# 4. Create an Admin superuser
python manage.py createsuperuser
```

### Frontend Setup

```bash
cd repairradar-frontend

# 1. Install dependencies
npm install

# 2. Run TypeScript check
npm run typecheck

# 3. Verify production build
npm run build
```

---

## 6. Running the Application

### Start Backend (Terminal 1)
```bash
cd repairradar-backend
python manage.py runserver 0.0.0.0:8000
```
- API Base URL: `http://localhost:8000/api/v1/`
- Interactive Swagger UI: `http://localhost:8000/api/schema/swagger-ui/`

### Start Frontend (Terminal 2)
```bash
cd repairradar-frontend
npm run dev -- --host 0.0.0.0 --port 5173
```
- Frontend Application: `http://localhost:5173/`

---

## 7. Role-Based Workflows & User Access

| Role | Provisioning | Permissions & Core Capabilities |
| :--- | :--- | :--- |
| **Supervisor** | Public Signup at `/register` | • Submits fault reports with evidence images (JPG/PNG/WebP, $\le 3$ files)<br>• Triggers NLP triage and reviews/corrects suggested fields<br>• Converts verified reports into work orders<br>• Reviews technician match scores and assigns work orders<br>• Performs final inspection and executes formal verification closure |
| **Technician** | Admin Provisioning Only | • **Strict IDOR Protection**: Views only work orders assigned to them<br>• Cannot access fault reports, supervisor triage, or machine management<br>• Updates status: `Assigned` $\rightarrow$ `In Progress` $\rightarrow$ `Resolved`<br>• Enforces mandatory resolution notes upon work completion |
| **Admin** | Admin Provisioning Only | • Factory Machine registry management<br>• Technician profiles & skill taxonomy management<br>• Knowledge Base / SOP authoring<br>• **Supervisor Activity Audit Trail**: Real-time database event logs (`ActivityLog`) |

---

## 8. Verification & Test Execution

### A. Backend Unit & Integration Tests (Django)
```bash
cd repairradar-backend
python manage.py test --settings=config.settings.test
```
*Executes all 42 backend test cases across authentication, report triage, ticket state machine, IDOR protection, and analytics.*

### B. Frontend Unit & Workflow Tests (Vitest)
```bash
cd repairradar-frontend
npm test
```
*Executes 23 component, API client, and workflow transition tests.*

### C. Frontend Production Build & TypeScript Verification
```bash
cd repairradar-frontend
npm run typecheck
npm run build
```
*Verifies 0 TypeScript errors and produces an optimized production bundle.*

### D. End-to-End Live Integration Verification
With both servers running:
```bash
cd repairradar-backend
python -u verify_e2e_workflow.py
```
*Executes the full 11-step integration sequence:*
1. Admin authentication & technician provisioning
2. Public supervisor registration & JWT issuance
3. Machine registry verification
4. Fault report submission with multipart evidence image upload
5. NLP triage execution & recommendation parsing
6. Supervisor human field review & confirmation
7. Collision-free work order conversion (`WO-...` / `RR-...`)
8. Technician recommendation retrieval & manual assignment
9. Technician login, IDOR check (HTTP 403 on audit log), and resolution transition
10. Supervisor on-site verification & formal work order sign-off closure
11. Admin audit trail validation backed by `ActivityLog` records

---

## 9. Security & Production Guardrails

1. **IDOR & Multi-tenancy**: Every query is filtered by the user's active organization (`OrganizationFilterBackend`). Technicians can only access tickets where `assigned_technician__user = request.user`.
2. **Strict Public Registration**: Public registration creates accounts strictly with `role='supervisor'`. Technician and Admin roles cannot be self-selected.
3. **Multipart Boundary Preservation**: Axios client automatically strips manual `Content-Type` headers on `FormData` payloads so the browser safely injects the multi-part boundary string.
4. **Offline NLP Fallback**: If the Gemini API key is unset or external network access is blocked, the NLP pipeline falls back cleanly to local regex and scikit-learn models without dropping user reports.
5. **Audit Logging**: Crucial state transitions (reports, assignments, closures, user creation) are permanently persisted in the `ActivityLog` table for regulatory and operational auditing.
