/* ---------------- PHONE LINK: phones <-> one big screen in the same room ----------------
   Two routes, tried together; the direct one wins whenever it works:
   1) direct  - WebRTC over the room's own Wi-Fi (PeerJS only introduces the devices to each other).
                It carries a reliable lane, plus a "fast" lane that never waits for a lost packet.
   2) relay   - Claude's live room, for signed-in people, when the page is opened on claude.ai (WebRTC is blocked there).
   Every message is complete, absolute state with a rising number, so a late or lost one can simply be ignored.
   Each phone keeps one id for as long as its tab lives, so a phone that drops out gets its own player back. */
window.PhoneLink=(()=>{
  const LANE={negotiated:true,id:100,ordered:false,maxRetransmits:0};
  const now=()=>performance.now();
  const limit=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);
  const cleanId=s=>/^[a-z0-9]{6,24}$/.test(s)?s:'';
  const me=(()=>{let t='';try{t=cleanId(sessionStorage.getItem('phonelink_id')||'')}catch(e){}
    if(!t){t=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>(b%36).toString(36)).join('');try{sessionStorage.setItem('phonelink_id',t)}catch(e){}}return t;})();

  let libP=null,roomP=null;
  function lib(){if(window.Peer)return Promise.resolve(window.Peer);if(libP)return libP;
    const tag=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=()=>window.Peer?ok(window.Peer):no();s.onerror=no;document.head.appendChild(s);});
    return libP=limit(tag('vendor/peerjs.min.js').catch(()=>tag('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js')),9000).catch(()=>{libP=null;return null;});}
  function claudeRoom(){return roomP||(roomP=window.claude&&typeof window.claude.use==='function'?Promise.resolve(window.claude.use('room')).catch(()=>null):Promise.resolve(null));}
  /* window.PHONE_LINK_SERVER can name your own PeerJS server, e.g. {host:'192.168.1.20',port:9000,path:'/'} */
  const mkPeer=(Peer,id)=>{const o={debug:0,...(window.PHONE_LINK_SERVER||{})};return id?new Peer(id,o):new Peer(o);};
  const opened=(x,ms)=>limit(new Promise((ok,no)=>{if(x.open)return ok();x.on('open',ok);x.on('error',no);x.on('close',()=>no(new Error('closed')));}),ms);
  function fastLane(conn,hear){try{const d=conn.peerConnection.createDataChannel('fast',LANE);
      d.onmessage=e=>{let w=null;try{w=JSON.parse(e.data)}catch(_){}if(w)hear(w);};return d;}catch(e){return null;}}
  const up=d=>!!d&&d.readyState==='open';

  /* keep the screen on while playing; browsers drop the lock when the page is hidden */
  let lock=null,wantLock=false,asking=false;
  async function relock(){if(!wantLock||lock||asking||document.hidden||!navigator.wakeLock)return;asking=true;try{lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null;});if(!wantLock){lock.release();}}catch(e){lock=null;}asking=false;}
  let holders=0;
  function awake(on){holders=Math.max(0,holders+(on?1:-1));if(!on&&holders)return;wantLock=on;if(on)relock();else if(lock){try{lock.release()}catch(e){}lock=null;}}
  document.addEventListener('visibilitychange',relock);
  /* a refusal or a lost lock is not the end: ask again on the next tap (some browsers insist on one) and every few seconds */
  addEventListener('pointerup',relock,{passive:true});setInterval(relock,5000);

  /* ---- the big screen ----  o:{prefix,code,onInput(id,msg),onChange(),onOpen(id)} */
  async function host(o){
    const links=new Map();let peer=null,room=null,unsub=null,shut=false,lit=false,q=Date.now(),out=null,retry=0;
    const link=id=>{let l=links.get(id);if(!l){l={id,q:0,last:-1e9,rtt:null,conn:null,fast:null,relay:false,msg:null};links.set(id,l);}return l;};
    function hear(l,w,back){
      if(shut||l.gone||!w||typeof w!=='object')return;
      if(w.bye){l.gone=true;links.delete(l.id);if(l.conn)try{l.conn.close()}catch(e){}o.onChange&&o.onChange();return;}
      if(typeof w.p==='number'&&back)back({e:w.p});
      if(!w.d||typeof w.d!=='object'||!(+w.q>l.q))return;          // older than what we already have
      l.q=+w.q;l.last=now();if(typeof w.rt==='number')l.rtt=w.rt;l.msg=w.d;links.set(l.id,l);o.onInput(l.id,w.d);}
    async function direct(){
      const Peer=await lib();if(!Peer||shut)return false;
      peer=mkPeer(Peer,o.prefix+o.code.toLowerCase());await opened(peer,9000);
      peer.on('error',()=>{});
      peer.on('disconnected',()=>{if(!shut)setTimeout(()=>{try{if(!shut&&!peer.destroyed&&peer.disconnected)peer.reconnect()}catch(e){}},Math.min(8000,500*2**Math.min(4,retry++)));});   // phones already linked stay linked
      peer.on('open',()=>{retry=0;});
      peer.on('connection',c=>{const l=link(cleanId(String((c.metadata||{}).id||''))||c.peer);
        const reply=m=>{try{if(up(l.fast)&&l.conn===c)l.fast.send(JSON.stringify(m));else if(c.open)c.send(m);}catch(e){}};
        c.on('open',()=>{const old=l.conn;l.conn=c;l.last=now();links.set(l.id,l);l.fast=fastLane(c,w=>hear(l,w,reply));if(old&&old!==c)try{old.close()}catch(e){}
          if(out)try{c.send(out)}catch(e){}o.onOpen&&o.onOpen(l.id);o.onChange&&o.onChange();});
        c.on('data',w=>hear(l,w,reply));c.on('error',()=>{});
        c.on('close',()=>{if(l.conn===c){l.conn=null;l.fast=null;o.onChange&&o.onChange();}});});
      return true;}
    async function relay(){
      const R=await limit(claudeRoom(),15000);if(!R||shut)return false;
      room=await limit(R.join(o.room+o.code.toLowerCase()),12000);
      unsub=room.onPeers(ch=>{for(const p of ch.peers){const pr=p.presence||{},id=cleanId(String(pr.id||''));if(p.sameTab||p.kind!=='viewer'||pr.role!=='pad'||!id)continue;if(pr.w&&pr.w.bye&&!links.has(id))continue;const l=link(id);l.relay=true;l.room=p.peer;hear(l,pr.w);}
        for(const p of ch.left)for(const l of links.values())if(l.room===p.peer)l.relay=false;});
      return true;}
    const routes={direct:false,relay:false};
    const self={routes,
      send(msg){out={q:++q,d:msg};for(const l of links.values())if(l.conn&&l.conn.open)try{l.conn.send(out)}catch(e){}if(room)room.presence({role:'host',w:out}).catch(()=>{});},
      sendTo(id,x){const l=links.get(id);if(l&&l.conn&&l.conn.open)try{l.conn.send({x})}catch(e){}},
      ids:()=>[...links.keys()],
      /* every phone we know: quiet = ms since we last heard from it */
      phones:()=>[...links.values()].filter(l=>l.msg).map(l=>({id:l.id,msg:l.msg,quiet:now()-l.last,rtt:l.rtt,direct:!!(l.conn&&l.conn.open)})),
      close(){if(shut)return;shut=true;if(lit)awake(false);if(unsub)unsub();if(room)room.leave().catch(()=>{});if(peer)try{peer.destroy()}catch(e){}}};
    [routes.direct,routes.relay]=await Promise.all([direct().catch(()=>false),relay().catch(()=>false)]);
    if(!shut){lit=true;awake(true);}
    return self;
  }

  /* ---- a phone ----  o:{prefix,code,room,onState(msg),onExtra(msg),onLink()} ; resolves null if the big screen never answers */
  async function join(o){
    let peer=null,conn=null,fast=null,room=null,unsub=null,shut=false,lit=false,dialing=false,q=Date.now(),hq=0,heard=-1e9,rtt=null,pinged=0,fails=0,next=0,signal=false,first;
    const met=new Promise(r=>first=r);
    function hear(w){
      if(shut||!w||typeof w!=='object')return;
      if(typeof w.e==='number'){const r=now()-w.e;if(r>=0&&r<10000)rtt=rtt==null?r:rtt*.7+r*.3;heard=now();return;}
      if(w.x){o.onExtra&&o.onExtra(w.x);return;}
      if(!w.d||!(+w.q>hq))return;hq=+w.q;const was=now()-heard>2500;heard=now();first(true);o.onState(w.d);if(was)o.onLink&&o.onLink();}
    async function dial(){
      if(dialing||shut||conn)return;dialing=true;
      try{const Peer=await lib();if(!Peer)throw new Error('no library');
        if(!peer||peer.destroyed){peer=mkPeer(Peer);await opened(peer,8000);peer.on('error',()=>{});signal=true;}
        else if(peer.disconnected){peer.reconnect();await limit(new Promise(ok=>peer.once('open',ok)),5000);}
        const c=peer.connect(o.prefix+o.code.toLowerCase(),{reliable:true,serialization:'json',metadata:{id:me}});
        const missing=new Promise((_,no)=>peer.once('error',no));
        try{await Promise.race([opened(c,7000),missing]);}catch(e){try{c.close()}catch(_){}throw e;}
        if(shut){c.close();return;}
        conn=c;heard=now();fails=0;fast=fastLane(c,hear);rtt=null;
        c.on('data',hear);c.on('close',()=>drop(c));c.on('error',()=>{});
        if(room)room.presence({role:'pad',id:me,w:null}).catch(()=>{});o.onLink&&o.onLink();
      }catch(e){fails++;if(!signal&&peer){try{peer.destroy()}catch(_){}peer=null;}next=now()+Math.min(6000,700*2**Math.min(fails,4));}
      finally{dialing=false;}}
    function drop(c){if(conn!==c)return;conn=null;fast=null;rtt=null;next=0;try{c.close()}catch(e){}if(!shut){o.onLink&&o.onLink();dial();}}
    async function relay(){const R=await limit(claudeRoom(),15000);if(!R||shut)return;
      room=await limit(R.join(o.room+o.code.toLowerCase()),12000);room.presence({role:'pad',id:me}).catch(()=>{});
      unsub=room.onPeers(ch=>{if(conn)return;const h=ch.peers.find(p=>!p.sameTab&&p.presence&&p.presence.role==='host');if(h)hear(h.presence.w);});}
    const check=quiet=>{if(shut)return;const t=now();if(conn&&t-heard>quiet)drop(conn);
      if(!conn&&t>next&&!(room&&!signal&&fails>2))dial();};      // where direct links are blocked, stop trying and stay on the relay
    const timer=setInterval(()=>check(2500),400),wake=()=>{if(!document.hidden){next=0;check(1200);}};
    document.addEventListener('visibilitychange',wake);addEventListener('online',wake);
    const self={
      get direct(){return !!(conn&&conn.open)},get rtt(){return rtt},get ok(){return now()-heard<2500},
      /* quick=true: use the lane that skips lost packets */
      send(msg,quick){if(shut)return;const t=now(),w={q:++q,d:msg};if(rtt!=null)w.rt=Math.round(rtt);
        if(conn&&conn.open){if(t-pinged>500){pinged=t;w.p=t;}
          try{if(quick&&up(fast)){if(fast.bufferedAmount<1500)fast.send(JSON.stringify(w));}else conn.send(w);}catch(e){}}
        else if(room)room.presence({role:'pad',id:me,w}).catch(()=>{});},
      close(){if(shut)return;const c=conn;try{if(c&&c.open)c.send({bye:1});else if(room)room.presence({role:'pad',id:me,w:{bye:1}}).catch(()=>{});}catch(e){}
        shut=true;if(lit)awake(false);clearInterval(timer);document.removeEventListener('visibilitychange',wake);removeEventListener('online',wake);if(unsub)unsub();
        setTimeout(()=>{if(room)room.leave().catch(()=>{});if(peer)try{peer.destroy()}catch(e){}},250);}};
    dial();relay().catch(()=>{});
    if(!await Promise.race([met,new Promise(r=>setTimeout(()=>r(false),16000))])){self.close();return null;}
    lit=true;awake(true);return self;
  }
  return {me,host,join,get awake(){return !!lock}};
})();

