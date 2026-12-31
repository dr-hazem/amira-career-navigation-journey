// node carousel/build.js <dir with fNNNN.jpg and ask/f0500.jpg> <out.pdf> [pngDir]
// Lays the copy over the 3D stills and prints one 4:5 page per slide.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const [dir,out,png]=process.argv.slice(2),P=JSON.parse(fs.readFileSync(path.join(__dirname,'pages.json'))),b64=f=>fs.readFileSync(f).toString('base64');
const img=p=>`data:image/jpeg;base64,${b64(path.join(dir,p.ask?'ask':'',`f${String(p.f).padStart(4,'0')}.jpg`))}`;
const html=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>X-Ray | تايه في شغلك؟</title><style>
@font-face{font-family:B;src:url(data:font/ttf;base64,${b64(path.join(__dirname,'../fonts/BalooBhaijaan2.ttf'))});font-weight:400 800}
@page{size:12in 15in;margin:0}*{box-sizing:border-box;margin:0}body{font-family:B}
section{zoom:calc(1152/1080);position:relative;width:1080px;height:1350px;overflow:hidden;break-after:page}section:last-child{break-after:auto}
section>img{position:absolute;inset:0;width:100%;height:100%}
.navy{color:#0c2a63}.white{color:#fff}
.body{position:absolute;left:50%;translate:-50% 0;top:298px;width:max-content;max-width:960px;padding:18px 44px 14px;text-align:center;font-size:44px;line-height:1.36;font-weight:600;color:#0c2a63;background:#fff;border-radius:44px;box-shadow:0 9px 0 rgba(12,42,99,.2)}
.en{font-size:42px}
footer{position:absolute;inset-inline:56px;bottom:26px;display:flex;justify-content:space-between;font-size:32px;font-weight:600;line-height:1.2}
.rows{position:absolute;inset-inline:60px;top:306px;display:grid;gap:22px}
.row{display:grid;grid-template-columns:270px 1fr;align-items:center;gap:32px;min-height:158px;padding:20px 24px;background:#fff;border-radius:44px;box-shadow:0 9px 0 rgba(12,42,99,.2)}
.row b{display:grid;place-items:center;height:96px;border-radius:48px;font-size:48px;font-weight:700;padding-top:4px}
.row p{text-wrap:balance;font-size:42px;line-height:1.3;font-weight:600}
.w{background:#0c2a63;color:#fff}.c{background:#ff6b5e}.m{background:#5fd9b4}.b{background:#8fd6f8}.o{background:#f7a800}
</style>${P.map((p,i)=>`<section class="${p.ink}"><img src="${img(p)}" alt="">${p.body?`<p class="body">${p.body}</p>`:''}${p.rows?`<div class="rows">${p.rows.map(([a,c,q])=>`<div class="row"><b class="${c}">${a}</b><p>${q}</p></div>`).join('')}</div>`:''}<footer>${p.cta?'<span></span>':'<span dir="ltr">Dr. Hazem Emad El Dein</span>'}<span dir="ltr">${i+1} / ${P.length}</span></footer></section>`).join('')}</html>`;
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1152,height:1440},deviceScaleFactor:2});await p.setContent(html);await p.evaluate(()=>document.fonts.ready);
 await p.pdf({path:out,width:'12in',height:'15in',printBackground:true,preferCSSPageSize:true});
 if(png){fs.mkdirSync(png,{recursive:true});const s=await p.$$('section');for(let i=0;i<s.length;i++)await s[i].screenshot({path:path.join(png,`slide-${i+1}.png`)})}
 await b.close()})();
