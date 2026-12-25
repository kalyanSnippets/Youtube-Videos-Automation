const $=(q)=>document.querySelector(q),cl=(x)=>Math.min(1,Math.max(0,x)),sm=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},out=(x)=>1-(1-cl(x))**3,back=(x)=>{x=cl(x);const c=1.6;return 1+(c+1)*(x-1)**3+c*(x-1)**2},p4=(n)=>String(n).padStart(4,'0'),p5=(n)=>String(n).padStart(5,'0');
const film=(s)=>`film/${p5(Math.min(600,Math.max(1,Math.round(s*30)+1)))}.jpg`,full=(s)=>`../journey_v3_frames/${p5(Math.min(599,Math.round(s*30)))}.jpg`,ph=(k)=>`../real/r${k}.png`;
const S=[ // from, to, source A, wipe start, source B
 [0,6.44,(T,n)=>`r/a${p4(Math.min(92,n))}.jpg`,2.46,(T,n)=>`hk/${p4(Math.min(197,Math.max(70,n)))}.jpg`],
 [6.44,10.35,'map'],
 [10.35,17.2,(T,n)=>`r/b${p4(Math.min(455,n))}.jpg`,14.74,(T,n)=>`r/c${p4(Math.min(516,Math.max(440,n)))}.jpg`],
 [17.2,18.56,(T,n)=>`r/c${p4(Math.max(517,Math.min(561,n)))}.jpg`],
 [18.56,20.62,(T,n)=>`r/d${p4(Math.max(556,Math.min(583,n)))}.jpg`,18.98,(T)=>full(.5+T-18.58)],
 [20.62,21.95,(T)=>full(17.1+(T-20.62)*1.1)],
 [21.95,24.25,(T,n)=>`r/e${p4(Math.min(731,Math.max(658,n)))}.jpg`],
 [24.25,25.59,(T)=>full(4.35+(T-24.25)*1.3)],
 [25.59,27.1,()=>full(182/30),26.15,()=>ph(4),1],[27.1,28.6,()=>full(445/30),27.6,()=>ph(9),1],[28.6,30.14,()=>full(595/30),29.1,()=>ph(10),1],
 [30.14,31.95,'strip'],[31.95,33.62,(T)=>film(4.55+(T-31.95)*1.05)],
 [33.62,41.93,(T)=>film(Math.min(19.96,T-20.75))],
 [41.93,42.9,(T)=>film(.4+(T-41.93)*1.4)],[42.9,43.85,(T)=>film(5.0+(T-42.9)*1.3)],[43.85,46,(T)=>film(15.1+(T-43.85)*.98)]];
