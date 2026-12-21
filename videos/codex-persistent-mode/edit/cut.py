import json,subprocess,sys
S='/tmp/claude-0/s/310608810471/scratchpad/'
w=[x for x in json.load(open(S+'tx/d20_1620.json'))['words'] if x['type']!='spacing']
R=[(3,38),(39,67),(85,89),(90,110),(114,138),(174,177),(181,208),(276,294),(295,306),(325,342),(378,412),(422,444),(448,449),(496,513),(541,570)]
FX={'six':'6.3','long-running':'long-running'}
PRE,POST,MAXG=.045,.075,.15
HOLD={302:137.27}  # keep the reach for the phone before the cut to full screen
segs=[]
for a,b in R:
    cs=max(w[a]['start']-PRE,(w[a-1]['end']+.01) if a else 0); i=a
    idx=[]
    for k in range(a,b+1):
        idx.append(k)
        if k==b: segs.append((cs,min(w[k]['end']+POST,w[k+1]['start']-.01),idx))
        elif w[k+1]['start']-w[k]['end']>MAXG:
            segs.append((cs,HOLD.get(k,w[k]['end']+POST),idx)); cs=w[k+1]['start']-PRE; idx=[]
fr=lambda t:round(t*30)
out=[];t=0;vf=[];af=[];tl=[]
for n,(a,b,idx) in enumerate(segs):
    A,B=fr(a),fr(b); d=(B-A)/30
    tl.append(dict(src=A/30,srcEnd=B/30,start=round(t,3)))
    for k in idx: out.append(dict(w=w[k]['text'],s=round(t+w[k]['start']-A/30,3),e=round(t+w[k]['end']-A/30,3)))
    vf.append(f"[0:v]trim=start_frame={A}:end_frame={B},setpts=PTS-STARTPTS[v{n}]")
    af.append(f"[0:a]atrim={A/30}:{B/30},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={d-.015}:d=0.015[a{n}]")
    t+=d
# merge "six point three"
m=[];i=0
while i<len(out):
    if out[i]['w']=='six' and out[i+1]['w']=='point': m.append(dict(w='6.3',s=out[i]['s'],e=out[i+2]['e'])); i+=3; continue
    m.append(out[i]); i+=1
json.dump(dict(duration=round(t,3),words=m,timeline=tl),open(S+'r10_words.json','w'))
print(len(segs),round(t,2))
import os
v1=S+'words_v1.json'
if os.path.exists(v1):
    o=json.load(open(v1))['words']; assert [x['w'] for x in o]==[x['w'] for x in m]
    json.dump(dict(old=[x['s'] for x in o]+[o[-1]['e'],87.1],new=[x['s'] for x in m]+[m[-1]['e'],round(t+.5,3)]),open(S+'r10_timemap.json','w'))
