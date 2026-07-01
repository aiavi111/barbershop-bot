#!/bin/sh
set -e

echo "[entrypoint] waiting for database and applying migrations..."
npx prisma migrate deploy

echo "[entrypoint] starting bot..."
exec "$@"