const STEP=[[6.44,'The map','Real streets into Claude Code'],[10.44,'Blocks','Every building is one box'],[14.1,'Details','Arches, shops, saris, signs'],[18.58,'Light','Sunset to night'],[21.97,'Camera path','One unbroken move'],[25.59,'Realism','Image model on the key frames'],[30.14,'Motion','Video model, photo to photo'],[33.63,'Sound','Music, crowds, one big hit']];
const NAMES=['The map','Blocks','Details','Light','Camera path','Realism','Motion','Sound'];
$('#list').innerHTML=NAMES.map((x,i)=>`<div><i>${i+1}</i>${x}</div>`).join('');
const strip=[1,2,3,4,5,6,7,9,10];$('#strip').innerHTML=strip.map((k,i)=>`<img src="${ph(k)}">`).join('')+strip.slice(1).map(()=>'<s></s>').join('');
/* captions: short groups that never run across a sentence end */
const G=[];{let g=[];for(const w of D.words){g.push(w);const e=/[.!?]$/.test(w[0]),c=/,$/.test(w[0]);if(e||(c&&g.length>1)||g.length>=4){G.push(g);g=[];}}if(g.length)G.push(g);}
const RT=[[-189.8,-33],[-188.3,-50.7],[-164.6,-49.2],[-144.7,-53.2],[-98.8,-57.1],[-84.8,-56.5],[4.3,-44.2],[63.7,-29.7],[111.4,-19.3],[157.6,-11],[175.7,-7.5],[196,-1]];
const seg=RT.slice(1).map((p,i)=>Math.hypot(p[0]-RT[i][0],p[1]-RT[i][1])),LEN=seg.reduce((a,b)=>a+b);const at=(k)=>{let d=k*LEN,i=0;while(i<seg.length-1&&d>seg[i])d-=seg[i++];const u=Math.min(1,d/seg[i]);return[RT[i][0]+(RT[i+1][0]-RT[i][0])*u,RT[i][1]+(RT[i+1][1]-RT[i][1])*u,i];};
function map(T){const g=$('#M').getContext('2d'),u=T-6.44,k=sm(1.1,3.5,u),z0=2.1+1.6*sm(0,1.2,u)+1.1*sm(1.6,3.9,u),h=at(k),cx=-20+(h[0]+20)*sm(.2,1.4,u),cy=-20+(h[1]+20)*sm(.2,1.4,u),rot=.35*sm(0,3.9,u)-.12;g.setTransform(1,0,0,1,0,0);const bg=g.createRadialGradient(540,960,100,540,960,1200);bg.addColorStop(0,'#241a3d');bg.addColorStop(1,'#0c0817');g.fillStyle=bg;g.fillRect(0,0,1080,1920);
 g.translate(540,1010);g.rotate(rot);g.scale(z0,z0);g.translate(-cx,-cy);const poly=(p,c)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));if(c)g.closePath();};
 g.lineJoin=g.lineCap='round';g.fillStyle='#3a2e5c';g.strokeStyle='#55467f';g.lineWidth=.5;for(const p of D.B){poly(p,1);g.fill();g.stroke();}
 for(const [w,p] of D.R){poly(p);g.strokeStyle='#6f62a0';g.lineWidth=2+w*1.6;g.stroke();}for(const [w,p] of D.R){poly(p);g.strokeStyle=w>2?'#cfc4ee':'#a598cf';g.lineWidth=1+w*1.1;g.stroke();}
 const done=RT.slice(0,h[2]+1).concat([[h[0],h[1]]]);if(k>0){poly(done);g.strokeStyle='rgba(255,170,30,.35)';g.lineWidth=13;g.stroke();g.strokeStyle='#ffc93d';g.lineWidth=4.6;g.stroke();g.beginPath();g.arc(h[0],h[1],5+Math.sin(T*9)*.8,0,7);g.fillStyle='#fff';g.fill();}
 const q=sm(3,3.5,u);poly(D.cm,1);g.fillStyle='#ffb52e';g.shadowColor='#ffb52e';g.shadowBlur=30+70*q;g.fill();g.shadowBlur=0;
 const lab=(t,x,y,a,c)=>{if(a<=0)return;g.save();g.translate(x,y);g.rotate(-rot);g.scale(1/z0,1/z0);g.globalAlpha=a;g.font='800 44px Inter';const w=g.measureText(t).width+44;g.fillStyle=c?'#ffc93d':'rgba(10,6,20,.88)';g.beginPath();g.roundRect(-w/2,-110,w,72,18);g.fill();g.fillStyle=c?'#1a1026':'#fff';g.textAlign='center';g.fillText(t,0,-58);g.restore();};
 lab('Clock tower',-189.8,-33,sm(.5,.8,u)*(1-sm(2.3,2.7,u)));lab('Laad Bazaar',30,-39,sm(1.9,2.2,u)*(1-sm(2.6,2.9,u)));lab('Charminar',207,-2,sm(2.7,3,u),1);}
function wave(T){const c=$('#w'),g=c.getContext('2d'),f=D.spec[Math.min(599,Math.max(0,Math.round((T-20.75)*30)))]||[];g.clearRect(0,0,860,240);f.forEach((v,i)=>{const h=16+v*215,x=i*31;const q=g.createLinearGradient(0,120-h/2,0,120+h/2);q.addColorStop(0,'#ffe58a');q.addColorStop(1,'#ff9d1e');g.fillStyle=q;g.beginPath();g.roundRect(x,120-h/2,20,h,10);g.fill();});}
const load=async(im,src)=>{if(im.dataset.s===src)return;im.dataset.s=src;im.src=src;await im.decode();};
/* the camera's flight line, projected with the same camera as the aerial frames */
function path(T){const n=Math.min(731,Math.max(658,Math.round(T*30))),u=(n/30-21.95)/2.3,e=[46-16*u,92,226-8*u],l=[5,0,92],k=Math.max(.02,sm(.03,.86,u)),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((q,v,i)=>q+v*b[i],0),nrm=(a)=>{const m=Math.hypot(...a);return a.map((v)=>v/m)},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const f=nrm(sub(l,e)),r=nrm(crs(f,[0,1,0])),up=crs(r,f),fl=960/Math.tan(43*Math.PI/360),pr=(q)=>{const d=sub(q,e),z=dot(d,f);return[540+dot(d,r)/z*fl,960-dot(d,up)/z*fl]};
 const pts=PATH.map(pr),m=k*(pts.length-1),i=Math.floor(m),end=pts[Math.min(i+1,pts.length-1)].map((v,q)=>pts[i][q]+(v-pts[i][q])*(m-i)),L=pts.slice(0,i+1).concat([end]),g=$('#P').getContext('2d');g.clearRect(0,0,1080,1920);g.lineJoin=g.lineCap='round';
 for(const [w,c,b] of [[34,'rgba(255,150,20,.38)',0],[17,'#7a3300',0],[11,'#ffc93d',26]]){g.beginPath();L.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.lineWidth=w;g.strokeStyle=c;g.shadowColor='#ffb01f';g.shadowBlur=b;g.stroke();}g.shadowBlur=30;g.beginPath();g.arc(...end,22,0,7);g.fillStyle='#fff';g.fill();g.shadowBlur=0;}
