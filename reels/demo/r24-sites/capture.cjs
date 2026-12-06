// deterministic frame capture: node cap.cjs
const {chromium}=require('playwright');const fs=require('fs');const D=__dirname+'/site/';
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function kf(keys,t){if(t<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++){const[a,va]=keys[i-1],[b,vb]=keys[i];if(t<=b)return va+(vb-va)*ease((t-a)/(b-a));}return keys[keys.length-1][1];}
(async()=>{const b=await chromium.launch();
// 1) slop desktop, 4 s of floating cards
fs.mkdirSync(__dirname+'/fr_slop',{recursive:true});
let p=await b.newPage({viewport:{width:1440,height:900}});await p.goto('file://'+D+'slop.html');await p.waitForTimeout(1500);
for(let i=0;i<120;i++){await p.evaluate(ms=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=ms}),i*1000/30);await p.screenshot({path:`${__dirname}/fr_slop/${String(i).padStart(4,'0')}.png`});}
// 2) cafe phone, 8 s: hero, scroll to menu, scroll to find, tap, sheet
fs.mkdirSync(__dirname+'/fr_cafe',{recursive:true});
p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});await p.goto('file://'+D+'cafe.html');await p.waitForTimeout(1500);
const geo=await p.evaluate(()=>{const r=id=>document.querySelector(id).getBoundingClientRect().top+scrollY;return{menu:r('#menu')-60,find:document.body.scrollHeight-844}});
await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';window.__demo=1});
const SK=[[0,0],[2.4,0],[3.3,geo.menu],[4.4,geo.menu+120],[5.2,geo.find]],TAP=5.6,SH=5.75;
for(let i=0;i<240;i++){const t=i/30;
 await p.evaluate(([y,ms,tap,sh])=>{scrollTo(0,y);document.getAnimations().forEach(a=>{if(a.animationName==='kb'){a.pause();a.currentTime=ms}});
  document.getElementById('findus').classList.toggle('press',tap);const s=document.getElementById('sheet');s.style.transition='none';s.style.visibility=sh<0?'hidden':'visible';s.style.transform=`translateY(${(1-Math.min(1,Math.max(0,sh)))*105}%)`;},
  [kf(SK,t),Math.min(9000,t*1000*2.2),t>TAP-.15&&t<TAP+.12,t<SH?-1:1-Math.pow(1-Math.min(1,(t-SH)/.42),3)]);
 await p.screenshot({path:`${__dirname}/fr_cafe/${String(i).padStart(4,'0')}.png`});}
// 3) loop shots: v1 viewport shots + issue boxes, v2 same shots
const shots={};
for(const v of ['1','2']){p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});await p.goto('file://'+D+'cafe.html?v='+v);await p.waitForTimeout(1500);
 await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';document.getAnimations().forEach(a=>a.finish())});
 for(const [name,sel] of [['top',null],['menu','#menu'],['find','#find']]){
  const y=sel?await p.evaluate(s=>document.querySelector(s).getBoundingClientRect().top+scrollY-(s==='#find'?300:70),sel):0;
  await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(100);
  await p.screenshot({path:`${__dirname}/loop_v${v}_${name}.png`});
  shots[`v${v}_${name}`]=await p.evaluate(()=>{const R=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height]};
   return{nav:R('header nav'),brand:R('.brand'),h1:R('.hero h1'),rows:R('.menu .rows'),find:R('#findus'),btns:R('.hero .btns'),sw:document.documentElement.scrollWidth}});}}
fs.writeFileSync(__dirname+'/loop_boxes.json',JSON.stringify(shots,null,1));
await b.close()})();
