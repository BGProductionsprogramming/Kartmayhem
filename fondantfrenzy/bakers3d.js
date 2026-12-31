/* The party bakers: 3D bodies, arms and tools with an ink outline, wearing the original drawn heads, necks and collars (from bakers2d.js),
   which always face the players. Units: one pixel of the original picture; the chin is (0,0,0), y up, z towards the viewer.
   Same doors as bakers2d.js, which is the stand-in when a device has no WebGL. */
window.makeChefs3D=function(roles){
 if(!window.THREE)return null;const T=THREE,PI=Math.PI,TAU=PI*2;let rd;
 try{rd=new T.WebGLRenderer({alpha:true,antialias:true,premultipliedAlpha:true})}catch(e){return null}
 rd.setClearColor(0,0);rd.autoClear=false;const cv=rd.domElement,flat=makeChefs(roles),out=document.createElement('canvas'),og=out.getContext('2d');
 const lerp=(a,b,k)=>a+(b-a)*k,ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},V=(x,y,z)=>new T.Vector3(x,y,z);
 const INK='#19110c',CREAM='#fce6cf',SHADE='#c9a88c',NAVY='#26394a',SKIN='#fdb374',TAN='#fca454',RED='#dc4836';

 /* ---------- ink and flat colour, no lights needed ---------- */
 const L=V(-.42,.62,.66).normalize(),VS='varying vec3 n;varying vec2 u;void main(){n=normalize(normalMatrix*normal);u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 function toon(c,o={}){const C=new T.Color(c),D=o.dark?new T.Color(o.dark):C.clone().multiply(new T.Color('#dcb9a6'));
  return new T.ShaderMaterial({side:o.side||T.FrontSide,uniforms:{c:{value:C},d:{value:D},l:{value:L},m:{value:o.map||null},s:{value:o.shine||0}},vertexShader:VS,
   fragmentShader:o.map?'uniform sampler2D m;uniform vec3 l;varying vec3 n;varying vec2 u;void main(){vec3 t=texture2D(m,u).rgb;vec3 N=normalize(n);float k=dot(N,l);t*=mix(vec3(.70,.55,.52),vec3(1.),smoothstep(-.35,.42,k));t+=vec3(.13,.11,.09)*smoothstep(.90,1.,dot(N,normalize(l+vec3(0.,.15,.55))))*(.4+t);t+=vec3(.10,.13,.18)*pow(1.-max(0.,N.z),3.)*smoothstep(.1,.8,N.x);gl_FragColor=vec4(t,1.);}'
   :'uniform vec3 c,d,l;uniform float s;varying vec3 n;void main(){vec3 N=normalize(n);float k=dot(N,l);vec3 t=mix(d*.93,c,smoothstep(-.12,.40,k));t=mix(t,vec3(1.),s*smoothstep(.93,.96,k));gl_FragColor=vec4(t,1.);}'})}
 const inkM=w=>new T.ShaderMaterial({side:T.BackSide,uniforms:{w:{value:w},c:{value:new T.Color(INK)}},vertexShader:'uniform float w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);float s=length(modelViewMatrix[1].xyz)/max(.0001,length(vec3(1.)*1.));p.xyz+=n*w*K;p.z-=6.5*uS;gl_Position=projectionMatrix*p;}'.replace('float s=length(modelViewMatrix[1].xyz)/max(.0001,length(vec3(1.)*1.));','').replace('*K','*uS').replace('uniform float w;','uniform float w,uS;'),fragmentShader:'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}'});
 const uS={value:1},hull=(()=>{const m={};return w=>{if(!m[w]){m[w]=inkM(w);m[w].uniforms.uS=uS}return m[w]}})();
 const M={};const mat=(c,o)=>o?toon(c,o):M[c]||(M[c]=toon(c));
 /* a part and its outline */
 const put=(p,g,m,x=0,y=0,z=0,w=3.6)=>{const o=new T.Mesh(g,typeof m==='string'?mat(m):m);o.position.set(x,y,z);p.add(o);if(w){const h=new T.Mesh(g,hull(w));h.frustumCulled=false;o.add(h)}o.frustumCulled=false;return o};

 /* ---------- shapes ---------- */
 function sheet(nu,nv,f,wrap,flip){const P=[],I=[],U=[],w=nu+1;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){P.push(...f(i/nu,j/nv));U.push(i/nu,j/nv)}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*w+i,b=a+1,c=a+w,d=c+1;flip?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();if(wrap){const n=g.attributes.normal;for(let j=0;j<=nv;j++){const a=j*w,b=a+nu,v=V(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z)}}return g}
 const lathe=(p,n=28)=>{const g=new T.LatheGeometry(p.map(q=>new T.Vector2(Math.max(.001,q[0]),q[1])),n);return g};
 const ballG=new T.SphereGeometry(1,20,14),ball=(p,m,x,y,z,a,b=a,c=a,w=3.6)=>{const g=ballG.clone();g.scale(a,b,c);return put(p,g,m,x,y,z,w)};
 /* a slab with round edges */
 const slab=(w,h,d,r=4)=>{const s=new T.Shape(),x=w/2-r,y=h/2-r;s.absarc(x,y,r,0,PI/2);s.absarc(-x,y,r,PI/2,PI);s.absarc(-x,-y,r,PI,PI*1.5);s.absarc(x,-y,r,PI*1.5,TAU);const b=Math.min(r*.6,d*.3),g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:5});g.translate(0,0,-d/2+b);return smooth(g)};
 /* extruded shapes come with split corners; join them so the outline has no gaps */
 function smooth(g){const p=g.attributes.position,n=g.attributes.normal,m=new Map(),k=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*50)).join();for(let i=0;i<p.count;i++){const q=k(i),v=m.get(q)||V(0,0,0);v.add(V(n.getX(i),n.getY(i),n.getZ(i)));m.set(q,v)}for(let i=0;i<p.count;i++){const v=m.get(k(i)).clone().normalize();n.setXYZ(i,v.x,v.y,v.z)}return g}
 const extrude=(pts,d)=>{const s=new T.Shape();pts.forEach((q,i)=>i?s.lineTo(...q):s.moveTo(...q));const g=new T.ExtrudeGeometry(s,{depth:d,bevelSize:1,bevelThickness:1,bevelSegments:1});g.translate(0,0,-d/2);return smooth(g)};
 /* a round tube that can be bent every frame */
 function Tube(seg,rad){const n=(seg+1)*(rad+1),P=new Float32Array(n*3),N=new Float32Array(n*3),I=[],w=rad+1;for(let j=0;j<seg;j++)for(let i=0;i<rad;i++){const a=j*w+i;I.push(a,a+1,a+w,a+1,a+w+1,a+w)}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));g.setIndex(I);const p=V(),q=V(),t=V(),u=V(),b=V();
  return{g,set(at,r){for(let j=0;j<=seg;j++){const k=j/seg;at(k,p);at(Math.min(1,k+.02),q);at(Math.max(0,k-.02),t);t.subVectors(q,t).normalize();u.set(.12,.2,1).cross(t).normalize();b.crossVectors(t,u);const R=r(k),e=k<.04?-1:k>.96?1:0;for(let i=0;i<=rad;i++){const a=i/rad*TAU,c=Math.cos(a),s=Math.sin(a),o=(j*w+i)*3;for(let h=0;h<3;h++){const x='xyz'[h],m=u[x]*c+b[x]*s;P[o+h]=p[x]+m*R;N[o+h]=m*.9+t[x]*e*.5}}}g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true;return this}}}
 const cord=(pts,r,seg=20,rad=8)=>{const c=new T.CatmullRomCurve3(pts.map(p=>V(...p)));return Tube(seg,rad).set((k,p)=>c.getPoint(k,p),typeof r==='function'?r:()=>r).g};
 const caps=(r,k,a=.18)=>r*Math.sqrt(Math.max(.02,1-Math.pow(1-Math.min(1,Math.min(k,1-k)/a),2)));

 /* ---------- bodies ---------- */
 function makeBody(d){const g=new T.Group(),K=d.big?.9:.72,v=d.v,n=d.n,sk=d.skin||(d.dark?TAN:SKIN),prof=(d.big?[[-17,16],[-15.5,34],[-11,58],[-3,78],[10,88],[24,91]]:[[-19,14],[-17,30],[-10,56],[0,76],[12,87],[26,91]]).concat([[52,87],[90,89],[135,93]]).map(([y,w])=>new T.Vector2(-(y+v),w*K)),c=new T.SplineCurve(prof),LL=Array.from({length:61},(_,i)=>c.getPoint(i/60));
  const w=y=>{if(y>=LL[0].x)return LL[0].y;for(let i=1;i<61;i++)if(LL[i].x<=y){const a=LL[i-1],b=LL[i];return lerp(a.y,b.y,(a.x-y)/((a.x-b.x)||1))}return LL[60].y},dz=y=>lerp(.8,.56,ss(-v+36,-v+4,y)),at=(a,y,o=0)=>{const r=w(y);return[n+Math.sin(a)*(r+o),y,Math.cos(a)*(r*dz(y)+o)-6]},Y0=LL[0].x,Y1=LL[60].x;
  put(g,sheet(40,26,(u,q)=>at(u*TAU+PI,lerp(Y1,Y0,q)),true,false),CREAM);
  /* apron: a padded bib, waist down, and straps */
  const bib=(y1,y0,h,o,m,t=5)=>put(g,sheet(26,14,(u,q)=>{const s=2*u-1,k=-Math.cos(PI*q),e=Math.max(Math.abs(s),Math.abs(k));return at(Math.sin(s*PI/2)*h(( k+1)/2),lerp(y0,y1,(k+1)/2),o+t*Math.sqrt(Math.max(0,1-Math.pow(e,8)))-1)},false,false),m,0,0,0,3.4);
  bib(-v-27,Y1+2,q=>lerp(.98,.6,q),3,NAVY,6);
  for(const s of[-1,1]){const X=45*K,sz=(y,o)=>Math.sqrt(Math.max(0,w(y)**2-X*X))*dz(y)+o;let yt=Y0;while(w(yt)<X+2)yt-=1;const pt=[[n+s*X*.92,-v-34,sz(-v-34,6)-6],[n+s*X,-v-16,sz(-v-16,5)-6],[n+s*X,yt-6,sz(yt-6,5)-6],[n+s*X,yt+4.5,-6],[n+s*X,yt-8,-sz(yt-8,5)-6],[n+s*X*.8,-v-60,-sz(-v-60,5)-6]];
    const c2=new T.CatmullRomCurve3(pt.map(p=>V(...p))),q=V(),r=V();put(g,sheet(40,7,(u,z)=>{c2.getPoint(u,q);c2.getPoint(Math.min(1,u+.01),r);const nn=V(0,-(r.z-q.z),r.y-q.y).normalize(),b=(z*2-1);if(nn.y*(q.y-yt+30)+nn.z*(q.z+6)<0)nn.multiplyScalar(-1);return[q.x+b*9.5*K,q.y+nn.y*2.6*(1-b**6),q.z+nn.z*2.6*(1-b**6)*(1)]},false,s>0),mat(NAVY,{side:T.DoubleSide}),0,0,0,3.2)}
  for(const s of[-1,1]){const p=at(s*.235,-v-17,1.5);ball(g,'#a98a72',...p,4.4,4.6,2.6,2)}
  put(g,cord([[n-3,-v-11,w(-v-11)*dz(-v-11)-5],[n-6,-v-18,w(-v-18)*dz(-v-18)-5],[n-7,-v-28,w(-v-28)*dz(-v-28)-5]],1.1,10,6),mat(SHADE,{dark:SHADE}),0,0,0,0);
  return{g,K,at,w,sh:s=>[n+s*78*K,-v-22,-6]}}

 /* ---------- arms ---------- */
 function makeArm(d,s,body){const f=new T.Group(),K=d.big?1:.82,R=18.5*K,sl=Tube(22,16),sk=d.skin||(d.dark?TAN:SKIN);put(f,sl.g,CREAM);const cuff=put(f,lathe([[R*.6,-7],[R*1.06,-7],[R*1.16,-4],[R*1.16,5],[R*1.02,8],[R*.6,8]],22),CREAM);const h=new T.Group();f.add(h);const bare=new T.Group(),mitt=new T.Group();h.add(bare,mitt);
  ball(bare,sk,0,11,0,16*K,16*K,12*K);for(let i=0;i<3;i++)put(bare,cord([[(i-1)*8.6*K,17*K,3],[(i-1)*9.4*K,27*K,5],[(i-1)*8.4*K,31*K,13],[(i-1)*7.4*K,25*K,17]],k=>caps(6*K,k,.3),12,10),sk,0,0,0,2.1);put(bare,cord([[-s*8*K,6*K,6],[-s*16*K,13*K,10],[-s*14*K,22*K,15]],k=>caps(6*K,k,.3),12,10),sk,0,0,0,2.1);
  put(mitt,sheet(24,14,(u,q)=>{const a=u*TAU,r=19*K*(q<.72?1+.08*Math.sin(q*3):Math.sqrt(Math.max(0,1-((q-.72)/.28)**2))*1.06);return[Math.sin(a)*r,lerp(-2,42*K,q),Math.cos(a)*r*.66]},true,false),RED);put(mitt,cord([[-s*10*K,10,5],[-s*21*K,20*K,9],[-s*21*K,30*K,12]],k=>caps(8.5*K,k,.34),12,12),RED);put(mitt,lathe([[14*K,-6],[21*K,-6],[21.5*K,4],[14*K,4]],22),'#f6dfca',0,0,0,3);
  const S=V(),E=V(),H=V(),q0=new T.Quaternion(),dir=V(),up=V(0,1,0),p1=V(),p2=V();
  return{f,bare,mitt,set(hx,hy,hz,o={}){const a=body.sh(s);S.set(...a);H.set(hx,hy,hz);const drop=o.drop==null?22:o.drop;E.copy(S).lerp(H,.5);E.x+=s*(o.out==null?20:o.out);E.y-=drop;E.z+=o.fz==null?6:o.fz;p1.copy(S).lerp(E,.72);p2.copy(H).lerp(E,.6);const cur=(k,p)=>{const u=1-k;return p.set(0,0,0).addScaledVector(S,u*u*u).addScaledVector(p1,3*u*u*k).addScaledVector(p2,3*u*k*k).addScaledVector(H,k*k*k)};
   sl.set((k,p)=>cur(k*.8,p),k=>R*(k<.16?Math.sqrt(1-(1-k/.16)**2+.01):1)*(1.12-.18*k));cur(.8,cuff.position);cur(.9,dir).sub(cuff.position).normalize();q0.setFromUnitVectors(up,dir);cuff.quaternion.copy(q0);cur(.88,h.position);h.quaternion.copy(q0);if(o.turn)h.rotateY(o.turn*s);if(o.bend)h.rotateX(o.bend)}}}

 /* ---------- tools and food; y=0 is the counter ---------- */
 const cake=(p,x,y,z,r,h,cherry,cA='#f7cc7c',cB='#f0b254')=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);const n=3,lh=h/n;for(let i=0;i<n;i++){put(g,lathe([[0,i*lh],[r-2,i*lh],[r,i*lh+2],[r,i*lh+lh*.62],[r-1,i*lh+lh*.66],[0,i*lh+lh*.66]],32),i===n-1?cA:cB,0,0,0,2.8);if(i<n-1)put(g,lathe([[0,i*lh+lh*.62],[r-1,i*lh+lh*.62],[r+1.5,i*lh+lh*.8],[r-1,i*lh+lh],[0,i*lh+lh]],32),'#fff3df',0,0,0,2.8)}if(cherry)ball(g,mat('#e6383f',{shine:.8}),0,h+6,0,9.5,9,9.5);return g};
 const finG=extrude([[2,14],[10,14],[-1,0],[10,-14],[2,-14],[-9,0]],3.5);
 /* a pie seen from above and in front: dish, crust, fruit and, when it is woven, a lattice */
