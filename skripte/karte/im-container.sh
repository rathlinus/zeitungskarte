#!/bin/sh
set -e
BAU=$1
BKG=https://daten.gdz.bkg.bund.de/produkte/vg/vg25_ebenen/aktuell/vg25.utm32s.gpkg.zip

# Borders: municipalities of the BKG (VG25), simplified with shared edges.
# Layer "gem": feature ID = line number in daten/gebiete/gemeinden.csv. Layer "grenzen": l and r = municipality left and right,
# e = 0 national border, 1 state, 2 district, 3 municipality.
curl -sSL -o vg25.zip "$BKG" && unzip -qo vg25.zip && rm vg25.zip
python3 /repo/skripte/karte/gemeinden.py "$(find . -name 'DE_VG25.gpkg')" /repo/daten/gebiete/gemeinden.csv gem.ndjson
mapshaper-xl 16gb -i gem.ndjson name=gem -simplify weighted interval=14 keep-shapes -clean \
  -proj wgs84 from=EPSG:25832 -o gem_wgs.ndjson format=geojson ndjson precision=0.000001 \
  -lines each='l=A.i, r=B?B.i:-1, e=!B?0:Math.floor(A.k/1000)!=Math.floor(B.k/1000)?1:A.k!=B.k?2:3' \
  -filter 'l>=0' -o grenzen_wgs.ndjson format=geojson ndjson precision=0.000001
tippecanoe -q -o /ziel/gebiete.pmtiles --force -Z4 -z12 --no-feature-limit --no-tile-size-limit --use-attribute-for-id=i \
  --no-tiny-polygon-reduction --no-simplification-of-shared-nodes --simplification=5 --simplify-only-low-zooms --buffer=2 \
  -L gem:gem_wgs.ndjson -L grenzen:grenzen_wgs.ndjson

# Background map: Protomaps build of OpenStreetMap, Europe up to zoom 8, Germany up to zoom 13, only the layers the style uses.
QUELLE=https://build.protomaps.com/$BAU.pmtiles
pmtiles extract "$QUELLE" welt.pmtiles --bbox=-5,42.5,26,59.5 --maxzoom=8
pmtiles extract "$QUELLE" de.pmtiles --bbox=5.7,47.1,15.2,55.2 --minzoom=9 --maxzoom=13
FELDER="-l earth -l water -l roads -l places -l boundaries -l landuse -y name -y name:de -y kind -y kind_detail -y min_zoom -y sort_rank -y population_rank -y population"
tile-join -q -pk --force -o t0.pmtiles $FELDER welt.pmtiles
for z in 9 10 11 12 13; do tile-join -q -pk --force -Z$z -z$z -o t$z.pmtiles $FELDER de.pmtiles & done
wait
tile-join -q -pk --force -o /ziel/basis.pmtiles t0.pmtiles t9.pmtiles t10.pmtiles t11.pmtiles t12.pmtiles t13.pmtiles
