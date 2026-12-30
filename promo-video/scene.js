import * as THREE from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), C=h=>new THREE.Color(h);
const NAVY='#0b2556', ORANGE='#ff6400', CREAM='#fff1de';
export const FPS=30, BAR=2.5, FRAMES=450;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const prog=(t,a,d)=>clamp((t-a)/d), smooth=x=>x*x*(3-2*x);
const inOut=x=>x<.5?16*x**5:1-((-2*x+2)**5)/2, outCubic=x=>1-(1-x)**3;
const back=(x,s=1.9)=>x<=0?0:x>=1?1:1+(s+1)*(x-1)**3+s*(x-1)**2;
const spring=(t,f=3,d=6)=>t<=0?0:1-Math.exp(-d*t)*Math.cos(2*Math.PI*f*t);
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---------- renderer ---------- */
const Q=new URLSearchParams(location.search), W=+(Q.get('w')||1080), H=Math.round(W*16/9);
const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setSize(W,H); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.toneMapping=THREE.NoToneMapping; document.body.append(renderer.domElement);
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(38,W/H,.5,160);

/* studio environment: soft boxes give the glossy highlights */
{ const e=new THREE.Scene(); e.background=C('#8f8a86');
  const box=(w,h,p,c,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:C(c).multiplyScalar(i),side:2}));m.position.set(...p);m.lookAt(0,0,0);e.add(m)};
  box(9,5,[0,10,3],'#fff6ea',4.6); box(3,9,[-10,3,5],'#fff',5); box(2,8,[10,4,3],'#ffd9b0',4.5); box(9,2,[1,6.5,10],'#fff',4.2); box(1,7,[7.5,1,8.5],'#fff',4); box(16,5,[0,-9,0],'#cfd3e0',.5); box(12,4,[0,3,-11],'#9db4e8',1.6);
  const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(e,.03).texture; }

/* ---------- moods, one per scene ---------- */
const moods=[
 {top:'#9fb2d3',hor:'#f3e3d0',floor:'#ecd9c3',hill:'#e9d3ba',route:'#ffffff',env:.74,key:2.5,keyC:'#fff0dc'},
 {top:'#ffb873',hor:'#ffe4c4',floor:'#ffd6a8',hill:'#ffcb93',route:'#ffffff',env:.74,key:2.5,keyC:'#fff1df'},
 {top:'#040a1c',hor:'#17305f',floor:'#10244f',hill:'#15305f',route:'#5f7fc0',env:.5,key:3.0,keyC:'#ffdcb0'},
 {top:'#86a9e6',hor:'#fff0df',floor:'#f4e4d2',hill:'#c3cee6',route:'#ff9f43',env:.7,key:2.4,keyC:'#ffeed8'},
 {top:'#ff7a12',hor:'#ffb869',floor:'#ff9838',hill:'#ff8a22',route:'#fff1de',env:.72,key:2.5,keyC:'#fff0dd'},
 {top:'#f4d9b8',hor:'#fff6ea',floor:'#f8eada',hill:'#f6dfc4',route:'#ff9f43',env:.78,key:2.5,keyC:'#fff3e4'}];
moods.forEach(m=>{for(const k in m)if(typeof m[k]=='string')m[k]=C(m[k])});
const O=[0,1,2,3,4,5].map(i=>V(-i*30,0,(i%2)*-7));       // stations run right-to-left

