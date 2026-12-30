#!/bin/sh
set -eu
# Render the broker's import file at startup, outside the image and data volume.
case "${RABBITMQ_DEFAULT_PASS:-}" in
  ''|*[!a-zA-Z0-9_-]*) echo "Invalid broker password format" >&2; exit 1 ;;
esac
(
  umask 077
  awk '{sub(/__BROKER_PASSWORD__/, ENVIRON["RABBITMQ_DEFAULT_PASS"]); print}' \
    /etc/rabbitmq/definitions.json > /run/picturas/definitions.json
)
if [ "$(id -u)" = 0 ]; then
  chown rabbitmq:rabbitmq /run/picturas/definitions.json
fi
exec docker-entrypoint.sh "$@"
