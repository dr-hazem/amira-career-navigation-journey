import * as THREE from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), C=h=>new THREE.Color(h);
const LOOK=new URLSearchParams(location.search).get('look')||'colour', SH=LOOK=='short', BR=LOOK=='bright'||SH;   // bright: gold, navy, baby blue; short: the first story in those colours
const NAVY=BR?'#0c2a63':'#0b2556', ORANGE=BR?'#f7a800':'#ff6400', BABY='#8fd6f8', CORAL='#ff6b5e', MINT='#5fd9b4', AZURE='#1580d8', CREAM='#fff1de';
const KEY=SH?['sg','mz','cp','hu','dc','st','tg','cta']:BR?['sg','l1','l2','l3','hu','cp','st','tg','cta']:LOOK=='xray'?['sg','ic','hu','cp','st','tg','cta']:['sg','mz','cp','st','tg','bc'];
const I=new Proxy({},{get:(_,k)=>KEY.indexOf(k)});   // scene key -> position on the route
export const FPS=30, BAR=2.5;
const LEN=KEY.map((k,i)=>k=='hu'||k=='l3'?(SH?2.5:2)*BAR:k=='cta'?1.5*BAR:BAR), START=LEN.map((_,i)=>LEN.slice(0,i).reduce((a,b)=>a+b,0));
const sceneAt=t=>{let i=0;while(i<KEY.length-1&&t>=START[i+1])i++;return i}, nearCut=t=>{let b=0;START.forEach((x,i)=>{if(Math.abs(t-x)<Math.abs(t-START[b]))b=i});return b};
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const prog=(t,a,d)=>clamp((t-a)/d), smooth=x=>x*x*(3-2*x);
const inOut=x=>x<.5?16*x**5:1-((-2*x+2)**5)/2, outCubic=x=>1-(1-x)**3;
const back=(x,s=1.9)=>x<=0?0:x>=1?1:1+(s+1)*(x-1)**3+s*(x-1)**2;
const spring=(t,f=3,d=6)=>t<=0?0:1-Math.exp(-d*t)*Math.cos(2*Math.PI*f*t);
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---------- renderer ---------- */
const Q=new URLSearchParams(location.search), XR=Q.get('look')=='xray', NS=KEY.length, W=+(Q.get('w')||1080), H=Math.round(W*(+Q.get('ar')||16/9)), CR=!!Q.get('carousel');   // carousel: still 4:5 pages with a large two-row headline
const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setSize(W,H); renderer.shadowMap.enabled=!XR; renderer.shadowMap.type=THREE.PCFShadowMap;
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
moods.push(moods[5]);
if(BR){const m=(top,hor,floor,hill,route,hud,env,key)=>({top:C(top),hor:C(hor),floor:C(floor),hill:C(hill),route:C(route),hud:C(hud),env,key,keyC:C('#fff4e2')});
 moods.splice(0,99,
  m('#4fb7f0','#e4f6ff','#ffdf94','#a9e0fb','#ffffff',NAVY,.78,2.5),   // lost
  m('#5cc0f5','#fff2cc','#4db6ee','#ffffff','#ffffff','#ffffff',.8,2.5),   // surface
  m('#7fd4fa','#2f9fe0','#1f7fc4','#4fb7ea','#ffffff','#ffffff',.74,2.3),  // below it
  m('#1c5cae','#123f86','#164a96','#1d5cab','#ffd76a','#ffffff',.66,2.5),  // the deepest
  m('#ffcf4d','#fff4d2','#ffe7a6','#ffdc82','#ffffff',NAVY,.8,2.4),        // the person
  m('#0a2358','#2f6fbe','#174a93','#1f5aa8','#ffd76a','#ffffff',.6,2.7),   // compass
  m('#62c2f4','#f2fbff','#cfeefd','#a9e0fb','#f7a800',NAVY,.78,2.5),       // next step
  m('#ffb81f','#ffe7a0','#ffd35c','#ffc53a','#ffffff',NAVY,.76,2.5),       // goal
  m('#6cc6f5','#fff6dc','#9adcfa','#c9ecfd','#f7a800',NAVY,.8,2.5));}      // follow
if(SH)moods.splice(1,5,{},{},moods[4],moods[4]);
// the short version opens at night, lit by the arrow alone; dawn comes up behind the compass and daylight breaks with the X-ray
let DAWN;
if(SH){const n=(top,hor,floor,hill)=>({top:C(top),hor:C(hor),floor:C(floor),hill:C(hill),route:C('#35599a'),hud:C('#fff'),env:.24,key:.95,keyC:C('#c9dcff')});
 moods[0]=n('#030817','#1a366c','#122a58','#1b3a76');moods[1]=n('#040a1c','#1d3c77','#13305f','#1d3f7e');
 DAWN=[{...n('#050d24','#27498a','#17366a','#21478a'),env:.3,key:1.1},{...n('#1c56ab','#ffc46b','#c7a58c','#6f97cf'),route:C('#ffe3b0'),env:.56,key:2,keyC:C('#ffcf8f')}];moods[2]=n('#050d24','#27498a','#17366a','#21478a');}
const LAYER=17,DEEP=-2*LAYER;   // bright look: the iceberg goes two layers down and the rest of the road runs at its foot
const O=BR&&!SH?KEY.map((k,i)=>k=='sg'?V(0,0,0):V(-30*(k[0]=='l'?1:i-2),k=='l1'?0:k=='l2'?-LAYER:DEEP,k[0]=='l'?0:(i%2)*-7)):[...Array(NS).keys()].map(i=>V(-i*30,0,(i%2)*-7));       // stations run right-to-left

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
if(BR)Object.assign(M,{amber:gloss(BABY),cream:gloss('#ffffff'),white:gloss('#ffffff',{emissive:C('#dff3ff'),emissiveIntensity:.12}),dial:gloss('#d3f0fd',{roughness:.4}),baby:gloss('#9fdcfb',{emissive:C(BABY),emissiveIntensity:.15}),azure:gloss(AZURE),coral:gloss(CORAL),mint:gloss(MINT),red:gloss('#ff2b3a'),glowW:gloss('#ffffff',{emissive:C('#cfe4ff'),emissiveIntensity:.42}),glowO:gloss(ORANGE,{emissive:C('#ff9a00'),emissiveIntensity:.42})});
const floorM=matte('#fff',{roughness:.7}), hillM=matte('#fff',{roughness:.75}), routeM=matte('#fff',{roughness:.5});
const mesh=(g,m,p,parent,o={})=>{const x=new THREE.Mesh(g,m);if(p)x.position.set(...p);x.castShadow=o.cast!==false;x.receiveShadow=true;parent&&parent.add(x);return x};
const rbox=(w,h,d,r=.12)=>new RoundedBoxGeometry(w,h,d,5,r);
const disc=(R,h,b=.06)=>{const p=[new THREE.Vector2(0,-h/2),new THREE.Vector2(R-b,-h/2)];for(let i=0;i<=8;i++){const a=-Math.PI/2+i*Math.PI/16;p.push(new THREE.Vector2(R-b+b*Math.cos(a),-h/2+b+b*Math.sin(a)))}for(let i=0;i<=8;i++){const a=i*Math.PI/16;p.push(new THREE.Vector2(R-b+b*Math.cos(a),h/2-b+b*Math.sin(a)))}p.push(new THREE.Vector2(0,h/2));const g=new THREE.LatheGeometry(p,96);g.rotateX(Math.PI/2);return g};

const floor=mesh(new THREE.PlaneGeometry(420,260),floorM,[-75,0,-20],scene,{cast:false}); floor.rotation.x=-Math.PI/2;if(BR){const f=mesh(new THREE.PlaneGeometry(420,260),floorM,[-105,DEEP,-20],scene,{cast:false});f.rotation.x=-Math.PI/2;f.visible=!SH;sky.renderOrder=-10;floor.renderOrder=f.renderOrder=-5}
/* contact shadow blob */
const blobT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.5,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const blob=(w,d,p,parent,o=.6)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:blobT,color:0x1a0d05,transparent:true,opacity:o,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(...p);parent.add(m);return m};

/* map-contour hills behind every station */
const hills=[];let cur=0;
{const r=rng(11); const hill=(x,z,R,n,h)=>{const a=r()*6,b=r()*6;for(let k=0;k<n;k++){const s=new THREE.Shape(),q=R*(1-k/(n+.6));for(let i=0;i<=150;i++){const t=i/150*Math.PI*2,rr=q*(1+.16*Math.sin(2*t+a+k*.12)+.09*Math.sin(3*t+b-k*.2));i?s.lineTo(rr*Math.cos(t),rr*Math.sin(t)):s.moveTo(rr,rr*0+0)&&0;if(!i)s.moveTo(rr*Math.cos(0),0)}
  const g=new THREE.ExtrudeGeometry(s,{depth:h*.62,bevelThickness:h*.19,bevelSize:h*.19,bevelSegments:4,curveSegments:1});g.rotateX(-Math.PI/2);{const m=mesh(toCreasedNormals(g,.9),hillM,[x,k*h+h*.19-.02+(BR?O[cur].y:0),z],scene);m.userData.st=cur;hills.push(m)}}};
 O.forEach((o,i)=>{cur=i;if(BR&&(KEY[i]=='l1'||KEY[i]=='l2'))return;const f=i%2?-1:1;hill(o.x+f*7.5,o.z-15,8,6,.95);hill(o.x-f*8.5,o.z-20,9.5,5,.8);hill(o.x-f*6.4,o.z-5.5,2.9,3,.36);hill(o.x+15,o.z-11,6,4,.7)});}

/* dashed route on the ground */
const routeC=new THREE.CatmullRomCurve3([V(24,0,6),...O.flatMap((o,i)=>[V(o.x+8,0,o.z+(i%2?1:4)),V(o.x,0,o.z+3.6),V(o.x-8,0,o.z+(i%2?5:0))]),V(SH?-250:-190,0,0)]);
const dashes=(routeC,n)=>{const g=new THREE.CapsuleGeometry(.13,.55,6,14);g.rotateZ(Math.PI/2);const I=new THREE.InstancedMesh(g,routeM,n),o=new THREE.Object3D();for(let i=0;i<n;i++){const u=(i+.5)/n;o.position.copy(routeC.getPointAt(u));const t=routeC.getTangentAt(u);o.rotation.y=Math.atan2(-t.z,t.x);o.scale.set(1,.45,1);o.updateMatrix();I.setMatrixAt(i,o.matrix)}I.receiveShadow=true;I.castShadow=true;I.frustumCulled=false;I.renderOrder=BR?-4:0;scene.add(I)};
if(BR&&!SH){dashes(new THREE.CatmullRomCurve3([V(24,0,6),V(8,0,4),V(0,0,3.6),V(-8,0,1),V(-16,0,0)]),32);dashes(new THREE.CatmullRomCurve3([...O.slice(3).flatMap((o,i)=>[V(o.x+8,DEEP,o.z+(i%2?1:4)),V(o.x,DEEP,o.z+3.6),V(o.x-8,DEEP,o.z+(i%2?5:0))]),V(-225,DEEP,0)]),160)}else dashes(routeC,SH?235:190);

/* ---------- text ---------- */
const TX=await(await fetch('text.json')).json();
const dec=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
const PS=CR?await(await fetch('person.json')).json():null;   // sculpted by build_person.py
for(const k in TX)for(const w of TX[k].words){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(dec(w.pos,Float32Array),3));g.setAttribute('normal',new THREE.BufferAttribute(dec(w.nor,Float32Array),3));g.setIndex(new THREE.BufferAttribute(dec(w.idx,Uint32Array),1));w.geo=g}
const st=O.map(o=>{const g=new THREE.Group();g.position.copy(o);scene.add(g);return g});
const S={};for(const k of ['sg','mz','cp','st','tg','bc','cta','ic','hu','l1','l2','l3','dc']){S[k]=I[k]>=0?st[I[k]]:new THREE.Group();if(I[k]<0)S[k].visible=false}
const lines=[];
function line(id,i,m,y,{w=5.3,max=2,z=0,x=0,ry=0,at=.12,parent}={}){const d=TX[id],s=Math.min(w/d.width,max),g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;(parent||st[i]).add(g);
 const ws=d.words.map(q=>{const m_=mesh(q.geo,m,[q.x*s,0,0],g,{cast:false});m_.scale.setScalar(s);return m_});lines.push({id,i,g,ws,s,at,y,big:!parent});return g}
