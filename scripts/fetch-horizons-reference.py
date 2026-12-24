"""Fetch independent public NASA/JPL Horizons geometric cartesian reference vectors.
Use HTTPS_PROXY if needed. Sequential requests, no runtime service dependency.
"""
import csv
import datetime as dt
import json
import pathlib
import re
import time
import urllib.parse
import subprocess

DATES = ['2000-01-01T12:00:00Z','2012-06-21T00:00:00Z','2026-12-24T00:00:00Z','2038-09-23T12:00:00Z','2050-12-31T12:00:00Z']
TARGETS = {'Mercury':('199','10'),'Venus':('299','10'),'Earth':('399','10'),'Mars':('499','10'),'Jupiter':('599','10'),'Saturn':('699','10'),'Uranus':('799','10'),'Neptune':('899','10'),'Moon':('301','10'),'Sun':('10','399')}
API='https://ssd.jpl.nasa.gov/api/horizons.api'
jds=[dt.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()/86400+2440587.5 for s in DATES]
params=dict(format='json',OBJ_DATA="'NO'",MAKE_EPHEM="'YES'",EPHEM_TYPE="'VECTORS'",REF_PLANE="'FRAME'",REF_SYSTEM="'ICRF'",VEC_CORR="'NONE'",OUT_UNITS="'AU-D'",VEC_TABLE="'1'",CSV_FORMAT="'YES'",TIME_TYPE="'UT'",TLIST="'"+' '.join(map(str,jds))+"'",TLIST_TYPE="'JD'")

def fetch(name,target,center):
    url=API+'?'+urllib.parse.urlencode({**params,'COMMAND':f"'{target}'",'CENTER':f"'500@{center}'"})
    data=json.loads(subprocess.check_output(["curl","--fail","--silent","--show-error","--max-time","60",url]))
    text=data['result']
    if data.get('error') or '$$SOE' not in text:
        raise RuntimeError(text[:1000])
    assert 'Reference frame : ICRF' in text and 'Output type     : GEOMETRIC' in text and 'Output units    : AU-D' in text
    source=re.search(r'Target body name:.*?\{source: ([^}]+)\}',text)[1]
    lines=text.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines()
    vectors=[]
    for row,jd in zip(csv.reader(lines),jds,strict=True):
        assert abs(float(row[0])-jd)<1e-8
        vectors.append([float(x) for x in row[2:5]])
    print(name,source,len(vectors),flush=True)
    return {'target':target,'center':center,'source':source,'vectors':vectors,'query':url}

def main():
    result={'source':'NASA/JPL Horizons API','timeType':'UT (UTC after 1962; future leap seconds held constant by Horizons)','frame':'ICRF equatorial geometric, AU','dates':DATES,'reference':{}}
    for name,(target,center) in TARGETS.items():
        result['reference'][name]=fetch(name,target,center)
        time.sleep(0.5)
    path=pathlib.Path(__file__).resolve().parents[1]/'src/domain/astronomy/horizons-reference.json'
    path.write_text(json.dumps(result,indent=2)+'\n')
if __name__ == '__main__':
    main()
