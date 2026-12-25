set -e
ffmpeg -v error -y -i vo/q.mp3 -i vo/vo2.mp3 -filter_complex "[0]aresample=44100,aformat=channel_layouts=mono,atempo=1.18,volume=0dB,apad,atrim=0:4.707[a];[1]aresample=44100,aformat=channel_layouts=mono,atempo=1.18,atrim=start=6.407,asetpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=0:a=1,highpass=f=75,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3500:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=3:attack=6:release=120,loudnorm=I=-15:TP=-2:LRA=7,aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:43.167" vo/v.wav
# music: bed first, then the film's own track lined up so its hit lands on "one big hit" (36.75 s)
ffmpeg -v error -y -ss 2.900 -i ../snd/music3.mp3 -i ../snd/music2.mp3 -filter_complex "[0]loudnorm=I=-20,atrim=0:32.200,afade=t=in:d=0.4,afade=t=out:st=31.000:d=1.2,aresample=48000[a];[1]atrim=20.2:33.0,asetpts=PTS-STARTPTS,loudnorm=I=-17:LRA=14,afade=t=in:d=1,afade=t=out:st=11.9:d=0.5,aresample=48000,adelay=30800:all=1[b];[a][b]amix=inputs=2:normalize=0,aformat=channel_layouts=stereo,apad,atrim=0:43.167[o]" -map "[o]" vo/m.wav
ffmpeg -v error -y -i ../snd/bazaar.mp3 -i ../snd/cloth.mp3 -i ../snd/auto.mp3 -i ../snd/lane.mp3 -filter_complex "[0]loudnorm=I=-21,atrim=0:6.5,afade=t=in:d=0.8,afade=t=out:st=5:d=1.5,adelay=31500:all=1[a];[1]loudnorm=I=-18,atrim=0:2,adelay=34200:all=1,asplit[b0][b1];[b1]adelay=8000:all=1,volume=0.7[b2];[2]loudnorm=I=-20,atrim=0:2.2,afade=t=in:d=0.3,afade=t=out:st=1.4:d=0.8,asplit[c0][c1];[c0]adelay=22300:all=1[c2];[c1]adelay=30200:all=1[c3];[3]loudnorm=I=-26,atrim=0:3.6,afade=t=out:st=2.6:d=1,adelay=13300:all=1[d];[a][b0][b2][c2][c3][d]amix=inputs=6:normalize=0,aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:43.167[o]" -map "[o]" vo/a.wav
python3 - <<'P'
import subprocess,numpy as np,wave
SF='/home/user/Youtube-Videos-Automation/reels/public/sfx';sr=48000;o=np.zeros((int(43.167*sr),2),'f4')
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
for i in range(8):put('click',39.14+i*.055,.18)
put('ding',40.05,.4);put('whoosh',41.85,.28);put('swish',42.85,.25);put('riser',44.85,.2,True)
put0('whoosh',1.3,.34);put0('pop',1.0,.4);put0('pop',3.66,.45);put0('swish',2.35,.2)
w=wave.open('vo/s.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((o.clip(-1,1)*32767).astype('<i2').tobytes())
P
ffmpeg -v error -y -i vo/v.wav -i vo/m.wav -i vo/a.wav -i vo/s.wav -filter_complex "[0]asplit=3[v][k1][k2];[1]volume=0.75[m0];[m0][k1]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=260[m];[2]volume=0.8[a0];[a0][k2]sidechaincompress=threshold=0.05:ratio=2.5:attack=15:release=220[a];[3]volume=0.6[s];[v][m][a][s]amix=inputs=4:normalize=0,alimiter=limit=.9,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,atrim=0:43.167,afade=t=out:st=43.097:d=0.067[o]" -map "[o]" mixb.wav