const sky=new THREE.Mesh(new THREE.SphereGeometry(110,32,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{a:{value:C('#fff')},b:{value:C('#fff')}},
 vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 d;uniform vec3 a,b;void main(){float h=smoothstep(.0,.42,normalize(d).y);gl_FragColor=vec4(mix(b,a,h),1.);}'})); scene.add(sky);
scene.fog=new THREE.Fog(0xffffff,24,62);
const key=new THREE.DirectionalLight(0xffffff,2.5); key.castShadow=true; key.shadow.mapSize.set(2048,2048); key.shadow.bias=-.0008; key.shadow.normalBias=.05; key.shadow.radius=2;
Object.assign(key.shadow.camera,{left:-17,right:17,top:17,bottom:-15,near:1,far:75}); scene.add(key,key.target);
const rim=new THREE.DirectionalLight('#bcd0ff',.9); scene.add(rim,rim.target);

/* ---------- materials ---------- */
const gloss=(c,o={})=>new THREE.MeshPhysicalMaterial({color:C(c),roughness:.3,clearcoat:1,clearcoatRoughness:.07,...o});
const matte=(c,o={})=>new THREE.MeshStandardMaterial({color:C(c),roughness:.62,...o});
const M={navy:gloss(NAVY),orange:gloss(ORANGE),cream:gloss('#fff6ea'),white:gloss('#fffaf3',{emissive:C('#ffe9cf'),emissiveIntensity:.1}),amber:gloss('#ff9f43'),dial:gloss('#12306d',{roughness:.45})};
const floorM=matte('#fff',{roughness:.7}), hillM=matte('#fff',{roughness:.75}), routeM=matte('#fff',{roughness:.5});
const mesh=(g,m,p,parent,o={})=>{const x=new THREE.Mesh(g,m);if(p)x.position.set(...p);x.castShadow=o.cast!==false;x.receiveShadow=true;parent&&parent.add(x);return x};
const rbox=(w,h,d,r=.12)=>new RoundedBoxGeometry(w,h,d,5,r);
const disc=(R,h,b=.06)=>{const p=[new THREE.Vector2(0,-h/2),new THREE.Vector2(R-b,-h/2)];for(let i=0;i<=8;i++){const a=-Math.PI/2+i*Math.PI/16;p.push(new THREE.Vector2(R-b+b*Math.cos(a),-h/2+b+b*Math.sin(a)))}for(let i=0;i<=8;i++){const a=i*Math.PI/16;p.push(new THREE.Vector2(R-b+b*Math.cos(a),h/2-b+b*Math.sin(a)))}p.push(new THREE.Vector2(0,h/2));const g=new THREE.LatheGeometry(p,96);g.rotateX(Math.PI/2);return g};

const floor=mesh(new THREE.PlaneGeometry(420,260),floorM,[-75,0,-20],scene,{cast:false}); floor.rotation.x=-Math.PI/2;
/* contact shadow blob */
const blobT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.5,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const blob=(w,d,p,parent,o=.6)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:blobT,color:0x1a0d05,transparent:true,opacity:o,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(...p);parent.add(m);return m};

/* map-contour hills behind every station */
{const r=rng(11); const hill=(x,z,R,n,h)=>{const a=r()*6,b=r()*6;for(let k=0;k<n;k++){const s=new THREE.Shape(),q=R*(1-k/(n+.6));for(let i=0;i<=150;i++){const t=i/150*Math.PI*2,rr=q*(1+.16*Math.sin(2*t+a+k*.12)+.09*Math.sin(3*t+b-k*.2));i?s.lineTo(rr*Math.cos(t),rr*Math.sin(t)):s.moveTo(rr,rr*0+0)&&0;if(!i)s.moveTo(rr*Math.cos(0),0)}
  const g=new THREE.ExtrudeGeometry(s,{depth:h*.62,bevelThickness:h*.19,bevelSize:h*.19,bevelSegments:4,curveSegments:1});g.rotateX(-Math.PI/2);mesh(toCreasedNormals(g,.9),hillM,[x,k*h+h*.19-.02,z],scene)}};
 O.forEach((o,i)=>{const f=i%2?-1:1;hill(o.x+f*7.5,o.z-15,8,6,.95);hill(o.x-f*8.5,o.z-20,9.5,5,.8);hill(o.x-f*6.4,o.z-5.5,2.9,3,.36);hill(o.x+15,o.z-11,6,4,.7)});}

/* dashed route on the ground */
const routeC=new THREE.CatmullRomCurve3([V(24,0,6),...O.flatMap((o,i)=>[V(o.x+8,0,o.z+(i%2?1:4)),V(o.x,0,o.z+3.6),V(o.x-8,0,o.z+(i%2?5:0))]),V(-190,0,0)]);
{const n=190,g=new THREE.CapsuleGeometry(.13,.55,6,14);g.rotateZ(Math.PI/2);const I=new THREE.InstancedMesh(g,routeM,n),o=new THREE.Object3D();for(let i=0;i<n;i++){const u=(i+.5)/n;o.position.copy(routeC.getPointAt(u));const t=routeC.getTangentAt(u);o.rotation.y=Math.atan2(-t.z,t.x);o.scale.set(1,.45,1);o.updateMatrix();I.setMatrixAt(i,o.matrix)}I.receiveShadow=true;I.castShadow=true;I.frustumCulled=false;scene.add(I)}

/* ---------- text ---------- */
const TX=await(await fetch('text.json')).json();
const dec=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
for(const k in TX)for(const w of TX[k].words){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(dec(w.pos,Float32Array),3));g.setAttribute('normal',new THREE.BufferAttribute(dec(w.nor,Float32Array),3));g.setIndex(new THREE.BufferAttribute(dec(w.idx,Uint32Array),1));w.geo=g}
const st=O.map(o=>{const g=new THREE.Group();g.position.copy(o);scene.add(g);return g});
const lines=[];
function line(id,i,m,y,{w=5.3,max=2,z=0,x=0,ry=0,at=.12,parent}={}){const d=TX[id],s=Math.min(w/d.width,max),g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;(parent||st[i]).add(g);
 const ws=d.words.map(q=>{const m_=mesh(q.geo,m,[q.x*s,0,0],g,{cast:false});m_.scale.setScalar(s);return m_});lines.push({i,g,ws,s,at,y,big:!parent});return g}
const label=(id,m,parent,s,p,flat=.5)=>{const g=new THREE.Group();for(const q of TX[id].words){const x=mesh(q.geo,m,[q.x*s,0,0],g);x.scale.set(s,s,s*flat)}g.position.set(...p);parent.add(g);return g};
line('s1a',0,M.navy,8.05,{at:-.6,max:1.6,ry:.12});line('s1b',0,M.orange,5.95,{w:5.1,at:-.45,ry:.12});
line('s2a',1,M.navy,7.8,{w:5.1,ry:-.1});line('s2b',1,M.orange,6.15,{w:5.4,ry:-.1,at:.3});
line('s3a',2,M.white,8.2,{max:1.6,ry:.1});line('s3b',2,M.orange,6.1,{max:1.75,ry:.1,at:.3});
line('s4a',3,M.navy,8.3,{max:1.6,ry:-.12});line('s4b',3,M.orange,6.45,{max:1.7,ry:-.12,at:.3});
line('s5a',4,M.navy,8.15,{max:1.6,ry:.1});line('s5b',4,M.white,6.2,{max:1.8,ry:.1,at:.3});
line('s6a',5,M.navy,8.35,{w:5.3,at:.15});line('s6b',5,M.orange,6.75,{max:1.75,at:.3});

