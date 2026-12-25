#!/bin/sh
# Puts dist/ online as a new release and switches to it in one step. With --karte the map files go up first.
# usage: ZIEL=user@host sh skripte/deploy.sh [--karte]
set -e
cd "$(dirname "$0")/.."
ZIEL=${ZIEL:?set ZIEL=user@host}
WEB=/var/www/zeitungskarte.linusrath.de
R=$(date -u +%Y%m%d-%H%M%S)
[ -f dist/sitemap.xml ] || { echo "run npm run build first"; exit 1; }
if [ "$1" = --karte ]; then
  ssh "$ZIEL" "mkdir -p $WEB/karte.neu"
  tar -C karte -cf - . | ssh "$ZIEL" "tar -C $WEB/karte.neu -xf - && rm -rf $WEB/karte.alt && { [ ! -d $WEB/karte ] || mv $WEB/karte $WEB/karte.alt; } && mv $WEB/karte.neu $WEB/karte && rm -rf $WEB/karte.alt"
fi
tar -C dist -czf - . | ssh "$ZIEL" "mkdir -p $WEB/releases/$R && tar -C $WEB/releases/$R -xzf - \
  && find $WEB/releases/$R -type f \( -name '*.json' -o -name '*.js' -o -name '*.css' -o -name '*.csv' \) -size +1k -exec gzip -9 -k {} + \
  && ln -sfn releases/$R $WEB/site.neu && mv -T $WEB/site.neu $WEB/site \
  && ls -1dt $WEB/releases/*/ | tail -n +4 | xargs -r rm -rf"
echo "online: $R"
