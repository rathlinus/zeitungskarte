#!/bin/sh
# Builds the map files in karte/: borders of all municipalities, background map, label fonts.
# Needs Docker, about 10 GB of disk space and half an hour. Usage: sh skripte/karte/bauen.sh [YYYYMMDD of the Protomaps build]
set -e
cd "$(dirname "$0")/../.."
mkdir -p karte
docker build -t zeitungskarte-karte skripte/karte
MSYS_NO_PATHCONV=1 docker run --rm \
  -v "$(pwd -W 2>/dev/null || pwd)/karte:/ziel" -v "$(pwd -W 2>/dev/null || pwd):/repo:ro" \
  zeitungskarte-karte sh /repo/skripte/karte/im-container.sh "${1:-$(date -d '2 days ago' +%Y%m%d)}"