const label=(id,m,parent,s,p,flat=.5)=>{const g=new THREE.Group();for(const q of TX[id].words){const x=mesh(q.geo,m,[q.x*s,0,0],g);x.scale.set(s,s,s*flat)}g.position.set(...p);parent.add(g);return g};
if(SH){
line('s1a',0,M.glowW,8.05,{at:-.6,max:1.6,ry:.12});line('s1b',0,M.glowO,5.95,{w:5.1,at:-.45,ry:.12});
line('s2a',1,M.glowW,7.8,{w:5.1,ry:-.1});line('s2b',1,M.glowO,6.15,{w:5.4,ry:-.1,at:.3});
line('s3a',2,M.glowO,8.2,{max:1.6,ry:.1});line('s3b',2,M.glowW,6.1,{max:1.75,ry:.1,at:.3});
line('k1',3,M.navy,8.9,{max:1.5,ry:.1});line('w3b',3,M.azure,7.32,{w:5.1,max:1.7,ry:.1,at:.3});
line('q1',4,M.navy,8.3,{w:5.2,max:1.6,ry:-.1});line('q2',4,M.azure,6.45,{max:1.85,ry:-.1,at:.3});
line('n3',5,M.navy,8.4,{w:5.1,max:1.5,ry:-.12});line('n4x',5,M.orange,6.7,{w:5.4,max:1.75,ry:-.12,at:.3});
line('s5a',6,M.navy,8.15,{max:1.6,ry:.1});line('s5b',6,M.azure,6.2,{max:1.8,ry:.1,at:.3});
line('y1',7,M.navy,8.75,{max:1.35,at:.12});line('y2',7,M.orange,7.1,{w:4.7,max:2,at:.24});line('y3',7,M.red,5.6,{w:4.9,at:.42});line('nm',7,M.navy,4.5,{w:5.6,at:.7});
}else if(BR){
line('s1a',0,M.navy,8.4,{at:-.6,max:1.55,ry:.12});line('s1b',0,M.orange,6.3,{w:5.1,at:-.45,ry:.12});
line('v1a',1,M.navy,8.75,{max:1.4,ry:-.1});line('v1b',1,M.orange,6.95,{max:1.7,ry:-.1,at:.3});
line('v2a',2,M.white,8.8,{max:1.35,ry:.1});line('v1b',2,M.orange,6.98,{max:1.7,ry:.1,at:.3});
line('v3a',3,M.white,9.05,{w:4.2,max:1.1,at:.12});line('v3b',3,M.orange,7.65,{w:5.4,at:.3});line('v3c',3,M.baby,6.5,{w:4.7,at:1.1});line('v3d',3,M.white,5.8,{w:5.3,at:1.6});
line('k1',4,M.navy,8.9,{max:1.5,ry:.1});line('w3b',4,M.azure,7.32,{w:5.1,max:1.7,ry:.1,at:.3});
line('q1',5,M.white,8.3,{w:5.2,max:1.6,ry:.1});line('q2',5,M.orange,6.5,{max:1.9,ry:.1,at:.3});
line('n3',6,M.navy,8.4,{w:5.1,max:1.5,ry:-.12});line(CR?'n4x':'n4',6,M.orange,6.7,{w:5.4,max:1.75,ry:-.12,at:.3});
line('s5a',7,M.navy,8.15,{max:1.6,ry:.1});line('s5b',7,M.azure,6.2,{max:1.8,ry:.1,at:.3});
if(CR){line('t1',8,M.navy,8.7,{at:.12});line('t2',8,M.orange,6.95,{at:.24});line('nm',8,M.navy,5.35,{w:5.3,at:.7})}else{line('y1',8,M.navy,8.75,{max:1.35,at:.12});line('y2',8,M.orange,7.1,{w:4.7,max:2,at:.24});line('y3',8,M.red,5.6,{w:4.9,at:.42});line('nm',8,M.navy,4.5,{w:5.6,at:.7})}
}else if(!XR){
line('s1a',0,M.navy,8.05,{at:-.6,max:1.6,ry:.12});line('s1b',0,M.orange,5.95,{w:5.1,at:-.45,ry:.12});
line('s2a',1,M.navy,7.8,{w:5.1,ry:-.1});line('s2b',1,M.orange,6.15,{w:5.4,ry:-.1,at:.3});
line('s3a',2,M.white,8.2,{max:1.6,ry:.1});line('s3b',2,M.orange,6.1,{max:1.75,ry:.1,at:.3});
line('s4a',3,M.navy,8.3,{max:1.6,ry:-.12});line('s4b',3,M.orange,6.45,{max:1.7,ry:-.12,at:.3});
line('s5a',4,M.navy,8.15,{max:1.6,ry:.1});line('s5b',4,M.white,6.2,{max:1.8,ry:.1,at:.3});
line('s6a',5,M.navy,8.35,{w:5.3,at:.15});line('s6b',5,M.orange,6.75,{max:1.75,at:.3});
}else{
line('s1a',0,M.navy,8.4,{at:-.6,max:1.55,ry:.12});line('s1b',0,M.orange,6.3,{w:5.1,at:-.45,ry:.12});
line('w2a',1,M.navy,8.6,{max:1.6,ry:-.1});line('w2b',1,M.orange,6.85,{w:5.4,ry:-.1,at:.3});
line('w3a',2,M.navy,8.75,{max:1.5,ry:.1});line('w3b',2,M.orange,7.1,{w:5.1,max:1.7,ry:.1,at:.3});
line('w4a',3,M.navy,8.3,{max:1.45,ry:.1});line('w4b',3,M.orange,6.5,{w:5.4,ry:.1,at:.3});
line('n1',4,M.navy,8.4,{max:1.5,ry:-.12});line('n2',4,M.orange,6.6,{max:1.75,ry:-.12,at:.3});
line('s5a',5,M.navy,8.15,{max:1.6,ry:.1});line('s5b',5,M.orange,6.2,{max:1.8,ry:.1,at:.3});
line('y1',6,M.navy,8.75,{max:1.35,at:.12});line('y2',6,M.orange,7.1,{w:4.7,max:2,at:.24});line('y3',6,M.orange,5.6,{w:4.9,at:.42});line('nm',6,M.white,4.5,{w:5.6,at:.7});
}

/* ---------- 1 signpost ---------- */
const boards=[];
{const g=S.sg;mesh(new THREE.CapsuleGeometry(.16,4.3,8,24),M.cream,[0,2.2,0],g);mesh(new THREE.SphereGeometry(.3,32,20),M.orange,[0,4.62,0],g);mesh(disc(1.05,.3,.12).rotateX(-Math.PI/2),M.navy,[0,.15,0],g);blob(5,3.4,[0,.02,0],g);
 const L=2.75,h=.4,s=new THREE.Shape();s.moveTo(-L/2,-h);s.lineTo(L/2-.42,-h);s.lineTo(L/2+.12,0);s.lineTo(L/2-.42,h);s.lineTo(-L/2,h);s.closePath();
 const bg=new THREE.ExtrudeGeometry(s,{depth:.12,bevelThickness:.09,bevelSize:.09,bevelSegments:6});bg.translate(0,0,-.06);
 [['b1',M.orange,BR?M.navy:M.cream,3.98,1,.3],['b2',M.navy,M.cream,3.06,-1,-.34],[XR||BR?'b3x':'b3',M.cream,M.navy,2.14,1,-.22],['b4',M.amber,M.navy,1.22,-1,.4]].forEach(([id,m,tm,y,dir,yaw],k)=>{const p=new THREE.Group();p.position.y=y;g.add(p);const b=mesh(bg,m,[dir*.42,0,.26],p);if(dir<0)b.rotation.z=Math.PI;label(id,tm,p,id=='b2'?.62:.68,[dir*.36,-.02,.44],.42);boards.push({p,yaw,k,dir})})}

/* ---------- 2 maze ---------- */
const mz={n:6,c:.72};
{const {n,c}=mz,r=rng(5),vis=Array(n*n).fill(0),open=new Set,par={},id=(x,y)=>y*n+x;const go=(x,y)=>{vis[id(x,y)]=1;const D=[[1,0],[-1,0],[0,1],[0,-1]].sort(()=>r()-.5);for(const[a,b]of D){const X=x+a,Y=y+b;if(X<0||Y<0||X>=n||Y>=n||vis[id(X,Y)])continue;open.add([id(x,y),id(X,Y)].sort((p,q)=>p-q)+'');par[id(X,Y)]=id(x,y);go(X,Y)}};go(0,0);
 const g=mz.g=new THREE.Group();g.position.set(0,2.35,.3);g.rotation.set(.82,0,0);S.mz.add(g);blob(8,5,[0,.02,.2],S.mz);
 const wd=n*c;mesh(rbox(wd+.55,.5,wd+.55,.2),M.cream,[0,-.3,0],g);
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
{S.cp.add(cp);cp.position.set(0,2.45,0);cp.rotation.x=-.3;blob(7,4,[0,.02,.3],S.cp,.9);
 mesh(disc(2.15,.5,.15),M.dial,[0,0,-.1],cp);mesh(new THREE.TorusGeometry(2.2,.25,28,120),M.orange,[0,0,.05],cp);mesh(new THREE.TorusGeometry(1.36,.03,10,90),BR?M.navy:M.cream,[0,0,.16],cp);
 mesh(new THREE.TorusGeometry(.34,.1,16,48),M.orange,[0,2.72,0],cp);mesh(rbox(.42,.34,.34,.1),M.orange,[0,2.42,0],cp);
 for(let i=0;i<24;i++)if(i%6){const a=i/24*Math.PI*2,m=mesh(new THREE.CapsuleGeometry(i%3?.03:.05,i%3?.12:.22,4,10),BR?M.navy:M.cream,[Math.sin(a)*1.72,Math.cos(a)*1.72,.17],cp);m.rotation.z=-a}
 label('cn',BR?M.coral:M.orange,cp,.62,[0,1.6,.2]);label('cs',BR?M.navy:M.cream,cp,.55,[0,-1.66,.2]);label('ce',BR?M.navy:M.cream,cp,.55,[1.66,-.04,.2]);label('cw',BR?M.navy:M.cream,cp,.55,[-1.66,-.04,.2]);
 mesh(disc(1.5,.42,.16).rotateX(-Math.PI/2),BR?M.amber:M.navy,[0,.2,-.1],S.cp);}
const comp={cp};if(SH){S.cp.children.filter(o=>!lines.some(l=>l.g===o)).forEach(o=>{const k=o.clone();S.dc.add(k);if(o===cp)comp.dc=k})}
const coneM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:2,uniforms:{k:{value:0}},vertexShader:'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec2 u;varying vec3 n,v;uniform float k;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(vec3(1.,.72,.42)*e*pow(u.y,1.3)*k,1.);}'});
{const m=new THREE.Mesh(new THREE.CylinderGeometry(.5,4.4,15,64,1,true),coneM);m.position.set(2.6,7,-2.2);m.rotation.z=-.3;(SH?S.sg:S.cp).add(m);if(SH){const k=m.clone();k.position.x=-2.6;k.rotation.z=.3;S.mz.add(k)}}

/* ---------- 4 stairs, climbing right-to-left ---------- */
const steps=[];
{const cs=BR?[NAVY,AZURE,BABY,'#ffd35c','#f7a800']:['#0b2556','#1d3f86','#ffb066','#ff8a26','#ff6a00'];for(let i=0;i<5;i++){const h=.62*(i+1),m=mesh(rbox(1.09,h,2.3,.13),gloss(cs[i]),[2.24-i*1.12,h/2,0],S.st);steps.push({m,h,x:2.24-i*1.12})}blob(8,4.4,[0,.02,0],S.st)}
const hopT=[.625,.9375,1.25,1.5625,1.875];   // eighth notes

/* ---------- 5 target ---------- */
const tg=new THREE.Group();
{S.tg.add(tg);tg.position.set(0,.1,0);const f=new THREE.Group();f.position.set(0,2.5,0);f.rotation.x=-.12;tg.add(f);tg.f=f;[[2.15,M.navy],[1.7,M.cream],[1.25,BR?M.amber:M.navy],[.8,M.cream],[.38,M.orange]].forEach(([r,m],i)=>mesh(disc(r,.36,.1),m,[0,0,i*.1],f));
 [-1,1].forEach(s=>{const l=mesh(new THREE.CapsuleGeometry(.14,3.2,8,20),M.cream,[s*1.25,1.35,-.55],tg);l.rotation.z=s*.34;l.rotation.x=.12});blob(7,4,[0,-.08,0],tg)}
const HIT=.625,LAND=.625, conf=[];
{const r=rng(3),g=new THREE.CapsuleGeometry(.07,.2,4,10),ms=BR?[M.navy,M.cream,M.amber,M.coral,M.mint]:[M.navy,M.cream,M.amber];for(let i=0;i<(BR?80:46);i++){const m=mesh(g,ms[i%ms.length],null,S.tg);const a=r()*6.28,b=.25+r()*1.1;conf.push({m,v:V(Math.cos(a)*b*5.2,Math.sin(a)*b*4.6+2.6,2.2+r()*4.2),r:V(r()*9,r()*9,r()*9)})}}
const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.05,12,90),new THREE.MeshBasicMaterial({color:C('#fff1de'),transparent:true}));tg.f.add(ring);

/* ---------- 6 briefcase ---------- */
const bc=new THREE.Group();let cross,ctaG;
{S.bc.add(bc);mesh(rbox(4,2.75,1.45,.34),M.orange,[0,1.4,0],bc);mesh(rbox(4.06,.13,1.51,.06),M.navy,[0,2.05,0],bc);
 const hs=new THREE.CatmullRomCurve3([V(-.75,2.7,0),V(-.72,3.15,0),V(-.5,3.32,0),V(0,3.34,0),V(.5,3.32,0),V(.72,3.15,0),V(.75,2.7,0)]);mesh(new THREE.TubeGeometry(hs,60,.13,18),M.navy,null,bc);
 [-1.35,1.35].forEach(x=>mesh(rbox(.36,.5,.2,.08),M.cream,[x,2.05,.74],bc));
 cross=new THREE.Group();cross.position.set(0,1.32,.76);bc.add(cross);mesh(disc(.92,.2,.08),M.navy,[0,0,0],cross);mesh(rbox(1.12,.38,.22,.1),M.white,[0,0,.12],cross);mesh(rbox(.38,1.12,.22,.1),M.white,[0,0,.12],cross);
 bc.blob=blob(8,4.6,[0,.02,.1],S.bc);
 ctaG=new THREE.Group();ctaG.position.set(0,XR?4.72:5.05,.4);S.bc.add(ctaG);{const s=new THREE.Shape(),R=.56,X=1.62;s.absarc(X,0,R,-Math.PI/2,Math.PI/2);s.absarc(-X,0,R,Math.PI/2,Math.PI*1.5);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.2,bevelThickness:.14,bevelSize:.14,bevelSegments:10,curveSegments:40});g.translate(0,0,-.1);mesh(toCreasedNormals(g,.6),M.navy,null,ctaG)};label('s6c',M.white,ctaG,.8,[0,-.08,.24],.5)}