window.seek=async(n)=>{const T=n/30,A=$('#A'),B=$('#B'),bar=$('#bar'),s=S.find((q)=>T>=q[0]&&T<q[1]),kind=typeof s[2]==='string'?s[2]:'';
 $('#M').style.display=kind==='map'?'block':'none';$('#strip').style.display=kind==='strip'?'block':'none';A.style.display=kind?'none':'block';B.style.display='none';bar.style.display='none';
 let wp=0;if(kind==='map')map(T);else if(!kind){const D0=.36,has=s[3]!==undefined;wp=has?cl((T-s[3])/D0):0;wp=wp*wp*(3-2*wp);if(!has||wp<1)await load(A,s[2](T,n));else A.style.display='none';if(has&&wp>0){await load(B,s[4](T,n));B.style.display='block';const x=1460-wp*1840;B.style.clipPath=wp>=1?'none':`polygon(${x+190}px 0,2400px 0,2400px 1920px,${x-190}px 1920px)`;if(wp<1){bar.style.display='block';bar.style.transform=`translateX(${x-23}px) rotate(11.2deg)`;}}
  const u=(T-s[0])/(s[1]-s[0]),z=s[5]?1.02+.07*u:1+.05*(1-out((T-s[0])/.45))*(T>1?1:0);for(const e of[A,B])e.style.transform=`scale(${z})`;}
 if(kind==='strip'){const u=T-30.14,im=[...document.querySelectorAll('#strip img')],ln=[...document.querySelectorAll('#strip s')],off=u*1450*(.55+.25*u)-60;im.forEach((e,i)=>{const x=120+i*520-off;e.style.left=x+'px';e.style.top=(560+Math.sin(i*1.7)*22)+'px';e.style.transform=`rotate(${(i%2?1:-1)*1.6}deg) scale(${.86+.14*back((u-i*.05)/.35)})`;});ln.forEach((e,i)=>{const x=120+i*520-off+436,k=cl((660-x)/300);e.style.left=(x-6)+'px';e.style.top='930px';e.style.width=94*k+'px';});}
 /* step title */
 const i=STEP.findIndex((q,k)=>T>=q[0]&&T<(k<7?STEP[k+1][0]:39.1)),t=$('#t');t.style.opacity=0;if(i>=0){const u=T-STEP[i][0],hold=i===7?3.0:Math.min(3.1,(STEP[i+1]?STEP[i+1][0]-STEP[i][0]:4)-.12),o=sm(0,.12,u)*(1-sm(hold,hold+.18,u)),k=back(u/.32);t.style.opacity=o;t.style.transform=`translateY(${(1-k)*-50}px) scale(${.8+.2*k})`;t.children[0].textContent=`${i+1} / 8`;t.children[1].textContent=STEP[i][1];t.children[2].textContent=STEP[i][2];}
 /* hook text */
 const b=$('#big');b.style.opacity=0;const word=(x,a,z,sz,col)=>{if(T<a||T>=z)return;const k=T<.2?1:back((T-a)/.26);b.style.opacity=1-sm(z-.12,z,T);b.style.transform=`scale(${.6+.4*k})`;b.style.fontSize=sz+'px';b.style.color=col;b.innerHTML=x;};
 word('BEFORE',0,2.42,190,'#fff');word('AFTER',2.62,4.2,220,'#ffc93d');word('<span style="font-size:430px;line-height:.86;color:#ffc93d;letter-spacing:-16px">8</span><br><span style="font-size:130px;letter-spacing:-3px;line-height:1">STEPS</span>',5.28,6.46,200,'#fff');
 const rs=T>=25.59&&T<30.14;$('#l1').style.display=rs&&wp<.6?'block':'none';$('#l2').style.display=rs&&wp>.6?'block':'none';
 const snd=T>=33.95&&T<39.05;$('#w').style.display=snd?'block':'none';$('#chips').style.display=snd?'flex':'none';if(snd){wave(T);[...$('#chips').children].forEach((e,k)=>{const a=[34.9,35.3,36.72][k],on=T>=a,q=back((T-a)/.25);e.style.background=on?'#ffc93d':'rgba(0,0,0,.6)';e.style.color=on?'#1a1026':'#fff';e.style.transform=`scale(${on?.9+.1*q:.9})`;});}
 const c=T>=39.1&&T<41.93,li=$('#list');const ae=T>=21.95&&T<24.25;$('#P').style.display=ae?'block':'none';if(ae)path(T);$('#dim').style.opacity=c?sm(39.1,39.35,T):ae?.52*sm(21.95,22.3,T):0;li.style.display=c?'block':'none';if(c)[...li.children].forEach((e,k)=>{const q=out((T-39.12-k*.055)/.28);e.style.opacity=q;e.style.transform=`translateX(${(1-q)*-60}px)`;});const ct=$('#cta'),ca=40.05;ct.style.display=c&&T>=ca?'block':'none';ct.style.transform=`scale(${(.6+.4*back((T-ca)/.3))*(1+.02*Math.sin((T-ca)*8))})`;
 $('#sh').style.opacity=c||(T>=36.7&&T<39.1)?.35:T>=41.93?.3:T<2.5||(T>=10.35&&T<19)?.62:.9;$('#cr').textContent=T>=6.7&&T<10.2?'Map data © OpenStreetMap contributors':'';
 $('#fl').style.opacity=.5*Math.max(T>=2.5&&T<2.9?1-sm(2.6,2.9,T)-(T<2.6?.7:0):0,T>=36.72?1-sm(36.72,37.05,T):0)||0;
 const g=G.find((q,k)=>T>=q[0][1]-.04&&T<(G[k+1]?Math.min(G[k+1][0][1]-.04,q[q.length-1][2]+.35):99)),cp=$('#cap');cp.style.display=g?'block':'none';if(g)cp.firstElementChild.innerHTML=g.map((w,k)=>T>=w[1]-.03&&(k===g.length-1||T<g[k+1][1]-.03)?`<b>${w[0]}</b>`:w[0]).join(' ');};
