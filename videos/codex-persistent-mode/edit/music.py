# original royalty-free bed, synthesised from scratch: soft pads, muted pluck, light kick. 96 bpm
import numpy as np,wave
sr=44100;T=88.0;n=int(sr*T);t=np.arange(n)/sr;L=np.zeros(n);Rr=np.zeros(n);rng=np.random.default_rng(3)
beat=60/96;bar=4*beat
ch=[[45,57,60,64],[41,53,57,60],[48,55,60,64],[43,55,59,62]]
hz=lambda m:440*2**((m-69)/12)
def add(b,at,sig,g):
    i=int(at*sr);e=min(n,i+len(sig))
    if i<n:b[i:e]+=sig[:e-i]*g
for k in range(int(T/bar)+1):
    c=ch[k%4];tt=np.arange(int(sr*(bar+.6)))/sr;env=np.minimum(1,tt/.5)*np.minimum(1,np.maximum(0,(bar+.6-tt)/.6))
    for j,m in enumerate(c):
        for d,b in((-.6,L),(.6,Rr)):
            h=hz(m)+d*.4;add(b,k*bar,(np.sin(2*np.pi*h*tt)+.25*np.sin(4*np.pi*h*tt))*env,.055)
    for s in range(8):
        m=c[[1,2,3,2,1,3,2,3][s]]+12;q=np.arange(int(sr*.45))/sr;p=np.sin(2*np.pi*hz(m)*q+.8*np.sin(2*np.pi*hz(m)*2*q)*np.exp(-q*18))*np.exp(-q*9)
        a=.07 if k>=2 else .04;add(L,k*bar+s*beat/2,p,a*(1 if s%2 else .6));add(Rr,k*bar+s*beat/2,p,a*(.6 if s%2 else 1))
    if k>=2:
        for s in(0,2):
            q=np.arange(int(sr*.3))/sr;p=np.sin(2*np.pi*(48*q+ 7*(1-np.exp(-q*30))))*np.exp(-q*13)
            add(L,k*bar+s*beat,p,.28);add(Rr,k*bar+s*beat,p,.28)
        for s in range(4):
            q=np.arange(int(sr*.05))/sr;p=np.diff(rng.standard_normal(len(q)+1))*np.exp(-q*90);add(L,k*bar+(s+.5)*beat,p,.02);add(Rr,k*bar+(s+.5)*beat,p,.02)
x=np.stack([L,Rr],1);x/=np.abs(x).max()/.8
w=wave.open('/home/user/Youtube-Videos-Automation/reels/public/r/r10_music.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes())
