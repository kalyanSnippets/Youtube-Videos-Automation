// node render.js <option> <out.png>  (portrait_<option>.png must sit next to cover.html)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+__dirname+'/cover.html');const o=require('./options.json')[process.argv[2]];
await p.evaluate(async([o,k])=>{const m=document.querySelector('.me');Object.assign(m.style,{left:o.left+'px',top:o.top+'px',width:o.width+'px'});m.src='portrait_'+k+'.png';await m.decode();await document.fonts.ready},[o,process.argv[2]]);
await p.evaluate(()=>{const w=document.querySelector('.word'),r=document.createRange();r.selectNodeContents(w);w.style.setProperty('--sx',1000/r.getBoundingClientRect().width)});
await p.waitForTimeout(300);await p.screenshot({path:process.argv[3]});await b.close()})()
