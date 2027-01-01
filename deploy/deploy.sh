#!/usr/bin/env bash
# Deploy one tagged release of the backend on the VM (run INSIDE /opt/haftkhan after `git checkout vX.Y.Z`).
# Needs: docker + docker compose v2, backend/.env (real secrets, not in git), Caddy/nginx for TLS.
set -euo pipefail
cd "$(dirname "$0")/.."
TAG="$(git describe --tags --exact-match 2>/dev/null || git rev-parse --short HEAD)"
echo "[deploy] $TAG"

echo "[1/5] backend config"
test -f backend/.env || { echo "backend/.env missing (copy backend/.env.example and fill real secrets)"; exit 1; }

echo "[2/5] backup the database (dump into object storage or ./backups)"
mkdir -p backups
if docker compose ps db >/dev/null 2>&1; then
  docker compose exec -T db pg_dump -U haftkhan haftkhan | gzip > "backups/db-$TAG-$(date +%Y%m%d%H%M%S).sql.gz"
fi

echo "[3/5] build and start (zero-downtime: build first, then up)"
docker compose -f docker-compose.yml -f docker-compose.prod.yml build backend
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm backend npm run migrate
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --no-deps --wait backend

echo "[4/5] health check"
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:8787/v1/health" >/dev/null 2>&1; then echo "health OK"; break; fi
  [ "$i" = 30 ] && { echo "health check FAILED — rollback: git checkout <previous tag> && deploy/deploy.sh"; exit 1; }
  sleep 2
done

echo "[5/5] done: $TAG — rollback anytime with: git checkout <tag> && deploy/deploy.sh"