/* ---------- 1 signpost ---------- */
const boards=[];
{const g=st[0];mesh(new THREE.CapsuleGeometry(.16,4.3,8,24),M.cream,[0,2.2,0],g);mesh(new THREE.SphereGeometry(.3,32,20),M.orange,[0,4.62,0],g);mesh(disc(1.05,.3,.12).rotateX(-Math.PI/2),M.navy,[0,.15,0],g);blob(5,3.4,[0,.02,0],g);
 const L=2.75,h=.4,s=new THREE.Shape();s.moveTo(-L/2,-h);s.lineTo(L/2-.42,-h);s.lineTo(L/2+.12,0);s.lineTo(L/2-.42,h);s.lineTo(-L/2,h);s.closePath();
 const bg=new THREE.ExtrudeGeometry(s,{depth:.12,bevelThickness:.09,bevelSize:.09,bevelSegments:6});bg.translate(0,0,-.06);
 [['b1',M.orange,M.cream,3.98,1,.3],['b2',M.navy,M.cream,3.06,-1,-.34],['b3',M.cream,M.navy,2.14,1,-.22],['b4',M.amber,M.navy,1.22,-1,.4]].forEach(([id,m,tm,y,dir,yaw],k)=>{const p=new THREE.Group();p.position.y=y;g.add(p);const b=mesh(bg,m,[dir*.42,0,.26],p);if(dir<0)b.rotation.z=Math.PI;label(id,tm,p,id=='b2'?.62:.68,[dir*.36,-.02,.44],.42);boards.push({p,yaw,k,dir})})}

/* ---------- 2 maze ---------- */
const mz={n:6,c:.72};
{const {n,c}=mz,r=rng(5),vis=Array(n*n).fill(0),open=new Set,par={},id=(x,y)=>y*n+x;const go=(x,y)=>{vis[id(x,y)]=1;const D=[[1,0],[-1,0],[0,1],[0,-1]].sort(()=>r()-.5);for(const[a,b]of D){const X=x+a,Y=y+b;if(X<0||Y<0||X>=n||Y>=n||vis[id(X,Y)])continue;open.add([id(x,y),id(X,Y)].sort((p,q)=>p-q)+'');par[id(X,Y)]=id(x,y);go(X,Y)}};go(0,0);
 const g=mz.g=new THREE.Group();g.position.set(0,2.35,.3);g.rotation.set(.82,0,0);st[1].add(g);blob(8,5,[0,.02,.2],st[1]);
 const S=n*c;mesh(rbox(S+.55,.5,S+.55,.2),M.cream,[0,-.3,0],g);
 const w=[],at=(x,y)=>[(x-n/2)*c,(y-n/2)*c];
 for(let y=0;y<=n;y++)for(let x=0;x<n;x++){const e=y==0||y==n;if(e?!(y==n&&x==n-1):!open.has([id(x,y-1),id(x,y)]+''))w.push([at(x+.5,y),0])}
 for(let x=0;x<=n;x++)for(let y=0;y<n;y++){const e=x==0||x==n;if(e||!open.has([id(x-1,y),id(x,y)]+''))w.push([at(x,y+.5),1])}
 mz.w=w;mz.I=new THREE.InstancedMesh(rbox(c+.2,.62,.2,.09),M.navy,w.length);mz.I.castShadow=mz.I.receiveShadow=true;mz.I.frustumCulled=false;g.add(mz.I);
 // route: from the mouth towards the farthest cell, with one wrong turn
 const chain=k=>{const a=[k];while(par[a.at(-1)]!==undefined)a.push(par[a.at(-1)]);return a};const A=chain(id(n-1,n-1));let P=A.slice(0,Math.min(A.length,9));
 const pts=P.map(k=>{const[a,b]=at(k%n+.5,(k/n|0)+.5);return V(a,.32,b)});pts.unshift(V(pts[0].x,.32,pts[0].z+1.3));mz.path=pts;}
const mazePos=u=>{const p=mz.path,s=clamp(u)*(p.length-1);let a=V();for(let j=-3;j<=3;j++){const q=clamp(s+j*.09,0,p.length-1),i=Math.min(p.length-2,q|0);a.add(p[i].clone().lerp(p[i+1],q-i))}return a.multiplyScalar(1/7)};

