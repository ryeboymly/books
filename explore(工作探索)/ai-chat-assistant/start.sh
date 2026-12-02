#!/bin/bash
set -e
echo "[start] Initializing AI Chat Assistant..."
npx tsx scripts/init.ts
echo "[start] Starting Next.js server on port 80..."
exec next start --port 80
