# the real map in the game's own coordinates, with the plan of the district over it
import sys; sys.path.insert(0,'.'); import osm
from PIL import Image,ImageDraw,ImageFont
P,W,R=osm.load('dl/osm.xml')
KX,KZ=.22,.2
gx=lambda x:560+KX*x; gz=lambda z:-45+KZ*(z-36)
X0,X1,Z0,Z1=505,905,-275,85; S=5
F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',n)
def base():
    im=Image.new('RGB',((X1-X0)*S,(Z1-Z0)*S),'#f3f0e8');d=ImageDraw.Draw(im,'RGBA')
    T=lambda p:[((gx(a)-X0)*S,(gz(b)-Z0)*S) for a,b in p]
    def fill(sel,c,o=None):
        for i,t,p in W+[(i,t,q) for i,t,ps in R for q in ps]:
            if len(p)>2 and sel(t): d.polygon(T(p),fill=c,outline=o)
    fill(lambda t:t.get('leisure')=='park' or t.get('landuse')in('grass','forest') or t.get('natural')=='wood','#cfe6b8')
    fill(lambda t:t.get('natural')in('water','wetland') or t.get('leisure')=='water_park','#a9d3ee')
    fill(lambda t:t.get('natural')in('beach','sand'),'#f2dfa0')
    for i,t,p in W:
        if t.get('highway')in('primary','secondary','tertiary') and len(p)>1: d.line(T(p),fill='#ffffff',width=20)
    for i,t,p in W:
        if t.get('railway')in('rail','subway') and len(p)>1: d.line(T(p),fill='#1f8f3a',width=5)
        if t.get('natural')=='coastline': d.line(T(p),fill='#1c5fa8',width=5)
    fill(lambda t:'building' in t,'#c9b7a3','#7c6a58')
    for i,t,p in W:
        if t.get('addr:housenumber')in('483','481','478','482','484','486','487','9','7','110') and 'building'in t:
            q=T(p); d.text((sum(a for a,_ in q)/len(q)-12,sum(b for _,b in q)/len(q)-8),t['addr:housenumber'],fill='#000',font=F(16))
    return im,d
if __name__=='__main__':
    im,d=base()
    exec(open('zones.py').read())
    for n,x0,z0,x1,z1,c in Z:
        a=((x0-X0)*S,(z0-Z0)*S,(x1-X0)*S,(z1-Z0)*S); d.rectangle(a,fill=c+'70',outline=c,width=4)
        for k,l in enumerate(n.split('|')): d.text((a[0]+6,a[1]+4+k*20),l,fill='#111',font=F(17))
    im.save('plan.png')
