"""Independent ERFA fixed ICRF direction -> geometric horizontal references.
Install numpy and pyerfa==2.0.1.5 in an isolated Python environment.
Use UT1=UTC and zero polar motion, same geometric approximation as app.
"""
import datetime as dt
import json
import math
from pathlib import Path
import erfa
import numpy as np

base=Path(__file__).resolve().parents[1]
stars=json.loads((base/'src/data/sky-stars.json').read_text())
galaxies=json.loads((base/'src/data/sky-galaxies.json').read_text())
targets={f'HR {r[0]}':r[1:3] for r in stars if r[0] in (4301,424,2061)}
targets.update({f'M{r[0]}':r[1:3] for r in galaxies if r[0] in (31,81)})
dates=['2000-01-01T12:00:00Z','2012-06-21T00:00:00Z','2026-12-24T00:00:00Z','2050-12-31T12:00:00Z']
locations=[(30.59,114.30),(-33.86,151.21),(0,0),(65,-72)]
records=[]
for stamp in dates:
    date=dt.datetime.fromisoformat(stamp.replace('Z','+00:00'))
    utc1,utc2=erfa.dtf2d('UTC',date.year,date.month,date.day,date.hour,date.minute,date.second)
    tai1,tai2=erfa.utctai(utc1,utc2)
    tt1,tt2=erfa.taitt(tai1,tai2)
    ut1,ut2=erfa.utcut1(utc1,utc2,0.0)
    rotation=erfa.c2t06a(tt1,tt2,ut1,ut2,0.0,0.0)
    for lat,lon in locations:
        phi=math.radians(lat); lam=math.radians(lon)
        east=np.array([-math.sin(lam),math.cos(lam),0.0])
        north=np.array([-math.sin(phi)*math.cos(lam),-math.sin(phi)*math.sin(lam),math.cos(phi)])
        up=np.array([math.cos(phi)*math.cos(lam),math.cos(phi)*math.sin(lam),math.sin(phi)])
        for name,(ra,dec) in targets.items():
            a=math.radians(ra); d=math.radians(dec)
            inertial=np.array([math.cos(d)*math.cos(a),math.cos(d)*math.sin(a),math.sin(d)])
            terrestrial=rotation@inertial
            x,y,z=[float(np.dot(v,terrestrial)) for v in (east,north,up)]
            altitude=math.degrees(math.asin(np.clip(z,-1,1)))
            azimuth=math.degrees(math.atan2(x,y))%360.0
            records.append({'date':stamp,'latitude':lat,'longitude':lon,'id':name,'altitude':altitude,'azimuth':azimuth})
out={'source':'ERFA / PyERFA '+erfa.__version__,'model':'IAU 2006/2000A c2t06a; UT1=UTC, zero polar motion, fixed ICRF directions, no aberration, parallax, proper motion or refraction','records':records}
(base/'src/domain/sky/erfa-reference.json').write_text(json.dumps(out,indent=2)+'\n')
print(len(records))