/* ---------- 3 compass ---------- */
const cp=new THREE.Group();
{st[2].add(cp);cp.position.set(0,2.45,0);cp.rotation.x=-.3;blob(7,4,[0,.02,.3],st[2],.9);
 mesh(disc(2.15,.5,.15),M.dial,[0,0,-.1],cp);mesh(new THREE.TorusGeometry(2.2,.25,28,120),M.orange,[0,0,.05],cp);mesh(new THREE.TorusGeometry(1.36,.03,10,90),M.cream,[0,0,.16],cp);
 mesh(new THREE.TorusGeometry(.34,.1,16,48),M.orange,[0,2.72,0],cp);mesh(rbox(.42,.34,.34,.1),M.orange,[0,2.42,0],cp);
 for(let i=0;i<24;i++)if(i%6){const a=i/24*Math.PI*2,m=mesh(new THREE.CapsuleGeometry(i%3?.03:.05,i%3?.12:.22,4,10),M.cream,[Math.sin(a)*1.72,Math.cos(a)*1.72,.17],cp);m.rotation.z=-a}
 label('cn',M.orange,cp,.62,[0,1.6,.2]);label('cs',M.cream,cp,.55,[0,-1.66,.2]);label('ce',M.cream,cp,.55,[1.66,-.04,.2]);label('cw',M.cream,cp,.55,[-1.66,-.04,.2]);
 mesh(disc(1.5,.42,.16).rotateX(-Math.PI/2),M.navy,[0,.2,-.1],st[2]);}
const coneM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:2,uniforms:{k:{value:0}},vertexShader:'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec2 u;varying vec3 n,v;uniform float k;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(vec3(1.,.72,.42)*e*pow(u.y,1.3)*k,1.);}'});
{const m=new THREE.Mesh(new THREE.CylinderGeometry(.5,4.4,15,64,1,true),coneM);m.position.set(2.6,7,-2.2);m.rotation.z=-.3;st[2].add(m)}

/* ---------- 4 stairs, climbing right-to-left ---------- */
const steps=[];
{const cs=['#0b2556','#1d3f86','#ffb066','#ff8a26','#ff6a00'];for(let i=0;i<5;i++){const h=.62*(i+1),m=mesh(rbox(1.09,h,2.3,.13),gloss(cs[i]),[2.24-i*1.12,h/2,0],st[3]);steps.push({m,h,x:2.24-i*1.12})}blob(8,4.4,[0,.02,0],st[3])}
const hopT=[.625,.9375,1.25,1.5625,1.875];   // eighth notes

/* ---------- 5 target ---------- */
const tg=new THREE.Group();
{st[4].add(tg);tg.position.set(0,.1,0);const f=new THREE.Group();f.position.set(0,2.5,0);f.rotation.x=-.12;tg.add(f);tg.f=f;[[2.15,M.navy],[1.7,M.cream],[1.25,M.navy],[.8,M.cream],[.38,M.orange]].forEach(([r,m],i)=>mesh(disc(r,.36,.1),m,[0,0,i*.1],f));
 [-1,1].forEach(s=>{const l=mesh(new THREE.CapsuleGeometry(.14,3.2,8,20),M.cream,[s*1.25,1.35,-.55],tg);l.rotation.z=s*.34;l.rotation.x=.12});blob(7,4,[0,-.08,0],tg)}
const HIT=.625,LAND=.625, conf=[];
{const r=rng(3),g=new THREE.CapsuleGeometry(.07,.2,4,10),ms=[M.navy,M.cream,M.amber];for(let i=0;i<46;i++){const m=mesh(g,ms[i%3],null,st[4]);const a=r()*6.28,b=.25+r()*1.1;conf.push({m,v:V(Math.cos(a)*b*5.2,Math.sin(a)*b*4.6+2.6,2.2+r()*4.2),r:V(r()*9,r()*9,r()*9)})}}
const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.05,12,90),new THREE.MeshBasicMaterial({color:C('#fff1de'),transparent:true}));tg.f.add(ring);

/* ---------- 6 briefcase ---------- */
const bc=new THREE.Group();let cross,ctaG;
{st[5].add(bc);mesh(rbox(4,2.75,1.45,.34),M.orange,[0,1.4,0],bc);mesh(rbox(4.06,.13,1.51,.06),M.navy,[0,2.05,0],bc);
 const hs=new THREE.CatmullRomCurve3([V(-.75,2.7,0),V(-.72,3.15,0),V(-.5,3.32,0),V(0,3.34,0),V(.5,3.32,0),V(.72,3.15,0),V(.75,2.7,0)]);mesh(new THREE.TubeGeometry(hs,60,.13,18),M.navy,null,bc);
 [-1.35,1.35].forEach(x=>mesh(rbox(.36,.5,.2,.08),M.cream,[x,2.05,.74],bc));
 cross=new THREE.Group();cross.position.set(0,1.32,.76);bc.add(cross);mesh(disc(.92,.2,.08),M.navy,[0,0,0],cross);mesh(rbox(1.12,.38,.22,.1),M.white,[0,0,.12],cross);mesh(rbox(.38,1.12,.22,.1),M.white,[0,0,.12],cross);
 bc.blob=blob(8,4.6,[0,.02,.1],st[5]);
 ctaG=new THREE.Group();ctaG.position.set(0,5.05,.4);st[5].add(ctaG);{const s=new THREE.Shape(),R=.56,X=1.62;s.absarc(X,0,R,-Math.PI/2,Math.PI/2);s.absarc(-X,0,R,Math.PI/2,Math.PI*1.5);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.2,bevelThickness:.14,bevelSize:.14,bevelSegments:10,curveSegments:40});g.translate(0,0,-.1);mesh(toCreasedNormals(g,.6),M.navy,null,ctaG)};label('s6c',M.white,ctaG,.8,[0,-.08,.24],.5)}

