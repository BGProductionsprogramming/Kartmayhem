/* The nine party bakers in 3D. Each head is a solid shape wrapped in the original artwork; bodies, arms and tools are modelled to match,
   with flat two-tone shading and an ink outline. Units: one pixel of the original picture; the chin is (0,0,0), y up, z towards the viewer.
   Same doors as bakers2d.js, which is the stand-in when a device has no WebGL. */
window.makeChefs3D=function(roles){
 if(!window.THREE||!window.HEADS3D)return null;const T=THREE,PI=Math.PI,TAU=PI*2;let rd;
 try{rd=new T.WebGLRenderer({alpha:true,antialias:true,premultipliedAlpha:true})}catch(e){return null}
 rd.setClearColor(0,0);rd.autoClear=false;const cv=rd.domElement;
 const lerp=(a,b,k)=>a+(b-a)*k,ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},V=(x,y,z)=>new T.Vector3(x,y,z);
 const INK='#19110c',CREAM='#fde8d2',SHADE='#c9a88c',NAVY='#26394a',SKIN='#fdb374',TAN='#fca454',RED='#dc4836';

 /* ---------- ink and flat colour, no lights needed ---------- */
 const L=V(-.42,.62,.66).normalize(),VS='varying vec3 n;varying vec2 u;void main(){n=normalize(normalMatrix*normal);u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 function toon(c,o={}){const C=new T.Color(c),D=o.dark?new T.Color(o.dark):C.clone().multiply(new T.Color('#dcb9a6'));
  return new T.ShaderMaterial({side:o.side||T.FrontSide,uniforms:{c:{value:C},d:{value:D},l:{value:L},m:{value:o.map||null},s:{value:o.shine||0}},vertexShader:VS,
   fragmentShader:o.map?'uniform sampler2D m;uniform vec3 l;varying vec3 n;varying vec2 u;void main(){vec3 t=texture2D(m,u).rgb;vec3 N=normalize(n);float k=dot(N,l);t*=mix(vec3(.70,.55,.52),vec3(1.),smoothstep(-.35,.42,k));t+=vec3(.13,.11,.09)*smoothstep(.90,1.,dot(N,normalize(l+vec3(0.,.15,.55))))*(.4+t);t+=vec3(.10,.13,.18)*pow(1.-max(0.,N.z),3.)*smoothstep(.1,.8,N.x);gl_FragColor=vec4(t,1.);}'
   :'uniform vec3 c,d,l;uniform float s;varying vec3 n;void main(){vec3 N=normalize(n);float k=dot(N,l);vec3 t=mix(d*.93,c,smoothstep(-.12,.40,k));t=mix(t,vec3(1.),s*smoothstep(.93,.96,k));gl_FragColor=vec4(t,1.);}'})}
 const inkM=w=>new T.ShaderMaterial({side:T.BackSide,uniforms:{w:{value:w},c:{value:new T.Color(INK)}},vertexShader:'uniform float w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);float s=length(modelViewMatrix[1].xyz)/max(.0001,length(vec3(1.)*1.));p.xyz+=n*w*K;gl_Position=projectionMatrix*p;}'.replace('float s=length(modelViewMatrix[1].xyz)/max(.0001,length(vec3(1.)*1.));','').replace('*K','*uS').replace('uniform float w;','uniform float w,uS;'),fragmentShader:'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}'});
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

 /* ---------- heads from the artwork ---------- */
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,skins=[],waits=[];
 function headGeo(d){const H=HEADS3D[d.id];if(H.geo)return H.geo;const p=new Int16Array(bytes(H.p)),t=new Uint16Array(bytes(H.t)),hat=new Uint8Array(bytes(H.hat)),n=H.n,r=H.rim,P=[],U=[],C=[],hc=new T.Color(H.hc),wc=new T.Color(CREAM),F=[],B=[];
  for(let i=0;i<n;i++){P.push(p[i*3]/50,p[i*3+1]/50,p[i*3+2]/50);U.push((p[i*3]/50-H.x)/H.w,1-(-p[i*3+1]/50-H.y)/H.h);{const c=hat[i>>3]>>(i&7)&1?wc:hc;C.push(c.r,c.g,c.b)}}
  /* the back shares the rim, so the two halves close into one solid */const mp=[];for(let i=0;i<n;i++){if(i<r){mp.push(i);continue}mp.push(P.length/3);P.push(P[i*3],P[i*3+1],-P[i*3+2]*.86);U.push(0,0);const c=hat[i>>3]>>(i&7)&1?wc:hc;C.push(c.r,c.g,c.b)}
  for(let i=0;i<t.length;i+=3){F.push(t[i],t[i+1],t[i+2]);B.push(mp[t[i]],mp[t[i+2]],mp[t[i+1]])}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setAttribute('tint',new T.Float32BufferAttribute(C,3));g.setIndex([...F,...B]);g.computeVertexNormals();g.addGroup(0,F.length,0);g.addGroup(F.length,B.length,1);H.fc=F.length;return H.geo=g}
 const backM=new T.ShaderMaterial({uniforms:{l:{value:L}},vertexShader:'attribute vec3 tint;varying vec3 n,c;void main(){n=normalize(normalMatrix*normal);c=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 l;varying vec3 n,c;void main(){float k=dot(normalize(n),l);gl_FragColor=vec4(c*mix(vec3(.70,.55,.52),vec3(1.),smoothstep(-.35,.42,k)),1.);}'});
 PARTY.forEach((d,k)=>{const im=new Image();waits.push(new Promise(ok=>{im.onload=im.onerror=ok}));im.src='skins/'+d.id+'.webp';const t=new T.Texture(im);t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;im.addEventListener('load',()=>t.needsUpdate=true);skins[k]=toon('#fff',{map:t})});
 /* height of the face at a point of the picture, to lay the eyelids on */
 function zAt(d,x,y){const H=HEADS3D[d.id],p=H.geo.attributes.position;let b=1e9,z=0;for(let i=0;i<H.n;i++){const e=(p.getX(i)-x)**2+(p.getY(i)-y)**2;if(e<b){b=e;z=p.getZ(i)}}return z}
 function makeHead(d,k){const g=new T.Group(),geo=headGeo(d),m=new T.Mesh(geo,[skins[k],backM]);m.frustumCulled=false;g.add(m);const o=new T.Mesh(geo,hull(3.4));o.frustumCulled=false;g.add(o);
  const lids=new T.Group();g.add(lids);for(const[ex,ey,a,b]of d.eyes){const x=ex-d.c[0],y=-(ey-d.c[1]),A=a+1.8,Bb=b+2.4,zf=(u,v)=>zAt(d,x+u,y+v),z0=zf(0,0),zx=(zf(9,0)-zf(-9,0))/18,zy=(zf(0,9)-zf(0,-9))/18,on=(u,v,l)=>[x+u,y+v,z0+zx*u+zy*v+l-.006*(u*u+v*v)];
    lids.add(new T.Mesh(sheet(18,5,(u,v)=>on(Math.cos(u*TAU)*A*v,Math.sin(u*TAU)*Bb*v,4.2),false,true),mat(d.dark?TAN:SKIN,{side:T.DoubleSide})));
    lids.add(new T.Mesh(cord([[-a,2],[-a*.5,-b*.38],[0,-b*.5],[a*.5,-b*.38],[a,2]].map(([u,v])=>on(u,v,5)),q=>2.1*Math.sqrt(Math.max(.05,Math.sin(PI*q))),14,6),mat(INK,{dark:INK})))}
  lids.visible=false;return{g,lids}}

 /* ---------- bodies ---------- */
 function makeBody(d){const g=new T.Group(),K=d.big?.9:.72,v=d.v,n=d.n,sk=d.dark?TAN:SKIN,prof=(d.big?[[-17,16],[-15.5,34],[-11,58],[-3,78],[10,88],[24,91]]:[[-19,14],[-17,30],[-10,56],[0,76],[12,87],[26,91]]).concat([[52,87],[90,89],[135,93]]).map(([y,w])=>new T.Vector2(-(y+v),w*K)),c=new T.SplineCurve(prof),LL=Array.from({length:61},(_,i)=>c.getPoint(i/60));
  const w=y=>{if(y>=LL[0].x)return LL[0].y;for(let i=1;i<61;i++)if(LL[i].x<=y){const a=LL[i-1],b=LL[i];return lerp(a.y,b.y,(a.x-y)/((a.x-b.x)||1))}return LL[60].y},dz=y=>lerp(.8,.56,ss(-v+36,-v+4,y)),at=(a,y,o=0)=>{const r=w(y);return[n+Math.sin(a)*(r+o),y,Math.cos(a)*(r*dz(y)+o)-6]},Y0=LL[0].x,Y1=LL[60].x;
  put(g,sheet(40,26,(u,q)=>at(u*TAU+PI,lerp(Y1,Y0,q)),true,false),CREAM);
  /* neck */put(g,Tube(4,18).set((k,p)=>p.set(n,16-k*(v+18),-5-k*2),k=>(d.big?25:15)*(1+.12*k*k)).g,mat(sk,{dark:'#f08a45'}));
  /* apron: a padded bib, waist down, and straps */
  const bib=(y1,y0,h,o,m,t=5)=>put(g,sheet(26,14,(u,q)=>{const s=2*u-1,k=-Math.cos(PI*q),e=Math.max(Math.abs(s),Math.abs(k));return at(Math.sin(s*PI/2)*h(( k+1)/2),lerp(y0,y1,(k+1)/2),o+t*Math.sqrt(Math.max(0,1-Math.pow(e,8)))-1)},false,false),m,0,0,0,3.4);
  bib(-v-27,Y1+2,q=>lerp(.98,.6,q),3,NAVY,6);
  for(const s of[-1,1]){const X=45*K,sz=(y,o)=>Math.sqrt(Math.max(0,w(y)**2-X*X))*dz(y)+o;let yt=Y0;while(w(yt)<X+2)yt-=1;const pt=[[n+s*X*.92,-v-34,sz(-v-34,6)-6],[n+s*X,-v-16,sz(-v-16,5)-6],[n+s*X,yt-6,sz(yt-6,5)-6],[n+s*X,yt+4.5,-6],[n+s*X,yt-8,-sz(yt-8,5)-6],[n+s*X*.8,-v-60,-sz(-v-60,5)-6]];
    const c2=new T.CatmullRomCurve3(pt.map(p=>V(...p))),q=V(),r=V();put(g,sheet(40,7,(u,z)=>{c2.getPoint(u,q);c2.getPoint(Math.min(1,u+.01),r);const nn=V(0,-(r.z-q.z),r.y-q.y).normalize(),b=(z*2-1);if(nn.y*(q.y-yt+30)+nn.z*(q.z+6)<0)nn.multiplyScalar(-1);return[q.x+b*9.5*K,q.y+nn.y*2.6*(1-b**6),q.z+nn.z*2.6*(1-b**6)*(1)]},false,s>0),mat(NAVY,{side:T.DoubleSide}),0,0,0,3.2)}
  {const tw=d.big?25:17,tp=-v+(d.big?16:18),zt=(x,y,o)=>Math.sqrt(Math.max(4,w(y)**2-x*x))*dz(y)-6+o,vx=k=>tw*Math.pow(1-k,.62)*(1-.12*Math.sin(PI*k))+4.5*(1-Math.pow(1-k,5)),vy=k=>lerp(tp,-v,Math.pow(k,.9));
   put(g,sheet(10,12,(u,q)=>{const k=1-q,x=(2*u-1)*vx(k),y=vy(k);return[n+x,y,zt(x,Math.min(y,Y0-.5),.9)]},false,false),mat(sk,{dark:'#f08a45'}),0,0,0,0);
   for(const s of[-1,1]){put(g,cord(Array.from({length:9},(_,i)=>{const k=i/8;return[n+s*vx(k),vy(k),zt(vx(k),Math.min(vy(k),Y0-.5),1.6)]}),1.9,24,7),mat(INK,{dark:INK}),0,0,0,0);
    put(g,cord([[tw+7,tp-8],[tw+4,-v+1],[tw*.6,-v-8],[3,-v-10]].map(([x,y])=>[n+s*x,y,zt(x,y,.6)]),1.25,18,6),mat(SHADE,{dark:SHADE}),0,0,0,0)}
   put(g,cord([[-4.8,-v],[0,-v-.6],[4.8,-v]].map(([x,y])=>[n+x,y,zt(x,y,1.6)]),1.9,6,7),mat(INK,{dark:INK}),0,0,0,0)}
  for(const s of[-1,1]){const p=at(s*.235,-v-17,1.5);ball(g,'#a98a72',...p,4.4,4.6,2.6,2)}
  /* open standing collar */const R=d.big?29:19.5,tY=d.big?4:-v+30;for(const s of[-1,1])put(g,sheet(20,8,(u,q)=>{const a=s*lerp(lerp(.07,.62,q),PI+.04,Math.pow(u,.8)),top=lerp(-v+12,tY,ss(0,.3,u)),bot=lerp(-v-4,-v+8,ss(.1,.9,u)),b=2.6*Math.pow(Math.sin(PI*q),.4),rr=R+b+4*(1-q);return[n+Math.sin(a)*rr,lerp(bot,top,q),Math.cos(a)*rr*lerp(.95,.85,ss(.2,1,u))-4+(1-ss(0,.4,u))*5*(1-q)]},false,s<0),mat(CREAM,{side:T.DoubleSide}),0,0,0,3);
  put(g,cord([[n-3,-v-11,w(-v-11)*dz(-v-11)-5],[n-6,-v-18,w(-v-18)*dz(-v-18)-5],[n-7,-v-28,w(-v-28)*dz(-v-28)-5]],1.1,10,6),mat(SHADE,{dark:SHADE}),0,0,0,0);
  return{g,K,at,w,sh:s=>[n+s*78*K,-v-22,-6]}}

 /* ---------- arms ---------- */
 function makeArm(d,s,body){const f=new T.Group(),K=d.big?1:.82,R=18.5*K,sl=Tube(22,16),sk=d.dark?TAN:SKIN;put(f,sl.g,CREAM);const cuff=put(f,lathe([[R*.6,-7],[R*1.06,-7],[R*1.16,-4],[R*1.16,5],[R*1.02,8],[R*.6,8]],22),CREAM);const h=new T.Group();f.add(h);const bare=new T.Group(),mitt=new T.Group();h.add(bare,mitt);
  ball(bare,sk,0,11,0,16*K,16*K,12*K);for(let i=0;i<3;i++)put(bare,cord([[(i-1)*8.6*K,17*K,3],[(i-1)*9.4*K,27*K,5],[(i-1)*8.4*K,31*K,13],[(i-1)*7.4*K,25*K,17]],k=>caps(6*K,k,.3),12,10),sk,0,0,0,2.1);put(bare,cord([[-s*8*K,6*K,6],[-s*16*K,13*K,10],[-s*14*K,22*K,15]],k=>caps(6*K,k,.3),12,10),sk,0,0,0,2.1);
  put(mitt,sheet(24,14,(u,q)=>{const a=u*TAU,r=19*K*(q<.72?1+.08*Math.sin(q*3):Math.sqrt(Math.max(0,1-((q-.72)/.28)**2))*1.06);return[Math.sin(a)*r,lerp(-2,42*K,q),Math.cos(a)*r*.66]},true,false),RED);put(mitt,cord([[-s*10*K,10,5],[-s*21*K,20*K,9],[-s*21*K,30*K,12]],k=>caps(8.5*K,k,.34),12,12),RED);put(mitt,lathe([[14*K,-6],[21*K,-6],[21.5*K,4],[14*K,4]],22),'#f6dfca',0,0,0,3);
  const S=V(),E=V(),H=V(),q0=new T.Quaternion(),dir=V(),up=V(0,1,0),p1=V(),p2=V();
  return{f,bare,mitt,set(hx,hy,hz,o={}){const a=body.sh(s);S.set(...a);H.set(hx,hy,hz);const drop=o.drop==null?22:o.drop;E.copy(S).lerp(H,.5);E.x+=s*(o.out==null?20:o.out);E.y-=drop;E.z+=o.fz==null?6:o.fz;p1.copy(S).lerp(E,.72);p2.copy(H).lerp(E,.6);const cur=(k,p)=>{const u=1-k;return p.set(0,0,0).addScaledVector(S,u*u*u).addScaledVector(p1,3*u*u*k).addScaledVector(p2,3*u*k*k).addScaledVector(H,k*k*k)};
   sl.set((k,p)=>cur(k*.8,p),k=>R*(k<.16?Math.sqrt(1-(1-k/.16)**2+.01):1)*(1.12-.18*k));cur(.8,cuff.position);cur(.9,dir).sub(cuff.position).normalize();q0.setFromUnitVectors(up,dir);cuff.quaternion.copy(q0);cur(.88,h.position);h.quaternion.copy(q0);if(o.turn)h.rotateY(o.turn*s);if(o.bend)h.rotateX(o.bend)}}}

 /* ---------- tools and food; y=0 is the counter ---------- */
 const cake=(p,x,y,z,r,h,cherry)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);const n=3,lh=h/n;for(let i=0;i<n;i++){put(g,lathe([[0,i*lh],[r-2,i*lh],[r,i*lh+2],[r,i*lh+lh*.62],[r-1,i*lh+lh*.66],[0,i*lh+lh*.66]],32),i===n-1?'#f7cc7c':'#f0b254',0,0,0,2.8);if(i<n-1)put(g,lathe([[0,i*lh+lh*.62],[r-1,i*lh+lh*.62],[r+1.5,i*lh+lh*.8],[r-1,i*lh+lh],[0,i*lh+lh]],32),'#fff3df',0,0,0,2.8)}if(cherry)ball(g,mat('#e6383f',{shine:.8}),0,h+6,0,9.5,9,9.5);return g};
 const finG=extrude([[2,14],[10,14],[-1,0],[10,-14],[2,-14],[-9,0]],3.5);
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
 function baker(k){if(made[k])return made[k];const d=PARTY[k],root=new T.Group(),fig=new T.Group(),head=makeHead(d,k),body=makeBody(d),arms=[-1,1].map(s=>makeArm(d,s,body));root.add(fig);const hg=new T.Group();hg.position.set(d.n,-10,-8);head.g.position.set(-d.n,10,8);hg.add(head.g);fig.add(body.g,hg);arms.forEach(a=>fig.add(a.f));scene.add(root);layer(root,REAR);arms.forEach(a=>layer(a.f,FORE));return made[k]={d,root,fig,hg,head,body,arms}}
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
 function pose(m,c,r,t,p,go){const d=m.d,b=c.busy,q=c.cheer,ph=t*7+p*1.3,s=Math.sin(ph),hop=q*Math.abs(Math.sin(t*8+p))*13,br=Math.sin(t*2.1+p),E=motion(Math.max(0,r),ph,b),out=q*ss(0,.4,q);
  m.fig.position.y=hop;m.body.g.scale.set(1+.006*br,1+.004*br,1+.01*br);
  m.hg.position.y=-10+br*.9-b*2*Math.abs(s);m.hg.rotation.set(.05*b*Math.abs(s)+.03*b-q*.06,.33*Math.sin(t*.75+p*2)*(1-b*.35)+.05*b*Math.sin(ph*.5)+(go?go*.12:0),.02*Math.sin(t*1.2+p*2)+.022*b*s+.06*q*Math.sin(t*8+p));
  const bl=(t*.29+p*.37)%1;m.head.lids.visible=bl<.032;
  m.arms.forEach((a,i)=>{const e=i?1:-1,h=i?E.r:E.l,o=i?E.ro:E.lo,wv=Math.sin(t*16+p+i)*9*q;let x=h[0],y=h[1]-YC,z=h[2]+34;
   if(go){const sw=Math.sin(t*11+i*PI)*16;x=d.n+e*74*m.body.K;y=-d.v-86;z=10+sw;a.mitt.visible=false;a.bare.visible=true;a.set(x,y,z,{out:16,drop:4,fz:0});return}
   x=lerp(x,d.n+e*98,out);y=lerp(y,-22+wv,out);z=lerp(z,20,out);a.mitt.visible=!!E.m;a.bare.visible=!E.m;a.set(x,y,z,{out:lerp(16,34,out),drop:lerp(20,34,out),fz:lerp(10,8,out),turn:lerp(o.turn||0,0,out),bend:lerp(o.bend||0,-.2,out)})});
  return{E,out}}
 function setTool(b,t,k=0){b.tool.position.set(t[0],t[1],t[2]);b.tool.rotation.set(t[4]||0,0,t[3]||0);if(t[5])b.tool.rotation.x=t[5]}
 const walk_=[],spot_=[];let lt=0,cw=0,ch=0;const size=(W,H)=>{if(W!==cw||H!==ch){cw=W;ch=H;rd.setPixelRatio(1);rd.setSize(W,H,false)}};
 const api={canvas:cv,walk:walk_,spot:spot_,cast:PARTY,is3D:true,wear(i,k){sit[i]=k},ready:Promise.all(waits),
  draw(w,h,d,t,st){const dt=Math.min(.1,Math.max(0,t-lt));lt=t;size(Math.round(w*d),Math.round(h*d));cam.left=0;cam.right=w;cam.top=h;cam.bottom=0;cam.updateProjectionMatrix();
   const edge=h*.6,slot=w/N,S=Math.min(slot/200,edge*.93/318),K=1-Math.exp(-dt*9),gy=h-edge,mid=.5;uS.value=S;made.forEach(m=>m&&(m.root.visible=false));
   const at=new Set();C.forEach((c,p)=>{const r=st.at[p];if(!(r>=0)){walk_[p]=false;c.f=null;return}const to=(st.pos[r]+.5)/N;if(c.f==null)c.f=to;const gap=to-c.f;c.f+=Math.sign(gap)*Math.min(Math.abs(gap),dt*.55);const wk=Math.abs(gap)>.004;walk_[p]=wk;spot_[p]=c.f;c.busy+=((st.busy[r]&&!wk?1:0)-c.busy)*K;c.cheer+=((st.cheer&&!wk?1:0)-c.cheer)*K;c.yaw+=((wk?Math.sign(gap)*.62:(mid-c.f)*.34)-c.yaw)*K;
    const m=baker(sit[p]);m.root.visible=true;m.root.position.set(Math.max((d3(m).c[0]-d3(m).x)*S+3,Math.min(w-(d3(m).x+d3(m).w-d3(m).c[0])*S-3,w*c.f)),gy+YC*S+(wk?Math.abs(Math.sin(t*11))*7*S:0),wk?-260*S:0);m.root.scale.setScalar(S);m.root.rotation.set(TILT,c.yaw,wk?-Math.sign(gap)*.05:0);const o=pose(m,c,r,t,p,wk?Math.sign(gap):0);m.arms.forEach(a=>layer(a.f,wk?REAR:FORE));
    if(!wk&&B[r]){at.add(r);B[r].x=m.root.position.x;if(o.out>.35)setTool(B[r],REST[r]);else setTool(B[r],o.E.t)}});
   B.forEach((b,r)=>{if(!b)return;b.root.visible=true;const f=(st.pos[r]+.5)/N;b.root.position.set(at.has(r)?b.x:w*f,gy-h*.05,46*S);b.root.scale.setScalar(S);b.root.rotation.set(.36,(mid-f)*.3,0);if(!at.has(r))setTool(b,REST[r])});
   rd.setScissorTest(false);rd.clear();
   /* first the people, only above the counter; then food, tools and hands on top of it */
   rd.setScissor(0,Math.round(gy*d),cw,ch);rd.setScissorTest(true);cam.layers.set(REAR);rd.render(scene,cam);rd.setScissorTest(false);cam.layers.set(FORE);rd.render(scene,cam);return cv},
  portrait(i,c){this.portraitK(sit[i],c)},
  portraitK(k,c){const n=c.width,s=n/292,d=PARTY[k],m=baker(k),keep=[m.root.visible,uS.value];size(n,n);cam.left=0;cam.right=n;cam.top=n;cam.bottom=0;cam.updateProjectionMatrix();made.forEach(x=>x&&(x.root.visible=x===m));B.forEach(b=>b&&(b.root.visible=false));uS.value=s;m.root.position.set(n/2-(d.x+d.w/2-d.c[0])*s,n*.21,0);m.root.scale.setScalar(s);m.root.rotation.set(TILT*.6,.16,0);m.fig.position.y=0;m.hg.rotation.set(0,0,0);m.hg.position.y=-10;m.head.lids.visible=false;m.arms.forEach((a,j)=>{layer(a.f,REAR);a.mitt.visible=false;a.bare.visible=true;a.set(d.n+(j?1:-1)*76*m.body.K,-d.v-110,6,{out:12,drop:0,fz:0})});
   rd.setScissorTest(false);rd.clear();cam.layers.set(REAR);rd.render(scene,cam);const g=c.getContext('2d'),bg=g.createLinearGradient(0,0,0,n);bg.addColorStop(0,'#3fb0ef');bg.addColorStop(1,'#7fd0f7');g.fillStyle=bg;g.fillRect(0,0,n,n);g.drawImage(cv,0,0);m.root.visible=keep[0];uS.value=keep[1]},
  info:()=>({calls:rd.info.render.calls,tris:rd.info.render.triangles}),setFace(){}};
 return api};