/* ---- tiny QR code generator (byte mode, error level M, versions 1–10) ---- */
window.QR=(()=>{
  const ECC=[-1,10,16,26,18,24,16,18,22,22,26],NB=[-1,1,1,1,2,2,4,4,4,5,5];
  const rawMods=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36;}return r;};
  const dataCw=v=>Math.floor(rawMods(v)/8)-ECC[v]*NB[v];
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z;};
  function divisor(d){const r=new Array(d).fill(0);r[d-1]=1;let root=1;for(let i=0;i<d;i++){for(let j=0;j<d;j++){r[j]=mul(r[j],root);if(j+1<d)r[j]^=r[j+1];}root=mul(root,2);}return r;}
  function remainder(data,div){const r=div.map(()=>0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>{r[i]^=mul(c,f);});}return r;}
  function encode(text){
    const bytes=[...new TextEncoder().encode(text)];let v=1;
    for(;v<=10;v++)if(4+(v<10?8:16)+bytes.length*8<=dataCw(v)*8)break;
    if(v>10)throw new Error('text too long for QR');
    const bits=[],app=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push((x>>>i)&1);};
    app(4,4);app(bytes.length,v<10?8:16);bytes.forEach(b=>app(b,8));
    const cap=dataCw(v)*8;app(0,Math.min(4,cap-bits.length));app(0,(8-bits.length%8)%8);
    for(let p=0xEC;bits.length<cap;p^=0xEC^0x11)app(p,8);
    const data=[];for(let i=0;i<bits.length;i+=8){let x=0;for(let j=0;j<8;j++)x=(x<<1)|bits[i+j];data.push(x);}
    const nb=NB[v],ecl=ECC[v],raw=Math.floor(rawMods(v)/8),nShort=nb-raw%nb,shortLen=Math.floor(raw/nb),div=divisor(ecl),blocks=[];
    for(let i=0,k=0;i<nb;i++){const d=data.slice(k,k+shortLen-ecl+(i<nShort?0:1));k+=d.length;const e=remainder(d,div);if(i<nShort)d.push(0);blocks.push(d.concat(e));}
    const all=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==shortLen-ecl||j>=nShort)all.push(b[i]);});
    const size=v*4+17,M=[],F=[];for(let y=0;y<size;y++){M.push(new Array(size).fill(false));F.push(new Array(size).fill(false));}
    const set=(x,y,d)=>{M[y][x]=d;F[y][x]=true;};
    for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
    const finder=(cx,cy)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),x=cx+dx,y=cy+dy;if(x>=0&&x<size&&y>=0&&y<size)set(x,y,d!==2&&d!==4);}};
    finder(3,3);finder(size-4,3);finder(3,size-4);
    if(v>1){const n=Math.floor(v/7)+2,step=Math.ceil((v*4+4)/(n*2-2))*2,pos=[6];for(let p=size-7;pos.length<n;p-=step)pos.splice(1,0,p);
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){if((i===0&&j===0)||(i===0&&j===n-1)||(i===n-1&&j===0))continue;
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(pos[i]+dx,pos[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}}
    const format=mask=>{const d=(0<<3)|mask;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=((d<<10)|r)^0x5412,g=i=>((b>>>i)&1)===1;
      for(let i=0;i<=5;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
      for(let i=0;i<8;i++)set(size-1-i,8,g(i));for(let i=8;i<15;i++)set(8,size-15+i,g(i));set(8,size-8,true);};
    format(0);
    if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=(v<<12)|r;for(let i=0;i<18;i++){const bit=((b>>>i)&1)===1,a=size-11+i%3,c=Math.floor(i/3);set(a,c,bit);set(c,a,bit);}}
    let i=0;for(let right=size-1;right>=1;right-=2){if(right===6)right=5;for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){const x=right-j,up=((right+1)&2)===0,y=up?size-1-vert:vert;
      if(!F[y][x]&&i<all.length*8){M[y][x]=((all[i>>>3]>>>(7-(i&7)))&1)===1;i++;}}}
    const cond=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x,y)=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,
      (x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
    const applyMask=m=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!F[y][x]&&cond[m](x,y))M[y][x]=!M[y][x];};
    const penalty=()=>{let p=0,dark=0;for(let y=0;y<size;y++){let run=1;for(let x=0;x<size;x++){if(M[y][x])dark++;if(x>0){if(M[y][x]===M[y][x-1]){run++;if(run===5)p+=3;else if(run>5)p++;}else run=1;}
          if(x<size-1&&y<size-1&&M[y][x]===M[y][x+1]&&M[y][x]===M[y+1][x]&&M[y][x]===M[y+1][x+1])p+=3;}}
      for(let x=0;x<size;x++){let run=1;for(let y=1;y<size;y++){if(M[y][x]===M[y-1][x]){run++;if(run===5)p+=3;else if(run>5)p++;}else run=1;}}
      p+=Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10;return p;};
    let best=0,bp=1e9;for(let m=0;m<8;m++){applyMask(m);format(m);const p=penalty();if(p<bp){bp=p;best=m;}applyMask(m);}
    applyMask(best);format(best);return M;
  }
  function draw(canvas,text,px){const M=encode(text),n=M.length,q=4,s=px||Math.floor(260/(n+q*2));canvas.width=canvas.height=(n+q*2)*s;const g=canvas.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);g.fillStyle='#111';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(M[y][x])g.fillRect((x+q)*s,(y+q)*s,s,s);return M;}
  return {encode,draw};
})();
