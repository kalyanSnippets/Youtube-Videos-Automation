import subprocess,re
s=open('mix2.sh').read();L=48.0;C=36.0;VR=1.12
VS=[(.10,1.24,.1),(1.3,2.46,1.15),(2.5,3.9,3.1),(4.04,7.55,4.55),(7.68,10.6,8.0),(10.8,11.92,10.85)]
s=s.replace('43.167',str(L)).replace('43.097',str(L-.07))
# voice: old take up to "hit.", then the closing lines cut and re-timed
v="[0]aresample=44100,aformat=channel_layouts=mono,atempo=1.18,volume=0dB,apad,atrim=0:4.707[a];"
i=s.index('ffmpeg -v error -y -i vo/q.mp3');j=s.index('\n',i);ln=s[i:j]
ln=ln.replace('-i vo/vo2.mp3','-i vo/vo2.mp3 -i vo/end.mp3').replace('atrim=start=6.407,asetpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=0:a=1,','atrim=6.407:37.10,asetpts=PTS-STARTPTS,afade=t=out:st=30.64:d=0.05[b];[a][b]concat=n=2:v=0:a=1,apad,atrim=0:%s[ab];[2]aresample=44100,aformat=channel_layouts=mono,asplit=%d%s;%s[ab]%samix=inputs=%d:normalize=0,'%(L,len(VS),''.join(f'[x{k}]' for k in range(len(VS))),''.join(f'[x{k}]atrim={a}:{b},asetpts=PTS-STARTPTS,atempo={VR},afade=t=in:d=0.02,areverse,afade=t=in:d=0.03,areverse,adelay={int((C+t)*1000)}:all=1[y{k}];' for k,(a,b,t) in enumerate(VS)),''.join(f'[y{k}]' for k in range(len(VS))),len(VS)+1))
s=s[:i]+ln+s[j:]
# the film's own music carries on, falls away under the doubter, returns on THIS
d1,d2=C+7.95,C+11.2
s=s.replace('[1]atrim=20.2:33.0','[1]atrim=20.2:37.6').replace('afade=t=out:st=11.9:d=0.5',"afade=t=out:st=16.75:d=0.4").replace('[a][b]amix=inputs=2:normalize=0,',f"[a][b]amix=inputs=2:normalize=0,volume='if(between(t,{d1},{d2}),max(0.1,1-(t-{d1})*2.2),1)':eval=frame,")
a=s.index("for i in range(8):put('click',39.14");b=s.index("put0('whoosh',1.3");
ev=[('whoosh',-.12,.3),('pop',.12,.4),('pop',1.18,.4)]+[('click',1.3+k*.26,.32) for k in range(7)]+[('swish',1.3,.28),('whoosh',2.25,.22),('whoosh',2.72,.2),('impact',3.1,.8),('whoosh',4.45,.32),('swish',5.1,.25),('ding',5.93,.42),('pop',5.55,.28)]+[('click',5.98+k*.07,.2) for k in range(6)]+[('click',6.6,.4),('notify',6.88,.4),('swish',8.0,.25),('blip',8.83,.4),('heartbeat',9.7,.35),('impact',11.2,.75),('whoosh',11.1,.34)]
s=s[:a]+'\n'.join(f"put0('{n}',{C+t:.3f},{g})" for n,t,g in ev)+f"\nput0('riser',{C+3.08},.3,True);put0('riser',{C+11.18},.36,True)\n"+s[b:]
open('mix3.sh','w').write(s.replace('mixb.wav','mixc.wav'))
