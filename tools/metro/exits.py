"""Street entrances of stations in the axes of their platforms: metres along, towards the next station of the line, aside, to the right, and how they are turned. python3 tools/metro/exits.py Космонавтов"""
import json, math, sys
d=json.load(open('frontend/public/city/transport.json'))
E=[d['entrances'][i:i+3] for i in range(0,len(d['entrances']),3)]
want=set(sys.argv[1:])
for l in d['metro']:
    stops=l['stops']; keys=[k for k in l if k not in('stops','name','colour')]
    path=None
    for k in keys:
        v=l[k]
        if isinstance(v,list) and v and isinstance(v[0],(int,float)): path=v
    for i,(name,x,z) in enumerate(stops):
        if want and name not in want: continue
        a=stops[max(0,i-1)]; b=stops[min(len(stops)-1,i+1)]
        if path:
            pts=[(path[j],path[j+1]) for j in range(0,len(path)-1,2)]
            n=min(range(len(pts)),key=lambda j:math.hypot(pts[j][0]-x,pts[j][1]-z))
            p,q=pts[max(0,n-1)],pts[min(len(pts)-1,n+1)]; dx,dz=q[0]-p[0],q[1]-p[1]
            if dx*(b[1]-a[1])+dz*(b[2]-a[2])<0: dx,dz=-dx,-dz
        else: dx,dz=b[1]-a[1],b[2]-a[2]
        L=math.hypot(dx,dz); dx/=L; dz/=L
        near=sorted([(round((ex-x)*dx+(ez-z)*dz),round(-(ex-x)*dz+(ez-z)*dx),t) for ex,ez,t in E if math.hypot(ex-x,ez-z)<190])
        print(f'{name}: ось {math.degrees(math.atan2(dz,dx)):.0f}° от востока к югу;', near)
