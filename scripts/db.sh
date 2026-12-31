#!/bin/sh
# A local stand-in for Upstash Redis, for the admin panel on your own computer: pnpm db
# Data is thrown away when the containers stop: `podman stop ds-kv-http ds-redis` (or docker).
set -e
run=$(command -v podman || command -v docker) || { echo "This needs podman or docker"; exit 1; }
"$run" network inspect ds-kv > /dev/null 2>&1 || "$run" network create ds-kv > /dev/null
"$run" run -d --rm --name ds-redis --network ds-kv docker.io/library/redis:8-alpine
"$run" run -d --rm --name ds-kv-http --network ds-kv -p 127.0.0.1:8079:80 -e SRH_MODE=env -e SRH_TOKEN=local -e SRH_CONNECTION_STRING=redis://ds-redis:6379 docker.io/hiett/serverless-redis-http:latest
