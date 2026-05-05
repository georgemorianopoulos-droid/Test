#!/usr/bin/env bash
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

# ── Load .env ──────────────────────────────────────────────────────────────────
if [ -f "$ROOT/.env" ]; then
  export $(grep -v '^#' "$ROOT/.env" | xargs)
fi

if [ -z "$ANTHROPIC_API_KEY" ]; then
  echo "ERROR: ANTHROPIC_API_KEY is not set."
  echo "Copy .env.example to .env and add your key."
  exit 1
fi

# ── Python venv ────────────────────────────────────────────────────────────────
cd "$ROOT/backend"
if [ ! -d ".venv" ]; then
  echo "→ Creating Python virtual environment…"
  python3 -m venv .venv
fi
source .venv/bin/activate
echo "→ Installing Python dependencies…"
pip install -q -r requirements.txt

# ── Node modules ───────────────────────────────────────────────────────────────
cd "$ROOT/frontend"
if [ ! -d "node_modules" ]; then
  echo "→ Installing Node dependencies…"
  npm install
fi

# ── Start servers ──────────────────────────────────────────────────────────────
echo ""
echo "┌─────────────────────────────────────────────────────┐"
echo "│  IB Exam Builder                                    │"
echo "│                                                     │"
echo "│  Backend  →  http://localhost:8000                  │"
echo "│  Frontend →  http://localhost:5173                  │"
echo "│                                                     │"
echo "│  Open http://localhost:5173 in your browser         │"
echo "│  Share your local IP for colleagues on the same     │"
echo "│  network, e.g. http://192.168.x.x:5173              │"
echo "│                                                     │"
echo "│  Press Ctrl+C to stop                               │"
echo "└─────────────────────────────────────────────────────┘"
echo ""

# Backend (background)
cd "$ROOT/backend"
source .venv/bin/activate
DB_PATH="${DB_PATH:-$ROOT/backend/ib_exam_builder.db}" \
UPLOADS_DIR="${UPLOADS_DIR:-$ROOT/uploads}" \
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

# Frontend (foreground — Ctrl+C stops both)
cd "$ROOT/frontend"
npm run dev -- --host

# Cleanup on exit
kill $BACKEND_PID 2>/dev/null || true