const pie3=(p,x,y,z,r,c,woven)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);put(g,lathe([[0,0],[r*.78,0],[r*.98,r*.3],[r*1.04,r*.32],[r*.9,r*.34],[0,r*.3]],36),'#3ba6b4');put(g,lathe([[r*.84,r*.3],[r*1.02,r*.3],[r*1.08,r*.38],[r*.98,r*.46],[r*.86,r*.42]],36),c);put(g,lathe([[0,r*.38],[r*.86,r*.38],[r*.86,r*.34],[0,r*.34]],32),'#c2263a',0,0,0,0);
 if(woven)for(let v=0;v<2;v++)for(let i=0;i<4;i++){const d=(i-1.5)*r*.42,l=2*Math.sqrt(Math.max(0,r*r*.8-d*d)),b=put(g,slab(l,r*.2,4,1.5),c,v?d:0,r*.43+(v?2.5:0),v?0:d,2.2);b.rotation.x=-PI/2;if(v)b.rotation.z=PI/2}
 else for(let i=0;i<9;i++){const a=i*2.4,k=Math.sqrt((i+.4)/9)*r*.66;ball(g,mat('#e0455a',{shine:.7}),Math.cos(a)*k,r*.42,Math.sin(a)*k,r*.15,r*.13,r*.15,2)}return g};
