#!/bin/sh
set -eu

if [ -z "${OLLAMA_MODEL:-}" ]; then
  echo "OLLAMA_MODEL must be set to a versioned local model tag" >&2
  exit 1
fi

install -d -m 0750 /models
if [ "$(stat -c '%u' /models)" != "10001" ]; then
  chown -R 10001:10001 /models
fi
install -d -o 10001 -g 10001 -m 0750 /models/home

exec setpriv --reuid=10001 --regid=10001 --clear-groups /app/statiq-llm
