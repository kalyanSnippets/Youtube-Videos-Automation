set -e
ffmpeg -v error -y -i vo/q.mp3 -i vo/vo2.mp3 -i vo/end.mp3 -filter_complex "[0]aresample=44100,aformat=channel_layouts=mono,atempo=1.18,volume=0dB,apad,atrim=0:4.707[a];[1]aresample=44100,aformat=channel_layouts=mono,atempo=1.18,atrim=6.407:37.10,asetpts=PTS-STARTPTS,afade=t=out:st=30.64:d=0.05[b];[a][b]concat=n=2:v=0:a=1,apad,atrim=0:48.0[ab];[2]aresample=44100,aformat=channel_layouts=mono,asplit=6[x0][x1][x2][x3][x4][x5];[x0]atrim=0.1:1.24,asetpts=PTS-STARTPTS,atempo=1.12,afade=t=in:d=0.02,areverse,afade=t=in:d=0.03,areverse,adelay=36100:all=1[y0];[x1]atrim=1.3:2.46,asetpts=PTS-STARTPTS,atempo=1.12,afade=t=in:d=0.02,areverse,afade=t=in:d=0.03,areverse,adelay=37150:all=1[y1];[x2]atrim=2.5:3.9,asetpts=PTS-STARTPTS,atempo=1.12,afade=t=in:d=0.02,areverse,afade=t=in:d=0.03,areverse,adelay=39100:all=1[y2];[x3]atrim=4.04:7.55,asetpts=PTS-STARTPTS,atempo=1.12,afade=t=in:d=0.02,areverse,afade=t=in:d=0.03,areverse,adelay=40550:all=1[y3];[x4]atrim=7.68:10.6,asetpts=PTS-STARTPTS,atempo=1.12,afade=t=in:d=0.02,areverse,afade=t=in:d=0.03,areverse,adelay=44000:all=1[y4];[x5]atrim=10.8:11.92,asetpts=PTS-STARTPTS,atempo=1.12,afade=t=in:d=0.02,areverse,afade=t=in:d=0.03,areverse,adelay=46850:all=1[y5];[ab][y0][y1][y2][y3][y4][y5]amix=inputs=7:normalize=0,highpass=f=75,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3500:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=3:attack=6:release=120,loudnorm=I=-15:TP=-2:LRA=7,aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:48.0" vo/v.wav
# music: bed first, then the film's own track lined up so its hit lands on "one big hit" (36.75 s)
ffmpeg -v error -y -ss 2.900 -i ../snd/music3.mp3 -i ../snd/music2.mp3 -filter_complex "[0]loudnorm=I=-20,atrim=0:32.200,afade=t=in:d=0.4,afade=t=out:st=31.000:d=1.2,aresample=48000[a];[1]atrim=20.2:37.6,asetpts=PTS-STARTPTS,loudnorm=I=-17:LRA=14,afade=t=in:d=1,afade=t=out:st=16.75:d=0.4,aresample=48000,adelay=30800:all=1[b];[a][b]amix=inputs=2:normalize=0,volume='if(between(t,43.95,47.2),max(0.1,1-(t-43.95)*2.2),1)':eval=frame,aformat=channel_layouts=stereo,apad,atrim=0:48.0[o]" -map "[o]" vo/m.wav
ffmpeg -v error -y -i ../snd/bazaar.mp3 -i ../snd/cloth.mp3 -i ../snd/auto.mp3 -i ../snd/lane.mp3 -filter_complex "[0]loudnorm=I=-21,atrim=0:6.5,afade=t=in:d=0.8,afade=t=out:st=5:d=1.5,adelay=31500:all=1[a];[1]loudnorm=I=-18,atrim=0:2,adelay=34200:all=1,asplit[b0][b1];[b1]adelay=8000:all=1,volume=0.7[b2];[2]loudnorm=I=-20,atrim=0:2.2,afade=t=in:d=0.3,afade=t=out:st=1.4:d=0.8,asplit[c0][c1];[c0]adelay=22300:all=1[c2];[c1]adelay=30200:all=1[c3];[3]loudnorm=I=-26,atrim=0:3.6,afade=t=out:st=2.6:d=1,adelay=13300:all=1[d];[a][b0][b2][c2][c3][d]amix=inputs=6:normalize=0,aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:48.0[o]" -map "[o]" vo/a.wav
python3 - <<'P'
import subprocess,numpy as np,wave
SF='/home/user/Youtube-Videos-Automation/reels/public/sfx';sr=48000;o=np.zeros((int(48.0*sr),2),'f4')
def ld(n):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{SF}/{n}.wav','-ac','2','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,'f4').reshape(-1,2)
def put0(n,t,g,end=False):
    x=ld(n);x=x/max(.05,np.abs(x).max())*g;i=int(t*sr)-(len(x) if end else 0)
    if i<0:x=x[-i:];i=0
    x=x[:len(o)-i];o[i:i+len(x)]+=x
def put(n,t,g,end=False):
    if t>=6.3:put0(n,t+(-1.7000),g,end)
put('riser',2.5,.3,True);put('impact',2.5,.75);put('pop',5.3,.4)
for t in(6.44,10.44,14.1,18.58,21.97,25.59,30.14,33.63):put('swish',t-.08,.28);put('pop',t+.02,.33)
for t in(2.44,14.72,18.96,26.13,27.58,29.08):put('whoosh',t,.3)
for i in range(7):put('click',10.6+i*.16,.16)
put('whoosh',20.55,.25);put('riser',36.72,.34,True);put('impact',36.74,.8)
put0('whoosh',35.880,0.3)
put0('pop',36.120,0.4)
put0('pop',37.180,0.4)
put0('click',37.300,0.32)
put0('click',37.560,0.32)
put0('click',37.820,0.32)
put0('click',38.080,0.32)
put0('click',38.340,0.32)
put0('click',38.600,0.32)
put0('click',38.860,0.32)
put0('swish',37.300,0.28)
put0('whoosh',38.250,0.22)
put0('whoosh',38.720,0.2)
put0('impact',39.100,0.8)
put0('whoosh',40.450,0.32)
put0('swish',41.100,0.25)
put0('ding',41.930,0.42)
put0('pop',41.550,0.28)
put0('click',41.980,0.2)
put0('click',42.050,0.2)
put0('click',42.120,0.2)
put0('click',42.190,0.2)
put0('click',42.260,0.2)
put0('click',42.330,0.2)
put0('click',42.600,0.4)
put0('notify',42.880,0.4)
put0('swish',44.000,0.25)
put0('blip',44.830,0.4)
put0('heartbeat',45.700,0.35)
put0('impact',47.200,0.75)
put0('whoosh',47.100,0.34)
put0('riser',39.08,.3,True);put0('riser',47.18,.36,True)
put0('whoosh',1.3,.34);put0('pop',1.0,.4);put0('pop',3.66,.45);put0('swish',2.35,.2)
w=wave.open('vo/s.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((o.clip(-1,1)*32767).astype('<i2').tobytes())
P
ffmpeg -v error -y -i vo/v.wav -i vo/m.wav -i vo/a.wav -i vo/s.wav -filter_complex "[0]asplit=3[v][k1][k2];[1]volume=0.75[m0];[m0][k1]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=260[m];[2]volume=0.8[a0];[a0][k2]sidechaincompress=threshold=0.05:ratio=2.5:attack=15:release=220[a];[3]volume=0.6[s];[v][m][a][s]amix=inputs=4:normalize=0,alimiter=limit=.9,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,atrim=0:48.0,afade=t=out:st=47.93:d=0.067[o]" -map "[o]" mixc.wav