function pieTool(r){const base=new T.Group(),tool=new T.Group(),D='#f4dcae',Gd='#dd9a45';
 if(r===1){pie3(base,0,0,0,50,D,false);put(tool,lathe([[0,-14],[20,-14],[34,-4],[42,12],[45,14],[43,17],[38,14],[28,0],[0,-6]],36),mat('#4aa3c7',{shine:.5}));for(let i=0;i<11;i++){const a=i*2.4,k=Math.sqrt((i+.3)/11)*32;ball(tool,mat('#d2304a',{shine:.7}),Math.cos(a)*k,12,Math.sin(a)*k,8.5,8,8.5,2.2)}}
 if(r===2){pie3(base,-6,0,0,52,D,true);const b=put(tool,slab(15,78,4.5,2),D,0,-8,0);b.rotation.z=.15}
 if(r===3){const b=put(base,slab(124,62,8,8),'#3f9d9b',0,4,0);b.rotation.x=-PI/2;for(let i=0;i<5;i++){const s=put(base,slab(13,50,5,2),D,-40+i*19,11,0,2.4);s.rotation.x=-PI/2}put(tool,cord([[0,28,0],[0,8,0],[0,-18,0]],k=>caps(8,k,.12),10,12),'#d9487d');const w=put(tool,lathe([[0,-2],[17,-2],[19,0],[17,2],[0,2]],28),mat('#dfe5e8',{shine:.7}),0,-34,0);w.rotation.z=PI/2;w.rotation.y=.5}
 if(r===5){const b=put(tool,slab(132,64,6,8),'#6b625c',0,-10,0);b.rotation.x=-PI/2;pie3(tool,0,-6,2,46,Gd,true)}
 return{base,tool}}
