// node carousel/build.js <dir with fNNNN.jpg> <out.pdf> [pngDir]
// Lays the copy over the 3D stills and prints one 4:5 page per slide.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const [dir,out,png]=process.argv.slice(2),P=JSON.parse(fs.readFileSync(path.join(__dirname,'pages.json'))),b64=f=>fs.readFileSync(f).toString('base64');
const img=p=>`data:image/jpeg;base64,${b64(path.join(dir,`f${String(p.f).padStart(4,'0')}.jpg`))}`;
const html=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>X-Ray | تايه في شغلك؟</title><style>
@font-face{font-family:B;src:url(data:font/ttf;base64,${b64(path.join(__dirname,'../fonts/BalooBhaijaan2.ttf'))});font-weight:400 800}
@font-face{font-family:P;src:url(data:font/ttf;base64,${b64(path.join(__dirname,'../fonts',process.env.SUBFONT||'IBMPlexSansArabic-Bold.ttf'))});font-weight:700}
@page{size:12in 15in;margin:0}*{box-sizing:border-box;margin:0}body{font-family:B}
section{zoom:calc(1152/1080);position:relative;width:1080px;height:1350px;overflow:hidden;break-after:page}section:last-child{break-after:auto}
section>img{position:absolute;inset:0;width:100%;height:100%}
.navy{color:#0c2a63}.white{color:#fff}
.sub{position:absolute;inset-inline:40px;top:358px;text-align:center;color:#fff;font-family:P;font-weight:700;font-size:70px;line-height:1.28;text-shadow:0 3px 14px rgba(8,28,74,.55)}
.sub span{display:block;margin-top:16px;font-size:56px}
footer{position:absolute;inset-inline:56px;bottom:26px;display:flex;justify-content:space-between;font-size:32px;font-weight:600;line-height:1.2}
</style>${P.map((p,i)=>`<section class="${p.ink}"><img src="${img(p)}" alt="">${p.sub?`<p class="sub">${p.sub[0]}<span dir="ltr">${p.sub[1]}</span></p>`:''}<footer>${p.cta?'<span></span>':'<span dir="ltr">Dr. Hazem Emad El Dein</span>'}<span dir="ltr">${i+1} / ${P.length}</span></footer></section>`).join('')}</html>`;
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1152,height:1440},deviceScaleFactor:2});await p.setContent(html);await p.evaluate(()=>document.fonts.ready);
 await p.pdf({path:out,width:'12in',height:'15in',printBackground:true,preferCSSPageSize:true});
 if(png){fs.mkdirSync(png,{recursive:true});const s=await p.$$('section');for(let i=0;i<s.length;i++)await s[i].screenshot({path:path.join(png,`slide-${i+1}.png`)})}
 await b.close()})();