window.ok=Promise.all([600,700,800,900].map((w)=>document.fonts.load(w+' 40px Inter'))).then(()=>Promise.all([...document.images].filter((i)=>i.src).map((i)=>i.decode()))).then(()=>true);
/* the question between the finished film and the steps */
const QW=[['So...',.24,1.12],['how',1.2,1.28],['did',1.36,1.52],['I',1.6,1.68],['build',1.76,2],['this?',2.16,2.4],['Come',2.773,2.8],['on,',2.88,3.2],['let',3.28,3.36],['me',3.44,3.52],['show',3.6,3.84],['you,',3.92,4.24],['step',4.36,4.48],['by',4.56,4.64],['step!',4.8,5.5]].map(([w,a,b])=>[w,a/1.18,b/1.18]),QG=[QW.slice(0,1),QW.slice(1,6),QW.slice(6,8),QW.slice(8,12),QW.slice(12)];
window.seekQ=async(n)=>{const T=n/30,A=$('#A'),B=$('#B'),bar=$('#bar');for(const q of['#M','#P','#strip','#l1','#l2','#w','#chips','#list','#cta'])$(q).style.display='none';$('#t').style.opacity=0;$('#dim').style.opacity=0;$('#fl').style.opacity=0;$('#cr').textContent='';$('#sh').style.opacity=.75*sm(0,.4,T);
 let wp=cl((T-1.36)/.42);wp=wp*wp*(3-2*wp);A.style.display=wp<1?'block':'none';if(wp<1)await load(A,'last.jpg');A.style.transform=`scale(${1+.012*T})`;bar.style.display='none';B.style.display='none';
 if(wp>0){await load(B,`r/q${p4(Math.max(0,Math.min(125,n-41)))}.jpg`);B.style.display='block';B.style.transform='none';const x=1460-wp*1840;B.style.clipPath=wp>=1?'none':`polygon(${x+190}px 0,2400px 0,2400px 1920px,${x-190}px 1920px)`;if(wp<1){bar.style.display='block';bar.style.transform=`translateX(${x-23}px) rotate(11.2deg)`;}}
 const b=$('#big');b.style.opacity=0;const word=(x,a,z,c)=>{if(T<a||T>=z)return;const k=back((T-a)/.28);b.style.opacity=(1-sm(z-.12,z,T))*sm(a,a+.08,T);b.style.transform=`scale(${.7+.3*k})`;b.style.color=c;b.innerHTML=x;};const L=(t,s,c)=>`<div style="font-size:${s}px;line-height:1.02;${c?'color:'+c:''}">${t}</div>`;
 word(L('HOW DID I',140)+L('BUILD THIS?',156,'#ffc93d'),1.0,2.95,'#fff');word(L('STEP',200)+L('BY STEP',200,'#ffc93d'),3.66,4.78,'#fff');
 const g=QG.find((q,k)=>T>=q[0][1]-.04&&T<(QG[k+1]?Math.min(QG[k+1][0][1]-.04,q[q.length-1][2]+.35):99)),cp=$('#cap');cp.style.display=g?'block':'none';if(g)cp.firstElementChild.innerHTML=g.map((w,k)=>T>=w[1]-.03&&(k===g.length-1||T<g[k+1][1]-.03)?`<b>${w[0]}</b>`:w[0]).join(' ');};
