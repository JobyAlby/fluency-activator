#!/bin/sh
set -e
mkdir -p /app/apps/api/.audio
if [ "$(id -u)" = "0" ]; then
  chown -R fluency:fluency /app/apps/api/.audio
  exec setpriv --reuid="$(id -u fluency)" --regid="$(id -g fluency)" --clear-groups "$@"
fi
exec "$@"