/* chocolate drip cake: brown layers, a pan on the hob, a jug and a sprinkle shaker */
const topped=(p,x,y,r,h,c,sp)=>{put(p,lathe([[0,0],[r-3,0],[r,3],[r,h-3],[r-3,h],[0,h]],38),c,x,y,0);put(p,lathe([[0,h-3],[r+1.500,h-3],[r+1.500,h+1],[r-2,h+3.5],[0,h+3.5]],38),'#5b2d18',x,y,0,2.6);for(let i=0;i<9;i++){const a=-1.35+i*.34,l=8+((i*5)%4)*5;put(p,cord([[0,h,0],[0,h-l*.5,0],[0,h-l,0]],k=>caps(3.700,k,.3),8,8),'#5b2d18',x+Math.sin(a)*(r+1),y,Math.cos(a)*(r+1),2)}
 if(sp)for(let i=0;i<26;i++){const a=i*2.4,k=Math.sqrt((i+.5)/26)*r*.9,b=put(p,new T.BoxGeometry(6,2.400,2.400),['#ff5d8f','#ffd23f','#3ec6e0','#7bd66b','#ffffff'][i%5],x+Math.cos(a)*k,y+h+5,Math.sin(a)*k,0);b.rotation.y=i*1.3}};
function dripTool(r){const base=new T.Group(),tool=new T.Group(),A='#8a4e33',Bc='#6b3a24';
 if(r===0){put(base,lathe([[0,0],[24,0],[38,8],[50,26],[55,42],[58,44],[56,47],[51,44],[46,28],[34,12],[0,8]],40),mat('#b9b0a7',{shine:.55}));put(base,lathe([[0,28],[47,28],[47,33],[30,37],[0,38]],36),'#7a4229',0,0,0,0);put(tool,cord([[0,34,0],[0,0,0],[0,-30,0]],k=>caps(5.4,k,.06),14,10),'#e98f35');ball(tool,'#e98f35',0,-32,0,11,13,5)}
 if(r===1){put(base,lathe([[0,0],[40,0],[60,5],[62,8],[40,6],[0,6]],40),'#efe5d8');cake(base,0,7,0,46,26,false,A,Bc);cake(tool,0,0,0,42,24,true,A,Bc)}
 if(r===2){put(base,lathe([[0,0],[40,0],[56,5],[58,8],[40,6],[0,6]],40),'#efe5d8',-6,0,0);topped(base,-6,6,42,40,'#f7a6bf',true);put(tool,lathe([[0,-26],[13,-26],[15,-22],[15,20],[13,24],[0,24]],26),mat('#dff1f5',{shine:.6}));put(tool,lathe([[0,-40],[11,-40],[15,-34],[15,-25],[0,-25]],26),'#ff5d8f');for(let i=0;i<14;i++){const a=i*2.4;ball(tool,['#ff5d8f','#ffd23f','#3ec6e0','#7bd66b'][i%4],Math.cos(a)*15,-14+i*2.400,Math.sin(a)*15,2.6,2.6,1.6,0)}}
 if(r===3){put(base,lathe([[0,0],[40,0],[58,5],[60,8],[40,6],[0,6]],40),'#efe5d8',-14,0,0);topped(base,-14,6,42,36,'#a6dfcf',false);put(tool,lathe([[0,-20],[17,-20],[21,-14],[19,8],[23,20],[20,21],[15,10],[0,10]],30),mat('#ffd3e0',{shine:.4}));put(tool,lathe([[0,12],[17,12],[17,8],[0,8]],26),'#5b2d18',0,0,0,0);put(tool,cord([[20,14,0],[34,10,0],[34,-8,0],[19,-12,0]],3.2,16,8),'#ffb3c8')}
 if(r===4){put(base,lathe([[0,0],[46,0],[50,4],[50,12],[44,15],[0,15]],36),'#2c3648');for(let i=0;i<8;i++){const a=i/8*TAU;ball(base,mat('#ff9a2e',{shine:.2}),Math.sin(a)*30,20,Math.cos(a)*30,5,9,5,0)}put(tool,lathe([[0,-6],[38,-6],[43,-1],[45,22],[48,24],[45,26],[41,22],[39,4],[0,2]],38),mat('#c3ccd2',{shine:.7}));put(tool,lathe([[0,18],[41,18],[41,14],[0,14]],34),'#5b2d18',0,0,0,0);for(const d of[-1,1])put(tool,cord([[d*44,14,0],[d*58,17,0],[d*68,17,0]],4.600,12,8),'#3a3f4a')}
 if(r===5){const g=slab(132,64,6,8),b=put(tool,g,'#6b625c',0,-10,0);b.rotation.x=-PI/2;for(const[x,z]of[[-34,-10],[34,-10],[0,8]])cake(tool,x,-6,z,21,19,false,A,Bc)}
 return{base,tool}}
