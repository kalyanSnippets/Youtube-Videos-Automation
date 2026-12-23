// node build.js <images folder with set.jpg p1.png p2.png> <out.pdf>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');(async()=>{const [,,dir,out]=process.argv;
let h=fs.readFileSync(__dirname+'/guide.html','utf8');const uri=(f,m)=>`data:image/${m};base64,`+fs.readFileSync(path.join(dir,f)).toString('base64');
h=h.replace('"SET"',`"${uri('set.jpg','jpeg')}"`).replace('"P1"',`"${uri('p1.png','png')}"`).replace('"P2"',`"${uri('p2.png','png')}"`);
const t=path.join(__dirname,'.tmp.html');fs.writeFileSync(t,h);const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+t);await p.evaluate(()=>document.fonts.ready);
console.log(await p.evaluate(()=>[...document.querySelectorAll('.pg')].map(g=>{const f=g.querySelector('footer').getBoundingClientRect(),l=g.querySelector('footer').previousElementSibling.getBoundingClientRect();return 'gap above footer px '+Math.round(f.top-l.bottom)})));
await p.pdf({path:out,preferCSSPageSize:true,printBackground:true,tagged:true});await b.close();fs.unlinkSync(t)})()