/* ---------- bright look: layered iceberg, glass person, play button with a gloved hand ---------- */
const bx={pills:{},fish:[],bub:[],clouds:[],stars:[],tags:[]};
const pill=(id,m,tm,sz,p,parent)=>{const wd=TX[id].width*sz,h=sz*.62,X=Math.max(.05,wd/2-h*.25),s=new THREE.Shape();s.absarc(X,0,h,-Math.PI/2,Math.PI/2);s.absarc(-X,0,h,Math.PI/2,Math.PI*1.5);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.16,bevelThickness:.12,bevelSize:.12,bevelSegments:8,curveSegments:32});g.translate(0,0,-.08);const G=new THREE.Group();const lim=(16.4-p[2])*.187-X-h-.12;G.position.set(clamp(p[0],-lim,lim),p[1],p[2]);parent.add(G);mesh(toCreasedNormals(g,.6),m,null,G);label(id,tm,G,sz,[0,-.03*sz,.2],.45);return G};
const starG=(()=>{const s=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,q=i%2?.46:1;i?s.lineTo(q*Math.cos(a),q*Math.sin(a)):s.moveTo(q*Math.cos(a),q*Math.sin(a))}s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.12,bevelThickness:.16,bevelSize:.16,bevelSegments:8});g.translate(0,0,-.06);return g})();
if(BR){
 const cap=(a,l)=>new THREE.CapsuleGeometry(a,l,10,28),put=(q,m,p,o,f)=>{const x=mesh(q,m,p,o);f&&f(x);return x},rod=(a,b_,R,m,o)=>{const A=V(...a),B=V(...b_),d=B.clone().sub(A),x=put(cap(R,d.length()),m,A.clone().add(B).multiplyScalar(.5).toArray(),o);x.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return x};
 // clouds and a sun
 const cloudN=matte('#3a5fa6',{roughness:.9}),cloudM=matte('#ffffff',{roughness:.9,emissive:C('#cfeeff'),emissiveIntensity:.25}),cloud=(x,y,z,k,o)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(k);o.add(g);[[0,0,0,1],[1.05,-.15,.1,.75],[-1.05,-.2,0,.7],[.45,.45,-.1,.7],[-.5,.35,.1,.62],[1.75,-.35,0,.45],[-1.7,-.38,0,.42]].forEach(([a,b,c,q])=>{const m=mesh(new THREE.SphereGeometry(q,28,20),SH&&o==S.sg?cloudN:cloudM,[a,b,c],g,{cast:false});m.scale.y=.82});bx.clouds.push({g,x})};
 cloud(-7.5,9.2,-14,1.5,S.sg);cloud(6.6,6.2,-13,1.1,S.sg);cloud(7.2,8.6,-15,1.5,S.l1);cloud(-6.8,5.6,-13,1.15,S.l1);cloud(-7.5,8.8,-14,1.5,S.st);cloud(7.4,6.8,-14,1.25,S.st);cloud(-7.2,7.6,-14,1.4,S.cta);cloud(7.6,9.3,-15,1.5,S.cta);
 bx.suns=[S.sg,S.st].map((o,i)=>put(new THREE.SphereGeometry(1.5,40,28),new THREE.MeshBasicMaterial({color:C(SH&&!i?'#fff0c2':'#ffd24a'),fog:false}),[i?6.2:SH?6.5:5.6,SH&&!i?12.9:11.4,-17],o,x=>x.castShadow=false));
 // one tall iceberg through three layers, white at the tip and deepening to blue
 {const q=rng(7),seg=13,prof=[[4.9,.1],[4.1,.62],[3.0,1.25],[1.6,1.75],[.2,2.2],[-2.2,2.75],[-5,2.5],[-7.8,2.0],[-10.6,2.35],[-13.4,2.95],[-16,2.85],[-19,2.2],[-22.5,1.8],[-26,2.3],[-29.5,3.2],[-32,3.5],[-33.9,3.3]],R=prof.map(([y,rad],i)=>[...Array(seg).keys()].map(k=>{const a=(k+(i%2)*.5+(q()-.5)*.5)/seg*Math.PI*2,rr=rad*(1+(q()-.5)*.24);return V(Math.cos(a)*rr,y+(i?(q()-.5)*.7:0),Math.sin(a)*rr*.62)})),P=[],K=[],top=V(.1,5.35,0),ramp=y=>y>0?C('#ffffff').lerp(C('#dff4ff'),1-y/5):y>-LAYER?C('#c4ebfd').lerp(C('#4fb4ec'),-y/LAYER):C('#4fb4ec').lerp(C('#1c5cae'),Math.min(1,(-y-LAYER)/LAYER)),f=(...v)=>v.forEach(p=>{P.push(p.x,p.y,p.z);const c=ramp(p.y);K.push(c.r,c.g,c.b)});
  for(let k=0;k<seg;k++){const n=(k+1)%seg;f(top,R[0][n],R[0][k]);for(let i=0;i<R.length-1;i++){const a=R[i][k],b=R[i][n],c=R[i+1][k],d=R[i+1][n];i%2?(f(a,b,d),f(a,d,c)):(f(a,b,c),f(b,d,c))}const Z=R.at(-1);f(V(0,-33.95,0),Z[k],Z[n])}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.computeVertexNormals();if(!SH)bx.ice=mesh(g,new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.28,clearcoat:.8,clearcoatRoughness:.15,flatShading:true}),[O[1].x,0,-4.9],scene);if(!SH)bx.ice.scale.x=1.15}
 bx.rip=[0,1,2].map(()=>{const m=new THREE.Mesh(new THREE.TorusGeometry(1,.035,8,90),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));m.rotation.x=Math.PI/2;m.position.set(0,.05,-4.6);S.l1.add(m);return m});
 bx.pills.l1=[pill('c1',M.white,M.navy,.86,[-2,4.3,1.0],S.l1),pill('c2',gloss('#0a66c2'),M.white,.66,[1.9,2.95,1.4],S.l1),pill('c3',M.navy,M.white,.64,[-1.2,1.3,2.0],S.l1)];
 bx.pills.l2=[pill('b1',M.orange,M.navy,.76,[-2,4.3,1.2],S.l2),pill('c5',M.coral,M.white,.76,[2,2.95,1.4],S.l2),pill('b2',M.mint,M.navy,.72,[-1.7,1.35,1.8],S.l2)];
 // fish and bubbles
 {const q=rng(21),cs=[M.orange,M.coral,M.white,M.mint,M.orange,M.coral];for(let i=0;i<6;i++){const g=new THREE.Group();S.l2.add(g);put(new THREE.SphereGeometry(.3,24,18),cs[i],null,g,x=>x.scale.set(1.35,.9,.55));put(new THREE.ConeGeometry(.26,.36,4),cs[i],[.5,0,0],g,x=>{x.rotation.z=Math.PI/2;x.scale.z=.35});put(new THREE.SphereGeometry(.05,12,10),M.navy,[-.24,.07,.13],g);bx.fish.push({g,y:.4+i*1.05+q()*.5,z:-.4+q()*2-(i%2)*1.2,v:2.0+q()*1.6,p:q()*9,d:i%2?1:-1})}
  const bm=new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.42,roughness:.05,clearcoat:1,depthWrite:false});[S.l2,S.l3].forEach(o=>{for(let i=0;i<26;i++){const m=mesh(new THREE.SphereGeometry(.05+.1*q(),16,12),bm,null,o,{cast:false});bx.bub.push({m,x:(q()-.5)*7,z:-1.9+q()*1.7,p:q(),v:.16+.14*q()})}})}
 // the deepest layer: a golden person celebrating
 {const g=bx.me=new THREE.Group();S.l3.add(g);const G=M.orange;put(new THREE.SphereGeometry(.44,40,30),G,[0,2.72,0],g);put(cap(.37,.72),G,[0,1.62,0],g);[-1,1].forEach(x=>{rod([x*.34,2.0,0],[x*1.0,2.95,.05],.145,G,g);rod([x*.2,1.15,0],[x*.36,.32,0],.17,G,g);put(new THREE.SphereGeometry(.052,14,12),M.navy,[x*.15,2.78,.41],g)});put(new THREE.TorusGeometry(.15,.03,10,30,Math.PI),M.navy,[0,2.66,.42],g,x=>x.rotation.z=Math.PI);
  if(PS){g.clear();const p=new THREE.Group();p.scale.setScalar(2.38);p.rotation.y=-.12;g.add(p);const cloth=(c)=>gloss(c,{roughness:.5,clearcoat:.4,clearcoatRoughness:.3}),skin=gloss('#e0a070',{roughness:.42,clearcoat:.45,clearcoatRoughness:.15}),hair=gloss('#2a1a14',{roughness:.4}),shirt=cloth('#ffffff'),m={face:skin,armR:skin,armL:skin,hair,brow:hair,eyes:gloss('#ffffff',{roughness:.2}),iris:gloss('#8a4a1c',{roughness:.2}),pupil:gloss('#170b05',{roughness:.12}),lash:gloss('#1d120e'),lid:skin,tongue:gloss('#ff7f72'),glint:new THREE.MeshBasicMaterial({color:0xffffff}),teeth:M.white,mouth:gloss('#7d1f1f'),shirt,collar:shirt,buttons:M.baby,trousers:cloth('#123a86'),belt:gloss('#8a4b1f'),buckle:M.orange,shoe:M.orange,sole:M.white};
   for(const k in PS){const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(dec(PS[k].pos,Float32Array),3));q.setAttribute('normal',new THREE.BufferAttribute(dec(PS[k].nor,Float32Array),3));q.setIndex(new THREE.BufferAttribute(dec(PS[k].idx,Uint32Array),1));mesh(q,m[k],null,p)}}
  put(disc(1.7,.34,.14).rotateX(-Math.PI/2),M.white,[0,.17,0],S.l3);put(disc(1.25,.3,.12).rotateX(-Math.PI/2),M.amber,[0,.45,0],S.l3);
  const s=bx.rays=new THREE.Group();s.position.set(0,2.4,-.9);S.l3.add(s);const rm=new THREE.MeshBasicMaterial({color:C('#ffd24a'),transparent:true,opacity:.9,depthWrite:false,side:2});for(let i=0;i<14;i++){const a=i/14*Math.PI*2,h=new THREE.Shape();h.moveTo(-.12,1.15);h.lineTo(.12,1.15);h.lineTo(.3,2.25);h.lineTo(-.3,2.25);const m=new THREE.Mesh(new THREE.ShapeGeometry(h),rm);m.rotation.z=a;s.add(m)}
  const q=rng(4);[[-2.4,3.6],[2.5,3.3],[-2.6,1.7],[2.6,1.5],[-1.9,.9],[1.95,.75]].forEach(([x,y],i)=>{const m=mesh(starG,[M.orange,M.amber,M.white][i%3],[x,y,.2+q()],S.l3);bx.stars.push({m,k:.17+.1*q(),at:.75+i*.12,y})})}
 for(const G_ of SH?[S.sg,S.mz,S.cp]:[S.cp])for(let i=0,q=rng(8);i<34;i++){const m=mesh(starG,new THREE.MeshBasicMaterial({color:C(i%3?'#ffffff':'#ffd24a'),fog:false}),[(q()-.5)*26,1.5+q()*13,-13-q()*4],G_,{cast:false});m.scale.setScalar(.05+.09*q());bx.stars.push({m,tw:q()*6,k:m.scale.x,dawn:SH&&G_==S.cp})}
 // a person in colour; the X-ray film slides in front and shows what is inside
 {const g=bx.hu=new THREE.Group();S.hu.add(g);const ell=(x,y,z,p,m)=>put(new THREE.SphereGeometry(1,56,40),m,p,g,q=>q.scale.set(x,y,z)),skin=M.orange,shirt=M.azure;
  ell(1.0,1.22,1.0,[0,4.3,0],skin);put(cap(.42,1.0),skin,[0,2.85,0],g);put(cap(.6,2.9),shirt,[0,1.93,0],g,m=>m.rotation.z=Math.PI/2);ell(1.62,1.95,.86,[0,.85,0],shirt);[-1,1].forEach(x=>{put(cap(.42,2.0),shirt,[x*2.04,.72,0],g,m=>m.rotation.z=x*.07);put(new THREE.SphereGeometry(.2,24,18),skin,[x*1.0,4.2,0],g);put(new THREE.SphereGeometry(.13,20,14),M.coral,[x*.56,3.95,.79],g,m=>m.scale.z=.35)});
  put(new THREE.TorusGeometry(.5,.13,14,50),M.white,[0,2.42,.05],g,m=>{m.rotation.x=Math.PI/2.2});
  bx.eyes=[-1,1].map(x=>put(new THREE.SphereGeometry(.1,18,14),M.navy,[x*.34,4.32,.93],g));put(new THREE.TorusGeometry(.27,.05,12,40,Math.PI),M.navy,[0,3.98,.95],g,m=>m.rotation.z=Math.PI);
  const HK=.8,HY=.62,on=(x,y,z,Z)=>{const p=V(x*HK,y*HK+HY,z*HK),c=V(0,4.8,17.2);return p.add(c.sub(p).multiplyScalar((Z-p.z)/(17.2-p.z)))};g.scale.setScalar(HK);g.position.y=HY;bx.on=on;
  bx.tags=[['h1',M.white,M.navy,[2,4.82],[.36,5.0,.4],1.25],['h2',M.coral,M.white,[-2,4.82],[-.33,4.3,.8],1.875],['h3',M.mint,M.navy,[2,3.87],[.72,4.62,.3],2.5],['h4',M.amber,M.navy,[-2,3.87],[-.62,2.2,.3],3.125],['h5',M.orange,M.navy,[2,2.92],[.4,1.5,.4],3.75],...(SH||CR?[['h6',M.azure,M.white,[-2,2.92],[-.7,1.15,.35],SH?4.375:3.9]]:[])].map(([id,m,tm,p,q,at])=>{const sz=Math.min(.52,1.62/TX[id].width),L=pill(id,m,tm,sz,[p[0],p[1],1.75],S.hu),d=Math.sign(p[0]),A=V(L.position.x-d*.5,p[1]-.2,1.5),B=on(...q,1.5),dir=B.clone().sub(A),len=dir.length(),W_=new THREE.Group();W_.position.copy(A);W_.quaternion.setFromUnitVectors(V(0,1,0),dir.clone().normalize());S.hu.add(W_);const lm=id=='h6'?M.white:m,c=put(new THREE.CylinderGeometry(.028,.028,len,10),lm,[0,len/2,0],W_),dot=put(new THREE.SphereGeometry(.1,20,16),lm,[0,len,0],W_);return{L,W:W_,c,dot,len,at}});
  if(SH){const q=rng(12);bx.more=[...Array(16)].map((_,i)=>({m:mesh(starG,[M.orange,M.white,M.amber,M.coral][i%4],null,S.hu,{cast:false}),a:i/16*6.28+q()*.3,v:1.1+q()*1.1,s:.09+.07*q(),r:q()*9}))}}
 // play button + cartoon glove
 {const g=bx.btn=new THREE.Group();g.position.set(0,2.35,0);S.cta.add(g);if(!CR)put(rbox(3.7,2.55,.55,.27),M.red,null,g);else{   // on LinkedIn: a message bubble with the word to send
   const s=new THREE.Shape(),w=2.55,h=1.12,q=.62;s.moveTo(-w+q,-h);s.lineTo(-w+.75,-h);s.lineTo(-w+.45,-h-.78);s.lineTo(-w+1.75,-h);s.lineTo(w-q,-h);s.absarc(w-q,-h+q,q,-Math.PI/2,0);s.lineTo(w,h-q);s.absarc(w-q,h-q,q,0,Math.PI/2);s.lineTo(-w+q,h);s.absarc(-w+q,h-q,q,Math.PI/2,Math.PI);s.lineTo(-w,-h+q);s.absarc(-w+q,-h+q,q,Math.PI,Math.PI*1.5);
   const e=new THREE.ExtrudeGeometry(s,{depth:.3,bevelThickness:.16,bevelSize:.14,bevelSegments:10,curveSegments:32});e.translate(0,0,-.15);put(toCreasedNormals(e,.7),gloss('#0a66c2'),null,g);label('s3b',M.white,g,1.62,[0,.02,.34],.5)}
  const h=bx.hand=new THREE.Group();S.cta.add(h);h.scale.setScalar(1.12);h.rotation.set(-.2,-.1,.2);const W_=gloss('#ffffff',{emissive:C('#dff3ff'),emissiveIntensity:.15});
  put(rbox(1.42,1.5,.72,.33),W_,[0,1.05,0],h);rod([-.46,1.55,.02],[-.6,2.95,.02],.235,W_,h);[[-.02,2.02],[.32,1.94],[.58,1.76]].forEach(([x,y],i)=>rod([x,1.45,.12],[x+.02,y,.24],.235-.012*i,W_,h));rod([-.55,.75,.1],[-1.05,1.5,.18],.22,W_,h);put(cap(.34,.9),M.navy,[.02,.12,0],h,m=>m.rotation.z=Math.PI/2);rod([.05,-.1,0],[.1,-3.4,0],.5,M.azure,h);bx.tip=V(-.62,3.2,.02);
  bx.ring=new THREE.Mesh(new THREE.TorusGeometry(1,.05,12,90),new THREE.MeshBasicMaterial({color:C('#f7a800'),transparent:true}));bx.ring.position.set(0,2.35,.35);S.cta.add(bx.ring);const q=rng(6);bx.pop=[...Array(40)].map((_,i)=>({m:mesh(i%4?new THREE.CapsuleGeometry(.07,.2,4,10):starG,[M.orange,M.navy,M.amber,M.coral,M.mint][i%5],null,S.cta),a:q()*6.28,v:2.2+q()*3.2,s:i%4?1:.16,r:q()*9}))}
}

