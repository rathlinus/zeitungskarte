"""VG25 (GeoPackage) -> one GeoJSON feature per municipality of gemeinden.csv.
usage: gemeinden.py DE_VG25.gpkg gemeinden.csv out.ndjson

VG25 is published once a year. Municipalities that merged since then are found through their centre point:
an area whose code is not in the CSV joins the neighbour it was merged into (daten/gebiete/umschluesselung.csv)."""
import csv, json, os, sqlite3, sys
import shapely
from shapely import wkb

gpkg, tabelle, ziel = sys.argv[1:4]
nr = {z['ags']: i for i, z in enumerate(csv.DictReader(open(tabelle, encoding='utf-8'), delimiter=';'))}
neu = {z['alt']: z['neu'] for z in csv.DictReader(open(os.path.join(os.path.dirname(tabelle), 'umschluesselung.csv'), encoding='utf-8'), delimiter=';')}
ew = {z['ags']: int(z['ew']) for z in csv.DictReader(open(tabelle, encoding='utf-8'), delimiter=';')}
KOPF = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}
teile = {}
for ags, b in sqlite3.connect(gpkg).execute('select AGS, geom from vg25_gem'):
    ags = ags if ags in nr else neu.get(ags)
    if ags:  # the German-Luxembourg condominium has no municipality
        teile.setdefault(ags, []).append(wkb.loads(bytes(b[8 + KOPF[(b[3] >> 1) & 7]:])))
fehlt = set(nr) - set(teile)
if fehlt:
    sys.exit(f'{len(fehlt)} municipalities without a shape, add the merged codes to umschluesselung.csv: {sorted(fehlt)[:10]}')
with open(ziel, 'w', encoding='utf-8') as f:
    for ags in sorted(teile):
        g = shapely.set_precision(shapely.union_all(teile[ags]), 0.1)
        f.write(json.dumps({'type': 'Feature', 'properties': {'i': nr[ags], 'k': int(ags[:5]), 'u': int(ew[ags] == 0)}, 'geometry': shapely.geometry.mapping(g)}) + '\n')