/* ---------- navigation arrow + trail ---------- */
const arrow=new THREE.Group();scene.add(arrow);
{const s=new THREE.Shape();s.moveTo(0,.62);s.lineTo(.44,-.44);s.lineTo(0,-.24);s.lineTo(-.44,-.44);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.1,bevelThickness:.1,bevelSize:.1,bevelSegments:8});g.translate(0,0,-.05);mesh(g,gloss('#ff6a00',{emissive:C('#ff5a00'),emissiveIntensity:.1}),null,arrow)}
const TN=44,TR=8,trailG=new THREE.BufferGeometry();trailG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TN*TR*3),3));trailG.setAttribute('al',new THREE.BufferAttribute(new Float32Array(TN*TR),1));
{const ix=[];for(let i=0;i<TN-1;i++)for(let j=0;j<TR;j++){const a=i*TR+j,b=i*TR+(j+1)%TR;ix.push(a,b,a+TR,b,b+TR,a+TR)}trailG.setIndex(ix)}
const trailM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:C('#ff7a1a')},o:{value:1}},vertexShader:'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float a;uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c*1.15,a*o);}'});
const trail=new THREE.Mesh(trailG,trailM);trail.frustumCulled=false;scene.add(trail);

const needle=t=>{const k=Math.max(0,t-.25);return 8.5*Math.exp(-3.3*k)*Math.cos(5.6*k)*(1-smooth(prog(t,1.15,.35)))};
const loc=(o,p)=>{o.updateWorldMatrix(true,false);return p.applyMatrix4(o.matrixWorld)};
function aPose(i,t){ // t local to scene -> {p, f?, n?, s}
 const o=O[i];
 if(i==0){const a=1.1-t*3;return{p:V(2.25*Math.cos(a),2.9+.75*Math.sin(t*2.3+.6),1.0+2.0*Math.sin(a)).add(o),s:1}}
 if(i==1){const u=prog(t,.25,2.1);const p=mazePos(u),q=mazePos(u+.012),q0=mazePos(u-.012);mz.g.updateWorldMatrix(true,false);const f=q.sub(q0);if(f.lengthSq()<1e-9)f.set(0,0,-1);return{p:loc(mz.g,p.clone().setY(.5)),f:f.transformDirection(mz.g.matrixWorld),n:V(0,1,0).transformDirection(mz.g.matrixWorld),s:.72}}
 if(i==2){const a=needle(t);cp.updateWorldMatrix(true,false);return{p:loc(cp,V(0,0,.42)),f:V(Math.sin(a),Math.cos(a),0).transformDirection(cp.matrixWorld),n:V(0,0,1).transformDirection(cp.matrixWorld),s:1.42}}
 if(i==3){let k=0;while(k<4&&t>=hopT[k+1])k++;const s=steps[k],b=.72;let x,y;if(t<hopT[0]){const u=prog(t,.1,hopT[0]-.1);x=mix(2.7,s.x,u);y=mix(4.5,s.h+b,u*u)}
  else if(k<4){const n=steps[k+1],u=(t-hopT[k])/(hopT[k+1]-hopT[k]);x=mix(s.x,n.x,u);y=mix(s.h,n.h,u)+b+.9*4*u*(1-u)}else{const u=t-hopT[4];x=s.x;y=s.h+b+.35*Math.abs(Math.sin(u*7))*Math.exp(-3*u)}
  return{p:V(x,y,.3).add(o),f:V(-.42,1,.05).normalize(),n:V(.12,.05,1).normalize(),s:1.05}}
 if(i==4){tg.updateWorldMatrix(true,true);const F=V(-.68,-.62,-.55).normalize(),c=loc(tg.f,V(0,0,.5).addScaledVector(F,-.98)),u=prog(t,.12,HIT-.12),from=V(5.2,7.4,9).add(o),e=u*u*u;const p=from.lerp(c,e);p.y+=.5*Math.sin(Math.PI*e);const f=F.transformDirection(tg.f.matrixWorld);return{p,f,n:V(0,.12,1).normalize(),s:1.4}}
 const k=outCubic(prog(t,0,1.5)),a=mix(2.6,-1.0,k)-Math.PI*.5*(1-k),R=mix(4.2,2.55,k);return{p:V(R*Math.cos(a)*1.0+.1,mix(5.2,3.75,k)+.12*Math.sin(t*2.6),mix(3.2,.6,k)+1.2*Math.sin(k*Math.PI)).add(o),f:t>1.0?undefined:undefined,end:smooth(prog(t,.95,.5)),s:1}}