const haloM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{k:{value:0}},vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform float k;void main(){float d=length(q*vec2(1.,1.35)),e=pow(max(0.,1.-d),2.2);gl_FragColor=vec4(mix(vec3(1.,.42,.08),vec3(1.,.8,.4),e)*e*k,1.);}'}),halo=new THREE.Mesh(new THREE.PlaneGeometry(44,44),haloM);
const dawn=new THREE.Group(),glow=new THREE.PointLight('#ffb53a',0,10,1.5);
if(SH){S.cp.add(halo);scene.add(glow);dawn.position.set(0,2.75,-2.6);S.dc.add(dawn);const m=new THREE.MeshBasicMaterial({color:C('#fff6d6'),transparent:true,opacity:.55,depthWrite:false,side:2,fog:false});for(let i=0;i<16;i++){const h=new THREE.Shape();h.moveTo(-.3,1.8);h.lineTo(.3,1.8);h.lineTo(1.75,13);h.lineTo(-1.75,13);const r=new THREE.Mesh(new THREE.ShapeGeometry(h),m);r.rotation.z=i/16*Math.PI*2;dawn.add(r)}}
/* ---------- navigation arrow + trail ---------- */
const arrow=new THREE.Group();scene.add(arrow);
{const s=new THREE.Shape();s.moveTo(0,.62);s.lineTo(.44,-.44);s.lineTo(0,-.24);s.lineTo(-.44,-.44);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.1,bevelThickness:.1,bevelSize:.1,bevelSegments:8});g.translate(0,0,-.05);arrow.m=mesh(g,gloss(BR?'#ffb000':'#ff6a00',{emissive:C(BR?'#ff9d00':'#ff5a00'),emissiveIntensity:BR?.22:.1}),null,arrow)}
const TN=44,TR=8,trailG=new THREE.BufferGeometry();trailG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TN*TR*3),3));trailG.setAttribute('al',new THREE.BufferAttribute(new Float32Array(TN*TR),1));
{const ix=[];for(let i=0;i<TN-1;i++)for(let j=0;j<TR;j++){const a=i*TR+j,b=i*TR+(j+1)%TR;ix.push(a,b,a+TR,b,b+TR,a+TR)}trailG.setIndex(ix)}
const trailM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:C(BR?'#ffc22e':'#ff7a1a')},o:{value:1}},vertexShader:'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float a;uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c*1.15,a*o);}'});
const trail=new THREE.Mesh(trailG,trailM);trail.frustumCulled=false;scene.add(trail);

const needle=t=>{const k=Math.max(0,t-.25);return 8.5*Math.exp(-3.3*k)*Math.cos(5.6*k)*(1-smooth(prog(t,1.15,.35)))};
const wander=t=>needle(t)+.75*Math.sin(3.6*t+.4)*smooth(prog(t,.7,.7));
const loc=(o,p)=>{o.updateWorldMatrix(true,false);return p.applyMatrix4(o.matrixWorld)};
function aPose(i,t){ // t local to scene -> {p, f?, n?, s}
 const o=O[i],K=KEY[i];
 if(K=='sg'){const a=1.1-t*3;return{p:V(2.25*Math.cos(a),2.9+.75*Math.sin(t*2.3+.6),1.0+2.0*Math.sin(a)).add(o),s:1}}
 if(K=='mz'){const u=prog(t,.25,2.1);const p=mazePos(u),q=mazePos(u+.012),q0=mazePos(u-.012);mz.g.updateWorldMatrix(true,false);const f=q.sub(q0);if(f.lengthSq()<1e-9)f.set(0,0,-1);return{p:loc(mz.g,p.clone().setY(.5)),f:f.transformDirection(mz.g.matrixWorld),n:V(0,1,0).transformDirection(mz.g.matrixWorld),s:.72}}
 if(K=='cp'||K=='dc'){const a=SH&&K=='cp'?wander(t):needle(t),g=comp[K];g.updateWorldMatrix(true,false);return{p:loc(g,V(0,0,.42)),f:V(Math.sin(a),Math.cos(a),0).transformDirection(g.matrixWorld),n:V(0,0,1).transformDirection(g.matrixWorld),s:1.42}}
 if(K=='st'){let k=0;while(k<4&&t>=hopT[k+1])k++;const s=steps[k],b=.72;let x,y;if(t<hopT[0]){const u=prog(t,.1,hopT[0]-.1);x=mix(2.7,s.x,u);y=mix(4.5,s.h+b,u*u)}
  else if(k<4){const n=steps[k+1],u=(t-hopT[k])/(hopT[k+1]-hopT[k]);x=mix(s.x,n.x,u);y=mix(s.h,n.h,u)+b+.9*4*u*(1-u)}else{const u=t-hopT[4];x=s.x;y=s.h+b+.35*Math.abs(Math.sin(u*7))*Math.exp(-3*u)}
  return{p:V(x,y,.3).add(o),f:V(-.42,1,.05).normalize(),n:V(.12,.05,1).normalize(),s:1.05}}
 if(K=='tg'){tg.updateWorldMatrix(true,true);const F=V(-.68,-.62,-.55).normalize(),c=loc(tg.f,V(0,0,.5).addScaledVector(F,-.98)),u=prog(t,.12,HIT-.12),from=V(5.2,7.4,9).add(o),e=u*u*u;const p=from.lerp(c,e);p.y+=.5*Math.sin(Math.PI*e);const f=F.transformDirection(tg.f.matrixWorld);return{p,f,n:V(0,.12,1).normalize(),s:1.4}}
 if(K=='l1'||K=='l2'){const w=K=='l1'?[[2.7,5.3,2.2],[-.75,5.0,2.3],[2.75,3.75,2.4],[1.55,2.0,2.6],[1.9,.9,2.6]]:[[2.6,5.4,2.2],[0,5.15,2.3],[2.75,3.85,2.4],[.95,2.0,2.6],[1.6,.9,2.6]],c=w.c||new THREE.CatmullRomCurve3(w.map(p=>V(...p))),u=smooth(prog(t,.15,2.2));return{p:c.getPoint(u).add(o),s:.92}}
 if(K=='l3'){const a=1.2-t*2.3,k=smooth(prog(t,.0,.8));return{p:V(mix(3.4,2.15,k)*Math.cos(a),mix(3.6,2.1,k)+.55*Math.sin(t*2.1),.5+1.5*Math.sin(a)).add(o),s:.95}}
 if(K=='hu'&&BR){const u=smooth(prog(t,2.85,.85)),A_=bx.on(0,4.93,.3,1.65),B_=bx.on(.2,1.3,.3,1.65);return{p:A_.lerp(B_,u).add(V(.5*Math.sin(Math.PI*u),0,0)).add(o),f:V(mix(Math.sin(t*5)*.9,0,smooth(prog(t,2.7,.2)))+.4*Math.sin(Math.PI*u),mix(1,-1,smooth(prog(t,2.7,.25)))*(1-smooth(prog(t,3.6,.3)))+smooth(prog(t,3.6,.3)),.01).normalize(),n:V(0,.05,1),s:mix(.44,.56,u)}}
 if(K=='cta'&&BR){const a=7.5*Math.exp(-4.2*Math.max(0,t-.1))*(1-smooth(prog(t,.7,.3)));bx.btn.updateWorldMatrix(true,false);return{p:loc(bx.btn,V(-.08,0,.42)),f:V(Math.cos(a),Math.sin(a),0),n:V(0,0,1),s:1.35*bx.btn.scale.x}}
 if(K=='ic'){const u=prog(t,.35,1.5),e=smooth(u);return{p:V(mix(2.3,.05,e)+.5*Math.sin(u*6.3)*(1-u),mix(5.7,2.3,e)+.05*Math.sin(t*4),mix(1.6,.5,e)).add(o),f:V(mix(-.9,-.05,e)-.5*Math.sin(u*6.3)*(1-u),mix(.25,-1,smooth(prog(u,0,.35))),0).normalize(),n:V(0,.05,1),s:1}}
 if(K=='hu'){const u=smooth(prog(t,2.85,.85)),k=mix(.5,.6,u);return{p:V(mix(0,.19,u)+.35*Math.sin(Math.PI*u),mix(5.05,1.78,u),mix(.9,.75,u)).add(o),f:V(mix(Math.sin(t*5)*.9,0,smooth(prog(t,2.7,.2)))+.4*Math.sin(Math.PI*u),mix(1,-1,smooth(prog(t,2.7,.25)))*(1-smooth(prog(t,3.6,.3)))+smooth(prog(t,3.6,.3)),.01).normalize(),n:V(0,.05,1),s:k}}
 if(K=='cta'){const a=7.5*Math.exp(-4.2*Math.max(0,t-.1))*(1-smooth(prog(t,.7,.3)));btn.g.updateWorldMatrix(true,false);return{p:loc(btn.g,V(-.08,0,.3)),f:V(Math.cos(a),Math.sin(a),0).transformDirection(btn.g.matrixWorld),n:V(0,0,1).transformDirection(btn.g.matrixWorld),s:1.3*btn.g.scale.x}}
 const k=outCubic(prog(t,0,1.5)),a=mix(2.6,-1.0,k)-Math.PI*.5*(1-k),R=mix(4.2,XR?2.9:2.55,k);return{p:V(R*Math.cos(a)*1.0+.1,mix(5.2,XR?4.75:3.75,k)+.12*Math.sin(t*2.6),mix(3.2,.6,k)+1.2*Math.sin(k*Math.PI)).add(o),f:t>1.0?undefined:undefined,end:smooth(prog(t,.95,.5)),s:1}}
const ci_=sceneAt,seg=(t,pre,dur)=>{const b=nearCut(t);if(b>0){const u=(t-(START[b]-pre))/dur;if(u>=0&&u<=1)return{a:b-1,b,u};if(Math.abs(t-START[b])<pre+dur){const i=t<START[b]?b-1:b;return{a:i,b:i,u:1}}}const i=sceneAt(t);return{a:i,b:i,u:1}};
function aPos(t){const s=seg(t,.3,.52),B=aPose(s.b,t-START[s.b]);if(s.u>=1||s.a==s.b)return B.p;const A=aPose(s.a,t-START[s.a]),w=inOut(s.u),h=Math.sin(Math.PI*w);return A.p.lerp(B.p,w).add(V(0,1.5*h,3.2*h))}
const qOf=(f,n)=>{const y=f.clone().normalize(),x=y.clone().cross(n).normalize(),z=x.clone().cross(y).normalize();return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
function setArrow(t){const p=aPos(t),d=aPos(t+.02).sub(aPos(t-.02));if(d.lengthSq()<1e-8)d.set(0,1,0);const toCam=cam.position.clone().sub(p).normalize();const vq=qOf(d,toCam.lerp(V(0,1,0),.25));
 const s=seg(t,.3,.52),B=aPose(s.b,t-START[s.b]);let q=B.f?qOf(B.f,B.n):vq,sc=B.s;if(B.end)q=vq.clone().slerp(qOf(V(.62,1,0),V(0,.1,1)),B.end);
 if(s.u<1&&s.a!=s.b){const A=aPose(s.a,t-START[s.a]),w=smooth(s.u),qa=A.f?qOf(A.f,A.n):vq;q=qa.clone().slerp(vq,smooth(clamp(w*2.4))).slerp(q,smooth(clamp(w*2.4-1.4)));sc=mix(A.s,B.s,w)}
 arrow.position.copy(p);arrow.quaternion.copy(q);arrow.scale.setScalar(sc);
 // squash on every stair landing
 if(s.b==I.st&&s.u>=1){const lt=t-START[I.st];let k=0;hopT.forEach(h=>{if(lt>=h)k=lt-h});const sq=lt>hopT[0]?.28*Math.exp(-16*k)*Math.cos(k*24):0;arrow.scale.set(sc*(1+sq*.6),sc*(1-sq),sc)}
 // trail: positions over the last .55 s
 const P=trailG.attributes.position,A=trailG.attributes.al,pts=[];for(let i=0;i<TN;i++)pts.push(aPos(t-.05-i/TN*.55));let len=0;for(let i=0;i<TN;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(TN-1,i+1)],tan=b.clone().sub(a);const L=tan.length();if(L<1e-6)tan.set(0,1,0);tan.normalize();const x=tan.clone().cross(Math.abs(tan.y)>.9?V(1,0,0):V(0,1,0)).normalize(),y=tan.clone().cross(x);const f=1-i/(TN-1),r=.085*f*Math.min(1,.4+i*.2);for(let j=0;j<TR;j++){const g=j/TR*6.2832,c=Math.cos(g)*r,s_=Math.sin(g)*r;P.setXYZ(i*TR+j,pts[i].x+x.x*c+y.x*s_,pts[i].y+x.y*c+y.y*s_,pts[i].z+x.z*c+y.z*s_);A.setX(i*TR+j,f*.9)}}
 P.needsUpdate=A.needsUpdate=true;trailM.uniforms.o.value=((s.b==I.cp||SH&&s.b==I.dc)&&s.u>=1)?1-smooth(prog(t-START[s.b],.25,.25))*(1-smooth(prog(t-START[s.b],2.0,.2))):1;}

