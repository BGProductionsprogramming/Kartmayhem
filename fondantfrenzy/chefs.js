/* Six 3D bakers. One unit = one head radius; the head's centre is the origin of each chef.
   makeChefs(roles) -> {draw(w,h,dpr,state), portrait(i,canvas), setFace(i,canvas|null)} or null without WebGL. */
window.makeChefs=function(roles){
 if(!window.THREE)return null;
 const T=THREE,TAU=Math.PI*2;let rd;
 try{rd=new T.WebGLRenderer({alpha:true,antialias:true})}catch(e){return null}
 rd.outputEncoding=T.sRGBEncoding;rd.toneMapping=T.ACESFilmicToneMapping;rd.toneMappingExposure=1.12;rd.setClearColor(0,0);
 const scene=new T.Scene(),cam=new T.OrthographicCamera(0,1,1,0,-2000,2000);
 scene.add(new T.HemisphereLight('#fff4ea','#9dbbe6',.78));
 const key=new T.DirectionalLight('#fff3dc',1.25);key.position.set(-.55,.9,1);scene.add(key);
 const rim=new T.DirectionalLight('#bfe6ff',.75);rim.position.set(1,.5,-.35);scene.add(rim);
 const col=c=>new T.Color(c).convertSRGBToLinear();
 const mat=(c,r=.5,o={})=>new T.MeshStandardMaterial({color:col(c),roughness:r,metalness:0,...o});
 const SPH=new T.SphereGeometry(1,28,20),CYL=new T.CylinderGeometry(1,1,1,24);
 const add=(p,g,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o};
 const ball=(p,m,x,y,z,a,b,c)=>add(p,SPH,m,x,y,z,a,b===undefined?a:b,c===undefined?a:c);
 /* a flat outline wrapped onto the front of the head */
 const faceZ=(x,y)=>.95*Math.sqrt(Math.max(.02,1-x*x-(y/.95)**2));
 function wrap(pts,cx,cy,off,rings=6,uv,uy){let ar=0;pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];ar+=p[0]*q[1]-q[0]*p[1]});if(ar<0)pts=pts.slice().reverse();const P=[],I=[],U=[],n=pts.length;for(let r=0;r<=rings;r++)for(let i=0;i<n;i++){const k=r/rings,x=cx+(pts[i][0]-cx)*k,y=cy+(pts[i][1]-cy)*k;P.push(x,y,faceZ(x,y)+off);U.push(.5+x/uv,.5+(y-cy)/(uy||uv))}
  for(let r=0;r<rings;r++)for(let i=0;i<n;i++){const a=r*n+i,b=r*n+(i+1)%n;I.push(a,b,a+n,b,b+n,a+n)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I.reverse());g.computeVertexNormals();
  /* outward normals of the head keep the shading smooth */
  const N=[];for(let i=0;i<P.length;i+=3){const v=new T.Vector3(P[i],P[i+1]/.9,P[i+2]/.9).normalize();N.push(v.x,v.y,v.z)}g.setAttribute('normal',new T.Float32BufferAttribute(N,3));return g}
 const ringP=(cx,cy,a,b,n=40)=>Array.from({length:n},(_,i)=>[cx+Math.cos(i/n*TAU)*a,cy+Math.sin(i/n*TAU)*b]);
 const lathe=(pr,a,l)=>new T.LatheGeometry(pr.map(p=>new T.Vector2(p[0],p[1])),a==null?36:22,a==null?0:a,l==null?TAU:l);
 /* puffy pleated hat */
 const hatG=new T.SphereGeometry(1,60,26);{const p=hatG.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),low=Math.max(0,Math.min(1,(.55-y)/1.1)),k=1+.055*Math.cos(a*9)*(low+.25),pin=y<-.2?1-(-.2-y)*.42:1;p.setXYZ(i,x*k*pin,y*(y>0?.92:1),z*k*pin)}hatG.computeVertexNormals()}
 const white=mat('#fffdf8',.62),glove=mat('#ffffff',.42),wood=mat('#b06d34',.5),steel=mat('#dfe7ec',.22,{metalness:.35}),gold=mat('#ffc83a',.28,{metalness:.25}),sponge=mat('#eab765',.8),cream=mat('#fff4de',.5),teal=mat('#2b98a6',.35),ivory=mat('#f3e4c4',.5),dark=mat('#25110f',.25),shine=new T.MeshBasicMaterial({color:'#fff'});
 const LOOK=[
  {skin:'#f7c39b',hair:'#c4481c',eye:'#2f8a57',w:1,brow:0,hat:.12},
  {skin:'#96603c',hair:'#241612',eye:'#5b3317',w:.9,brow:.1,hat:-.1},
  {skin:'#ffd7b8',hair:'#f0be3d',eye:'#2f77c4',w:.96,brow:-.05,hat:.08},
  {skin:'#d2935f',hair:'#4a2c1b',eye:'#6a431f',w:1.16,brow:.14,hat:-.14},
  {skin:'#6d4229',hair:'#1b1110',eye:'#3c2412',w:1.04,brow:0,hat:.05},
  {skin:'#efb992',hair:'#c9cdd6',eye:'#3d7391',w:1.1,brow:.05,hat:-.08}];
 /* fondant fin: the same angular C the cutter makes */
 const finShape=(k,d)=>{const s=new T.Shape();[[.0,1],[.6,1],[-.04,0],[.6,-1],[0,-1],[-.64,0]].forEach((p,i)=>i?s.lineTo(p[0]*k,p[1]*k):s.moveTo(p[0]*k,p[1]*k));return new T.ExtrudeGeometry(s,{depth:d,bevelSize:.02,bevelThickness:.02,bevelSegments:2})},finG=finShape(.34,.05),finS=(()=>{const s=new T.Shape();[[0,.27],[.07,.27],[.2,0],[.07,-.27],[0,-.27]].forEach((p,i)=>i?s.lineTo(...p):s.moveTo(...p));return new T.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false})})();
 function build(i){
  const L=LOOK[i],c=roles[i].c,g=new T.Group(),head=new T.Group(),body=new T.Group();g.add(body,head);
  const skin=mat(L.skin,.48),hair=mat(L.hair,.55),main=mat(c,.42),light=mat('#'+new T.Color(c).lerp(new T.Color('#fff'),.25).getHexString(),.42);
  /* body: jacket, apron, neckerchief, buttons */
  const w=L.w,prof=[[.02,-3.4],[.9*w,-3.35],[1.04*w,-2.7],[1.0*w,-2.1],[.82*w,-1.5],[.6*w,-1.08],[.36,-.86],[.02,-.8]];
  add(body,lathe(new T.SplineCurve(prof.map(p=>new T.Vector2(...p))).getPoints(26).map(p=>[Math.max(.01,p.x),p.y])),white);
  const ap=new T.SplineCurve([[1.09*w,-3.1],[1.09*w,-2.6],[1.045*w,-2.05],[.88*w,-1.55],[.78*w,-1.36]].map(p=>new T.Vector2(...p))).getPoints(14).map(p=>[p.x,p.y]);
  const am=main.clone();am.side=T.DoubleSide;add(body,lathe(ap,-.85,1.7),am);
  for(const s of[-1,1]){const st=add(body,CYL,main,s*.47*w,-1.17,.53*w,.09,.5,.05);st.rotation.set(-.55,0,s*.22)}
  ball(body,gold,-.5*w,-1.42,.72*w,.085);ball(body,gold,.5*w,-1.42,.72*w,.085);
  const sc=add(body,new T.TorusGeometry(.42,.15,12,30),light,0,-.93,.05);sc.rotation.x=1.45;ball(body,light,0,-1.05,.6,.14,.13,.12);for(const s of[-1,1]){const k=ball(body,light,s*.17,-1.2,.62,.1,.19,.06);k.rotation.z=s*.5}
  /* head */
  /* skull: round for the cartoon faces, slimmer and taller for a photo */
  const skull=new T.Group();head.add(skull);ball(skull,skin,0,0,0,1,.95,.95);
  const own=new T.Group();head.add(own);
  const hs=ball(own,hair,0,.1,-.13,1.055,1.0,.98);
  for(const s of[-1,1]){const e=ball(skull,skin,s*1.0,-.08,.05,.17,.24,.14);ball(skull,skin,s*1.06,-.08,.13,.08,.14,.08)}
  const nose=mat('#'+new T.Color(L.skin).lerp(new T.Color('#e8604c'),.2).getHexString(),.38);ball(own,nose,0,-.12,1.02,.18,.155,.17);
  const eyes=[],irises=[];
  for(const s of[-1,1]){const e=new T.Group();e.position.set(s*.31,.17,faceZ(.31,.17)-.045);e.rotation.y=s*.28;own.add(e);eyes.push(e);
   ball(e,mat('#ffffff',.2),0,0,0,.2,.28,.1);const ir=new T.Group();e.add(ir);irises.push(ir);ball(ir,mat(L.eye,.2),-s*.03,-.02,.065,.115,.16,.05);ball(ir,dark,-s*.03,-.02,.09,.07,.105,.04);ball(ir,shine,-s*.03+.04,.05,.125,.032,.042,.012);
   if(i===2||i===0||i===4){const l=ball(e,dark,s*.02,.255,.05,.2,.035,.06);l.rotation.z=-s*.14}
   const b=ball(own,hair,s*.34,.505,faceZ(.34,.505)+.03,.19,.05,.055);b.rotation.set(0,s*.35,s*(-.12-L.brow))}
  /* smile */
  const my=-.47,M=[];for(let k=0;k<=16;k++){const a=k/16;M.push([-.33+a*.66,my+.05*(1-(2*a-1)**2)*-1+.06])}for(let k=1;k<16;k++){const a=Math.PI*k/16;M.push([.33*Math.cos(a),my+.05-.26*Math.sin(a)])}
  add(own,wrap(M,0,my-.03,.012,5,1),mat('#6b1220',.5));
  const tongue=ringP(0,my-.13,.15,.07,20);add(own,wrap(tongue,0,my-.13,.02,3,1),mat('#ee6b72',.4));
  const te=[];for(let k=0;k<=12;k++){const a=k/12;te.push([-.27+a*.54,my+.055-.05*(1-(2*a-1)**2)])}for(let k=12;k>=0;k--){const a=k/12;te.push([-.25+a*.5,my-.015-.05*(1-(2*a-1)**2)])}add(own,wrap(te,0,my-.02,.024,3,1),mat('#ffffff',.25));
  for(const s of[-1,1])add(own,wrap(ringP(s*.6,-.24,.17,.13,24),s*.6,-.24,.01,3,1),new T.MeshStandardMaterial({color:col('#f2564f'),transparent:true,opacity:.32,roughness:.6}));
  /* hair that makes each one their own person */
  const hb=(x,y,z,a,b,d)=>ball(own,hair,x,y,z,a,b,d);
  if(i===0){for(const s of[-1,1])[[1.02,.2,.16,.26],[1.13,-.18,.06,.29],[1.08,-.58,.08,.27],[.9,-.86,.05,.22]].forEach(p=>hb(s*p[0],p[1],p[2],p[3]));[-.5,-.2,.12,.42].forEach((x,k)=>hb(x,.63,.66,.22,.11,.14))}
  if(i===1){for(const s of[-1,1])hb(s*.93,.22,.22,.13,.32,.3);for(let k=0;k<5;k++)hb(-.5+k*.25,.64,.66-Math.abs(k-2)*.05,.16,.07,.11)}
  if(i===2){for(const s of[-1,1]){for(let k=0;k<5;k++)hb(s*(1.05+Math.sin(k*.8)*.04),-.35-k*.27,.3+k*.05,.21-k*.012);ball(own,main,s*1.06,-1.62,.52,.15,.09,.15);hb(s*1.06,-1.8,.52,.13,.18,.13)}const f=hb(-.26,.6,.62,.44,.1,.18);f.rotation.z=.16;const f2=hb(.4,.61,.6,.3,.09,.16);f2.rotation.z=-.2}
  if(i===3){for(const s of[-1,1])hb(s*.95,-.12,.2,.13,.46,.27);/* short round beard */for(let k=0;k<=12;k++){const a=Math.PI*(1.08+k/12*.84);hb(Math.cos(a)*.86,Math.sin(a)*.86-.02,.4+Math.sin(k/12*Math.PI)*.16,.2,.18,.2)}for(let k=0;k<4;k++)hb(-.42+k*.28,.64,.62,.18,.08,.12)}
  if(i===5){for(const s of[-1,1]){hb(s*.98,.3,.1,.17,.3,.3);hb(s*1.02,.0,.06,.14,.2,.24);const ring=add(own,new T.TorusGeometry(.27,.035,10,32),mat('#2a3350',.25),s*.31,.15,faceZ(.31,.15)+.1);ring.rotation.y=s*.22}const br=add(own,CYL,mat('#2a3350',.25),0,.17,1.04,.03,.12,.03);br.rotation.z=Math.PI/2;for(let k=0;k<5;k++)hb(-.46+k*.23,.64,.64-Math.abs(k-2)*.04,.16,.08,.11)}
  if(i===4){for(const s of[-1,1])for(let k=0;k<9;k++){const a=k/9*TAU;hb(s*1.2+Math.cos(a)*.2,.3+Math.sin(a)*.22,-.05,.25)}for(let k=0;k<6;k++)hb(-.5+k*.2,.64,.63-Math.abs(k-2.5)*.03,.14,.08,.11)}
  /* photo face, wrapped round the front of the head and feathered into it */
  const pm=new T.MeshStandardMaterial({color:'#dcdcdc',transparent:true,roughness:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),photo=add(skull,wrap(ringP(0,.04,.88,.85,56),0,.04,.012,16,2.42,1.78),pm);photo.visible=false;photo.renderOrder=2;
  /* hat */
  const hat=new T.Group();hat.position.y=.62;hat.rotation.set(-.1,0,L.hat);head.add(hat);
  add(hat,new T.CylinderGeometry(.9,.87,.4,40),main,0,.12,0,1,1,.96);const hr=add(hat,new T.TorusGeometry(.88,.045,10,40),light,0,-.07,0,1,.96,1);hr.rotation.x=Math.PI/2;add(hat,hatG,white,0,.78,0,1.16,.66,1.1);
  /* arms: two segments and a glove each side */
  const mitt=i===5?main:glove,arms=[-1,1].map(s=>{const up=add(g,CYL,white),lo=add(g,CYL,white),el=ball(g,white,0,0,0,.235),sh=ball(g,white,s*.68*w,-1.3,.1,.31),h=new T.Group();g.add(h);
   ball(h,mitt,0,0,0,.31,.27,.29);const cu=add(h,new T.TorusGeometry(.2,.09,10,24),glove,0,.2,-.1);cu.rotation.x=1.25;for(let k=0;k<3;k++)ball(h,mitt,(k-1)*.17,-.1,.22,.115,.13,.16);ball(h,mitt,-s*.27,.03,.1,.115,.17,.12);
   return{s,up,lo,el,h,sh:new T.Vector3(s*.68*w,-1.3,.1),p:new T.Vector3(s*.75,-1.8,1.5)}});
  scene.add(g);return{g,head,skull,hat,body,own,photo,pm,skin,eyes,irises,arms,base:skin.color.clone(),busy:0,cheer:0,tex:null}}
 /* the stations themselves stay put while people move between them */
 function bench(i){const g=new T.Group(),main=mat(roles[i].c,.42);
  /* what each one works on; sits on the counter */
  const pr=new T.Group();g.add(pr);let tool=null;
  if(i===0){const bw=add(pr,lathe([[.01,-.42],[.32,-.42],[.5,-.2],[.62,.08],[.66,.1],[.62,.12],[.5,-.05],[.01,-.1]]),mat('#2f8fb8',.25));bw.position.set(-.05,-1.88,1.75);const bt=ball(pr,mat('#f7cf7f',.4),-.05,-1.84,1.75,.58,.08,.56);tool=new T.Group();const h=add(tool,CYL,wood,0,.1,0,.065,1.05,.065);ball(tool,wood,0,-.45,0,.17,.2,.09);g.add(tool)}
  if(i===1){add(pr,CYL,teal,0,-2.2,1.7,.8,.08,.75);tool=new T.Group();add(tool,CYL,sponge,0,0,0,.52,.42,.5);add(tool,CYL,cream,0,0,0,.535,.1,.515);ball(tool,cream,0,.21,0,.52,.09,.5);ball(tool,mat('#e02f4c',.2),0,.34,.1,.1);g.add(tool)}
  if(i===2){add(pr,CYL,cream,-.15,-1.98,1.6,.5,.52,.48);add(pr,CYL,main,-.15,-2.2,1.6,.515,.07,.495);for(let k=0;k<15;k++){const a=-.15+k/14*(Math.PI+.3),f=add(pr,finS,ivory,-.15+Math.cos(a)*.47,-1.97,1.6+Math.sin(a)*.45);f.rotation.y=-a}tool=new T.Group();add(tool,CYL,main,0,.35,0,.07,.62,.07);add(tool,CYL,steel,0,.02,0,.1,.13,.07);ball(tool,cream,0,-.12,0,.11,.17,.07);g.add(tool)}
  if(i===3){const bd=add(pr,new T.BoxGeometry(1.5,.12,1),teal,0,-2.18,1.7);ball(pr,ivory,-.1,-2.1,1.75,.62,.07,.42);const ht=add(pr,finG,mat('#fff6e2',.4),-.2,-1.9,1.95);ht.rotation.x=-.4;tool=new T.Group();add(tool,CYL,main,0,.28,0,.09,.4,.08);const bl=add(tool,new T.BoxGeometry(.2,.62,.04),steel,0,-.2,0);g.add(tool)}
  if(i===5){tool=new T.Group();add(tool,CYL,steel,0,0,0,.62,.22,.56);add(tool,CYL,mat('#c5ced3',.3,{metalness:.3}),0,.11,0,.68,.05,.61);ball(tool,sponge,0,.13,0,.57,.24,.52);g.add(tool)}
  if(i===4){ball(pr,ivory,0,-2.08,1.6,.75,.2,.5);tool=new T.Group();const p=add(tool,CYL,wood,0,0,0,.19,1.15,.19);p.rotation.z=Math.PI/2;const q=add(tool,CYL,mat('#7a4520',.45),0,0,0,.085,1.9,.085);q.rotation.z=Math.PI/2;g.add(tool)}
  scene.add(g);return{g,pr,tool}}
 const C=roles.map((_,i)=>build(i)),B=roles.map((_,i)=>bench(i));
 const REST=[[.18,-1.32,1.72,-.32],[0,-1.93,1.72,0],[.5,-2.02,1.98,-1.45],[.66,-2.04,1.95,-1.35],[0,-1.82,1.75,0],[0,-1.95,1.72,0]];
 /* hides the chefs below the counter edge but lets props and hands sit on it */
 const occ=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({colorWrite:false}));occ.renderOrder=-5;scene.add(occ);
 const v=new T.Vector3(),el=new T.Vector3(),Y=new T.Vector3(0,1,0);
 function limb(m,a,b,r){v.subVectors(b,a);const l=v.length();m.position.addVectors(a,b).multiplyScalar(.5);m.scale.set(r,l,r);m.quaternion.setFromUnitVectors(Y,v.divideScalar(l||1))}
 function pose(c,i,t,busy,cheer,dt){
  const k=1-Math.exp(-dt*9);c.busy+=((busy?1:0)-c.busy)*k;c.cheer+=((cheer?1:0)-c.cheer)*k;const b=c.busy,q=c.cheer,p=t*7.5+i*1.3,s=Math.sin(p),o=Math.cos(p);
  let l,r;const tl=B[i].tool;
  if(i===0){l=[-.72,-1.72,1.7];r=[.18+.24*o*b,-1.2,1.7+.18*s*b]}
  if(i===1){const y=-1.93+b*(.33+.08*s),x=.1*b*Math.sin(p*.5);tl.position.set(x,y,1.72);tl.rotation.z=b*.12*Math.sin(p*.5+.6);l=[x-.66,y-.02,1.72];r=[x+.66,y-.02,1.72]}
  if(i===2){l=[-.8,-1.86,1.6];r=[.42+.1*s*b,-1.38+.17*o*b,1.95]}
  if(i===3){l=[-.72,-1.9,1.75];r=[.36+.16*s*b,-1.42+.1*Math.abs(o)*b,1.95]}
  if(i===4){const y=-1.82+.1*s*b,z=1.75+.25*o*b;tl.position.set(0,y,z);l=[-.72,y+.03,z+.02];r=[.72,y+.03,z+.02]}
  if(i===5){const y=-1.95+.16*Math.abs(s)*b,z=1.72+.16*o*b;tl.position.set(0,y,z);l=[-.74,y+.02,z+.02];r=[.74,y+.02,z+.02]}
  const up=.12*Math.abs(Math.sin(t*9+i));l=[l[0]+(-1.2-l[0])*q,l[1]+(-.55+up-l[1])*q,l[2]+(.9-l[2])*q];r=[r[0]+(1.2-r[0])*q,r[1]+(-.55+up-r[1])*q,r[2]+(.9-r[2])*q];
  c.arms.forEach((a,n)=>{a.p.set(...(n?r:l));el.addVectors(a.sh,a.p).multiplyScalar(.5);el.x+=a.s*.26;el.y-=.16*(1-q);a.el.position.copy(el);limb(a.up,a.sh,el,.25);limb(a.lo,el,a.p,.2);a.h.position.copy(a.p);a.h.rotation.set(q*-1.4,0,a.s*q*.4)});
  if(i===0||i===2||i===3){tl.position.set(r[0],r[1]+(i===0?-.12:-.05),r[2]+(i===0?.02:.12));tl.rotation.set(i===0?.12*s*b:0,0,(i===0?-.32:i===2?-.95+.2*o*b:-.35)*(1-q))}
  const hop=q*Math.abs(Math.sin(t*9+i))*.16;c.body.position.y=hop+Math.sin(t*2.2+i)*.012;c.body.scale.set(1+.012*Math.sin(t*2.2+i),1,1);
  c.head.position.y=hop*1.2+b*.035*Math.abs(s)+Math.sin(t*2.2+i+.5)*.02;c.head.rotation.set(.05+b*.1-q*.16,Math.sin(t*.7+i*2)*.2*(1-b*.6),b*.05*s+q*.1*Math.sin(t*9+i));
  const bl=(t*.31+i*.37)%1;c.eyes.forEach(e=>e.scale.y=bl<.035?.12:1);c.irises.forEach(e=>e.position.set(Math.sin(t*.6+i*1.7)*.035*(1-b),-.045*b,0))}
 let lt=0,cw=0,ch=0;const size=(w,h,d)=>{const a=Math.round(w*d),b=Math.round(h*d);if(a!==cw||b!==ch){cw=a;ch=b;rd.setPixelRatio(1);rd.setSize(a,b,false)}cam.right=w;cam.top=h;cam.updateProjectionMatrix()};
 const walk_=[],spot_=[];
 return{canvas:rd.domElement,/* who is on the move and where, for footsteps */walk:walk_,spot:spot_,
  draw(w,h,d,t,st){const dt=Math.min(.1,Math.max(0,t-lt));lt=t;size(w,h,d);const R=Math.min(w/15.4,h/9.4),cy=h*.6;occ.visible=true;occ.scale.set(w*2,h,1);occ.position.set(w/2,h-cy-h/2,R*1.22);
   const mid=(C.length-1)/2,sx=r=>w*(st.pos[r]+.5)/C.length,gy=h-(cy-R*2.14);
   B.forEach((b,r)=>{b.g.visible=true;b.g.position.set(sx(r),gy,0);b.g.scale.setScalar(R);b.g.rotation.set(.07,(mid-st.pos[r])*.06,0);if(!st.at.includes(r)){const q=REST[r];b.tool.position.set(q[0],q[1],q[2]);b.tool.rotation.set(0,0,q[3])}});
   C.forEach((c,p)=>{const r=st.at[p];if(!(r>=0)){walk_[p]=false;c.g.visible=false;c.f=null;return}const to=(st.pos[r]+.5)/C.length;if(c.f==null)c.f=to;const gap=to-c.f,go=Math.sign(gap)*Math.min(Math.abs(gap),dt*.55);c.f+=go;const walk=Math.abs(gap)>.004;walk_[p]=walk;spot_[p]=c.f;
    c.g.visible=true;c.g.position.set(w*c.f,gy+(walk?Math.abs(Math.sin(t*11))*R*.22:0),walk?-R*2.4:0);c.g.scale.setScalar(R*(r===st.me?1.05:1));c.g.rotation.set(.07,(mid-(c.f*C.length-.5))*.06+(walk?Math.sign(gap)*.5:0),walk?-Math.sign(gap)*.08:0);pose(c,r,t,st.busy[r]&&!walk,st.cheer,dt)});rd.render(scene,cam);return rd.domElement},
  portrait(i,cv){const n=cv.width;size(n,n,1);occ.visible=false;C.forEach((c,k)=>c.g.visible=k===i);B.forEach(b=>b.g.visible=false);const c=C[i];c.g.position.set(n/2,n*.4,0);c.g.scale.setScalar(n*.265);c.g.rotation.set(.05,.18,0);const old=[c.busy,c.cheer];c.busy=0;c.cheer=0;pose(c,i,.4+i,false,false,0);c.eyes.forEach(e=>e.scale.y=1);rd.render(scene,cam);[c.busy,c.cheer]=old;const g=cv.getContext('2d'),bg=g.createRadialGradient(n*.5,n*.4,4,n*.5,n*.5,n*.7);bg.addColorStop(0,'#fff');bg.addColorStop(1,roles[i].c);g.fillStyle=bg;g.fillRect(0,0,n,n);g.drawImage(rd.domElement,0,0)},
  setFace(i,f){const c=C[i];c.own.visible=!f;c.photo.visible=!!f;c.skull.scale.set(f?.86:1,f?1.08:1,1);c.skull.position.y=f?.12:0;c.hat.position.y=f?.76:.62;c.hat.scale.setScalar(f?.96:1);if(c.tex){c.tex.dispose();c.tex=null}if(!f){c.skin.color.copy(c.base);return}
   const n=256,k=document.createElement('canvas');k.width=k.height=n;const g=k.getContext('2d');g.drawImage(f,0,0,n,n);
   if(f.fit){const d=g.getImageData(3,3,1,1).data;c.skin.color.setRGB(d[0]/255,d[1]/255,d[2]/255).convertSRGBToLinear().multiplyScalar(.863)}else{
   /* the rest of the head takes the photo's own skin tone: the middle value from cheeks and forehead */
   const px=[];for(const[x,y]of[[.3,.58],[.7,.58],[.5,.27],[.36,.66],[.64,.66]]){const d=g.getImageData(x*n-7,y*n-7,14,14).data;for(let j=0;j<d.length;j+=16)px.push([d[j],d[j+1],d[j+2]])}px.sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);const m=px[px.length>>1];c.skin.color.setRGB(m[0]/255,m[1]/255,m[2]/255).convertSRGBToLinear();}
   g.globalCompositeOperation='destination-in';g.save();g.translate(n/2,n/2);g.scale(...(f.fit?[.4,.5]:[.375,.46]));const a=g.createRadialGradient(0,0,n*.8,0,0,n);a.addColorStop(0,'#000');a.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=a;g.fillRect(-2*n,-2*n,4*n,4*n);g.restore();
   c.tex=new T.CanvasTexture(k);c.tex.encoding=T.sRGBEncoding;c.pm.map=c.tex;c.pm.needsUpdate=true}}
};