/* Black Forest torte: a long two-handled knife, a palette knife and a piping bag */
const rose3=(p,x,y,z,s)=>{put(p,lathe([[0,0],[s*.8,0],[s,s*.25],[s*.72,s*.5],[s*.74,s*.62],[s*.4,s*.95],[0,s*1.1]],18),'#fff8ee',x,y,z,2.2);ball(p,mat('#d8213f',{shine:.8}),x,y+s*1.35,z,s*.46,s*.46,s*.46,2)};
const torte3=(p,x,y,r,h,cream,ring)=>{cake(p,x,y,0,r,h,false,'#8a4e33','#6b3a24');if(cream)put(p,lathe([[0,h-7],[r,h-7],[r+2.5,h-5],[r+2,h+2],[r-4,h+6],[0,h+6]],38),'#fff8ee',x,y,0,2.8);if(ring)for(let i=0;i<8;i++){const a=i/8*TAU+.2;rose3(p,x+Math.sin(a)*r*.76,y+h+5,Math.cos(a)*r*.76,9.5)}};
function torteTool(r){if(r===0||r===1||r===5)return dripTool(r);const base=new T.Group(),tool=new T.Group(),plate=x=>put(base,lathe([[0,0],[40,0],[58,5],[60,8],[40,6],[0,6]],40),'#efe5d8',x,0,0);
 if(r===4){plate(0);cake(base,0,6,0,42,38,false,'#8a4e33','#6b3a24');const b=put(tool,slab(108,9,2.4,1.5),mat('#dfe5e8',{shine:.7}));b.rotation.x=-PI/2;for(const d of[-1,1])put(tool,cord([[d*52,0,0],[d*62,0,0],[d*78,0,0]],k=>caps(7,k,.2),8,10),'#d9487d')}
 if(r===3){plate(-14);torte3(base,-14,6,42,36,true,false);put(tool,slab(13,40,3,3),mat('#dfe5e8',{shine:.7}),0,-28,0);put(tool,cord([[0,30,0],[0,12,0],[0,-8,0]],k=>caps(7.500,k,.12),10,12),'#2f8fb8')}
 if(r===2){plate(-6);torte3(base,-6,6,42,34,true,true);put(tool,lathe([[0,-46],[4,-46],[6,-34],[17,-4],[21,12],[17,24],[7,30],[0,31]],26),'#8fd0e6');put(tool,cord([[0,28,0],[0,36,0],[0,46,0]],k=>caps(9,k,.3),8,8),'#8fd0e6',0,0,0,2.6);put(tool,lathe([[0,-58],[2.400,-58],[6,-42],[0,-42]],18),mat('#b3aaa1',{shine:.6}),0,0,0,2.6)}
 return{base,tool}}