const shots=[ // from -> to over the bar: [x,y,z],[lookx,looky], roll
 [[1.4,4.7,17.2],[-.5,4.6,15.9],[0,4.3],.02,-.01],
 [[-1.6,6.6,17],[.7,6.2,16.1],[0,4.5],-.025,.015],
 [[1.8,3.4,16.9],[-.7,4.0,15.8],[0,4.4],.03,-.01],
 [[-2.4,5.6,17.1],[1.6,7.0,16],[0,4.5],-.03,.01],
 [[1.5,5.0,17.2],[-.7,4.5,15.9],[0,4.35],.02,-.015],
 [[-1.3,5.0,18.2],[.15,4.8,17.1],[0,4.55],-.02,0]];
if(SH)shots.splice(3,3,[[-1.1,5.2,18.06],[.4,4.6,16.9],[0,4.15],-.015,.005],[[-1.6,3.6,16.9],[.7,4.1,15.8],[0,4.4],-.03,.01],shots[3],shots[4],[[1.4,5.1,18.165],[-.1,4.7,17.22],[0,4.1],.025,0]);
else if(BR){const [sg,,cp,stp,tgt]=shots;shots.splice(0,99,sg,[[1.3,5.6,17.3],[-.5,4.7,16.1],[0,4.45],.02,-.01],[[-1.2,5.0,17.3],[.6,4.2,16.1],[0,4.45],-.02,.01],[[1.2,5.6,17.6],[-.4,4.6,15.9],[0,4.5],.02,0],[[-1.1,5.2,17.2],[.4,4.6,16.1],[0,4.5],-.015,.005],cp,stp,tgt,[[1.4,5.1,17.3],[-.1,4.7,16.4],[0,4.45],.025,0]);shots.forEach(q=>{q[0][2]*=1.05;q[1][2]*=1.05;q[2][1]-=.35})}
if(XR){const [sg,,cp,stp,tgt]=shots;shots.splice(0,9,sg,[[1.2,6.2,17.3],[-.6,3.9,16.3],[0,4.5],.02,-.01],[[-1.1,5.2,17.2],[.4,4.6,16.1],[0,4.5],-.015,.005],cp,stp,tgt,[[1.4,5.1,17.3],[-.1,4.7,16.4],[0,4.45],.025,0])}

const tmpO=new THREE.Object3D();
/* ---------- X-ray look: every closed mesh adds (exit depth - entry depth) * density, like real film ---------- */
const xm=(mu,sh=.3)=>{const m=new THREE.ShaderMaterial({uniforms:{mu:{value:mu},sh:{value:sh}},side:THREE.DoubleSide,transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation,
 vertexShader:'varying vec3 n,p;void main(){vec4 q=vec4(position,1.);vec3 k=normal;\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;k=mat3(instanceMatrix)*k;\n#endif\nq=modelViewMatrix*q;n=normalMatrix*k;p=q.xyz;gl_Position=projectionMatrix*q;}',
 fragmentShader:'varying vec3 n,p;uniform float mu,sh;void main(){float z=length(p),e=1.-abs(dot(normalize(n),p/z));gl_FragColor=vec4((gl_FrontFacing?-z:z)*mu+sh*e*e*e,0.,0.,1.);}'});return m};
const ice={},hu={},set_=(o,mu)=>o.traverse(m=>{if(m.isMesh){m.material=xm(mu,1);m.userData.x=1}});
if(XR||BR){const M_=(q,mu,sh,p,o)=>{const m=mesh(q,xm(mu,sh),p,o);m.userData.x=1;return m},cap=(a,l)=>new THREE.CapsuleGeometry(a,l,8,24),tube=(ps,q,mu,sh,o,n=40)=>{const c=new THREE.CatmullRomCurve3(ps.map(p=>V(...p))),g=new THREE.TubeGeometry(c,n,q,12),A=g.attributes.position,N=g.attributes.normal,ix=[...g.index.array],P=[...A.array],Nn=[...N.array];[[0,1],[n,-1]].forEach(([i,d])=>{const e=c.getPointAt(i/n),t=c.getTangentAt(i/n).multiplyScalar(-d),b=P.length/3;P.push(e.x,e.y,e.z);Nn.push(t.x,t.y,t.z);for(let j=0;j<12;j++){const k=i*13+j;d>0?ix.push(b,k,k+1):ix.push(b,k+1,k)}});const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));G.setIndex(ix);return M_(G,mu,sh,null,o)},ell=(x,y,z,mu,sh,p,o)=>{const m=M_(new THREE.SphereGeometry(1,40,28),mu,sh,p,o);m.scale.set(x,y,z);return m};
 // iceberg: small tip above the waterline, the real mass below it
 if(XR){const g=ice.g=S.ic,WL=3.75,berg=(prof,seg,seed,j)=>{const q=rng(seed),P=[],top=prof[0],bot=prof.at(-1),R=prof.slice(1,-1).map(([y,rad],i)=>[...Array(seg).keys()].map(k=>{const a=(k+(i%2)*.5+(q()-.5)*.5)/seg*Math.PI*2,rr=rad*(1+(q()-.5)*j);return V(Math.cos(a)*rr,y+(q()-.5)*.22,Math.sin(a)*rr*.72)}));const T=V(top[1],top[0],0),B=V(bot[1],bot[0],0),f=(a,b,c)=>P.push(...a.toArray(),...b.toArray(),...c.toArray());
   for(let k=0;k<seg;k++){const n=(k+1)%seg;f(T,R[0][n],R[0][k]);f(B,R.at(-1)[k],R.at(-1)[n]);for(let i=0;i<R.length-1;i++){const a=R[i][k],b_=R[i][n],c=R[i+1][k],d=R[i+1][n];if(i%2){f(a,b_,d);f(a,d,c)}else{f(a,b_,c);f(b_,d,c)}}}
   const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.computeVertexNormals();return G};
  M_(berg([[5.35,.15],[4.75,.42],[4.2,.72],[3.75,1.05],[3.1,1.85],[2.3,2.35],[1.5,2.05],[.8,1.3],[.3,.7],[-.15,-.1]],11,7,.34),.17,1.0,null,g);
  M_(berg([[4.4,.05],[3.7,.45],[3,1.0],[2.2,1.4],[1.4,1.1],[.8,.55],[.35,0]],8,21,.4),.13,.5,null,g);
  ice.core=new THREE.Group();ice.core.position.set(.05,2.3,0);g.add(ice.core);M_(berg([[.62,.05],[.3,.36],[-.05,.5],[-.35,.34],[-.68,0]],7,5,.3),.9,.7,null,ice.core);
  const w=M_(rbox(26,.06,9,.03),.6,.2,[0,WL,0],g);M_(new THREE.BoxGeometry(26,7,9),.024,0,[0,WL-3.55,0],g);
  ice.l1=label('i1',M.white,g,.6,[-2.0,4.75,.4],.6);set_(ice.l1,25);ice.l2=label('i2',M.white,g,1.05,[.05,.93,.5],.7);set_(ice.l2,22);
  {const l=M_(cap(.014,.95),9,.2,[-.92,4.68,.3],g);l.rotation.z=Math.PI/2-.12;ice.lead=l}
  ice.rip=[0,1,2].map(()=>{const m=M_(new THREE.TorusGeometry(1,.02,8,90),5,.3,[.3,WL+.03,.4],g);m.rotation.x=Math.PI/2;return m});
  const q=rng(9);ice.bub=[...Array(26)].map(()=>({m:M_(new THREE.SphereGeometry(.05+.06*q(),14,10),1.6,.9,null,g),x:(q()-.5)*1.4,p:q(),z:.6+q()}))}
 // human: thorax and skull; the maze sits in the head, the answer in the chest
 {const g=hu.g=new THREE.Group();S.hu.add(g);
  ell(.98,1.24,1.02,.13,.34,[0,4.28,0],g);{const n=M_(cap(.5,.9),.12,.2,[0,2.85,0],g)};{const n=M_(cap(.52,3.1),.13,.3,[0,2.0,-.05],g);n.rotation.z=Math.PI/2}ell(1.72,1.8,.85,.13,.13,[0,.85,0],g);[-1,1].forEach(x=>{const a=M_(cap(.4,2.1),.16,.3,[x*2.12,.75,-.05],g);a.rotation.z=x*.07});
  // skull
  ell(.83,.86,.92,.95,.75,[0,4.72,0],g);ell(.755,.785,.84,-1.0,.2,[0,4.72,0],g);ell(.56,.52,.5,.5,.2,[0,3.86,.2],g);
  [-1,1].forEach(x=>{ell(.24,.21,.3,-1.1,0,[x*.32,4.2,.55],g);const t=M_(new THREE.TorusGeometry(.25,.045,12,50),3.2,.4,[x*.32,4.2,.6],g);t.scale.y=.86;tube([[x*.56,4.12,.45],[x*.74,4.08,.1],[x*.76,4.2,-.2]],.055,2.6,.4,g)});
  ell(.1,.2,.2,-1.5,0,[0,3.9,.65],g);tube([[-.7,4.05,-.15],[-.66,3.6,0],[-.44,3.22,.35],[0,3.06,.5],[.44,3.22,.35],[.66,3.6,0],[.7,4.05,-.15]],.105,2.6,.5,g,70);
  for(let i=0;i<9;i++)for(const [y,h] of [[3.57,.17],[3.38,.15]]){const a=(i-4)*.2;M_(rbox(.085,h,.09,.03),8,.3,[Math.sin(a)*.44,y,.2+Math.cos(a)*.4],g)}
  // spine, collar bones, shoulder blades, arms
  for(let i=0;i<17;i++){const y=2.92-i*.185,w=i<5?.36:.4+i*.008;M_(rbox(w,.135,.32,.05),2.1,.45,[0,y,-.35],g);M_(rbox(.1,.1,.2,.03),4,.2,[0,y-.02,-.55],g)}
  [-1,1].forEach(x=>{tube([[x*.14,2.02,.35],[x*.6,2.2,.4],[x*1.15,2.22,.15],[x*1.72,2.36,-.1]],.075,3.2,.5,g);const sc=ell(.42,.68,.07,2.0,.5,[x*1.32,1.45,-.45],g);sc.rotation.z=x*.22;ell(.25,.25,.25,1.5,.6,[x*1.86,2.02,-.05],g);const a=new THREE.Group();a.position.set(x*1.98,2.05,-.05);a.rotation.z=Math.PI+x*.07;g.add(a);M_(cap(.13,1.9),3,.55,[0,1.15,0],a);M_(cap(.07,1.6),-3.2,.1,[0,1.2,0],a)});
  for(let i=0;i<10;i++){const y=1.98-i*.225,w=.72+.66*Math.sin(Math.min(1,(i+1)/7.5)*Math.PI/2),fr=i<7?.16:.16+(i-6)*.22;[-1,1].forEach(x=>tube([[x*.15,y,-.42],[x*w*.62,y+.07,-.62],[x*w,y-.18,-.1],[x*w*.8,y-.42,.42],[x*fr,y-.5,.62]],.05,3.0,.45,g,46))}
  M_(rbox(.22,1.45,.1,.05),2.6,.4,[0,1.0,.62],g);
  // heart
  const s=new THREE.Shape();s.moveTo(0,-.5);s.bezierCurveTo(-.2,-.3,-.56,-.05,-.56,.2);s.bezierCurveTo(-.56,.5,-.16,.56,0,.26);s.bezierCurveTo(.16,.56,.56,.5,.56,.2);s.bezierCurveTo(.56,-.05,.2,-.3,0,-.5);const hg=new THREE.ExtrudeGeometry(s,{depth:.14,bevelThickness:.14,bevelSize:.1,bevelSegments:10,curveSegments:40});hg.translate(0,0,-.07);hu.heart=M_(toCreasedNormals(hg,.8),1.5,.7,[.2,1.35,.3],g);
  // call-outs, one per beat, each pointing at its place on the film
  if(XR)hu.tags=[['h1',.58,[2.05,5.45],[.36,5.0],1.25],['h2',.5,[-2.02,5.5],[-.33,4.42],1.875],['h3',.58,[2.05,4.45],[.7,4.55],2.5],['h4',.47,[-2.02,4.5],[-.62,2.2],3.125],['h5',.68,[-2.02,3.45],[.02,1.85],3.75]].map(([id,sz,p,q,at])=>{const L=label(id,M.white,S.hu,sz,[p[0],p[1],.5],.6);set_(L,14/sz);const d=Math.sign(p[0]),A=V(p[0]-d*(d<0?.92:.7),p[1]-.38,.5),B=V(q[0],q[1],.7),dir=B.clone().sub(A),len=dir.length(),W=new THREE.Group();W.position.copy(A);W.quaternion.setFromUnitVectors(V(0,1,0),dir.clone().normalize());S.hu.add(W);const c=M_(new THREE.CylinderGeometry(.017,.017,len,10),16,.3,[0,len/2,0],W),dot=M_(new THREE.SphereGeometry(.075,18,14),9,.6,[0,len,0],W);return{L,W,c,dot,len,at}});
  // maze in the head
  const mg=hu.mz=new THREE.Group();mg.position.set(0,4.93,.3);mg.rotation.x=Math.PI/2;mg.scale.setScalar(.2);g.add(mg);const IM=new THREE.InstancedMesh(rbox(mz.c+.2,.6,.2,.09),xm(9,.3),mz.w.length);mz.w.forEach(([[x,z],q],k)=>{tmpO.position.set(x,0,z);tmpO.rotation.set(0,q*Math.PI/2,0);tmpO.updateMatrix();IM.setMatrixAt(k,tmpO.matrix)});IM.frustumCulled=false;IM.userData.x=1;mg.add(IM);
 }
}
const films=[],FILM=`vec3 film(float v){vec3 c=mix(vec3(.004,.014,.032),vec3(.012,.085,.165),smoothstep(0.,.18,v));c=mix(c,vec3(.06,.36,.56),smoothstep(.12,.45,v));c=mix(c,vec3(.46,.79,.92),smoothstep(.4,.72,v));return mix(c,vec3(.97,1.,1.),smoothstep(.68,.97,v));}`;
if(BR){const x1=o=>o.traverse(m=>{if(m.isMesh){m.layers.set(1);m.castShadow=false}});
 hu.g.scale.setScalar(.8);hu.g.position.y=.62;x1(hu.g);
 // iceberg, a denser heart inside it, and a bright core at the very bottom
 if(!SH){const ig=bx.ice.geometry,X_=(g,mu,sh,p,k)=>{const m=mesh(g,xm(mu,sh),p,scene);m.scale.set(...k);x1(m);return m};
 X_(ig,.12,1.5,[O[1].x,0,-4.9],[1.15,1,1]);X_(ig,.13,1.1,[O[1].x+.1,-1.4,-4.9],[.62,.94,.62]);
 bx.core=X_(new THREE.OctahedronGeometry(1.5,0),.5,.8,[O[I.l3].x,DEEP+2.6,-4.9],[1,1.25,1]);bx.seeds=[...Array(12)].map((_,i)=>X_(new THREE.OctahedronGeometry(.3+.12*(i%3),0),1.1,1.2,[O[1].x+(i%2?1:-1)*(.35+.3*(i%3)),-3-i*2.35,-4.5],[1,1.2,1]))}
 // the film: a gold frame whose glass shows the X-ray render at the same place on screen
 const mk=(w,h,o)=>{const g=new THREE.Group();o.add(g);const rr=(S_,w,h,q)=>{S_.moveTo(-w+q,-h);S_.lineTo(w-q,-h);S_.absarc(w-q,-h+q,q,-Math.PI/2,0);S_.lineTo(w,h-q);S_.absarc(w-q,h-q,q,0,Math.PI/2);S_.lineTo(-w+q,h);S_.absarc(-w+q,h-q,q,Math.PI/2,Math.PI);S_.lineTo(-w,-h+q);S_.absarc(-w+q,-h+q,q,Math.PI,Math.PI*1.5);return S_};
  const a=rr(new THREE.Shape(),w/2,h/2,.42);a.holes.push(rr(new THREE.Path(),w/2-.16,h/2-.16,.3));const e=new THREE.ExtrudeGeometry(a,{depth:.14,bevelThickness:.09,bevelSize:.07,bevelSegments:6,curveSegments:16});mesh(toCreasedNormals(e,.7),M.orange,[0,0,-.07],g);
  const m=new THREE.ShaderMaterial({uniforms:{t:{value:null},r:{value:new THREE.Vector2(W,H)},f:{value:0},sc:{value:2},th:{value:0}},vertexShader:'varying vec2 q;void main(){q=position.xy/vec2('+(w/2).toFixed(3)+','+(h/2).toFixed(3)+');gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform sampler2D t;uniform vec2 r;uniform float f,sc,th;'+FILM+`float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   void main(){float v=1.-exp(-max(texture2D(t,gl_FragCoord.xy/r).r,0.)),base=.06+.16*exp(-dot(q,q)*1.1),y=q.y-sc,b=th*(exp(-y*y*2600.)*.5+(y>0.?exp(-y*3.5)*.16:0.));v=1.-(1.-v)*(1.-base)*(1.-b);v+=(hh(floor(gl_FragCoord.xy/1.6)+f*17.)-.5)*.03;gl_FragColor=vec4(pow(film(clamp(v,0.,1.)),vec3(2.1))*1.06,1.);}`});
  const pl=new THREE.Mesh(new THREE.ShapeGeometry(rr(new THREE.Shape(),w/2-.1,h/2-.1,.36),16),m);g.add(pl);
  mesh(rbox(1.75,.56,.3,.13),M.navy,[0,h/2+.02,.06],g);label('y2',M.white,g,1.3/TX.y2.width,[0,h/2+.0,.24],.4);films.push({g,m});return films.at(-1)};
 if(!SH)bx.fi=mk(6.3,5.3,scene);bx.fh=mk(5.7,5.4,S.hu)}
