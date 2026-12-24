"""Generate local fixed J2000 catalog subsets from HEASARC TDAT archives."""
import gzip
import json
import re
import sys
from pathlib import Path

def read(path):
    body = gzip.open(path, 'rt').read()
    fields = re.search(r'line\[1\] = (.*)', body)[1].split()
    return [dict(zip(fields, row.split('|'))) for row in body.split('<DATA>\n')[1].split('<END>')[0].splitlines()]

excluded = {92,95,182,1057,1841,2472,2496,3515,3671,6309,6515,7189,7539,8296}
required = {4301,4295,4554,4660,4905,5054,5191,2061,1790,1852,1903,1948,1713,2004,
    21,168,264,403,542,424,5563,5735,5903,6322,6789,6116,7924,7796,7528,7949,7417,
    7001,7056,7106,7178,7139,7557,7525,7602,7377,7235,8781,8775,39,15,337,603,
    4730,4853,4763,4656,2491,2326,5340,6134,1457,1708,1910,2943,2990,3982}
stars=[]
for row in read(sys.argv[1]):
    hr=int(row['hr'])
    if hr in excluded or not row.get('vmag') or not row.get('ra') or not row.get('dec'):
        continue
    mag=float(row['vmag'])
    if mag>6.0 and hr not in required:
        continue
    bv = float(row['bv_color']) if row.get('bv_color') and not row.get('bv_uncert') else None
    stars.append([hr,round(float(row['ra']),5),round(float(row['dec']),5),mag,row.get('alt_name','') or '',bv])
assert required <= {s[0] for s in stars}, required-{s[0] for s in stars}
targets = {31,33,51,81,82,101,104}
galaxies=[]
for row in read(sys.argv[2]):
    m=int(row['name'].split()[-1])
    if m in targets:
        galaxies.append([m,round(float(row['ra']),5),round(float(row['dec']),5),float(row['vmag']),row['alt_name'],row['constell'],row['dimension']])
assert {g[0] for g in galaxies} == targets
base=Path(__file__).resolve().parents[1]/'src/data'
for name,rows in [('sky-stars',sorted(stars)),('sky-galaxies',sorted(galaxies))]:
    (base/(name+'.json')).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(stars),len(galaxies))
