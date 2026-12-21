import json,subprocess,sys
S='/tmp/claude-0/s/310608810471/scratchpad/'
w=[x for x in json.load(open(S+'tx/d20_1620.json'))['words'] if x['type']!='spacing']
R=[(3,38),(39,67),(85,89),(90,110),(114,138),(174,177),(181,208),(276,294),(295,306),(325,342),(378,412),(422,444),(448,449),(496,513),(541,570)]
FX={'six':'6.3','long-running':'long-running'}
PRE,POST,MAXG=.07,.12,.28
segs=[]
for a,b in R:
    cs=max(w[a]['start']-PRE,(w[a-1]['end']+.01) if a else 0); i=a
    idx=[]
    for k in range(a,b+1):
        idx.append(k)
        if k==b: segs.append((cs,min(w[k]['end']+POST,w[k+1]['start']-.01),idx))
        elif w[k+1]['start']-w[k]['end']>MAXG:
            segs.append((cs,w[k]['end']+POST,idx)); cs=w[k+1]['start']-PRE; idx=[]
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
N=len(segs)
g=';'.join(vf+af)+';'+''.join(f'[v{n}][a{n}]' for n in range(N))+f"concat=n={N}:v=1:a=1[v][a0x];[a0x]highpass=f=80,afftdn=nr=8:nf=-45,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,loudnorm=I=-15:TP=-1.5:LRA=8,aresample=48000[a]"
open(S+'g.txt','w').write(g)
print(N,t); print(' '.join(f"{x['w']}@{x['s']:.2f}" for x in m))
if len(sys.argv)>1: subprocess.run(['ffmpeg','-v','error','-y','-i',S+'raw/d20_1620.mp4','-filter_complex_script',S+'g.txt','-map','[v]','-map','[a]','-r','30','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-g','15','-c:a','aac','-b:a','256k',S+'r10_aroll.mp4'],check=True)