let hud,hudK=0;const btn={},PRESS=1.25,hudM=new THREE.MeshBasicMaterial({depthTest:false,fog:false,transparent:true});
if(BR&&!SH){hud=new THREE.Group();const q_=5/TX.nm.width;for(const q of TX.nm.words){const m=mesh(q.geo,hudM,[q.x*q_,0,0],hud,{cast:false});m.scale.setScalar(q_);m.receiveShadow=false;m.renderOrder=99}scene.add(hud)}
if(XR){ // play button: the arrow docks in it and becomes the play sign, then a hand presses it
 const g=btn.g=new THREE.Group();g.position.set(0,2.35,0);S.cta.add(g);const M_=(q,mu,sh,p,o)=>{const m=mesh(q,xm(mu,sh),p,o);m.userData.x=1;return m};
 M_(rbox(3.7,2.55,.5,.24),.95,.6,null,g);M_(rbox(3.3,2.15,.2,.09),-.7,.25,[0,0,.05],g);
 [[-1.6,.98],[1.6,.98],[-1.6,-.98],[1.6,-.98]].forEach(([x,y])=>M_(disc(.09,.3,.03),7,.3,[x,y,.05],g));
 // coil + leads behind the sign
 [.62,.74,.86].forEach(R=>M_(new THREE.TorusGeometry(R,.022,10,70),6,.1,[0,0,-.12],g));[-1,1].forEach(x=>{const l=M_(new THREE.CapsuleGeometry(.025,.62,6,10),7,.1,[x*1.2,0,-.12],g);l.rotation.z=Math.PI/2});
 btn.ring=M_(new THREE.TorusGeometry(1,.045,12,90),1.6,.3,[0,0,.2],g);
 const bone=(L,R,o,x=0,y=0)=>{const pr=(l,k,c)=>{const a=[];for(let i=0;i<=44;i++){const t=i/44,e=Math.abs(2*t-1);a.push(new THREE.Vector2(k*(.56+c*e**3.2)*Math.sqrt(Math.max(0,1-e**16)),(t-.5)*l))}return new THREE.LatheGeometry(a,28)};M_(pr(L,R,.46),5.2,.6,[x,y+L/2,0],o);M_(pr(L*.74,R*.62,.2),-4.2,.12,[x,y+L/2,0],o)};
 const flesh=(R,L,o,x=0,y=0,mu=.5)=>M_(new THREE.CapsuleGeometry(R,L,10,28),mu,.3,[x,y+L/2,0],o);
 const h=btn.h=new THREE.Group();S.cta.add(h);h.scale.setScalar(1.06);h.rotation.set(-.2,-.1,.2);
 const F=[[-.45,.86,.1,.98,[.64,.4,.3],[.1,.06,.03]],[-.13,.9,.02,.96,[.68,.44,.3],[1.25,1.5,.7]],[.18,.86,-.08,.88,[.62,.42,.29],[1.3,1.5,.7]],[.46,.78,-.2,.8,[.5,.32,.26],[1.3,1.5,.7]]];
 F.forEach(([x,y,a,mc,ph,bd],k)=>{let o=new THREE.Group();o.position.set(x,y,0);o.rotation.z=a;h.add(o);bone(mc,.135,o);let L=mc;ph.forEach((l,j)=>{const n=new THREE.Group();n.position.y=L+.035;n.rotation.x=-bd[j];o.add(n);bone(l,.118-.016*j,n);flesh(.17-.012*j,l-.02,n,0,0,.55);o=n;L=l});if(!k)btn.tip=n_=>{const e=new THREE.Vector3(0,L+.12,0);return e.applyMatrix4(o.matrixWorld)}});
 {let o=new THREE.Group();o.position.set(-.52,.42,.02);o.rotation.z=.95;h.add(o);bone(.62,.14,o);let L=.62;[[.46,-.35],[.36,-.3]].forEach(([l,b])=>{const n=new THREE.Group();n.position.y=L+.03;n.rotation.z=b;o.add(n);bone(l,.115,n);flesh(.175,l-.03,n,0,0,.55);o=n;L=l})}
 [[-.42,.62],[-.16,.64],[.1,.64],[.38,.6],[-.34,.34],[-.08,.32],[.16,.32],[.38,.36]].forEach(([x,y],i)=>{const c=M_(new THREE.SphereGeometry(.145,20,16),2.6,.55,[x,y,0],h);c.scale.set(1,.92+.12*(i%2),.8)});
 {const a=new THREE.Group();a.position.set(-.18,.16,0);a.rotation.z=Math.PI+.03;h.add(a);bone(4.4,.25,a);const u=new THREE.Group();u.position.set(.32,.12,-.05);u.rotation.z=Math.PI-.03;h.add(u);bone(4.3,.17,u);flesh(.52,3.6,a,-.24,.35,.3)}
 M_(rbox(1.34,1.5,.42,.2),.6,.35,[0,1.18,0],h);
}
if(XR){
 const add=(g,mu,sh,p,parent)=>{const m=mesh(g,xm(mu,sh),p,parent);m.userData.x=1;return m},rod=(r_,l)=>new THREE.CapsuleGeometry(r_,l,6,14);
 const set=(o,mu,sh)=>o.traverse(m=>{if(m.isMesh&&!m.userData.x){m.material=xm(mu,sh);m.userData.x=1}});
 [sky,floor].forEach(o=>o.visible=false);scene.traverse(o=>{if(o.isMesh&&(o.material===coneM||o.material.map===blobT))o.visible=false});
 // lettering: density scales with letter size so every line exposes the same; key lines are denser
 lines.forEach(l=>set(l.g,(l.ws[0].material===M.navy?7.6:l.ws[0].material===M.white?10:11.6)/l.s,1.1));
 // 1: boards, and a steel core in the post
 boards.forEach(b=>{b.p.children[0].material=xm(.7,.5);b.p.children[0].userData.x=1;set(b.p.children[1],24,1)});
 S.sg.children.forEach(o=>{if(o.isMesh&&!o.userData.x&&o.visible)set(o,.9,.45)});add(rod(.04,4.1),2.6,.15,[0,2.2,0],S.sg);
 // 2: maze
 set(mz.I,1.7,.35);set(mz.g,.35,.4);
 // 3: compass, with its bearing and gear
 cp.children.forEach(o=>{const m=o.material,g=o.geometry;if(o.isGroup)set(o,26,1);else if(m===M.dial)set(o,.42,.35);else if(m===M.orange)set(o,2.1,.55);else set(o,9,.4)});
 for(let i=0;i<14;i++){const a=i/14*Math.PI*2,t=add(rbox(.13,.2,.08,.03),5,.2,[Math.sin(a)*.66,Math.cos(a)*.66,-.2],cp);t.rotation.z=-a}add(new THREE.TorusGeometry(.58,.045,10,70),5,.2,[0,0,-.2],cp);
 set(S.cp,.8,.4);
 // 4: steps get rebar
 steps.forEach((s,i)=>{s.m.material=xm(.2+.05*i,.45);s.m.userData.x=1;[-.28,.28].forEach(x=>[-.6,.6].forEach(z=>add(rod(.032,Math.max(.1,s.h-.34)),9,.2,[x,0,z],s.m)))});
 // 5: rings alternate (hollow layers subtract)
 tg.f.children.forEach((o,i)=>{if(o===ring)return;set(o,[.55,1.9,-1.75,1.9,-1.2][i],.4)});set(tg,2.2,.4);conf.forEach((c,i)=>set(c.m,i%3?3.4:2.2,.3));
 set(arrow,6.5,.5);ring.material=xm(1.6,.3);
 trail.material=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,uniforms:trailM.uniforms,vertexShader:trailM.vertexShader,fragmentShader:'varying float a;uniform float o;void main(){gl_FragColor=vec4(a*o*.7,0.,0.,1.);}'});
 scene.traverse(o=>{if(!o.isMesh||o.userData.x||!o.visible)return;if(o.material===hillM){o.material=xm(.0085,.1)}else if(o.material===routeM)o.material=xm(.55,.12)});
 // signature that stays under the picture
 hud=new THREE.Group();{const s=5/TX.nm.width;for(const q of TX.nm.words){const m=mesh(q.geo,xm(9/s*.42,.5),[q.x*s,0,0],hud);m.scale.setScalar(s)}}scene.add(hud);
 shots.forEach(s=>{s[0][2]*=1.05;s[1][2]*=1.05;s[2][1]-=.35});
}