function makeTool(r){const base=new T.Group(),tool=new T.Group();
  if(r===0){put(base,lathe([[0,0],[24,0],[38,8],[50,26],[55,42],[58,44],[56,47],[51,44],[46,28],[34,12],[0,8]],40),mat('#b9b0a7',{shine:.55}));put(base,lathe([[0,28],[47,28],[47,33],[30,37],[0,38]],36),'#f8d58a',0,0,0,0);put(tool,cord([[0,34,0],[0,0,0],[0,-30,0]],k=>caps(5.4,k,.06),14,10),'#e98f35');ball(tool,'#e98f35',0,-32,0,11,13,5)}
  if(r===1){put(base,lathe([[0,0],[40,0],[60,5],[62,8],[40,6],[0,6]],40),'#efe5d8');cake(base,0,7,0,46,26);cake(tool,0,0,0,42,24,true)}
  if(r===2){put(base,lathe([[0,0],[40,0],[56,5],[58,8],[40,6],[0,6]],40),'#efe5d8',-6,0,0);put(base,lathe([[0,6],[39,6],[41,8],[41,52],[38,55],[0,55]],40),'#fff6e8',-6,0,0);for(let i=0;i<7;i++){const a=-1.15+i*.36,o=put(base,finG,'#fdebcf',-6+Math.sin(a)*43,i===0||i===6?26:30,Math.cos(a)*43,2.4);o.rotation.y=a}
   put(tool,lathe([[0,-46],[4,-46],[6,-34],[16,-4],[21,12],[18,24],[8,30],[0,31]],26),'#fde3a4');for(let i=0;i<5;i++){const a=i/5*TAU;put(tool,cord([[0,28,0],[Math.sin(a)*9,38,Math.cos(a)*9],[Math.sin(a)*14,46,Math.cos(a)*14]],k=>caps(7.5,k,.3),8,8),'#fde3a4',0,0,0,2.6)}put(tool,lathe([[0,-58],[2.4,-58],[6,-42],[0,-42]],18),mat('#b3aaa1',{shine:.6}),0,0,0,2.6)}
  if(r===3){const b=put(base,slab(124,62,8,8),'#3f9d9b',0,4,0);b.rotation.x=-PI/2;const s=put(base,slab(96,46,6,14),'#fff3df',-2,11,0);s.rotation.x=-PI/2;const f=put(base,finG,'#fdebcf',-22,18,6,2.4);f.rotation.x=-1.1;put(tool,extrude([[-7,-4],[7,-4],[7,-46],[3,-56],[-7,-44]],2.5),mat('#dfe5e8',{shine:.7}));put(tool,cord([[0,28,0],[0,12,0],[0,-6,0]],k=>caps(8,k,.12),10,12),'#e98f35')}
  if(r===4){put(base,sheet(34,16,(u,q)=>{const a=u*TAU,k=Math.max(0,(q-.12)/.88)*PI/2,o=Math.min(1,q/.12);return[o*Math.cos(k)*Math.sin(a)*(56+4*Math.sin(a*3)),Math.sin(k)*17,o*Math.cos(k)*Math.cos(a)*(32+2*Math.sin(a*2))]},true,false),mat('#fdebd2',{dark:'#e6c7a6'}));const c=put(tool,lathe([[0,-46],[13,-46],[15.5,-43],[15.5,43],[13,46],[0,46]],28),mat('#f2a044',{shine:.35}));c.rotation.z=PI/2;const h=put(tool,lathe([[0,-76],[5,-76],[8,-70],[6,-56],[5,-44],[5,44],[6,56],[8,70],[5,76],[0,76]],20),'#d97c26');h.rotation.z=PI/2}
  if(r===5){const g=slab(132,64,6,8),b=put(tool,g,'#6b625c',0,-10,0);b.rotation.x=-PI/2;const ring=cord([[-62,0,-28],[62,0,-28],[62,0,28],[-62,0,28],[-62,0,-28]].map(p=>p),3.4,60,8);put(tool,ring,'#80766f',0,-5,0,2.6);for(const[x,z]of[[-34,-10],[34,-10],[0,8]])cake(tool,x,-6,z,21,19)}
  return{base,tool}}

 /* ---------- the kitchen ---------- */
 const scene=new T.Scene(),cam=new T.OrthographicCamera(0,1,1,0,-4000,4000),REAR=0,FORE=1,layer=(o,n)=>o.traverse(q=>q.layers.set(n));
 const N=roles.length,sit=roles.map((_,i)=>i),C=roles.map(()=>({busy:0,cheer:0,f:null,yaw:0})),B=roles.map((_,r)=>r<6?makeTool(r):null),made=[];
 B.forEach(b=>{if(!b)return;b.root=new T.Group();b.root.add(b.base,b.tool);scene.add(b.root);layer(b.root,FORE)});
