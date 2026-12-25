import json,sys,numpy as np
V=1.18;J=[]
sm=lambda a,b,x:(lambda u:u*u*(3-2*u))(min(1,max(0,(x-a)/(b-a))))
# hook: match the realistic clip's own camera
s2f=lambda s:np.interp(s,[0,40,48,56,64,72,80,88,96],[492,524,534,544,551,558,569,582,596])/30
hs=lambda T:float(np.interp(T,[0,2.5,6.45],[34,57,96]))   # source frame of clip 8 at reel time T
for n in range(0,93):J.append(dict(f=f'a{n:04d}.jpg',kind='blocks',t=round(float(s2f(hs(n/30))),4)))
LANE=lambda T:5.6+(T-13.95)*.95
# camera values of the lane entry (journey t=5.6) are filled in by the page
for n in range(309,456):
    T=n/30;j=dict(f=f'b{n:04d}.jpg',kind='blocks',t=round(max(5.6,LANE(T)),4));
    if T<13.95:j['fly']=round(sm(11.6,13.95,T),4);j['grow']=round(min(1,max(0,(T-10.3)/1.9)),4);j['drift']=round((T-10.3)/3.65,4)
    J.append(j)
for n in range(440,517):J.append(dict(f=f'c{n:04d}.jpg',kind='clay',t=round(LANE(n/30),4)))
for n in range(516,562):J.append(dict(f=f'c{n:04d}.jpg',kind='clay',t=round(12.5+(n/30-17.2)*1.05,4)))
for n in range(556,584):J.append(dict(f=f'd{n:04d}.jpg',kind='clay',t=round(.5+(n/30-18.58),4)))
for n in range(658,732):
    T=n/30;u=(T-21.95)/2.3
    J.append(dict(f=f'e{n:04d}.jpg',kind='clay',t=5,path=round(max(.004,sm(.0,1,(u-.02)/.9)),4),orbit=round(u,4)))
json.dump(J,open(sys.argv[1],'w'));print(len(J))
if len(sys.argv)>2:
    w=['a0000','a0075','b0320','b0335','b0360','b0390','b0405','b0425','e0665','e0700','e0730','d0560'];json.dump([j for j in J if j['f'][:5] in w],open(sys.argv[2],'w'))
