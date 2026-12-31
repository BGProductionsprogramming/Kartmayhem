/* The party bakers: nine from the original artwork, then five drawn to match. Bodies, arms and tools are drawn to match.
   Units: one pixel of the original picture. Each baker is placed by the chin: chin = (0,0), y grows downward.
   makeChefs(roles) -> {canvas, walk, spot, draw(w,h,dpr,t,state), portrait(i,canvas), setFace(i,canvas|null), cast, wear(i,k)} */
/* the pages of the choosing screen, in order. A page with a key stays hidden until its code is typed (key = keyOf(code) in index.html). Every baker below names one with cat, or several in a list.
   Always add new bakers at the END of PARTY: phones and saved games know a baker by position */
window.CATS=[{id:'bakers',name:'Bakers'},{id:'xmas26',name:'Christmas 2026',key:'ldvlxa3qbtko'},{id:'laurendeau',name:'The Laurendeaus',key:'19bsr7k1gag16i'}];
window.PARTY=[
 /* x,y,w,h: where the head was in the picture. c: chin. n: neck centre. v: depth of the collar. eyes: blink spots.
    size: 1 is normal, .9 is a little smaller. The whole baker scales, standing on the same floor */
 {name:'JP',cat:['xmas26','laurendeau'],id:'a_m',x:88.75,y:12.75,w:184.25,h:217.75,c:[185,229],n:0,v:21,big:1,eyes:[[160,153,16,16],[213,152,16,16]]},
 {name:'Paty',cat:['xmas26','laurendeau'],id:'a_w',x:297.5,y:12.75,w:186.0,h:257.75,c:[367,218],n:9,v:33,eyes:[[342,153,16,16],[394,152,17,16]]},
 {name:'Jakora',cat:'xmas26',id:'b_m',x:68.75,y:886.5,w:155.75,h:192.0,c:[149,1077],n:0,v:20,big:1,eyes:[[124,978,16,16],[175,977,16,16]]},
 {name:'Marlene',cat:'xmas26',id:'b_w',x:271.5,y:873.5,w:213.75,h:266.0,c:[362,1063],n:10,v:36,eyes:[[330,995,17,16],[384,993,17,16]]},
 {name:'Bachi',cat:'xmas26',id:'c_m',x:63.0,y:302.25,w:178.25,h:200.75,c:[177,502],n:4,v:22,big:1,eyes:[[151,421,13.5,13.5],[197,420,13.5,13.5]]},
 {name:'Karlita',cat:'xmas26',id:'c_w',x:279.0,y:305.75,w:207.0,h:206.5,c:[361,484],n:5,v:33,eyes:[[334,421,16,16],[382,420,17,16]]},
 {name:'Geoff',cat:'xmas26',id:'d_m',x:75.0,y:1180.25,w:158.25,h:191.5,c:[172,1345],n:-10,v:28,big:1,eyes:[[150,1266,14,15],[199,1267,14,15]]},
 {name:'Mindita',cat:'xmas26',id:'d_w',x:290.0,y:1173.0,w:166.25,h:175.0,c:[358,1344],n:0,v:31,dark:1,eyes:[[331,1277,17,16],[384,1283,17,16]]},
 {name:'Dara',cat:'xmas26',id:'e_w',x:79.25,y:591.5,w:195.25,h:243.75,c:[163,768],n:6,v:35,eyes:[[136,708,17,16],[186,708,17,16]]},
 {name:'Patricia',cat:'xmas26',id:'f_w',x:295.5,y:300.25,w:144.0,h:185.75,c:[361,484],n:5,v:33,eyes:[[334,421,16,16],[382,420,17,16]]},
 {name:'Javier',cat:'xmas26',id:'f_m',x:88.75,y:12.75,w:184.25,h:210.25,c:[187,222],n:0,v:21,big:1,eyes:[[160,153,16,16],[213,152,16,16]]},
 {name:'Carlos',cat:'xmas26',id:'g_m',x:76.75,y:1180.25,w:158.25,h:168.5,c:[138,1345],n:10,v:28,big:1,skin:'#ec9a5c',eyes:[[111,1267,14,15],[160,1266,14,15]]},
 {name:'Minda',cat:'xmas26',id:'g_w',x:270.0,y:1126.5,w:209.75,h:219.75,c:[365,1344],n:0,v:31,eyes:[[331,1277,17,16],[384,1283,17,16]]},
 {name:'Abuela',cat:'xmas26',id:'h_w',x:295.5,y:283.75,w:173.0,h:202.5,c:[361,484],n:5,v:33,eyes:[[334,421,13.5,13.5],[382,420,13.5,13.5]]},
 /* the Laurendeaus, drawn from photos. Placed from the chin at (0,0) */
 {name:'Remi',cat:'laurendeau',id:'i_m',size:0.9,x:-123.25,y:-228.25,w:199.0,h:230.75,c:[0,0],n:0,v:24,eyes:[[-31.8,-71.4,15,15],[20.1,-74.2,15,15]]},
 {name:'Eric',cat:'laurendeau',id:'i_k',size:0.86,chain:1,x:-92.75,y:-192.25,w:165.5,h:197.0,c:[0,0],n:0,v:24,eyes:[[-30.5,-71.0,14,14],[20.3,-74.6,14,14]]},
 {name:'Rick',cat:'laurendeau',id:'i_d',size:1.1,x:-82.5,y:-168.25,w:165.0,h:171.5,c:[0,0],n:0,v:22,big:1,eyes:[[-26.5,-77.0,15,15],[26.5,-77.0,15,15]]},
 {name:'Danny',cat:'laurendeau',id:'i_w',x:-96.5,y:-223.75,w:210.0,h:286.25,c:[0,0],n:0,v:33,eyes:[[-22.8,-74.8,15,15],[33.0,-70.9,15,15]]},
 {name:'Stacy',cat:'laurendeau',id:'j_w',x:-127.5,y:-221.75,w:224.25,h:282.5,c:[0,0],n:0,v:33,eyes:[[-33.6,-71.8,15,15],[19.3,-75.5,15,15]]},
 {name:'Joe',cat:'laurendeau',id:'j_m',x:-73.5,y:-188.75,w:147.0,h:212.25,c:[0,0],n:0,v:24,big:1,eyes:[[-23.5,-78.0,15,15],[23.5,-78.0,15,15]]},
 {name:'Diane',cat:'laurendeau',id:'k_w',x:-77.0,y:-195.5,w:165.0,h:198.75,c:[0,0],n:0,v:31,eyes:[[-24.1,-75.4,15,15],[31.8,-72.4,15,15]]},
 {name:'Carter',cat:'laurendeau',id:'l_m',x:-84.0,y:-188.5,w:186.75,h:198.5,c:[0,0],n:0,v:22,big:1,eyes:[[-20.2,-75.5,14,14],[31.5,-70.1,14,14]]},
 /* invented bakers, open to everyone. skin and shade colour the neck and hands to match */
 {name:'Hazel',cat:'bakers',id:'hazel',x:-94.75,y:-178.75,w:197.25,h:214.5,c:[0,0],n:0,v:33,eyes:[[-22.1,-74.3,15,15],[29.8,-71.5,15,15]]},
 {name:'Otis',cat:'bakers',id:'otis',x:-80.5,y:-167.75,w:161.0,h:171.0,c:[0,0],n:0,v:22,big:1,skin:'#8f5836',shade:'#733f23',eyes:[[-28.0,-75.0,15,15],[28.0,-75.0,15,15]]},
 {name:'Mei',cat:'bakers',id:'mei',x:-81.5,y:-227.25,w:193.25,h:232.0,c:[0,0],n:0,v:31,eyes:[[-22.1,-71.7,15,15],[31.8,-67.9,15,15]]},
 {name:'Kofi',cat:'bakers',id:'kofi',x:-80.75,y:-194.0,w:154.75,h:197.5,c:[0,0],n:0,v:24,big:1,skin:'#7e4a2c',shade:'#64351c',eyes:[[-29.8,-72.5,15,15],[22.1,-75.3,15,15]]},
 {name:'Priya',cat:'bakers',id:'priya',x:-79.75,y:-186.0,w:164.75,h:252.75,c:[0,0],n:0,v:33,skin:'#d08a50',shade:'#b46c36',eyes:[[-32.3,-71.4,15,15],[20.6,-74.2,15,15]]},
 {name:'Bruno',cat:'bakers',id:'bruno',x:-83.5,y:-167.75,w:183.75,h:171.0,c:[0,0],n:0,v:22,big:1,eyes:[[-27.0,-73.0,15,15],[27.0,-73.0,15,15]]},
 {name:'Zuri',cat:'bakers',id:'zuri',x:-101.0,y:-194.0,w:217.0,h:196.25,c:[0,0],n:0,v:31,skin:'#a0623a',shade:'#824824',eyes:[[-23.2,-72.3,15,15],[30.7,-69.5,15,15]]},
 {name:'Finn',cat:'bakers',id:'finn',x:-123.5,y:-224.0,w:197.25,h:227.75,c:[0,0],n:0,v:24,eyes:[[-31.0,-71.0,15,15],[20.8,-74.6,15,15]]},
 {name:'Olga',cat:'bakers',id:'olga',x:-81.25,y:-185.0,w:153.25,h:187.25,c:[0,0],n:0,v:31,eyes:[[-30.8,-71.5,15,15],[23.1,-74.3,15,15]]},
 {name:'Sami',cat:'bakers',id:'sami',x:-73.75,y:-210.75,w:154.75,h:219.25,c:[0,0],n:0,v:24,big:1,skin:'#dd9858',shade:'#c2783e',eyes:[[-22.0,-77.3,15,15],[29.9,-74.5,15,15]]}];
