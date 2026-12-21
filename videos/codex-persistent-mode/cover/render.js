// node render.js <out.png>  (portrait.png must sit next to cover.html)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+__dirname+'/cover.html');await p.evaluate(()=>document.fonts.ready);
await p.evaluate(()=>{const w=document.querySelector('.word'),r=document.createRange();r.selectNodeContents(w);w.style.setProperty('--sx',1000/r.getBoundingClientRect().width)});
await p.waitForTimeout(300);await p.screenshot({path:process.argv[2]});await b.close()})()