const seg=(t,pre,dur)=>{const b=Math.round(t/BAR);if(b>0&&b<6){const u=(t-(b*BAR-pre))/dur;if(u>=0&&u<=1)return{a:b-1,b,u}}const i=clamp(Math.floor((t+(t>Math.round(t/BAR)*BAR?0:0))/BAR),0,5);const near=b>0&&b<6&&Math.abs(t-b*BAR)<pre+dur;return{a:near?(t<b*BAR?b-1:b):i,b:near?(t<b*BAR?b-1:b):i,u:1}};
function aPos(t){const s=seg(t,.3,.52),B=aPose(s.b,t-s.b*BAR);if(s.u>=1||s.a==s.b)return B.p;const A=aPose(s.a,t-s.a*BAR),w=inOut(s.u),h=Math.sin(Math.PI*w);return A.p.lerp(B.p,w).add(V(0,1.5*h,3.2*h))}
const qOf=(f,n)=>{const y=f.clone().normalize(),x=y.clone().cross(n).normalize(),z=x.clone().cross(y).normalize();return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
function setArrow(t){const p=aPos(t),d=aPos(t+.02).sub(aPos(t-.02));if(d.lengthSq()<1e-8)d.set(0,1,0);const toCam=cam.position.clone().sub(p).normalize();const vq=qOf(d,toCam.lerp(V(0,1,0),.25));
 const s=seg(t,.3,.52),B=aPose(s.b,t-s.b*BAR);let q=B.f?qOf(B.f,B.n):vq,sc=B.s;if(B.end)q=vq.clone().slerp(qOf(V(.62,1,0),V(0,.1,1)),B.end);
 if(s.u<1&&s.a!=s.b){const A=aPose(s.a,t-s.a*BAR),w=smooth(s.u),qa=A.f?qOf(A.f,A.n):vq;q=qa.clone().slerp(vq,smooth(clamp(w*2.4))).slerp(q,smooth(clamp(w*2.4-1.4)));sc=mix(A.s,B.s,w)}
 arrow.position.copy(p);arrow.quaternion.copy(q);arrow.scale.setScalar(sc);
 // squash on every stair landing
 if(s.b==3&&s.u>=1){const lt=t-3*BAR;let k=0;hopT.forEach(h=>{if(lt>=h)k=lt-h});const sq=lt>hopT[0]?.28*Math.exp(-16*k)*Math.cos(k*24):0;arrow.scale.set(sc*(1+sq*.6),sc*(1-sq),sc)}
 // trail: positions over the last .55 s
 const P=trailG.attributes.position,A=trailG.attributes.al,pts=[];for(let i=0;i<TN;i++)pts.push(aPos(t-.05-i/TN*.55));let len=0;for(let i=0;i<TN;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(TN-1,i+1)],tan=b.clone().sub(a);const L=tan.length();if(L<1e-6)tan.set(0,1,0);tan.normalize();const x=tan.clone().cross(Math.abs(tan.y)>.9?V(1,0,0):V(0,1,0)).normalize(),y=tan.clone().cross(x);const f=1-i/(TN-1),r=.085*f*Math.min(1,.4+i*.2);for(let j=0;j<TR;j++){const g=j/TR*6.2832,c=Math.cos(g)*r,s_=Math.sin(g)*r;P.setXYZ(i*TR+j,pts[i].x+x.x*c+y.x*s_,pts[i].y+x.y*c+y.y*s_,pts[i].z+x.z*c+y.z*s_);A.setX(i*TR+j,f*.9)}}
 P.needsUpdate=A.needsUpdate=true;trailM.uniforms.o.value=(s.b==2&&s.u>=1)?1-smooth(prog(t-5,.25,.25))*(1-smooth(prog(t-5,2.0,.2))):1;}

/* ---------- camera ---------- */
const shots=[ // from -> to over the bar: [x,y,z],[lookx,looky], roll
 [[1.4,4.7,17.2],[-.5,4.6,15.9],[0,4.3],.02,-.01],
 [[-1.6,6.6,17],[.7,6.2,16.1],[0,4.5],-.025,.015],
 [[1.8,3.4,16.9],[-.7,4.0,15.8],[0,4.4],.03,-.01],
 [[-2.4,5.6,17.1],[1.6,7.0,16],[0,4.5],-.03,.01],
 [[1.5,5.0,17.2],[-.7,4.5,15.9],[0,4.35],.02,-.015],
 [[-1.3,5.0,18.2],[.15,4.8,17.1],[0,4.55],-.02,0]];
function shot(i,t){const s=shots[i],u=t/BAR,k=u<0?u*1.0:u>1?1+(u-1)*1:mix(u,outCubic(u),.45),a=s[0],b=s[1];return{p:V(mix(a[0],b[0],k),mix(a[1],b[1],k),mix(a[2],b[2],k)).add(O[i]),l:V(s[2][0],s[2][1],0).add(O[i]),r:mix(s[3],s[4],k)}}
function camAt(t){const s=seg(t,.24,.56);let c=shot(s.b,t-s.b*BAR),w=1;if(s.u<1&&s.a!=s.b){const a=shot(s.a,t-s.a*BAR);w=inOut(s.u);const h=Math.sin(Math.PI*w);c={p:a.p.lerp(c.p,w).add(V(0,.8*h,3.5*h)),l:a.l.lerp(c.l,w).add(V(-3*h,0,0)),r:mix(a.r,c.r,w)+(s.b%2?1:-1)*.1*h}}
 const shake=(t0,a)=>{const k=t-t0;return k<0?0:a*Math.exp(-9*k)*Math.sin(k*70)};const y=shake(4*BAR+HIT,.16)+shake(5*BAR+LAND,.14);c.p.y+=y;c.l.y+=y*.8;return{...c,s,w}}

