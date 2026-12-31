// node carousel/sheet.js <banner.jpg> <out.pdf> [out.png]
// One A4 page to send to whoever messages the word: five questions, one per thing the X-ray shows, then three priorities for the year.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const [banner,out,png]=process.argv.slice(2),b64=f=>fs.readFileSync(f).toString('base64'),S=JSON.parse(fs.readFileSync(path.join(__dirname,'sheet.json')));
const pill=(t,c)=>`<b class="pill ${c}">${t}</b>`;
const html=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${S.title}</title><style>
@font-face{font-family:B;src:url(data:font/ttf;base64,${b64(path.join(__dirname,'../fonts/BalooBhaijaan2.ttf'))});font-weight:400 800}
@font-face{font-family:P;src:url(data:font/ttf;base64,${b64(path.join(__dirname,'../fonts/IBMPlexSansArabic-Bold.ttf'))});font-weight:700}
@page{size:210mm 297mm;margin:0}*{box-sizing:border-box;margin:0}
html{background:#0c2a63}body{zoom:calc(793.7/1240);width:1240px;height:1754px;overflow:hidden;position:relative;background:#fffaf0;color:#0c2a63;font-family:P;font-weight:700;display:flex;flex-direction:column}
header{height:500px;overflow:hidden;flex:none}header img{width:100%;display:block;margin-top:-38px}
ol{list-style:none;padding:34px 70px 0;flex:1;display:flex;flex-direction:column;justify-content:space-between}
li{display:grid;grid-template-columns:236px 1fr;column-gap:26px;align-items:center}
.q{font-size:36px;line-height:1.35}.line{grid-column:1/-1;height:62px;border-bottom:3px dotted #9db4d6}
.pill{display:block;font-family:B;font-weight:700;font-size:38px;line-height:1;padding:17px 0 11px;border-radius:40px;text-align:center;box-shadow:inset 0 5px 7px rgba(255,255,255,.45),inset 0 -6px 9px rgba(8,28,74,.2),0 5px 10px rgba(8,28,74,.18)}
.cream{background:#f3e3cd}.coral{background:#ef4d4d;color:#fff}.mint{background:#49c98b}.baby{background:#8fd0ea}.gold{background:#f7a800}.blue{background:#1c7fd6;color:#fff}
section{flex:none;margin-top:40px;background:#0c2a63;color:#fff;padding:38px 70px 30px}
.top{display:flex;align-items:center;gap:28px}.top .pill{width:180px}.top h2{font-family:B;font-weight:800;font-size:54px;line-height:1.1;color:#ffc22e}.top p{font-size:30px;margin-inline-start:auto}
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:40px;margin-top:28px}.three b{font-family:B;font-size:38px;color:#ffc22e}.three i{display:block;height:50px;border-bottom:3px dotted #7fa3d8}
footer{display:flex;justify-content:space-between;align-items:center;margin-top:34px;font-size:30px}footer span:last-child{font-family:B;font-weight:600}
</style><header><img src="data:image/jpeg;base64,${b64(banner)}" alt="${S.title}"></header>
<ol>${S.questions.map(q=>`<li>${pill(q.word,q.colour)}<p class="q">${q.ask}</p><div class="line"></div></li>`).join('')}</ol>
<section><div class="top">${pill(S.year.word,'blue')}<h2>${S.year.title}</h2><p>${S.year.how}</p></div><div class="three">${S.year.three.map(t=>`<div><b>${t}</b><i></i></div>`).join('')}</div>
<footer><span>${S.close}</span><span dir="ltr">Dr. Hazem Emad El Dein</span></footer></section></html>`;
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:794,height:1123},deviceScaleFactor:2});await p.setContent(html);await p.evaluate(()=>document.fonts.ready);
 const over=await p.evaluate(()=>[...document.querySelectorAll('.q,.top h2,.top p,.pill,footer span')].filter(e=>e.scrollWidth>e.clientWidth+1||e.getClientRects().length>1).map(e=>e.textContent).concat(document.body.scrollHeight>document.body.clientHeight+1?['page overflows']:[]));if(over.length)console.log('OVERFLOW',over);
 await p.pdf({path:out,width:'210mm',height:'297mm',printBackground:true,preferCSSPageSize:true});if(png)await p.screenshot({path:png});await b.close()})();
