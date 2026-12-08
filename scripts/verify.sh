#!/usr/bin/env bash
set -euo pipefail

FAST=0
BUILD=0

for arg in "$@"; do
  case "$arg" in
    --fast) FAST=1 ;;
    --build) BUILD=1 ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: $0 [--fast] [--build]" >&2
      exit 2
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$REPO_ROOT/backend"
FRONTEND_DIR="$REPO_ROOT/repairradar-frontend"

if [[ -x "$BACKEND_DIR/venv/bin/python" ]]; then
  PYTHON_BIN="$BACKEND_DIR/venv/bin/python"
else
  PYTHON_BIN="python3"
  command -v "$PYTHON_BIN" >/dev/null 2>&1 || PYTHON_BIN="python"
fi

echo "=== WAPOL / Yonko Verification Harness ==="

echo "[1/4] Django system check..."
(
  cd "$BACKEND_DIR"
  "$PYTHON_BIN" manage.py check --settings=config.settings.test
)

if [[ "$FAST" -eq 1 ]]; then
  echo "[2/4] Backend security & NLP smoke tests..."
  (
    cd "$BACKEND_DIR"
    "$PYTHON_BIN" manage.py test tests.test_security_audit tests.test_nlp_pipeline --settings=config.settings.test -v 2
  )
else
  echo "[2/4] Backend full test suite..."
  (
    cd "$BACKEND_DIR"
    "$PYTHON_BIN" manage.py test tests --settings=config.settings.test -v 2
  )
fi

echo "[3/4] Frontend TypeScript check..."
(
  cd "$FRONTEND_DIR"
  npm run typecheck
)

if [[ "$FAST" -eq 1 ]]; then
  echo "[4/4] Frontend API client smoke tests..."
  (
    cd "$FRONTEND_DIR"
    npx vitest run src/test/apiClient.test.ts --pool=vmThreads --fileParallelism=false --testTimeout=15000
  )
else
  echo "[4/4] Frontend full Vitest suite..."
  (
    cd "$FRONTEND_DIR"
    npm test -- --pool=vmThreads --fileParallelism=false --testTimeout=15000
  )
fi

if [[ "$BUILD" -eq 1 ]]; then
  echo "[Build] Building Admin and Field bundles..."
  (
    cd "$FRONTEND_DIR"
    npm run build:admin
    npm run build:field
  )
fi

echo "=== All verification checks passed ==="