/* ---------- camera ---------- */
function shot(i,t){const s=shots[i],u=t/LEN[i],k=u<0?u*1.0:u>1?1+(u-1)*(XR?.55:1):mix(u,outCubic(u),.45),a=s[0],b=s[1];return{p:V(mix(a[0],b[0],k),mix(a[1],b[1],k),mix(a[2],b[2],k)).add(O[i]),l:V(s[2][0],s[2][1],0).add(O[i]),r:mix(s[3],s[4],k)}}
function camAt(t){const s=seg(t,.24,.56);let c=shot(s.b,t-START[s.b]),w=1;if(s.u<1&&s.a!=s.b){const a=shot(s.a,t-START[s.a]);w=inOut(s.u);const h=Math.sin(Math.PI*w);c={p:a.p.lerp(c.p,w).add(V(0,.8*h,3.5*h)),l:a.l.lerp(c.l,w).add(O[s.a].x==O[s.b].x?V(0,-3*h,0):V(-3*h,0,0)),r:mix(a.r,c.r,w)+(s.b%2?1:-1)*.1*h}}
 const shake=(t0,a)=>{const k=t-t0;return k<0?0:a*Math.exp(-9*k)*Math.sin(k*70)};const y=shake(START[I.tg]+HIT,.16)+(I.bc<0?shake(START[I.cta]+PRESS,.05):shake(START[I.bc]+LAND,.14));c.p.y+=y;c.l.y+=y*.8;return{...c,s,w}}

/* ---------- state for time t ---------- */
const tmp=new THREE.Object3D(),_c=C('#fff');
function setTime(t,jx,jy,lens,lj){
 const c=camAt(t),ly=c.l.y;if(CR){const o=O[c.s.b];c.p=V(0,5.0,15.69).add(o);c.l=V(0,4.55,0).add(o);c.r=0}
 if(SH){const u=smooth(prog(t-START[I.cp],0,2.3)),m=moods[I.cp],[a,b]=DAWN;for(const k in m)m[k].isColor?m[k].copy(a[k]).lerp(b[k],u):m[k]=mix(a[k],b[k],u);haloM.uniforms.k.value=.06+.62*u;halo.position.set(0,mix(-1.5,2.6,u),-23)}
 const mA=moods[c.s.a],mB=moods[c.s.b],w=c.s.u<1&&c.s.a!=c.s.b?smooth(c.w):1,L=(k,o)=>o.copy(mA[k]).lerp(mB[k],w),n=k=>mix(mA[k],mB[k],w);
 L('top',sky.material.uniforms.a.value);L('hor',sky.material.uniforms.b.value);L('hor',scene.fog.color);L('floor',floorM.color);L('hill',hillM.color);L('route',routeM.color);scene.environmentIntensity=n('env');key.intensity=n('key');L('keyC',key.color);
 const nt=i=>SH&&i==I.cp?mix(.9,.28,smooth(prog(t-START[I.cp],0,2.3))):+(i<=I.mz),dark=SH?mix(nt(c.s.a),nt(c.s.b),w):(c.s.b==I.cp?w:0)+(c.s.a==I.cp&&c.s.b!=I.cp?1-w:0);
 if(SH){glow.intensity=30*dark;glow.position.copy(aPos(t)).add(V(0,.35,1.7));arrow.m.material.emissiveIntensity=.22+.68*dark;const lt=t-START[I.dc];dawn.rotation.z=lt*.16;dawn.scale.setScalar(Math.max(.001,outCubic(prog(lt,-.08,.7))))}coneM.uniforms.k.value=.5*dark;rim.intensity=mix(.6,1.6,dark);rim.color.set('#ffe9d6').lerp(_c.set('#9db8ff'),dark);
 sky.position.copy(c.p);
 const f=c.l.clone();key.target.position.copy(f);key.position.copy(f).add(V(9+lj[0]*1.6,19.5,18+lj[1]*1.6));rim.target.position.copy(f);rim.position.copy(f).add(V(-7,6,-10));
 st.forEach((g,i)=>g.visible=i==c.s.a||i==c.s.b);hills.forEach(m=>m.visible=!XR||!(m.userData.st==I.ic||m.userData.st==I.hu));
 // camera, with thin-lens offset
 if(CR){routeM.visible=false;arrow.visible=trail.visible=![I.l1,I.l3,I.cta].includes(c.s.b);bx.suns.forEach(m=>m.position.set(-7.6,5.6,-17))}
 cam.position.copy(c.p);cam.up.set(0,1,0);cam.lookAt(c.l);cam.rotateZ(c.r);const D=c.p.distanceTo(c.l),q=cam.quaternion.clone();cam.position.add(V(lens[0],lens[1],0).applyQuaternion(q));
 cam.setViewOffset(W,H,jx+lens[0]*0,jy,W,H);cam.updateProjectionMatrix();const pm=cam.projectionMatrix.elements;pm[8]-=lens[0]/D*pm[0];pm[9]-=lens[1]/D*pm[5];cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
 // text pops; carousel pages set the headline in one row
 const page=l=>{const g=l.g;g.rotation.y=0;g.visible=!['v3c','v3d'].includes(l.id);if(l.id=='nm')return;
  const small=l.id=='v3a',first=small||l==lines.find(q=>q.i==l.i),film=l.i==I.hu;g.scale.setScalar(Math.min((film?6.3:7.2)/TX[l.id].width,small?1.05:l.i==I.l3?1.72:first?1.62:1.85)/l.s);g.position.y=l.i==I.l3?(small?9.12:7.72):first?8.8:film?7:6.62};
 for(const l of lines){if(!st[l.i].visible)continue;const lt=t-START[l.i];if(CR)page(l);l.ws.forEach((m,k)=>{const u=prog(lt,l.at+k*.1,.42),e=back(u,2.1);m.scale.setScalar(Math.max(1e-4,l.s*e));m.position.y=(1-outCubic(u))*-1.5+.05*Math.sin(t*2.4+k+l.y);m.rotation.x=(1-outCubic(u))*-1.4;m.rotation.y=.05*Math.sin(t*1.7+l.y)})}
 // 1
 if(S.sg.visible)boards.forEach(b=>{b.p.rotation.y=b.yaw+.3*Math.sin(t*(2.6+b.k*.5)+b.k*1.9)+(b.k%2?-1:1)*2.4*Math.exp(-4.5*(t+.34))});
 // 2
 if(S.mz.visible){const lt=t-START[I.mz];mz.g.rotation.z=.0;mz.g.rotation.y=mix(.24,-.06,smooth(prog(lt,0,2.5)));mz.w.forEach(([[x,z],r],k)=>{const u=back(prog(lt,.02+.028*Math.hypot(x+3,z-3)*1.6,.38),1.6);tmp.position.set(x,mix(-.35,.26,u),z);tmp.rotation.set(0,r*Math.PI/2,0);tmp.scale.set(1,Math.max(.02,u),1);tmp.updateMatrix();mz.I.setMatrixAt(k,tmp.matrix)});mz.I.instanceMatrix.needsUpdate=true}
 // 3
 for(const K in comp)if(S[K].visible){const lt=t-START[I[K]],cp=comp[K];cp.scale.setScalar(Math.max(.01,.9*back(prog(lt,-.05,.45),1.5)));cp.rotation.y=.26*Math.cos(lt*1.5)*1;cp.rotation.z=.05*Math.sin(lt*9)*Math.exp(-2*Math.max(0,lt))}
 // 4
 if(S.st.visible){const lt=t-START[I.st];steps.forEach((s,k)=>{const u=back(prog(lt,hopT[k]-.36,.32),1.5),k2=lt-hopT[k],d=k2>0?-.13*Math.exp(-9*k2)*Math.cos(k2*20):0;s.m.scale.y=Math.max(.01,u);s.m.position.y=s.h/2*u+d})}
 // 5
 if(S.tg.visible){const lt=t-START[I.tg],k=lt-HIT;tg.scale.setScalar(Math.max(.01,back(prog(lt,-.05,.42),1.5)));tg.rotation.x=k>0?-.2*Math.exp(-4.5*k)*Math.sin(k*17):0;ring.visible=k>0&&k<.55;if(ring.visible){const e=outCubic(k/.55);ring.scale.setScalar(.4+3.1*e);ring.position.z=.75;ring.material.opacity=(1-e)}
  conf.forEach(c=>{c.m.visible=k>0;if(k>0){const q=1-Math.exp(-2.6*k);c.m.position.set(c.v.x*q/2.0,2.7+c.v.y*q/2.0-2.6*k*k,.8+c.v.z*q/2.4);c.m.rotation.set(c.r.x*k,c.r.y*k,c.r.z*k);c.m.scale.setScalar(clamp(k*14)*(1-smooth(prog(k,1.2,.7)))+1e-4)}})}
 // 6
 if(S.bc.visible){const lt=t-START[I.bc],L0=LAND,k=lt-L0;let y=0,sq=0;if(k<0){const u=clamp(-k/.42);y=9*u*u}else{const a=.36;y=k<a?1.05*4*(k/a)*(1-k/a)*.6:0;sq=.16*Math.exp(-9*k)*Math.cos(k*26)}bc.position.y=y;bc.position.z=k<0?-7*clamp(-k/.3):0;bc.scale.set(1+sq*.5,1-sq,1+sq*.5).multiplyScalar(XR?1.27:1);bc.rotation.y=mix(-.75,-.2,outCubic(prog(lt,0,1.2)))+.05*Math.sin(t*1.3);bc.rotation.z=k<0?.12:.12*Math.exp(-7*k)*Math.cos(k*15);bc.blob.material.opacity=.6*clamp(1-y/6);
  const s=back(prog(lt,.88,.36),2.4);cross.scale.setScalar(Math.max(.001,s));cross.rotation.z=(1-outCubic(prog(lt,.88,.45)))*-2.2;const cs=back(prog(lt,1.18,.38),1.9)*(1+.035*Math.max(0,Math.sin((lt-1.875)*Math.PI*2/.625))*(lt>1.875?1:0));ctaG.scale.setScalar(Math.max(.001,cs))}
 if(BR){bx.clouds.forEach((q,i)=>q.g.position.x=q.x+.5*Math.sin(t*.5+i));if(arrow.m)arrow.m.material.color.set('#ffb000').lerp(_c.set('#2a1600'),SH?dark:0).lerp(_c.set('#ffffff'),c.s.b==I.cta?smooth(prog(t-START[I.cta],-.1,.5)):0),arrow.m.material.emissive.set('#ff9d00').lerp(_c.set('#ff9500'),SH?dark:0).lerp(_c.set('#ffffff'),c.s.b==I.cta?smooth(prog(t-START[I.cta],-.1,.5)):0);
  for(const K of ['l1','l2'])if(S[K].visible){const lt=t-START[I[K]];bx.pills[K].forEach((g,i)=>{const e=back(prog(lt,.45+i*.3125,.38),2.2);g.scale.setScalar(Math.max(.001,e));g.rotation.set(.04*Math.sin(t*2+i),.12*Math.sin(t*1.6+i*2),(i%2?-.05:.05)+.03*Math.sin(t*2.2+i));g.position.y+=0})}
  if(S.l1.visible)bx.rip.forEach((m,k)=>{const u=((t*.45+k/3)%1+1)%1;m.scale.set(2.3+3.2*u,1.5+2.4*u,1);m.material.opacity=.75*(1-u)});
  if(S.l2.visible)bx.fish.forEach((f,i)=>{const x=(((t*f.v+f.p)%11)+11)%11-5.5;f.g.position.set(f.d*x*-1,f.y+.12*Math.sin(t*3+i),f.z);f.g.rotation.y=(f.d>0?0:Math.PI)+.22*Math.sin(t*9+i)});
  if(S.l2.visible||S.l3.visible)bx.bub.forEach(b=>{const u=((t*b.v+b.p)%1+1)%1;b.m.position.set(b.x+.15*Math.sin(u*12+b.p*9),u*11-1,b.z)});
  if(S.l3.visible){const lt=t-START[I.l3],bt=((lt/.625)%1+1)%1,j=lt>.9?Math.abs(Math.sin(Math.PI*bt)):0;bx.me.scale.setScalar(Math.max(.001,1.08*back(prog(lt,.35,.45),2)));bx.me.position.y=.5+.32*j;bx.me.rotation.y=.25*Math.sin(t*1.8);if(CR){bx.me.position.y=.6;bx.me.rotation.y=0}bx.rays.rotation.z=-t*.35;bx.rays.scale.setScalar(Math.max(.001,back(prog(lt,.55,.6),1.3)*(1+.03*j)));bx.rays.children[0].material.opacity=.85}
  bx.stars.forEach((q,i)=>{if(q.tw!==undefined){q.m.scale.setScalar(q.k*(1+.45*Math.sin(t*4+q.tw))*(q.dawn?Math.max(.001,1-smooth(prog(t-START[I.cp],.5,1.6))):1));return}if(SH)return;const lt=t-START[I.l3];q.m.scale.setScalar(Math.max(.001,q.k*1.6*back(prog(lt,q.at,.4),2.4)));q.m.rotation.set(0,.5*Math.sin(t*2+i),t*.7*(i%2?1:-1));q.m.position.y=q.y+.14*Math.sin(t*2.4+i)});
  if(!SH){const ti=t-START[I.l1],kin=back(prog(ti,1.45,.6),1.1),on=t>START[I.l1]+(CR?2.4:1.4)&&t<START[I.l3]+5.4;bx.fi.g.visible=on;if(on){const lt=t-START[ci_(t)],y3=smooth(prog(t-START[I.l3],-.24,.56));bx.fi.g.scale.y=mix(1,.92,y3);bx.fi.g.position.set(O[I.l1].x+9.5*(1-kin),ly-4.1+mix(2.72,2.55,y3)+.03*Math.sin(t*2),-2.2);bx.fi.g.rotation.z=-.05*(1-kin)+.008*Math.sin(t*1.7);if(CR)bx.fi.g.children.slice(-2).forEach(m=>m.visible=c.s.b!=I.l3);bx.fi.m.uniforms.sc.value=1.1-2.3*prog(lt,.35,1.5);bx.fi.m.uniforms.th.value=ci_(t)==I.l1?0:1}
   bx.core.rotation.y=t*.8;bx.seeds.forEach((m,i)=>{m.rotation.y=t*(.6+.1*i);m.rotation.z=.3*Math.sin(t+i)})}
  if(S.hu.visible){const lt=t-START[I.hu],bt=((lt/.625)%1+1)%1,beat=Math.exp(-9*bt)+.6*Math.exp(-9*Math.abs(bt-.28)),on=smooth(prog(lt,3.6,.2)),k=back(prog(lt,.42,.62),1.0),ry=.07*Math.sin(lt*1.1-.9);bx.hu.rotation.y=hu.g.rotation.y=ry;hu.heart.scale.setScalar(1+.05*beat+on*.16*beat);hu.heart.material.uniforms.mu.value=1.1+on*(.5+1.1*beat);bx.eyes.forEach(m=>m.scale.y=Math.abs(lt-.3)<.06?.12:1);
   bx.fh.g.position.set(9.5*(1-k),2.92,1.25);bx.fh.g.rotation.z=-.05*(1-k)+.006*Math.sin(t*1.7);bx.fh.m.uniforms.sc.value=1.1-2.3*prog(lt,1.0,2.6);bx.fh.m.uniforms.th.value=1;
   bx.tags.forEach((h,k)=>{const u=prog(lt,h.at-.05,.34),e=outCubic(prog(lt,h.at-.22,.3));h.L.scale.setScalar(Math.max(.001,back(u,2.1)));h.L.rotation.z=.02*Math.sin(t*1.6+k);h.W.visible=e>0;h.c.scale.y=Math.max(.001,e);h.c.position.y=h.len/2*e;h.dot.position.y=h.len*e});
   if(SH){const k=lt-4.375,L=bx.tags[5].L.position;bx.more.forEach(q=>{q.m.visible=k>0&&k<1.3;if(q.m.visible){const w_=1-Math.exp(-4*k);q.m.position.set(L.x+Math.cos(q.a)*q.v*w_*1.25,L.y+Math.sin(q.a)*q.v*w_-.5*k*k,1.42);q.m.rotation.set(q.r*k*.4,q.r*k*.5,q.r+k*2);q.m.scale.setScalar(Math.max(.001,q.s*clamp(k*16)*(1-smooth(prog(k,.75,.5)))))}})}}
  floorM.depthWrite=routeM.depthWrite=!S.cta.visible;   // the arm may reach through the ground
  if(S.cta.visible){const lt=t-START[I.cta],k=lt-PRESS,pr=k<0?0:Math.exp(-7*k)*Math.cos(k*19),bb=lt>2.4?.03*Math.max(0,Math.sin((lt-2.5)*Math.PI*2/.625)):0;bx.btn.scale.setScalar(Math.max(.01,back(prog(lt,-.05,.45),1.5))*(1-.13*pr+bb));const e=outCubic(prog(lt,.45,.62)),tap=k<0?1-smooth(prog(lt,PRESS-.16,.16)):smooth(prog(k,.1,.3)),h=bx.hand;h.position.set(0,0,0);h.updateMatrixWorld(true);const tp=bx.tip.clone().applyMatrix4(h.matrixWorld).sub(S.cta.position);h.position.copy(V(.75,1.62,.62).sub(tp)).add(V(1.4*(1-e)+.05*tap,-6.5*(1-e)-.16*tap,.8*tap));h.visible=lt>.3;const R=bx.ring;R.visible=k>0&&k<.8;if(R.visible){const q_=outCubic(k/.8);R.scale.set(1.5+2.2*q_,1.1+1.9*q_,1);R.material.opacity=1-q_}
   bx.pop.forEach(q=>{q.m.visible=k>0&&k<1.9;if(q.m.visible){const w_=1-Math.exp(-2.8*k);q.m.position.set(Math.cos(q.a)*q.v*w_*1.05,2.35+Math.sin(q.a)*q.v*w_-1.5*k*k,.9+w_*1.2);q.m.rotation.set(q.r*k,q.r*k*1.3,q.r);q.m.scale.setScalar(Math.max(.001,q.s*clamp(k*14)*(1-smooth(prog(k,1.2,.7)))))}})}
 }
 if(XR&&S.ic.visible){const lt=t-START[I.ic];ice.g.rotation.z=.012*Math.sin(t*1.7);ice.core.rotation.y=t*.9;ice.l1.scale.setScalar(Math.max(.001,back(prog(lt,.5,.35),2)));ice.lead.scale.y=Math.max(.001,outCubic(prog(lt,.62,.3)));ice.l2.scale.setScalar(Math.max(.001,back(prog(lt,1.55,.36),2.3)));ice.core.scale.setScalar(.6+.75*back(prog(lt,1.55,.4),2.2)+.05*Math.sin(t*10)*(lt>1.95));ice.rip.forEach((m,k)=>{const u=prog(lt,.72+k*.16,.9);m.visible=u>0&&u<1;m.scale.setScalar(.2+2.6*outCubic(u));m.material.uniforms.mu.value=5*(1-u)});ice.bub.forEach(b=>{const u=((lt*.55+b.p)%1+1)%1,on=smooth(prog(lt,.85,.3));b.m.position.set(b.x+.12*Math.sin(u*9+b.p*6),.9+u*2.75,b.z);b.m.scale.setScalar(Math.max(.001,on*Math.sin(Math.PI*u)))})}
 if(XR&&S.hu.visible){const lt=t-START[I.hu],on=smooth(prog(lt,3.6,.2)),bt=((lt/.625)%1+1)%1,beat=Math.exp(-9*bt)+.6*Math.exp(-9*Math.abs(bt-.28));hu.heart.scale.setScalar(1+.05*beat+on*.16*beat);hu.heart.material.uniforms.mu.value=1.1+on*(.5+1.1*beat);hu.g.rotation.y=.07*Math.sin(lt*1.1-.9);hu.tags.forEach((h,k)=>{const u=prog(lt,h.at-.05,.34),e=outCubic(prog(lt,h.at-.22,.3));h.L.scale.setScalar(Math.max(.001,back(u,2.1)));h.L.position.z=.5;h.L.rotation.z=.02*Math.sin(t*1.6+k);h.W.visible=e>0;h.c.scale.y=Math.max(.001,e);h.c.position.y=h.len/2*e;h.dot.position.y=h.len*e});hu.g.position.y=.52+.03*Math.sin(t*2);hu.g.scale.setScalar(.92);hu.mz.children[0].material.uniforms.mu.value=9*(1-.4*smooth(prog(lt,2.8,.5)))}
 if(XR&&S.cta.visible){const lt=t-START[I.cta],k=lt-PRESS,pr=k<0?0:Math.exp(-7*k)*Math.cos(k*19),beat=lt>2.4?.03*Math.max(0,Math.sin((lt-2.5)*Math.PI*2/.625)):0;btn.g.scale.setScalar(Math.max(.01,back(prog(lt,-.05,.45),1.5))*(1-.13*pr+beat));
  const e=outCubic(prog(lt,.45,.62)),tap=k<0?1-smooth(prog(lt,PRESS-.16,.16)):smooth(prog(k,.1,.3)),h=btn.h;h.position.set(0,0,0);h.updateMatrixWorld(true);const tp=btn.tip().sub(S.cta.position),tx=V(.72,1.5,.42);h.position.copy(tx.sub(tp)).add(V(1.4*(1-e)+.05*tap,-6.5*(1-e)-.14*tap,.7*tap));h.visible=lt>.3;
  const R=btn.ring;R.visible=k>0&&k<.8;if(R.visible){const q_=outCubic(k/.8);R.scale.set(1.2+2.3*q_,.9+1.9*q_,1);R.material.uniforms.mu.value=2.4*(1-q_);R.material.uniforms.sh.value=.5*(1-q_)}}
 setArrow(t);
if(BR&&!SH){hudK=1-smooth(prog(t,START[I.cta]-.12,.2));hud.visible=hudK>.02&&!CR;L('hud',hudM.color);hud.quaternion.copy(q);hud.position.copy(c.p).add(V(0,-.41*D*.688,-D).applyQuaternion(q));hud.scale.setScalar(D/16.8*hudK)}
 if(XR){hudK=1-smooth(prog(t,START[I.cta]-.12,.2));hud.visible=hudK>.001;hud.quaternion.copy(q);hud.position.copy(c.p).add(V(0,-.41*D*.688,-D).applyQuaternion(q));hud.scale.setScalar(D/16.8*(.6+.4*hudK));hud.children.forEach(m=>{m.material.uniforms.mu.value=20*hudK;m.material.uniforms.sh.value=1*hudK})}
}

