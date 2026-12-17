import * as T from './vendor/three.module.min.js';
const V=(x,y,z)=>new T.Vector3(x,y,z),PI=Math.PI;
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
// Studio strip lights reflected by the machined shells. Evaluate in view space,
// using the real surface normal even when the head and the thorax turn separately.
const metal=new T.ShaderMaterial({
 vertexColors:true,vertexShader:`
 varying vec3 n,v,paint; varying float ao;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;paint=color;
 ao=clamp(0.86+position.y*0.18,0.6,1.0);gl_Position=projectionMatrix*p;}`,
 fragmentShader:`
 varying vec3 n,v,paint; varying float ao;
 float strip(float x,float w,float blur){return 1.-smoothstep(w,w+blur,abs(x));}
 void main(){
 vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);
 float edge=pow(1.-max(0.,dot(N,V)),3.);
 float gold=paint.r,steel=paint.g,led=paint.b;
 vec3 tint=mix(vec3(.135,.142,.16),vec3(.69,.715,.75),steel);
 tint=mix(tint,vec3(1.,.616,.183),gold);
 float key=max(0.,dot(N,normalize(vec3(-.6,.81,.58))));
 vec3 env=vec3(.16,.18,.22)+.73*key+vec3(.135,.10,.08)*N.x;
 env+=vec3(.74,.82,.96)*strip(R.y-.65+.15*R.x,.09,.13);
 env+=vec3(1.0,.62,.23)*strip(R.y+.50-.16*R.x,.035,.15)*1.58;
 env+=vec3(.60,.74,1.0)*strip(R.x+.79,.016,.06)*smoothstep(-.55,.55,R.y);
 env+=vec3(1.,.64,.32)*strip(R.x-.77,.036,.10)*(1.2-R.z);
 env*=1.-.77*strip(R.y+.14,.12,.17);
 vec3 c=tint*env*ao*(.83+.20*gold);
 c+=vec3(.92,.93,1.)*pow(max(0.,dot(R,normalize(vec3(-.63,.66,.42)))),38.)*.84;
 c+=mix(vec3(.67,.8,.99),vec3(1.,.83,.42),gold)*edge*(.49+.33*N.y);
 c+=vec3(.70,.77,.84)*strip(R.y-.80+.13*R.x,.015,.038)*smoothstep(-.3,.65,-R.x)*.58;
 c+=vec3(1.,.74,.35)*pow(max(0.,dot(R,normalize(vec3(.65,.53,-.42)))),15.)*.9;
 c=mix(c,vec3(.015,.72,.99)*(1.26-.6*edge)+key*.27,led);
 gl_FragColor=vec4(c,1.);}`
});
const black=[0,0,0],graphite=[0,.18,0],gold=[1,0,0],pale=[.84,.85,0],steel=[0,.74,0],blue=[0,0,1];
function mesh(parent,geo,x,y,z,paint=black){
 const m=new T.Mesh(geo,metal);m.position.set(x,y,z);parent.add(m);m.userData.paint=paint;return m
}
function egg(p,x,y,z,a,b,c,k=black,detail=24){
 detail=Math.max(7,Math.round(detail*(a<.065?.64:.84)));const obj=mesh(p,new T.SphereGeometry(1,detail,Math.max(5,detail*.59|0)),x,y,z,k);obj.scale.set(a,b,c);return obj
}
function hoop(p,x,y,z,r,w,k=gold){
 return mesh(p,new T.TorusGeometry(r,w,6,30),x,y,z,k)
}
function rod(p,a,b,r1,r2,k,n=12){
 const d=b.clone().sub(a),center=a.clone().lerp(b,.5);
 const m=mesh(p,new T.CylinderGeometry(r2,r1,d.length(),Math.max(6,Math.round(n*.72)),1),...center.toArray(),k);
 m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return m
}
function pipe(p,points,r,k){
 const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(x,y,z)));
 return mesh(p,new T.TubeGeometry(curve,Math.max(8,points.length*4),r,7,false),0,0,0,k)
}
// Collapse each rigid subassembly into one GPU draw. Keep only the actual hinges.
function bake(part){
 const vert=[],norm=[],col=[],idx=[];part.updateWorldMatrix(true,true);
 const inv=part.matrixWorld.clone().invert();
 part.traverse(m=>{if(!m.isMesh)return;const g=m.geometry;g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));
  const start=vert.length/3, a=g.attributes.position,b=g.attributes.normal;
  for(let i=0;i<a.count;i++){vert.push(a.getX(i),a.getY(i),a.getZ(i));norm.push(b.getX(i),b.getY(i),b.getZ(i));col.push(...m.userData.paint)}
  for(const i of g.index.array)idx.push(i+start);g.dispose();
 });
 part.clear();const g=new T.BufferGeometry();
 for(const [name,arr] of [['position',vert],['normal',norm],['color',col]])g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
 g.setIndex(idx);part.add(new T.Mesh(g,metal))
}
function shell(p,coords,k){
 const g=new T.LatheGeometry(coords.map(([x,r])=>new T.Vector2(r,x)),32);g.rotateZ(-PI/2);mesh(p,g,0,0,0,k)
}
function abdomen(p){
 const a=group(p,.28,.052);a.rotation.z=-.249;
 const profile=[[0,.22],[.14,.335],[.31,.397],[.52,.438],[.74,.439],[.92,.413],[1.08,.365],[1.24,.298],[1.36,.231],[1.48,.152],[1.6,.06],[1.69,.019]];
 function radius(x){const i=profile.findIndex(q=>q[0]>x);if(i<1)return .02;
  const [a,b]=profile[i-1],[c,d]=profile[i];return b+(d-b)*(x-a)/(c-a)}
 shell(a,profile,black);
 const cuts=[0,.155,.245,.45,.60,.84,.97,1.182,1.292,1.46,1.533,1.65];
 for(let i=0;i<cuts.length-1;i++){
  const x=cuts[i],y=cuts[i+1],band=i%2===1;
  const profile=[0,.055,.17,.34,.53,.73,.92,1].map(t=>{
   const u=x+(y-x)*t;return [u,radius(u)+.006+Math.sin(PI*t)**.52*(band?.013:.018)]});
  shell(a,profile,band?gold:black);
  if(band){shell(a,[[x,radius(x)+.009],[x+.009,radius(x+.009)+.014]],pale)}
 }
 rod(a,V(1.54,0,0),V(1.798,-.025,0),.09,.001,steel,20);
 for(const side of [-1,1])for(let i=0;i<4;i++){const x=.333+i*.304;egg(a,x,.06,side*radius(x),.019,.019,.012,graphite,12)}
}
function chassis(p){
 egg(p,-.12,.10,0,.722,.572,.544,black,36);
 egg(p,-.19,.25,0,.637,.464,.535,graphite,32);
 for(const x of [-.61,-.52,.24,.31]){
  const h=hoop(p,x,.126,0,x<0?.423:.437,x===-.52||x===.24?.033:.017,gold);
  h.rotation.y=PI/2;h.scale.y=1.09
 }
 for(const s of [-1,1]){
  egg(p,-.089,.079,.442*s,.465,.357,.133,black);
  hoop(p,-.04,.111,s*.574,.178,.018,gold);
  hoop(p,-.04,.111,s*.586,.133,.012,steel);
  egg(p,-.04,.111,s*.578,.115,.115,.021,graphite);
  for(let i=0;i<6;i++)egg(p,-.04+.154*Math.cos(i*PI/3),.111+.154*Math.sin(i*PI/3),s*.585,.012,.012,.01,pale,10);
  for(let i=0;i<4;i++){const x=.12-i*.105;
   rod(p,V(x-.036,.568,s*.36),V(x+.01,.39,s*.483),.014,.011,black)}
  egg(p,-.105,.451,.387*s,.204,.132,.11,gold);
  egg(p,-.10,.462,.442*s,.137,.103,.071,black);
  hoop(p,-.10,.469,.503*s,.075,.016,pale);
  pipe(p,[[-.62,.31,s*.307],[-.34,.545,s*.36],[.10,.57,s*.345],[.30,.452,s*.325]],.016,gold)
 }
 abdomen(p);
}
function head(p){
 egg(p,0,0,0,.452,.438,.487,graphite,36);
 egg(p,-.063,.014,0,.429,.452,.478,black,32);
 for(const s of [-1,1]){
  const lens=group(p,-.283,.035,s*.303);
  lens.rotation.y=-s*.75;lens.rotation.z=-.24;
  egg(lens,0,0,0,.239,.333,.145,gold,32);
  egg(lens,0,.008,s*.028,.219,.309,.15,black,32);
  const brim=hoop(lens,0,.014,s*.136,.156,.014,pale);brim.scale.y=1.32;
  const glass=egg(lens,0,.014,s*.139,.145,.198,.062,blue,32);
  egg(lens,-.008,.016,s*.184,.104,.131,.034,black);
  const led=hoop(lens,-.01,.016,s*.215,.071,.015,blue);led.scale.y=1.18;
  egg(lens,-.048,.079,s*.224,.019,.022,.005,blue,12);
  for(let i=0;i<12;i++){
   const a=PI*i/6;egg(lens,.184*Math.cos(a),.019+.245*Math.sin(a),s*.108,.008,.009,.009,gold,10)
  }
  pipe(p,[[-.463,-.072,s*.08],[-.42,-.22,s*.12],[-.306,-.31,s*.226],[-.154,-.36,s*.278]],.019,gold);
  rod(p,V(-.334,-.215,s*.164),V(-.426,-.385,s*.113),.07,.043,graphite);
  rod(p,V(-.426,-.385,s*.113),V(-.527,-.392,s*.035),.05,.011,gold);
  const a=[[-.157,.364,.194],[-.36,.588,.247],[-.68,.765,.386],[-.86,.756,.408],[-1.01,.658,.432],[-1.058,.575,.44]].map(v=>V(v[0],v[1],s*v[2]));
  const stalk=new T.CatmullRomCurve3(a);const r=stalk.getPoints(20);
  egg(p,...a[0].toArray(),.078,.06,.076,gold,16);
  for(let i=0;i<20;i++)rod(p,r[i],r[i+1],.031-.0005*i,.031-.0005*(i+1),[3,9,10,14,17,18,19].includes(i)?gold:graphite,9);
  egg(p,...r.at(-1).toArray(),.031,.046,.026,gold,12)
 }
}
function legs(p){
 // Two pose sets with matching hinges. Knees reach sideways, tarsi tuck back during flight.
 const hinges=[];
 for(const side of [-1,1])for(let i=0;i<3;i++){
  const leg=group(p,[-.507,-.11,.26][i],-.155,.313*side);
  const a=V(0,0,0),b=V([-.20,.063,.376][i],-.208,.174*side);
  const c=V([-.24,.05,.575][i],-.51,.315*side),d=V([-.54,.005,.86][i],-.779,.37*side),e=V([-.70,-.16,1.05][i],-.804,.38*side);
  for(const [start,end,r] of [[a,b,.092],[b,c,.073],[c,d,.042],[d,e,.021]]){
   const at=t=>start.clone().lerp(end,t);
   rod(leg,start,end,r*.57,r*.58,black);
   rod(leg,at(.12),at(.68),r,r*.75,graphite);
   rod(leg,at(.17),at(.27),r*1.04,r*.986,gold);
   rod(leg,at(.62),at(.73),r*.81,r*.73,gold);
   egg(leg,...start.toArray(),r*.93,r*.93,r*.93,gold,13);
   egg(leg,start.x,start.y,start.z+side*r*.8,r*.52,r*.52,r*.19,black,11)
  }
  egg(leg,e.x,e.y,e.z,.059,.022,.042,black,11);bake(leg);hinges.push({leg,side,i})
 }
 return hinges
}
function wingFilm(){
 // Hand-drawn membrane, costal edge and branched veins on an alpha atlas.
 const c=document.createElement('canvas');c.width=768;c.height=272;
 const x=c.getContext('2d');const outline=new Path2D('M8 188 C95 161 267 55 502 22 C624 5 751 28 751 99 C750 165 636 218 459 241 C313 260 107 203 8 188 Z');
 const g=x.createLinearGradient(94,235,602,-40);
 for(const [t,col] of [[0,'#dc9b3e50'],[.25,'#f8cb7644'],[.44,'#e1f4ff99'],[.58,'#b68b4f54'],[.84,'#fcdfa06e'],[1,'#bce3ff88']])g.addColorStop(t,col);
 x.fillStyle=g;x.fill(outline);x.strokeStyle='#ffe0a2';x.lineWidth=5;x.stroke(outline);
 x.clip(outline);x.lineJoin='round';
 for(const [d,w] of [
 ['M11 187 Q251 108 665 34 M30 187 L249 146 L418 73 L527 79 L667 36',5],
 ['M50 187 L247 174 L301 193 L426 161 L527 79 L616 104 L740 91 M250 145 L244 175 L302 250 M303 194 L361 253 M422 162 L411 224 L536 255 M418 73 L428 29 M527 80 L502 22 M616 104 L589 154 L633 219 M589 154 L467 191 L426 161 M465 193 L411 224',3.3],
 ['M80 194 L271 226 M330 126 L400 152 M433 72 L501 110 M556 71 L570 20 M614 106 L703 152 M589 154 L515 234 M325 192 L335 120 M170 180 L188 214',1.8]
 ]){
  const p=new Path2D(d);x.strokeStyle='#9f6322';x.lineWidth=w+2;x.stroke(p);x.strokeStyle='#ffe6a1';x.lineWidth=w*.72;x.stroke(p)
 }
 x.strokeStyle='#c9852b';x.lineWidth=11;x.stroke(outline);
 x.strokeStyle='#fff0bb';x.lineWidth=3.6;x.stroke(outline);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function wings(p){
 const tex=wingFilm(), flaps=[];
 for(const s of [-1,1])for(const rear of [false,true]){
  const base=group(p,rear?.02:-.148,rear?.39:.492,s*.367);
  const span=rear?1.32:1.75;
  const geo=new T.PlaneGeometry(span,span*.36,16,6);
  const a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
   const u=a.getX(i)/span+.5, v=a.getY(i);
   a.setXYZ(i,-v-span*.067,.085*Math.sin(PI*u)+.25*v*u,span*u)
  }
  base.scale.z=s;
  geo.computeVertexNormals();
  for(const phase of [0,.38,-.38]){
   const mat=new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false,opacity:phase?.115:.93,forceSinglePass:true});
   const m=new T.Mesh(geo,mat);base.add(m);m.renderOrder=rear?1:2;
   flaps.push({m,base,phase,rear,s})
  }
 }
 return flaps
}
export function makeBee(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.1,45);camera.position.set(0,.63,10);camera.lookAt(0,0,0);
 const model=group(scene),body=group(model),face=group(model,-.933,.032);
 chassis(body);bake(body);head(face);bake(face);
 const feet=legs(model),foils=wings(model);
 let res=0;
 function resize(px){
  if(px===res)return;res=px;renderer.setSize(px,px,false)
 }
 function render(t,phase,yaw,roll,nose,land,steer){
  model.rotation.set(roll,yaw,nose,'YZX');
  face.rotation.y=steer*.085;face.rotation.z=.02*Math.sin(t*2.7)+land*.1;
  for(const {leg,i,side} of feet){
   leg.rotation.z=(1-land)*([.73,.46,.24][i]+Math.sin(t*4+i)*.047);
   leg.rotation.x=side*-.14*(1-land)
  }
  for(const {m,phase:shift,rear} of foils){
   const beat=Math.sin(phase+shift+(rear?-.47:0));
   m.rotation.set(-(.80+beat*.395)*(1-land)-.095*land,(rear?1.09:.43)*(1-land)+(rear?1.56:1.38)*land,.27*(1-land)-.14*land,'YXZ');
   if(shift){m.visible=land<.88;m.material.opacity=.15*(1-land)}
  }
  renderer.render(scene,camera)
 }
 return {resize,render}
}
