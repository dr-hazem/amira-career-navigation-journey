// node render.js stills <outdir> <width> <samples> f1,f2,...   |   node render.js range <outdir> <width> <start> <end> <step>
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [mode,out,w,...a]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
// PAGE=1 renders 4:5 stills for the carousel; with SHEET=1 too, the wide banner of the questions file
// scene cuts get more sub-frames for smooth motion blur
const CUTS=process.env.LOOK=='bright'?[2.5,5,7.5,12.5,17.5,20,22.5,25]:process.env.LOOK=='xray'?[2.5,5,10,12.5,15,17.5]:process.env.LOOK=='short'?[2.5,5,11.25,13.75,16.25,18.75]:[2.5,5,7.5,10,12.5];
const AR=process.env.SHEET?.46:process.env.PAGE?1.25:16/9;
const T={'.js':'text/javascript','.html':'text/html','.json':'application/json'};
const srv=http.createServer((q,r)=>{const p=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r)}).listen(0,async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:+w,height:Math.round(w*AR)}});
 p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|favicon|404/.test(m.text())&&console.log('['+m.type()+']',m.text().slice(0,600)));p.on('pageerror',e=>{console.log('PAGEERR',e.stack);process.exit(1)});
 await p.goto(`http://localhost:${srv.address().port}/index.html?w=${w}&look=${process.env.LOOK||''}${process.env.PAGE?'&carousel=1&ar='+AR:''}${process.env.SHEET?'&sheet=1':''}`);await p.waitForFunction('window.ready',null,{timeout:120000});
 let list;if(mode=='stills'){const N=+a[0];list=a[1].split(',').map(f=>[+f,N])}else{list=[];
  for(let f=+a[0];f<+a[1];f+=+a[2]){const t=f/30,c=CUTS.reduce((p,q)=>Math.abs(q-t)<Math.abs(p-t)?q:p),d=t-c,on=true;list.push([f,a[3]?+a[3]:on&&d>-.17&&d<.2?32:on&&d>-.27&&d<.4?16:8])}}
 const t0=Date.now();for(const[f,N]of list){const n=path.join(out,`f${String(f).padStart(4,'0')}.jpg`);if(mode!='stills'&&fs.existsSync(n))continue;const s=Date.now(),u=await p.evaluate(([f,N,o])=>window.renderFrame(f,N,o),[f,N,process.env.PAGE?{shutter:0,ap:.05}:{}]);fs.writeFileSync(n+'.tmp',Buffer.from(u.split(',')[1],'base64'));fs.renameSync(n+'.tmp',n);if(mode=='stills')console.log(f,N,'samples',Date.now()-s,'ms')}
 console.log('done',list.length,((Date.now()-t0)/1000).toFixed(1)+'s');await b.close();srv.close()});