/* ---------- accumulation: AA + motion blur + depth of field + soft shadows in one ---------- */
const rt=(w,h,type)=>new THREE.WebGLRenderTarget(w,h,{type,depthBuffer:type==THREE.HalfFloatType&&w==W,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
const sub=rt(W,H,XR?THREE.FloatType:THREE.HalfFloatType),acc=rt(W,H,THREE.FloatType),b1=rt(W>>2,H>>2,THREE.HalfFloatType),b2=rt(W>>2,H>>2,THREE.HalfFloatType);
const xr=BR?new THREE.WebGLRenderTarget(W,H,{type:THREE.FloatType,depthBuffer:false}):null;if(BR)[key,rim].forEach(l=>l.layers.enable(1));
const xpass=f=>{films.forEach(q=>{q.m.uniforms.t.value=null;q.m.uniforms.f.value=f});cam.layers.set(1);renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(xr);renderer.clear();renderer.render(scene,cam);cam.layers.set(0);renderer.shadowMap.autoUpdate=true;films.forEach(q=>q.m.uniforms.t.value=xr.texture)};
const fsC=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsS=new THREE.Scene(),fsQ=new THREE.Mesh(new THREE.PlaneGeometry(2,2));fsS.add(fsQ);
const pass=(fs,u,o={})=>new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;'+fs,...o});
const addM=pass('uniform sampler2D t;uniform float w;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(12.))*w,1.);}',{t:{value:sub.texture},w:{value:1}},{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true});
if(XR){addM.fragmentShader='varying vec2 u;uniform sampler2D t;uniform float w;void main(){float d=max(texture2D(t,u).r,0.);gl_FragColor=vec4(vec3(1.-exp(-d))*w,1.);}'}
const blurM=pass('uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 s=vec3(0.);float n=0.;for(int i=-12;i<=12;i++){float x=float(i),w=exp(-x*x/60.);vec3 c=texture2D(t,u+d*x).rgb;c=mix(c,max(c-CUT,0.),th);s+=c*w;n+=w;}gl_FragColor=vec4(s/n,1.);}',{t:{value:null},d:{value:new THREE.Vector2},th:{value:1}});blurM.fragmentShader=blurM.fragmentShader.replace('CUT',XR?'.62':'.95');
const outM=pass(`uniform sampler2D t,b;uniform float f,fl;
vec3 neutral(vec3 c){float s=.8-.04,d=.15,x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float q=1.-s,n=1.-q*q/(p+q-s);c*=n/p;float g=1.-1./(d*(p-n)+1.);return mix(c,vec3(n),g);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=texture2D(t,u).rgb+texture2D(b,u).rgb*${BR?'.12':'.55'};vec2 v=(u-.5)*vec2(.8,1.);c*=1.-.42*dot(v,v);${SH?'c=mix(c,vec3(1.25,1.12,.82),fl);':''}c=neutral(c*.98);c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+f*17.)-.5)*.014;gl_FragColor=vec4(c,1.);}`,{t:{value:acc.texture},b:{value:b1.texture},f:{value:0},fl:{value:0}});
if(XR){outM.uniforms.sc={value:0};outM.uniforms.th={value:0};outM.fragmentShader=`varying vec2 u;uniform sampler2D t,b;uniform float f,sc,th;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 film(float v){vec3 c=mix(vec3(.004,.014,.032),vec3(.012,.085,.165),smoothstep(0.,.18,v));c=mix(c,vec3(.06,.36,.56),smoothstep(.12,.45,v));c=mix(c,vec3(.46,.79,.92),smoothstep(.4,.72,v));return mix(c,vec3(.97,1.,1.),smoothstep(.68,.97,v));}
void main(){vec2 q=u-.5;float v=texture2D(t,u).r;float base=.13*exp(-dot(q*vec2(1.5,1.15),q*vec2(1.5,1.15))*5.);
 float y=u.y-sc,beam=th*(exp(-y*y*90000.)*.16+(y>0.?exp(-y*9.)*.07:0.));
 v=1.-(1.-v)*(1.-base)*(1.-beam);v+=(h(floor(gl_FragCoord.xy/1.6)+f*17.)-.5)*.036*(1.-.55*v);
 vec3 c=film(clamp(v,0.,1.))+vec3(.25,.7,1.)*texture2D(b,u).r*.5;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`}
const quad=(m,target)=>{fsQ.material=m;renderer.setRenderTarget(target);renderer.render(fsS,fsC)};
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
renderer.autoClear=false;
window.renderFrame=(frame,N=8,{shutter=.55,ap=.075,q=.96}={})=>{
 renderer.setRenderTarget(acc);renderer.setClearColor(0,1);renderer.clear();addM.uniforms.w.value=1/N;
 for(let i=0;i<N;i++){const k=i+1,r=Math.sqrt(halton(k,2))*ap,a=halton(k,3)*6.2832,la=halton(k,5)*6.2832,lr=Math.sqrt(halton(k,7));
  setTime((frame+shutter*(i+.5)/N)/FPS,halton(k,3)-.5,halton(k,2)-.5,[r*Math.cos(a),r*Math.sin(a)],[lr*Math.cos(la),lr*Math.sin(la)]);
  if(BR&&(!SH&&bx.fi.g.visible||S.hu.visible))xpass(frame);
  renderer.setRenderTarget(sub);renderer.clear();renderer.render(scene,cam);quad(addM,acc)}
 blurM.uniforms.t.value=acc.texture;blurM.uniforms.th.value=1;blurM.uniforms.d.value.set(1.6*4/W,0);quad(blurM,b2);blurM.uniforms.t.value=b2.texture;blurM.uniforms.th.value=0;blurM.uniforms.d.value.set(0,1.6*4/H);quad(blurM,b1);
 outM.uniforms.f.value=frame;if(SH){const d=frame/FPS-START[I.hu];outM.uniforms.fl.value=.9*(d<0?Math.exp(-d*d/.006):Math.exp(-d*7))}if(XR){const T_=frame/FPS,ci=sceneAt(T_),lt=T_-START[ci],k=prog(lt,.3,KEY[ci]=='hu'?3.6:1.35);outM.uniforms.sc.value=1.05-1.15*k;outM.uniforms.th.value=k>0&&k<1?smooth(prog(k,0,.12))*(1-smooth(prog(k,.85,.15))):0}quad(outM,null);return q?renderer.domElement.toDataURL('image/jpeg',q):null};
window.ready=true;