/* ---------- state for time t ---------- */
const tmp=new THREE.Object3D(),_c=C('#fff');
function setTime(t,jx,jy,lens,lj){
 const c=camAt(t),mA=moods[c.s.a],mB=moods[c.s.b],w=c.s.u<1&&c.s.a!=c.s.b?smooth(c.w):1,L=(k,o)=>o.copy(mA[k]).lerp(mB[k],w),n=k=>mix(mA[k],mB[k],w);
 L('top',sky.material.uniforms.a.value);L('hor',sky.material.uniforms.b.value);L('hor',scene.fog.color);L('floor',floorM.color);L('hill',hillM.color);L('route',routeM.color);scene.environmentIntensity=n('env');key.intensity=n('key');L('keyC',key.color);
 const dark=(c.s.b==2?w:0)+(c.s.a==2&&c.s.b!=2?1-w:0);coneM.uniforms.k.value=.5*dark;rim.intensity=mix(.6,1.6,dark);rim.color.set('#ffe9d6').lerp(_c.set('#9db8ff'),dark);
 sky.position.copy(c.p);
 const f=c.l.clone();key.target.position.copy(f);key.position.copy(f).add(V(9+lj[0]*1.6,19.5,18+lj[1]*1.6));rim.target.position.copy(f);rim.position.copy(f).add(V(-7,6,-10));
 st.forEach((g,i)=>g.visible=i==c.s.a||i==c.s.b);
 // camera, with thin-lens offset
 cam.position.copy(c.p);cam.up.set(0,1,0);cam.lookAt(c.l);cam.rotateZ(c.r);const D=c.p.distanceTo(c.l),q=cam.quaternion.clone();cam.position.add(V(lens[0],lens[1],0).applyQuaternion(q));
 cam.setViewOffset(W,H,jx+lens[0]*0,jy,W,H);cam.updateProjectionMatrix();const pm=cam.projectionMatrix.elements;pm[8]-=lens[0]/D*pm[0];pm[9]-=lens[1]/D*pm[5];cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
 // text pops
 for(const l of lines){if(!st[l.i].visible)continue;const lt=t-l.i*BAR;l.ws.forEach((m,k)=>{const u=prog(lt,l.at+k*.1,.42),e=back(u,2.1);m.scale.setScalar(Math.max(1e-4,l.s*e));m.position.y=(1-outCubic(u))*-1.5+.05*Math.sin(t*2.4+k+l.y);m.rotation.x=(1-outCubic(u))*-1.4;m.rotation.y=.05*Math.sin(t*1.7+l.y)})}
 // 1
 if(st[0].visible)boards.forEach(b=>{b.p.rotation.y=b.yaw+.3*Math.sin(t*(2.6+b.k*.5)+b.k*1.9)+(b.k%2?-1:1)*2.4*Math.exp(-4.5*(t+.34))});
 // 2
 if(st[1].visible){const lt=t-BAR;mz.g.rotation.z=.0;mz.g.rotation.y=mix(.24,-.06,smooth(prog(lt,0,2.5)));mz.w.forEach(([[x,z],r],k)=>{const u=back(prog(lt,.02+.028*Math.hypot(x+3,z-3)*1.6,.38),1.6);tmp.position.set(x,mix(-.35,.26,u),z);tmp.rotation.set(0,r*Math.PI/2,0);tmp.scale.set(1,Math.max(.02,u),1);tmp.updateMatrix();mz.I.setMatrixAt(k,tmp.matrix)});mz.I.instanceMatrix.needsUpdate=true}
 // 3
 if(st[2].visible){const lt=t-2*BAR;cp.scale.setScalar(Math.max(.01,.9*back(prog(lt,-.05,.45),1.5)));cp.rotation.y=.26*Math.cos(lt*1.5)*1;cp.rotation.z=.05*Math.sin(lt*9)*Math.exp(-2*Math.max(0,lt))}
 // 4
 if(st[3].visible){const lt=t-3*BAR;steps.forEach((s,k)=>{const u=back(prog(lt,hopT[k]-.36,.32),1.5),k2=lt-hopT[k],d=k2>0?-.13*Math.exp(-9*k2)*Math.cos(k2*20):0;s.m.scale.y=Math.max(.01,u);s.m.position.y=s.h/2*u+d})}
 // 5
 if(st[4].visible){const lt=t-4*BAR,k=lt-HIT;tg.scale.setScalar(Math.max(.01,back(prog(lt,-.05,.42),1.5)));tg.rotation.x=k>0?-.2*Math.exp(-4.5*k)*Math.sin(k*17):0;ring.visible=k>0&&k<.55;if(ring.visible){const e=outCubic(k/.55);ring.scale.setScalar(.4+3.1*e);ring.position.z=.75;ring.material.opacity=(1-e)}
  conf.forEach(c=>{c.m.visible=k>0;if(k>0){const q=1-Math.exp(-2.6*k);c.m.position.set(c.v.x*q/2.0,2.7+c.v.y*q/2.0-2.6*k*k,.8+c.v.z*q/2.4);c.m.rotation.set(c.r.x*k,c.r.y*k,c.r.z*k);c.m.scale.setScalar(clamp(k*14)*(1-smooth(prog(k,1.2,.7)))+1e-4)}})}
 // 6
 if(st[5].visible){const lt=t-5*BAR,L0=LAND,k=lt-L0;let y=0,sq=0;if(k<0){const u=clamp(-k/.42);y=9*u*u}else{const a=.36;y=k<a?1.05*4*(k/a)*(1-k/a)*.6:0;sq=.16*Math.exp(-9*k)*Math.cos(k*26)}bc.position.y=y;bc.position.z=k<0?-7*clamp(-k/.3):0;bc.scale.set(1+sq*.5,1-sq,1+sq*.5);bc.rotation.y=mix(-.75,-.2,outCubic(prog(lt,0,1.2)))+.05*Math.sin(t*1.3);bc.rotation.z=k<0?.12:.12*Math.exp(-7*k)*Math.cos(k*15);bc.blob.material.opacity=.6*clamp(1-y/6);
  const s=back(prog(lt,.88,.36),2.4);cross.scale.setScalar(Math.max(.001,s));cross.rotation.z=(1-outCubic(prog(lt,.88,.45)))*-2.2;const cs=back(prog(lt,1.18,.38),1.9)*(1+.035*Math.max(0,Math.sin((lt-1.875)*Math.PI*2/.625))*(lt>1.875?1:0));ctaG.scale.setScalar(Math.max(.001,cs))}
 setArrow(t);
}

