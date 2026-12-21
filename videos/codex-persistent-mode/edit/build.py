import json,subprocess
from concurrent.futures import ThreadPoolExecutor
S='/tmp/claude-0/s/310608810471/scratchpad/'
tl=json.load(open(S+'r10_words.json'))['timeline']; src=S+'raw/d20_1620.mp4'
def one(i):
    p=tl[i]; n=round((p['srcEnd']-p['src'])*30)
    subprocess.run(['ffmpeg','-v','error','-y','-threads','2','-ss',f"{max(0,p['src']-.004):.4f}",'-i',src,'-frames:v',str(n),'-an','-r','30','-c:v','libx264','-threads','2','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-g','15',f'{S}seg/{i:02d}.mp4'],check=True)
with ThreadPoolExecutor(3) as ex: list(ex.map(one,range(len(tl))))
open(S+'seg/l.txt','w').write(''.join(f"file '{i:02d}.mp4'\n" for i in range(len(tl))))
af=[];N=len(tl)

for n,p in enumerate(tl):
    d=p['srcEnd']-p['src']; af.append(f"[s{n}]atrim={p['src']}:{p['srcEnd']},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={d-.015}:d=0.015[a{n}]")
g=f"[0:a]asplit={N}"+''.join(f'[s{n}]' for n in range(N))+';'+';'.join(af)+';'+''.join(f'[a{n}]' for n in range(N))+f"concat=n={N}:v=0:a=1,highpass=f=80,afftdn=nr=8:nf=-45,acompressor=threshold=-16dB:ratio=1.6:attack=15:release=200[a]"
subprocess.run(['ffmpeg','-v','error','-y','-i',S+'full.wav','-filter_complex',g,'-map','[a]',S+'voice.wav'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-i',S+'seg/l.txt','-i',S+'voice.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','256k','-movflags','+faststart',S+'r10_aroll.mp4'],check=True)
