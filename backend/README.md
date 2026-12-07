# RepairRadar — NLP-Powered Industrial Maintenance Triage & Ticketing Platform

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![Django 5.x](https://img.shields.io/badge/django-5.x%2F6.x-green.svg)](https://www.djangoproject.com/)
[![Django REST Framework](https://img.shields.io/badge/DRF-3.14+-red.svg)](https://www.django-rest-framework.org/)
[![PostgreSQL](https://img.shields.io/badge/database-PostgreSQL-336791.svg)](https://www.postgresql.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

RepairRadar is a **single-organization, NLP-powered industrial maintenance triage and internal ticketing platform**. It converts a factory floor Supervisor’s free-text machine fault report into a structured maintenance ticket, suggests an auditable routing category and priority for human review, and assists the Supervisor in assigning an available, qualified internal Technician. Technicians then update assigned tickets through resolution.

---

## 📌 Product Boundaries & Philosophy

1. **Maintenance Triage, Not Machine Diagnosis**:
   RepairRadar structures reports and suggests routing categories and urgency. It **never** claims a definitive root cause and **never** prescribes physical machine repair instructions.
2. **Human-in-the-Loop Always**:
   All NLP outputs are strictly labeled as **"suggested"**. The Supervisor reviews and edits extracted fields, confirmed category, and priority before converting any report into a ticket.
3. **No Automatic Dispatch**:
   The system ranks technicians with explainable reasons; the Supervisor makes the final assignment decision.
4. **Evidence-Only Images**:
   Up to 3 photographic evidence files (max 5 MB each) can be attached per fault report to assist human inspection. No automated computer vision / defect detection is performed in MVP.
5. **Single-Tenant Deployment**:
   Exactly one factory organization per deployment (`demo-plant`), resolved via environment configuration without multi-tenant overhead.
6. **No SQLite in Production**:
   PostgreSQL is used from the beginning with native migrations, indexes, constraints, and audit trails.

---

## 🏗️ Technology Stack

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Backend Framework** | Django 5.x / 6.x & Django REST Framework | Robust ORM, RESTful API architecture |
| **Database** | PostgreSQL + psycopg 3 | Relational persistence, transactions, JSONField |
| **Authentication** | djangorestframework-simplejwt | Stateless JWT authentication (access & refresh tokens) |
| **Rule-Based NLP** | spaCy (`en_core_web_sm`) + PhraseMatcher | Industrial entity & symptom extraction |
| **Semantic Matching** | Sentence-Transformers (`all-MiniLM-L6-v2`) / TF-IDF | Embedding-based similarity ranking |
| **GenAI Enrichment** | Google Generative AI (Gemini 1.5 Flash) + Pydantic | Structured fallback enrichment with strict JSON schema |
| **Image Validation** | Pillow | MIME header verification & file sanitization |
| **API Documentation** | drf-spectacular | OpenAPI 3.0.3 specification, Swagger UI, ReDoc |
| **Production Server** | Gunicorn (gthread) + Whitenoise | WSGI application server with compressed static assets |
| **Containerization** | Docker & Docker Compose | Multi-container dev and prod deployment |

---

## 👥 User Roles & Access Control Matrix

| Capability | Supervisor | Technician | Admin |
| :--- | :---: | :---: | :---: |
| **Public Self-Registration** | ✅ Yes | ❌ No | ❌ No |
| **Create Fault Reports** | ✅ Yes | ❌ No | ✅ Yes |
| **Upload Evidence Images (max 3)** | ✅ Yes | ❌ No | ✅ Yes |
| **Run NLP Analysis & Edit Fields** | ✅ Yes | ❌ No | ✅ Yes |
| **Convert Report to Ticket** | ✅ Yes | ❌ No | ✅ Yes |
| **Assign / Reassign Technicians** | ✅ Yes | ❌ No | ✅ Yes |
| **View Tickets** | All in Org | **Assigned Only** | All in Org |
| **Update Ticket Status** | Close | Assigned ➔ In Progress ➔ Resolved | Full |
| **Require Resolution Note** | N/A | ✅ Mandatory on Resolve | ✅ Mandatory |
| **Provision Technicians & Admins** | ❌ No | ❌ No | ✅ Yes |
| **View Dashboard & Analytics** | ✅ Yes | ❌ No | ✅ Yes |

> **IDOR Protection**: Technicians attempting to access tickets assigned to other technicians receive `403 Forbidden` / `404 Not Found`.

---

## 🧠 Hybrid NLP Pipeline Architecture

The NLP triage pipeline in `apps/nlp_engine/` combines deterministic rule-based matching, semantic vector embeddings, and Google Gemini structured enrichment:

```
[Raw Supervisor Report]
          │
          ▼
1. Text Preprocessing ──► Normalizes whitespace, preserves negation ("no smoke", "no leakage")
          │
          ▼
2. spaCy PhraseMatcher ──► Matches machine types, components, symptoms, impact phrases
          │
          ▼
3. Semantic Embeddings ──► Computes cosine similarity against category descriptions & historical reports
          │
          ▼
4. Transparent Scorer ──► Deterministic priority & category score with auditable explanations
          │
          ▼
5. Confidence Check ────► If confidence < 0.65 or category unknown ──┐
          │                                                          ▼
          │                                                [Gemini Enrichment]
          │                                                - Strict Pydantic JSON schema
          │                                                - Tentative suggestions only
          │                                                - Safe fallback if offline/error
          ▼                                                          │
6. Final Response Assembly ◄─────────────────────────────────────────┘
   - Extracted entities & suggested category/priority
   - Recommended generic safety inspection checklist
   - Matched evidence, warnings, and latency audit log
```

### Safe Gemini Integration Guarantee
Gemini is used strictly as an **enrichment and fallback layer**. If Gemini times out, returns malformed JSON, or the API key is not supplied, the pipeline **never crashes**. It automatically falls back to rule-based + semantic embedding results, flags `needs_review: true`, and logs the event in `NLPAnalysisLog`.

---

## ⚙️ Local Development Setup

### Prerequisites
- Python 3.11+
- PostgreSQL 14+ (or Docker)
- Git

### 1. Clone & Enter Repository
```bash
git clone <repo-url>
cd repairradar-backend
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Key environment variables:
```ini
DJANGO_SETTINGS_MODULE=config.settings.development
SECRET_KEY=your-secret-key-min-50-characters
DEBUG=True
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/repairradar_db
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_MODEL_NAME=gemini-1.5-flash
NLP_CONFIDENCE_THRESHOLD=0.65
```

### 3. Install Dependencies
```bash
python -m venv venv
# Linux / macOS
source venv/bin/activate
# Windows PowerShell
.\venv\Scripts\Activate.ps1

pip install -r requirements.txt
python -m spacy download en_core_web_sm
```

### 4. Run Migrations
```bash
python manage.py migrate
```

### 5. Seed Realistic Demo Data
The built-in seeder creates 1 Organization, 1 Admin, 2 Supervisors, 6 Technicians with skills, 12 Machines, 5 Knowledge Base Items, and 24 realistic Tickets and Reports:
```bash
python manage.py seed_demo_data
```
Default Demo Credentials:
- **Admin**: `admin@repairradar.com` / `DemoPassword123!`
- **Supervisor**: `marcus.vance@repairradar.com` / `DemoPassword123!`
- **Technician**: `david.miller@repairradar.com` / `DemoPassword123!`

### 6. Start Development Server
```bash
python manage.py runserver 0.0.0.0:8000
```

---

## 🐳 Docker & Docker Compose Setup

Run the complete stack (PostgreSQL + Django Backend) with a single command:

```bash
docker compose up --build
```
The backend automatically runs database migrations and seeds demo data on startup!
- API server: `http://localhost:8000`
- Swagger UI: `http://localhost:8000/api/docs/`
- ReDoc: `http://localhost:8000/api/redoc/`

To shut down:
```bash
docker compose down -v
```

---

## 🧪 Running the Test Suite

Run all unit, integration, and security tests:

```bash
python manage.py test tests --settings=config.settings.test
```
Or via pytest:
```bash
python -m pytest tests/
```

### Covered Test Scenarios:
- ✅ Public registration creates Supervisor role only (ignores role tampering)
- ✅ Technicians & Admins cannot self-register
- ✅ JWT Authentication, token refresh, and logout blacklisting
- ✅ Role-Based Access Control (RBAC) across all user tiers
- ✅ IDOR Prevention: Technicians strictly isolated to assigned tickets
- ✅ Machine CRUD and permission gates
- ✅ Technician provisioning (Admin-only) and workload calculation
- ✅ Explainable technician matching algorithm scoring
- ✅ Fault report creation, multipart evidence image upload, and 3-image limit
- ✅ NLP Pipeline preprocessing, negation preservation, and spaCy extraction
- ✅ Gemini safe fallback on network timeout or failure
- ✅ Ticket state machine strict lifecycle transitions
- ✅ Mandatory resolution note when marking ticket Resolved
- ✅ Supervisor-only ticket closure
- ✅ Dashboard summary counts and overdue ticket calculation
- ✅ Operational analytics overview, trend aggregation, and CSV export

---

## 📖 API Documentation & Endpoints

Interactive documentation is available when the server is running:
- **Swagger UI**: [`/api/docs/`](http://localhost:8000/api/docs/)
- **ReDoc**: [`/api/redoc/`](http://localhost:8000/api/redoc/)
- **OpenAPI 3.0 Schema**: [`/api/schema/`](http://localhost:8000/api/schema/)

### Core Endpoint Reference

#### Authentication (`/api/v1/auth/`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register/` | Public | Registers a new Supervisor |
| `POST` | `/api/v1/auth/login/` | Public | Returns access & refresh JWT tokens + user profile |
| `POST` | `/api/v1/auth/token/refresh/` | Public | Refreshes expired access token |
| `POST` | `/api/v1/auth/logout/` | Authenticated | Blacklists refresh token |
| `GET` | `/api/v1/auth/me/` | Authenticated | Current user profile, role, technician details |
| `PATCH` | `/api/v1/auth/me/` | Authenticated | Update name or phone number |
| `POST` | `/api/v1/auth/password/change/` | Authenticated | Change password with current password verification |
| `POST` | `/api/v1/auth/password/reset/` | Public | Request password reset token via email |
| `POST` | `/api/v1/auth/password/reset/confirm/` | Public | Complete password reset using secure token |

#### Machines (`/api/v1/machines/`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/machines/` | Supervisor / Admin | List machines with filters (type, criticality, status) |
| `POST` | `/api/v1/machines/` | Supervisor / Admin | Create new machine record |
| `GET` | `/api/v1/machines/{id}/` | Supervisor / Admin | Retrieve machine specifications and history |
| `PATCH` | `/api/v1/machines/{id}/` | Supervisor / Admin | Update machine attributes or status |
| `DELETE` | `/api/v1/machines/{id}/` | Admin Only | Remove machine record |

#### Technicians (`/api/v1/technicians/`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/technicians/` | Supervisor / Admin | List all technician profiles and skills |
| `POST` | `/api/v1/technicians/` | Admin Only | Provision technician user account + profile |
| `GET` | `/api/v1/technicians/{id}/` | Supervisor / Admin | Retrieve technician details |
| `PATCH` | `/api/v1/technicians/{id}/` | Admin Only | Update skills, service area, availability |
| `GET` | `/api/v1/technicians/{id}/workload/` | Supervisor / Admin | Active assigned tickets and capacity |

#### Fault Reports (`/api/v1/fault-reports/`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/fault-reports/` | Supervisor / Admin | Submit report with up to 3 evidence images |
| `GET` | `/api/v1/fault-reports/` | Supervisor / Admin | List reports in draft, analyzed, or review states |
| `GET` | `/api/v1/fault-reports/{id}/` | Supervisor / Admin | Detailed report with NLP analysis and images |
| `PATCH` | `/api/v1/fault-reports/{id}/` | Supervisor / Admin | Supervisor review & field confirmation |
| `POST` | `/api/v1/fault-reports/{id}/analyze/` | Supervisor / Admin | Trigger hybrid NLP triage pipeline |
| `POST` | `/api/v1/fault-reports/{id}/convert-to-ticket/` | Supervisor / Admin | Convert reviewed report into maintenance ticket |
| `DELETE` | `/api/v1/fault-reports/{id}/` | Supervisor / Admin | Mark report as discarded |

#### Tickets (`/api/v1/tickets/`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tickets/` | All (Role-Aware) | Supervisors see all; Technicians see **assigned only** |
| `GET` | `/api/v1/tickets/{id}/` | All (Role-Aware) | Retrieve ticket with evidence images & checklist |
| `POST` | `/api/v1/tickets/{id}/assign/` | Supervisor / Admin | Assign technician; sets status to `assigned` |
| `POST` | `/api/v1/tickets/{id}/reassign/` | Supervisor / Admin | Reassign technician to different specialist |
| `PATCH` | `/api/v1/tickets/{id}/status/` | Role-Aware | State machine transition; resolution requires note |
| `POST` | `/api/v1/tickets/{id}/notes/` | Assigned / Sup | Add work note / audit event |
| `GET` | `/api/v1/tickets/{id}/events/` | Role-Aware | Full audit trail of lifecycle events |
| `GET` | `/api/v1/tickets/{id}/similar/` | Supervisor / Admin | Top semantically similar historical tickets |
| `GET` | `/api/v1/tickets/{id}/technician-matches/` | Supervisor / Admin | Explainable ranked technician recommendations |

#### Knowledge Base (`/api/v1/knowledge-base/`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/knowledge-base/` | All Roles | Generic inspection safety checklists by category |
| `POST` | `/api/v1/knowledge-base/` | Supervisor / Admin | Add standard safety checklist procedure |

#### Dashboard & Analytics (`/api/v1/dashboard/`, `/api/v1/analytics/`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/summary/` | Supervisor / Admin | High-level metrics (open, overdue, active techs) |
| `GET` | `/api/v1/analytics/overview/` | Supervisor / Admin | Category/priority distributions, trends, avg MTTR |
| `GET` | `/api/v1/analytics/nlp-performance/` | Supervisor / Admin | Accuracy rate, latency, Gemini fallback metrics |
| `GET` | `/api/v1/analytics/export/` | Supervisor / Admin | Export analytics report in JSON or CSV format |

---

## 🚀 Deployment to Render & Railway

### Render Deployment
This repository includes a native `render.yaml` blueprint:
1. Connect repository on [Render](https://render.com).
2. Select **Blueprint** deployment.
3. Render provisions the Managed PostgreSQL database and Django web service.
4. Environment variables (`SECRET_KEY`, `DATABASE_URL`) are automatically injected.
5. Build command executes `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`.
6. Start command launches Gunicorn with `gunicorn.conf.py`.

### Railway Deployment
This repository includes a native `railway.json`:
1. Connect repository on [Railway](https://railway.app).
2. Add a PostgreSQL database service.
3. Link the `DATABASE_URL` environment variable.
4. Set `DJANGO_SETTINGS_MODULE=config.settings.production`.
5. Railway builds the `Dockerfile` and starts the application.

---

## 🔒 Security Best Practices
- **No Secrets in Source**: All API keys, database credentials, and secrets are read from environment variables.
- **Strict CORS**: Restricted to allowed frontend origins (`CORS_ALLOWED_ORIGINS`).
- **Input Sanitization**: Serializers enforce field-level validation and Pydantic enforces external AI output structure.
- **Safe Media Uploads**: Pillow inspects image binary headers to reject disguised non-image files; max 5 MB per file.
- **Password Hardening**: Minimum length 8 characters with Django's built-in similarity and common password checks.
- **Fail-Safe Fallbacks**: Zero unhandled exceptions leak to users; errors return standardized, sanitized JSON structures.