const FOOD={cake:B.slice()},MAKE={pie:[pieTool,[1,2,3,5]],drip:[dripTool,[0,1,2,3,4,5]],torte:[torteTool,[0,1,2,3,4,5]]};let dishNow='cake';
/* another dessert puts other food on the counter; it is made the first time it is needed */
function setFood(k){if(k===dishNow||k!=='cake'&&!MAKE[k])return;dishNow=k;if(!FOOD[k])FOOD[k]=FOOD.cake.map((b,r)=>{if(!MAKE[k][1].includes(r))return b;const n=MAKE[k][0](r);n.root=new T.Group();n.root.add(n.base,n.tool);scene.add(n.root);layer(n.root,FORE);return n});Object.values(FOOD).flat().forEach(b=>{if(b)b.root.visible=false});FOOD[k].forEach((b,i)=>B[i]=b)}
 function baker(k){if(made[k])return made[k];const d=PARTY[k],root=new T.Group(),fig=new T.Group(),body=makeBody(d),arms=[-1,1].map(s=>makeArm(d,s,body));root.add(fig);fig.add(body.g);arms.forEach(a=>fig.add(a.f));scene.add(root);layer(root,REAR);arms.forEach(a=>layer(a.f,FORE));return made[k]={d,k,root,fig,body,arms}}
 const YC=102,TILT=.13;/* the counter edge sits this far below the chin */
 /* where a station's tool and both hands are: x, height above the counter, depth */
 const REST=[[20,56,4,.25],[0,32,0,0],[52,58,30,.8],[46,54,34,-.55],[0,32,4,0],[0,12,4,0]];
 function motion(r,p,b){const s=Math.sin(p),o=Math.cos(p);
  if(r===0){const x=20+17*o*b,z=8+13*s*b;return{t:[x,60,z,.28-.12*o*b,.2*s*b],l:[-50,38,16],r:[x+7,76,z+10],lo:{turn:.9},ro:{bend:.5}}}
  if(r===1){const y=36+17*b+6*s*b,x=6*b*Math.sin(p*.5);return{t:[x,y,0,.05*b*Math.sin(p*.5),0],l:[x-46,y+10,14],r:[x+46,y+10,14],lo:{turn:1.1},ro:{turn:1.1}}}
  if(r===2){const x=44+7*s*b,y=62+7*o*b;return{t:[x,y,36,.72,-.35],l:[-52,38,18],r:[x+10,y+4,46],lo:{turn:1.1},ro:{bend:.3}}}
  if(r===3){const x=26+12*s*b,y=58-8*Math.abs(o)*b;return{t:[x,y,26,-.35,-.25],l:[-46,24,30],r:[x-2,y+12,34],lo:{turn:.5},ro:{bend:.4}}}
  if(r===4){const z=6+13*o*b,y=32+4*s*b;return{t:[0,y,z,0,0,p*b*.6],l:[-60,y+5,z+16],r:[60,y+5,z+16],lo:{},ro:{}}}
  const y=20+13*Math.abs(s)*b;return{t:[0,y,6,0,-.1*b*Math.abs(s)],l:[-64,y-4,30],r:[64,y-4,30],lo:{turn:.6},ro:{turn:.6},m:1}}
 const d3=m=>m.d;
 function pose(m,c,r,t,p,go){const d=m.d,b=c.busy,q=c.cheer,ph=t*7+p*1.3,s=Math.sin(ph),hop=q*Math.abs(Math.sin(t*8+p))*13,br=Math.sin(t*2.1+p),Z=d.size||1,E=motion(Math.max(0,r),ph,b),out=q*ss(0,.4,q);
  m.fig.position.y=hop;m.body.g.scale.set(1+.006*br,1+.004*br,1+.01*br);
  m.o={hop,dy:-br*1.2+b*2.6*Math.abs(s),rot:.035*Math.sin(t*1.2+p*2)+.03*b*s+.06*q*Math.sin(t*8+p)};
  m.arms.forEach((a,i)=>{const e=i?1:-1,h=i?E.r:E.l,o=i?E.ro:E.lo,wv=Math.sin(t*16+p+i)*9*q;let x=h[0]/Z,y=h[1]/Z-YC,z=h[2]/Z+34;/* the tools keep their size, so a smaller baker reaches a little further */
   if(go){const sw=Math.sin(t*11+i*PI)*16;x=d.n+e*74*m.body.K;y=-d.v-86;z=10+sw;a.mitt.visible=false;a.bare.visible=true;a.set(x,y,z,{out:16,drop:4,fz:0});return}
   x=lerp(x,d.n+e*98,out);y=lerp(y,-22+wv,out);z=lerp(z,20,out);a.mitt.visible=!!E.m;a.bare.visible=!E.m;a.set(x,y,z,{out:lerp(16,34,out),drop:lerp(20,34,out),fz:lerp(10,8,out),turn:lerp(o.turn||0,0,out),bend:lerp(o.bend||0,-.2,out)})});
  return{E,out}}
 function setTool(b,t,k=0){b.tool.position.set(t[0],t[1],t[2]);b.tool.rotation.set(t[4]||0,0,t[3]||0);if(t[5])b.tool.rotation.x=t[5]}
 const walk_=[],spot_=[];let lt=0,cw=0,ch=0;const size=(W,H)=>{if(W!==cw||H!==ch){cw=W;ch=H;rd.setPixelRatio(1);rd.setSize(W,H,false)}};
 const api={canvas:out,walk:walk_,spot:spot_,cast:PARTY,is3D:true,wear(i,k){sit[i]=k},ready:flat.ready,
  draw(w,h,d,t,st){const dt=Math.min(.1,Math.max(0,t-lt));lt=t;setFood(st.dish||'cake');size(Math.round(w*d),Math.round(h*d));cam.left=0;cam.right=w;cam.top=h;cam.bottom=0;cam.updateProjectionMatrix();
   const edge=h*.6,slot=w/N,S=Math.min(slot/200,edge*.93/318),K=1-Math.exp(-dt*9),gy=h-edge,mid=.5;uS.value=S;made.forEach(m=>m&&(m.root.visible=false));
   const at=new Set();C.forEach((c,p)=>{const r=st.at[p];if(!(r>=0)){walk_[p]=false;c.f=null;return}const to=(st.pos[r]+.5)/N;if(c.f==null)c.f=to;const gap=to-c.f;c.f+=Math.sign(gap)*Math.min(Math.abs(gap),dt*.55);const wk=Math.abs(gap)>.004;walk_[p]=wk;spot_[p]=c.f;c.busy+=((st.busy[r]&&!wk?1:0)-c.busy)*K;c.cheer+=((st.cheer&&!wk?1:0)-c.cheer)*K;c.yaw+=((wk?Math.sign(gap)*.5:(mid-c.f)*.22+.05*Math.sin(t*.8+p*2))-c.yaw)*K;
    const m=baker(sit[p]),z=S*(m.d.size||1);m.root.visible=true;m.root.position.set(Math.max((d3(m).c[0]-d3(m).x)*z+3,Math.min(w-(d3(m).x+d3(m).w-d3(m).c[0])*z-3,w*c.f)),gy+YC*z+(wk?Math.abs(Math.sin(t*11))*7*S:0),wk?-260*S:0);m.root.scale.setScalar(z);m.root.rotation.set(TILT,c.yaw,wk?-Math.sign(gap)*.05:0);const o=pose(m,c,r,t,p,wk?Math.sign(gap):0);m.arms.forEach(a=>layer(a.f,wk?REAR:FORE));
    if(!wk&&B[r]){at.add(r);B[r].x=m.root.position.x;if(o.out>.35)setTool(B[r],REST[r]);else setTool(B[r],(dishNow==='drip'||dishNow==='torte')&&r===4?o.E.t.slice(0,5):o.E.t)}});
   B.forEach((b,r)=>{if(!b)return;b.root.visible=true;const f=(st.pos[r]+.5)/N;b.root.position.set(at.has(r)?b.x:w*f,gy-h*.05,46*S);b.root.scale.setScalar(S);b.root.rotation.set(.36,(mid-f)*.3,0);if(!at.has(r))setTool(b,REST[r])});
   rd.setScissorTest(false);rd.clear();
   /* first the people, only above the counter; then food, tools and hands on top of it */
   rd.setScissor(0,Math.round(gy*d),cw,ch);rd.setScissorTest(true);cam.layers.set(REAR);rd.render(scene,cam);rd.setScissorTest(false);
   if(out.width!==cw||out.height!==ch){out.width=cw;out.height=ch}og.setTransform(1,0,0,1,0,0);og.clearRect(0,0,cw,ch);og.drawImage(cv,0,0);og.imageSmoothingQuality='high';
   /* the drawn heads go between the bodies and the hands, walkers furthest back */
   og.save();og.beginPath();og.rect(0,0,cw,edge*d);og.clip();for(const wk of[true,false])C.forEach((c,p)=>{if(!(st.at[p]>=0)||walk_[p]!==wk)return;const m=made[sit[p]],z=m.root.position,k=S*(m.d.size||1);flat.bust(og,m.d,p,t,{x:z.x*d,y:(h-z.y-m.o.hop*k)*d,s:k*d,yaw:c.yaw,lean:wk?.05*Math.sign(c.yaw):0,dy:m.o.dy,rot:m.o.rot})});og.restore();
   rd.clear();cam.layers.set(FORE);rd.render(scene,cam);og.drawImage(cv,0,0);return out},
  portrait(i,c){flat.portraitK(sit[i],c)},portraitK(k,c){flat.portraitK(k,c)},
  info:()=>({calls:rd.info.render.calls,tris:rd.info.render.triangles}),setFace(){}};
 return api};
