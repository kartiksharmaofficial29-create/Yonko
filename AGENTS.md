# AGENTS.md

Repository instructions and verification harness for OpenAI Codex and coding agents working in **Yonko (WAPOL / RepairRadar)**.

## Repository Layout

- `backend/` — Django 5 + Django REST Framework API, JWT auth, Google OAuth, multi-tenant organization scoping, and hybrid NLP fault triage (`apps/nlp_engine/`).
  - `backend/config/settings/` — Split settings (`base.py`, `development.py`, `production.py`, `test.py`).
  - `backend/apps/` — Domain apps: `accounts`, `analytics`, `common`, `knowledge_base`, `machines`, `nlp_engine`, `organizations`, `reports`, `technicians`, `tickets`.
  - `backend/tests/` — Django test suite (`test_analytics.py`, `test_auth.py`, `test_branch_fixes.py`, `test_machines.py`, `test_nlp_pipeline.py`, `test_permissions.py`, `test_reports.py`, `test_security_audit.py`, `test_technicians.py`, `test_tickets.py`).
  - `backend/gunicorn.conf.py` — Production Gunicorn config (defaults to `1` worker and `4` `gthread` threads on Render to stay within 512 MB RAM).
- `repairradar-frontend/` — React 19 + TypeScript + Vite + Tailwind + TanStack Query + Vitest frontend supporting two deployment targets:
  - **Admin app** (`--mode admin`, `dist-admin/`, port `5174`)
  - **Field app** (`--mode field`, `dist-field/`, port `5173`)
  - `repairradar-frontend/src/api/client.ts` — Axios client (`60000` ms timeout for Render cold starts) and token storage.
  - `repairradar-frontend/src/test/` — Vitest unit and component tests.
- `.github/workflows/security-audit.yml` — CI workflow for `pip-audit`, Django security tests, `npm audit`, `typecheck`, and Vitest.
- `scripts/verify.ps1` / `scripts/verify.sh` — Single-command verification harness for backend and frontend checks.

## Environment Setup

### Backend (`backend/`)
- **Windows**: use `backend\venv\Scripts\python.exe` if present; otherwise activate your virtualenv.
- **Linux / macOS / Codex sandbox**:
  ```bash
  cd backend
  python -m pip install -r requirements.txt -r requirements-dev.txt
  ```
- Always run tests with `--settings=config.settings.test` so SQLite in-memory DB and fast test settings are used without requiring external Postgres or network access.

### Frontend (`repairradar-frontend/`)
- Install dependencies with `npm ci` (or `npm install` when updating lockfile).
- Use `npx` or `npm run` from `repairradar-frontend/`.

## Verification Harness

Run the full verification suite before finishing any non-trivial change:

- **Windows (PowerShell)**:
  ```powershell
  .\scripts\verify.ps1
  ```
- **Linux / macOS / Codex sandbox (Bash)**:
  ```bash
  bash scripts/verify.sh
  ```
- Fast smoke check during iteration: `.\scripts\verify.ps1 -Fast` or `bash scripts/verify.sh --fast`.
- Include production Vite builds (`build:admin` and `build:field`): `.\scripts\verify.ps1 -Build` or `bash scripts/verify.sh --build`.

### Individual Commands

```bash
# Backend: Django system check & full test suite (69 tests)
cd backend
python manage.py check --settings=config.settings.test
python manage.py test tests --settings=config.settings.test -v 2

# Frontend: TypeScript check & Vitest (flags prevent Windows/CI worker hangs)
cd repairradar-frontend
npm run typecheck
npm test -- --pool=vmThreads --fileParallelism=false --testTimeout=15000

# Frontend: Production builds for both targets
npm run build:admin
npm run build:field
```

## Engineering & Security Guardrails

1. **Multi-tenant isolation & RBAC**: Every tenant-scoped queryset, lookup, and write must filter by `request.user.organization_id` and enforce role permissions (`IsSupervisorOrAdmin`, technician-assigned ticket IDOR checks, cross-app token scope). Run `tests.test_security_audit` and `tests.test_permissions` after any auth, viewset, or serializer edit.
2. **Production memory & latency (Render 512 MB)**:
   - Keep `gunicorn.conf.py` defaulting to `1` worker on Render (`RENDER` env var).
   - Keep `RuleBasedExtractor` (`apps/nlp_engine/extraction.py`) using lightweight `spacy.blank('en')` by default (`ENABLE_SPACY_MODEL=0`) and `EmbeddingService` (`apps/nlp_engine/embeddings.py`) using TF-IDF by default (`ENABLE_SENTENCE_TRANSFORMERS=0`). Do not eagerly load heavy models in request paths.
   - Keep `apiClient` timeout at `60000` ms in `repairradar-frontend/src/api/client.ts` to tolerate Render free-tier cold starts.
3. **Secrets & `.env` hygiene**:
   - Never commit `.env` files, real API keys, tokens, or live production URLs into `.env.example` or any tracked file.
   - Keep `GEMINI_API_KEY`, `SECRET_KEY`, and OAuth credentials strictly in environment variables.
4. **UI & copy standards**:
   - Do not expose internal error codes (`ERR_*`) or debug reference IDs in user-facing UI elements; keep structured diagnostics in console/telemetry only.
   - Avoid em dashes in UI copy.
   - Preserve mobile responsiveness (`320px`–`375px+` viewports, bottom navigation bar, zero horizontal overflow) across both Admin and Field apps.
5. **Preserve unrelated comments/docstrings** and run verification commands after your final edit before reporting results.