window.makeChefs=function(roles){
 const TAU=Math.PI*2,INK='#19110c',CREAM='#fce6cf',SHADE='#c8a68a',NAVY='#22323f',SKIN='#fcae6c',TAN='#fb9f4c',LW=4.4;
 const cv=document.createElement('canvas'),g=cv.getContext('2d'),lerp=(a,b,k)=>a+(b-a)*k;
 const pics=PARTY.map(p=>{const i=new Image();i.src='heads/'+p.id+'.webp';return i});
 const sit=roles.map((_,i)=>i);/* which baker sits in each of the game's places */
 const C=roles.map(()=>({busy:0,cheer:0,f:null,photo:null})),B=roles.map((_,r)=>r);
 let q=g;
 const ink=(fill,lw=LW,c=INK)=>{if(fill){q.fillStyle=fill;q.fill()}if(lw){q.strokeStyle=c;q.lineWidth=lw;q.lineJoin=q.lineCap='round';q.stroke()}};
 const poly=(p,close=1)=>{q.beginPath();p.forEach((a,i)=>i?(a.length===6?q.bezierCurveTo(...a):a.length===4?q.quadraticCurveTo(...a):q.lineTo(...a)):q.moveTo(...a));close&&q.closePath()};
 const oval=(x,y,a,b,r=0,s=0,e=TAU)=>{q.beginPath();q.ellipse(x,y,a,b,r,s,e)};
 const line=(p,c=SHADE,lw=2.6)=>{poly(p,0);ink(0,lw,c)};

 /* ---------- body ---------- */
 /* neck, with the chin's shadow across it */
 function neck(d){const v=d.v,n=d.n,w=d.big?28:19,t=d.big?-24:-16,u=d.skin||(d.dark?TAN:SKIN);const sh=()=>poly([[n-w,t],[n+w,t],[n+w-1,v-14],[n+6,v+3],[n-6,v+3],[n-w+1,v-14]]);sh();ink(u,0);q.save();sh();q.clip();oval(n-3,d.big?-6:-3,w*1.5,d.big?19:17,-.08);ink(d.shade||(d.dark?'#ec8636':'#f58d4a'),0);q.restore();
  for(const s of[-1,1])line([[n+s*w,t],[n+s*w,v-10]],INK,3.8)}
 function torso(d){const k=d.big?.88:.7,v=d.v,X=x=>d.n+x*k;q.save();
  poly([[X(-26),v-34],[X(-58),v-22,X(-84),v-12],[X(-116),v+6,X(-126),v+130],[X(126),v+130],[X(116),v+6,X(84),v-12],[X(58),v-22,X(26),v-34]]);ink(CREAM);
  neck(d);
  line([[X(-80),v+22],[X(-66),v+48,X(-68),v+110]]);line([[X(80),v+22],[X(66),v+48,X(68),v+110]]);
  /* jacket front, then the apron over it */line([[X(-20),v+26],[X(-20),v+8,X(-12),v+7],[X(18),v+4]]);
  for(const s of[-1,1]){oval(X(s*20),v+13,4.6,4.8);ink('#a98a72',2.4,'#7b604c')}
  for(const s of[-1,1]){poly([[X(s*36),v-29],[X(s*54),v-23],[X(s*58),v+30],[X(s*38),v+30]]);ink(NAVY)}
  poly([[X(-46),v+27],[X(46),v+27],[X(58),v+52,X(62),v+130],[X(-62),v+130],[X(-58),v+52,X(-46),v+27]]);ink(NAVY);line([[X(-42),v+35],[X(0),v+38,X(42),v+35]],'#3c5061',2.2);q.restore()}
 /* open standing collar: inked along the neck, stitched below, as in the picture */
 function collar(d){const v=d.v,n=d.n,w=d.big?31:21,t=d.big?(d.id==='d_m'?0:-9):4;
  for(const s of[-1,1]){const X=x=>n+s*x,inner=[[X(w-5),t+3],[X(w-9),t+15,X(8),v-11,X(6),v]];
   poly([...inner,[X(0),v],[X(0),v+10],[X(w*.5),v+13,X(w+3),v+2],[X(w+6),v-10,X(w+4),t+3],[X(w-1),t-3,X(w-5),t+3]]);ink(CREAM,0);
   line([[X(w+4),v-6],[X(w-2),v+7,X(4),v+9]]);line([[X(w+5),t+16],[X(w+6),t+8,X(w+4),t+3],[X(w-1),t-3,X(w-5),t+3],[X(w-9),t+15,X(8),v-11,X(6),v],[X(0),v]],INK,3.8)}
  /* a fine silver curb chain, worn over the collar: slanted flat links on dark steel */
  if(d.chain){const c=[[n-w-1,t+4],[n-w+2,v+6,n-8,v+21],[n,v+28,n+8,v+21],[n+w-2,v+6,n+w+1,t+4]];line(c,INK,4.6);line(c,'#5f6b78',3);
   const P=[];for(let k=1;k<4;k++){const a=c[k-1].slice(-2),m=c[k];for(let u=0;u<24;u++){const f=u/24,g=1-f;P.push([g*g*a[0]+2*g*f*m[0]+f*f*m[2],g*g*a[1]+2*g*f*m[1]+f*f*m[3]])}}
   let far=0;for(let k=1;k<P.length;k++){const dx=P[k][0]-P[k-1][0],dy=P[k][1]-P[k-1][1];far+=Math.hypot(dx,dy);if(far<3.1)continue;far=0;const a=Math.atan2(dy,dx)+.62,X=Math.cos(a)*1.75,Y=Math.sin(a)*1.75;q.beginPath();q.moveTo(P[k][0]-X,P[k][1]-Y);q.lineTo(P[k][0]+X,P[k][1]+Y);ink(0,1.25,'#c9d2da')}}}
 function head(d,i,t,ph){q.save();q.translate(-d.c[0],-d.c[1]);
  if(ph){oval(d.c[0],d.c[1]-78,64,80);q.save();q.clip();q.drawImage(ph,d.c[0]-82,d.c[1]-168,164,184);q.restore();ink(0)}
  else{const im=pics[PARTY.indexOf(d)];if(im.complete&&im.naturalWidth)q.drawImage(im,d.x,d.y,d.w,d.h);
   const b=(t*.29+i*.37)%1;if(b<.032)for(const[x,y,a,h]of d.eyes){oval(x,y,a+1.5,h+2);ink(d.skin||(d.dark?TAN:SKIN),0);q.beginPath();q.ellipse(x,y-1,a,h*.45,0,.12*Math.PI,.88*Math.PI);ink(0,4)}}q.restore()}
 /* ---------- arms: a soft sleeve, a cuff and a hand ---------- */
 function arm(d,s,hx,hy,o={}){const k=d.big?.88:.7,sx=d.n+s*94*k,sy=d.v+26,out=o.out==null?34:o.out,ex=lerp(sx,hx,.45)+s*out,ey=lerp(sy,hy,.62)+(o.drop==null?16:o.drop),W=d.big?38:31,a=Math.atan2(hy-ey,hx-ex),cx=hx-Math.cos(a)*15,cy=hy-Math.sin(a)*15;
  const p=()=>{q.beginPath();q.moveTo(sx,sy);q.quadraticCurveTo(ex,ey,cx,cy)};q.lineCap=q.lineJoin='round';
  if(!o.mitt)hand(d,hx,hy,a,s,o);
  q.save();q.lineCap='butt';p();q.strokeStyle=INK;q.lineWidth=W+LW*2;q.stroke();oval(sx,sy,W/2+LW,W/2+LW);q.fillStyle=INK;q.fill();p();q.strokeStyle=CREAM;q.lineWidth=W;q.stroke();oval(sx,sy,W/2,W/2);q.fillStyle=CREAM;q.fill();q.restore();
  q.save();q.translate(cx,cy);q.rotate(a);poly([[-6,-W/2-2],[7,-W/2-2],[10,0,7,W/2+2],[-6,W/2+2],[-3,0,-6,-W/2-2]]);ink(CREAM);q.restore();
  if(o.mitt)mitt(hx,hy,a,s)}
 function hand(d,x,y,a,s,o){const c=d.skin||(d.dark?TAN:SKIN);q.save();q.translate(x,y);q.rotate(a);oval(4,0,21,18);ink(c);if(o.flat){for(let i=-1;i<2;i++)line([[14,i*8],[24,i*8.5]],INK,2.8)}else{poly([[2,-s*4],[14,-s*20,24,-s*8],[22,s*2,8,s*2]],0);ink(c,3.4);line([[17,s*4],[23,s*5]],d.shade||'#d96f2c',2.6);line([[14,s*10],[20,s*12]],d.shade||'#d96f2c',2.6)}q.restore()}
 function mitt(x,y,a,s){q.save();q.translate(x,y);q.rotate(a);poly([[-14,-20],[22,-26,34,-8],[38,12,18,20],[0,24,-14,20]]);ink('#d8412f');poly([[-2,-s*16],[4,-s*38,18,-s*32],[26,-s*24,16,-s*14]]);ink('#d8412f');line([[-4,-10],[16,8]],'#a92a20',2.4);line([[8,-14],[24,4]],'#a92a20',2.4);poly([[-20,-21],[-8,-21],[-8,21],[-20,21]]);ink('#f2d9c2',3.6);q.restore()}

 /* ---------- tools and food, resting on the counter at y=0 of the bench ---------- */
 const cyl=(x,y,w,h,e,side,top)=>{poly([[x-w,y-h],[x-w,y],[x-w,y+e,x,y+e],[x+w,y+e,x+w,y],[x+w,y-h]]);ink(side);oval(x,y-h,w,e);ink(top)};
 const spongy=(x,y,w,h)=>{cyl(x,y,w,h,w*.2,'#f0b254','#f7cc7c');q.save();poly([[x-w,y-h*.62],[x,y-h*.62+w*.36,x+w,y-h*.62],[x+w,y-h*.32],[x,y-h*.32+w*.36,x-w,y-h*.32]]);ink('#fff3df',2.6);q.restore()};
 const fin=(x,y,s,c='#fff3df')=>{poly([[x,y-15*s],[x+9*s,y-15*s],[x-1*s,y],[x+9*s,y+15*s],[x,y+15*s],[x-11*s,y]]);ink(c,3)};
 let G=[
  {back(){},front(t,b,h){poly([[-54,-40],[-50,-2,-22,8],[22,8],[50,-2,54,-40]]);ink('#b3aaa1');poly([[-38,-30],[-34,-8,-16,2],[-6,2],[-22,-10,-22,-30]]);ink('#d3cbc2',0);oval(0,-40,54,13);ink('#8d857d');oval(0,-37,45,9);ink('#f8d58a',2.6);line([[-22,-37],[0,-32,20,-38]],'#dca951',3)},tool(x,y,t){q.save();q.translate(x,y);q.rotate(.12);poly([[-4,-14],[4,-14],[5,40],[-5,40]]);ink('#e98f35',3.8);q.restore()}},
  {back(){},front(){oval(0,4,60,10);ink('#e9ded0');spongy(0,0,46,26)},tool(x,y){spongy(x,y+13,42,24);oval(x,y-14,11,10);ink('#e6383f',3.4)}},
  {back(){},front(){oval(-6,6,54,9);ink('#e9ded0');cyl(-6,2,40,46,9,'#fff3df','#fffaf0');for(let i=0;i<5;i++)fin(-36+i*15,-12+(i===0||i===4?-3:2),.86)},tool(x,y,t){q.save();q.translate(x,y);q.rotate(.72);poly([[-5,44],[-20,8,-19,-12],[0,-24,19,-12],[20,8,5,44]]);ink('#fde3a4');poly([[-6,-16],[-24,-34,-14,-44],[-4,-46,0,-38],[8,-48,18,-42],[22,-30,6,-16]]);ink('#fde3a4');poly([[-6,42],[6,42],[3,58],[-3,58]]);ink('#a9a19a',3.6);q.restore()}},
  {back(){},front(){poly([[-60,-4],[60,-4],[64,10],[-64,10]]);ink('#3f9d9b');poly([[-46,-14],[-6,-20,44,-13],[52,-7,42,-3],[0,1,-44,-3],[-54,-8,-46,-14]]);ink('#fff3df');fin(-16,-22,.95)},tool(x,y,t){q.save();q.translate(x,y);q.rotate(-.5);poly([[-7,6],[7,6],[7,46],[2,56,-7,42]]);ink('#d8dde0');poly([[-8,-26],[0,-32,8,-26],[8,8],[-8,8]]);ink('#e98f35');q.restore()}},
  {back(){},front(){poly([[-58,4],[-60,-18,-22,-20],[6,-26,30,-18],[62,-16,56,4],[0,14,-58,4]]);ink('#fdebd2');line([[-34,-8],[-18,-14,-4,-10]],SHADE)},tool(x,y){poly([[x-70,y-6],[x-46,y-6],[x-46,y+6],[x-70,y+6],[x-78,y,x-70,y-6]]);ink('#d97c26');poly([[x+70,y-6],[x+46,y-6],[x+46,y+6],[x+70,y+6],[x+78,y,x+70,y-6]]);ink('#d97c26');q.beginPath();q.roundRect(x-48,y-15,96,30,10);ink('#f2a044');line([[x-36,y-6],[x+36,y-6]],'#f9bf74',4)}},
  {back(){},front(){},tool(x,y){for(const s of[-1,1])spongy(x+s*24,y-6,20,16);spongy(x,y-2,22,18);poly([[x-68,y-2],[x+68,y-2],[x+56,y+13],[x-56,y+13]]);ink('#6b625c')}}];
 const pie2=(x,y,w,c,woven)=>{poly([[x-w,y-14],[x-w*.76,y+4],[x,y+12,x+w*.76,y+4],[x+w,y-14]]);ink('#3ba6b4');oval(x,y-14,w,w*.3);ink(c);oval(x,y-14,w*.82,w*.22);ink('#c2263a',2.6);if(woven){q.save();q.beginPath();q.ellipse(x,y-14,w*.82,w*.22,0,0,TAU);q.clip();for(const k of[-.5,0,.5]){line([[x+k*w-8,y-32],[x+k*w+8,y+4]],INK,10);line([[x+k*w-8,y-32],[x+k*w+8,y+4]],c,7);line([[x-w,y-14+k*w*.3],[x+w,y-14+k*w*.3]],INK,8);line([[x-w,y-14+k*w*.3],[x+w,y-14+k*w*.3]],c,5.5)}q.restore()}};
 const GC=G,GP=G.map((o,r)=>r===1?{back(){},front(){pie2(0,4,54,'#f4dcae',false)},tool(x,y){poly([[x-44,y-10],[x-30,y+18,x,y+18],[x+30,y+18,x+44,y-10]]);ink('#4aa3c7');oval(x,y-10,44,10);ink('#d2304a')}}
  :r===2?{back(){},front(){pie2(-6,2,54,'#f4dcae',true)},tool(x,y){q.save();q.translate(x,y);q.rotate(.6);q.beginPath();q.roundRect(-7,-38,14,80,4);ink('#f4dcae');q.restore()}}
  :r===3?{back(){},front(){poly([[-60,-4],[60,-4],[64,10],[-64,10]]);ink('#3f9d9b');for(let i=0;i<5;i++){poly([[-46+i*19,-18],[-34+i*19,-18],[-33+i*19,0],[-47+i*19,0]]);ink('#f4dcae',3)}},tool(x,y){q.save();q.translate(x,y);q.rotate(-.4);q.beginPath();q.roundRect(-6,-28,12,44,6);ink('#d9487d');oval(0,28,17,17);ink('#dfe5e8');q.restore()}}
  :r===5?{back(){},front(){},tool(x,y){pie2(x,y-6,46,'#dd9a45',true);poly([[x-68,y-2],[x+68,y-2],[x+56,y+13],[x-56,y+13]]);ink('#6b625c')}}:o);
 const CH='#5b2d18',top2=(x,y,w,h,c,sp)=>{cyl(x,y,w,h,w*.2,c,CH);for(let i=0;i<6;i++){const X=x-w*.8+i*w*.32;poly([[X-4,y-h],[X-4,y-h+10+(i*7)%12],[X,y-h+17+(i*7)%12,X+4,y-h+10+(i*7)%12],[X+4,y-h]]);ink(CH,2.4)}oval(x,y-h,w*.95,w*.17);ink(CH,0);if(sp)for(let i=0;i<9;i++){oval(x-w*.7+i*w*.17,y-h+((i*3)%4-1.5)*2.5,3,1.4,i);ink(['#ff5d8f','#ffd23f','#3ec6e0','#7bd66b'][i%4],0)}};
 const GD=GC.map((o,r)=>r===2?{back(){},front(){oval(-6,6,54,9);ink('#e9ded0');top2(-6,2,42,38,'#f7a6bf',true)},tool(x,y){q.save();q.translate(x,y);q.rotate(2.6);q.beginPath();q.roundRect(-12,-24,24,42,6);ink('#dff1f5');q.beginPath();q.roundRect(-12,-34,24,12,4);ink('#ff5d8f');q.restore()}}
  :r===3?{back(){},front(){oval(-10,6,54,9);ink('#e9ded0');top2(-10,2,42,34,'#a6dfcf',false)},tool(x,y){q.save();q.translate(x,y);q.rotate(-.5);poly([[-24,-16],[-15,-10],[-15,18],[16,18],[19,-14]]);ink('#ffd3e0');oval(2,-11,15,5);ink(CH,2.4);q.restore()}}
  :r===4?{back(){},front(){q.beginPath();q.roundRect(-46,-10,92,18,6);ink('#2c3648');for(let i=0;i<4;i++){oval(-27+i*18,-14,5,8);ink('#ff9a2e',0)}},tool(x,y){poly([[x-44,y-14],[x-40,y+14],[x,y+22,x+40,y+14],[x+44,y-14]]);ink('#c3ccd2');oval(x,y-14,44,9);ink(CH)}}:o);
 const cake2=(x,y,w,h,cr,ro)=>{cyl(x,y,w,h,w*.2,'#6b3a24','#8a4e33');for(const k of[.33,.66]){line([[x-w,y-h*k],[x+w,y-h*k]],'#fff3df',4)}if(cr){oval(x,y-h,w*1.03,w*.22);ink('#fff8ee')}if(ro)for(let i=0;i<5;i++){const X=x-w*.72+i*w*.36,Y=y-h+(i%2?3:6);oval(X,Y,8,6);ink('#fff8ee',2.4);oval(X,Y-6,3.6,3.6);ink('#d8213f',0)}};
 const GT=GD.map((o,r)=>r===2?{back(){},front(){oval(-6,6,54,9);ink('#e9ded0');cake2(-6,2,42,36,true,true)},tool:GC[2].tool}
  :r===3?{back(){},front(){oval(-10,6,54,9);ink('#e9ded0');cake2(-10,2,42,34,true,false)},tool(x,y){q.save();q.translate(x,y);q.rotate(-.5);q.beginPath();q.roundRect(-6,-8,12,36,4);ink('#dfe5e8');q.beginPath();q.roundRect(-6,-42,12,36,6);ink('#2f8fb8');q.restore()}}
  :r===4?{back(){},front(){oval(0,6,54,9);ink('#e9ded0');cake2(0,2,42,34,false,false)},tool(x,y){q.beginPath();q.roundRect(x-52,y-5,104,9,3);ink('#dfe5e8');for(const d of[-1,1]){q.beginPath();q.roundRect(x+d*62-13,y-7,26,13,6);ink('#d9487d')}}}:o);
 const REST=[[24,-66],[0,-46],[44,-44],[40,-14],[0,-36],[0,-14]];
 const YC=100;/* the counter edge, measured down from the chin */
 function motion(i,r,t,b,c,cheer){const p=t*7+i*1.3,s=Math.sin(p),o=Math.cos(p),E={};
  if(r===0){E.tool=[26+17*o*b,-62+5*s*b];E.l=[-52,-22];E.r=[E.tool[0]+3,E.tool[1]-12]}
  if(r===1){E.tool=[7*b*Math.sin(p*.5),-48-22*b-7*s*b];E.l=[E.tool[0]-48,E.tool[1]+8];E.r=[E.tool[0]+48,E.tool[1]+8]}
  if(r===2){E.tool=[46+8*s*b,-56+9*o*b];E.l=[-50,-20];E.r=[E.tool[0]+4,E.tool[1]-2]}
  if(r===3){E.tool=[34+13*s*b,-34-10*Math.abs(o)*b];E.l=[-46,-16];E.r=[E.tool[0]-4,E.tool[1]-14]}
  if(r===4){E.tool=[0,-36+9*s*b];E.l=[-64,E.tool[1]];E.r=[64,E.tool[1]]}
  if(r===5){E.tool=[0,-20-14*Math.abs(s)*b];E.l=[-64,E.tool[1]+4];E.r=[64,E.tool[1]+4]}
  return E}
 function person(p,r,t,ph){const c=C[p],d=PARTY[sit[p]],b=c.busy,ch=c.cheer,s=Math.sin(t*7+p*1.3),E=motion(p,r,t,b),k=Math.sin(t*2.1+p),hop=ch*Math.abs(Math.sin(t*8+p))*12,wag=ch*Math.sin(t*16+p)*8;return{d,E,b,ch,s,k,hop,wag}}
 function rear(p,t){const c=C[p],m=c.m,d=m.d;q.save();q.scale(d.size||1,d.size||1);q.translate(0,-YC-m.hop);q.save();q.translate(0,m.k*.8);torso(d);collar(d);q.restore();
  q.save();q.translate(d.n*.4,-1+m.k*1.4+m.b*2.5*Math.abs(m.s)-m.hop*.25);q.rotate(.02*Math.sin(t*1.3+p*2)+m.b*.022*m.s+m.ch*.05*Math.sin(t*8+p));head(d,p,t,c.photo);q.restore();q.restore()}
 function fore(p,r,t){const m=C[p].m,d=m.d,E=m.E,j=m.ch,z=d.size||1;const up=(a,s)=>[lerp(a[0],(d.n+s*112)*z,j),lerp(a[1],(-YC-34+s*m.wag-m.hop)*z,j)];
  const L=up(E.l,-1),R=up(E.r,1),o={mitt:r===5,out:lerp(16,34,j),drop:lerp(14,34,j),flat:j>.5};
  if(r!==5)G[r].front(t,m.b);const T=j>.4?REST[r]:E.tool,hold=j>.4;
  const A=(s,h)=>{q.save();q.scale(z,z);q.translate(0,-YC-m.hop);arm(d,s,h[0]/z,h[1]/z+YC+m.hop,o);q.restore()};
  if(r===5){A(-1,L);A(1,R);G[r].tool(...T,t)}else if(r===1||r===4){G[r].tool(...T,t);A(-1,L);A(1,R)}else{A(-1,L);G[r].tool(...T,t);if(r===0){oval(0,-40,54,13,0,0,Math.PI);ink(0)}A(1,R)}}
 const walk_=[],spot_=[];let lt=0;
 return{canvas:cv,walk:walk_,spot:spot_,cast:PARTY,pics,wear(i,k){sit[i]=k},
  ready:Promise.all(pics.map(i=>i.decode().catch(()=>0))),
  draw(w,h,d,t,st){const dt=Math.min(.1,Math.max(0,t-lt));lt=t;G=st.dish==='pie'?GP:st.dish==='drip'?GD:st.dish==='torte'?GT:GC;const W=Math.round(w*d),H=Math.round(h*d);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}q=g;q.setTransform(1,0,0,1,0,0);q.clearRect(0,0,W,H);q.imageSmoothingQuality='high';
   const n=C.length,edge=h*.6,slot=w/n,S=Math.min(slot/196,edge*.93/318),sx=f=>w*f,K=1-Math.exp(-dt*9);
   const go=C.map((c,p)=>{const r=st.at[p];if(!(r>=0)){walk_[p]=false;c.f=null;return null}const to=(st.pos[r]+.5)/n;if(c.f==null)c.f=to;const gap=to-c.f;c.f+=Math.sign(gap)*Math.min(Math.abs(gap),dt*.55);const wk=Math.abs(gap)>.004;walk_[p]=wk;spot_[p]=c.f;c.busy+=((st.busy[r]&&!wk?1:0)-c.busy)*K;c.cheer+=((st.cheer&&!wk?1:0)-c.cheer)*K;c.m=person(p,r,t);return{p,r,wk,gap}});
   const base=(f,y=0)=>q.setTransform(d*S,0,0,d*S,d*sx(f),d*(edge+y));
   /* people stand behind the counter; walkers pass at the back */
   q.save();q.beginPath();q.rect(0,0,W,edge*d);q.clip();for(const wk of[true,false])for(const x of go)if(x&&x.wk===wk){base(C[x.p].f,wk?-Math.abs(Math.sin(t*11))*7*S:0);if(wk){q.transform(1,0,Math.sign(x.gap)*-.06,1,0,0)}rear(x.p,t)}q.restore();
   /* food and hands sit on top of it */
   const low=h*.035;for(let r=0;r<n;r++)if(!go.some(x=>x&&x.r===r&&!x.wk)){base((st.pos[r]+.5)/n,low);if(r!==5)G[r].front(t,0);G[r].tool(...REST[r],t)}
   for(const x of go)if(x&&!x.wk){base(C[x.p].f,low);fore(x.p,x.r,t)}
   q.setTransform(1,0,0,1,0,0);return cv},
  portrait(i,c){this.face(PARTY[sit[i]],c,C[i].photo)},portraitK(k,c){this.face(PARTY[k],c)},
  face(d,c,ph){const n=c.width,k=c.getContext('2d'),bg=k.createLinearGradient(0,0,0,n);bg.addColorStop(0,'#3fb0ef');bg.addColorStop(1,'#7fd0f7');k.fillStyle=bg;k.fillRect(0,0,n,n);const old=q;q=k;const z=d.size||1,s=n/292*z;const paint=()=>{const o=q;q=k;k.save();k.fillStyle=bg;k.fillRect(0,0,n,n);k.translate(n/2-(d.x+d.w/2-d.c[0])*s,n-n*.21*z);k.scale(s,s);k.imageSmoothingQuality='high';torso(d);collar(d);head(d,0,.5,ph);k.restore();q=o};paint();q=old;const im=pics[PARTY.indexOf(d)];if(!im.complete)im.addEventListener('load',paint,{once:true})},
  /* just the drawn head, neck and collar, for the 3D bodies. o: x,y chin on the canvas, s scale, yaw of the body, lean, dy head bob, rot head tilt */
  bust(k,d,i,t,o){const old=q;q=k;const cy=Math.cos(o.yaw),sy=Math.sin(o.yaw);k.save();k.translate(o.x,o.y);k.scale(o.s,o.s);k.rotate(o.lean||0);
   const cloth=f=>{k.save();k.translate(sy*24,0);k.translate(d.n,0);k.scale(cy,1);k.translate(-d.n,0);f(d);k.restore()};cloth(neck);cloth(collar);
   k.save();k.translate(d.n*.4+sy*16,-1+o.dy);k.rotate(o.rot);k.translate(-d.n*.4,0);head(d,i,t,null);k.restore();k.restore();q=old},
  setFace(i,f){C[i].photo=f||null}}};