/* ---------- accumulation: AA + motion blur + depth of field + soft shadows in one ---------- */
const rt=(w,h,type)=>new THREE.WebGLRenderTarget(w,h,{type,depthBuffer:type==THREE.HalfFloatType&&w==W,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
const sub=rt(W,H,THREE.HalfFloatType),acc=rt(W,H,THREE.FloatType),b1=rt(W>>2,H>>2,THREE.HalfFloatType),b2=rt(W>>2,H>>2,THREE.HalfFloatType);
const fsC=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsS=new THREE.Scene(),fsQ=new THREE.Mesh(new THREE.PlaneGeometry(2,2));fsS.add(fsQ);
const pass=(fs,u,o={})=>new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;'+fs,...o});
const addM=pass('uniform sampler2D t;uniform float w;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(12.))*w,1.);}',{t:{value:sub.texture},w:{value:1}},{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true});
const blurM=pass('uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 s=vec3(0.);float n=0.;for(int i=-12;i<=12;i++){float x=float(i),w=exp(-x*x/60.);vec3 c=texture2D(t,u+d*x).rgb;c=mix(c,max(c-.95,0.),th);s+=c*w;n+=w;}gl_FragColor=vec4(s/n,1.);}',{t:{value:null},d:{value:new THREE.Vector2},th:{value:1}});
const outM=pass(`uniform sampler2D t,b;uniform float f;
vec3 neutral(vec3 c){float s=.8-.04,d=.15,x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float q=1.-s,n=1.-q*q/(p+q-s);c*=n/p;float g=1.-1./(d*(p-n)+1.);return mix(c,vec3(n),g);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=texture2D(t,u).rgb+texture2D(b,u).rgb*.55;vec2 v=(u-.5)*vec2(.8,1.);c*=1.-.42*dot(v,v);c=neutral(c*.98);c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+f*17.)-.5)*.014;gl_FragColor=vec4(c,1.);}`,{t:{value:acc.texture},b:{value:b1.texture},f:{value:0}});
const quad=(m,target)=>{fsQ.material=m;renderer.setRenderTarget(target);renderer.render(fsS,fsC)};
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
renderer.autoClear=false;
window.renderFrame=(frame,N=8,{shutter=.55,ap=.075,q=.96}={})=>{
 renderer.setRenderTarget(acc);renderer.setClearColor(0,1);renderer.clear();addM.uniforms.w.value=1/N;
 for(let i=0;i<N;i++){const k=i+1,r=Math.sqrt(halton(k,2))*ap,a=halton(k,3)*6.2832,la=halton(k,5)*6.2832,lr=Math.sqrt(halton(k,7));
  setTime((frame+shutter*(i+.5)/N)/FPS,halton(k,3)-.5,halton(k,2)-.5,[r*Math.cos(a),r*Math.sin(a)],[lr*Math.cos(la),lr*Math.sin(la)]);
  renderer.setRenderTarget(sub);renderer.clear();renderer.render(scene,cam);quad(addM,acc)}
 blurM.uniforms.t.value=acc.texture;blurM.uniforms.th.value=1;blurM.uniforms.d.value.set(1.6*4/W,0);quad(blurM,b2);blurM.uniforms.t.value=b2.texture;blurM.uniforms.th.value=0;blurM.uniforms.d.value.set(0,1.6*4/H);quad(blurM,b1);
 outM.uniforms.f.value=frame;quad(outM,null);return q?renderer.domElement.toDataURL('image/jpeg',q):null};
window.ready=true;
