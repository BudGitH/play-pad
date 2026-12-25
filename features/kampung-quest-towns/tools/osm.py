import xml.etree.ElementTree as E, json, math, sys
LAT0,LON0=1.3732,103.9493  # pasir ris mrt approx
K=111320.0
def xy(lat,lon): return ((lon-LON0)*K*math.cos(math.radians(LAT0)), -(lat-LAT0)*110574.0)  # x east, z south
def load(p):
    r=E.parse(p).getroot(); N={};W=[];P=[]
    for n in r.iter('node'):
        N[n.get('id')]=xy(float(n.get('lat')),float(n.get('lon')))
        t={k.get('k'):k.get('v') for k in n.iter('tag')}
        if t: P.append((n.get('id'),t,N[n.get('id')]))
    ways={}
    for w in r.iter('way'):
        t={k.get('k'):k.get('v') for k in w.iter('tag')}
        pts=[N[x.get('ref')] for x in w.iter('nd') if x.get('ref') in N]
        ways[w.get('id')]=(t,pts); W.append((w.get('id'),t,pts))
    R=[]
    for q in r.iter('relation'):
        t={k.get('k'):k.get('v') for k in q.iter('tag')}
        R.append((q.get('id'),t,[ways[m.get('ref')][1] for m in q.iter('member') if m.get('type')=='way' and m.get('ref') in ways and m.get('role')!='inner']))
    return P,W,R
