#!/bin/sh
set -e

php artisan config:clear >/dev/null 2>&1 || true

if [ "${DB_WAIT:-true}" = "true" ]; then
  echo "Esperando MySQL..."
  i=0
  until php -r 'try { new PDO("mysql:host=".getenv("DB_HOST").";port=".getenv("DB_PORT").";dbname=".getenv("DB_DATABASE"), getenv("DB_USERNAME"), getenv("DB_PASSWORD")); exit(0); } catch (Throwable $e) { exit(1); }'; do
    i=$((i + 1))
    if [ "$i" -ge 30 ]; then
      echo "MySQL no respondió a tiempo" >&2
      exit 1
    fi
    sleep 2
  done
fi

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  php artisan migrate --force
fi

exec "$@"
