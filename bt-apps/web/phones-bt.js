/* ---------------- NEARBY LINK (BT version) ----------------
   Same calls as the website's phone link, but the devices talk straight to each other through the app: no router, no internet.
   Every message is complete, absolute state with a rising number, so a late or lost one can simply be ignored. */
window.PhoneLink=(()=>{
  const now=()=>performance.now(),post=m=>{try{webkit.messageHandlers.nearby.postMessage(m)}catch(e){}};
  const cleanId=s=>/^[a-z0-9]{6,24}$/.test(s)?s:'';
  const me=(()=>{let t='';try{t=cleanId(localStorage.getItem('phonelink_id')||'')}catch(e){}
    if(!t){t=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>(b%36).toString(36)).join('');try{localStorage.setItem('phonelink_id',t)}catch(e){}}return t;})();
  const socks=new Map();let hosting=null,dials=0,near=[];const lookers=new Set();
  window.NearbyEvent=e=>{
    if(e.ev==='near'){near=e.codes;lookers.forEach(f=>f(near));return}
    if(e.ev==='blocked'){lookers.forEach(f=>f(near,true));return}
    if(e.ev==='hosting'||e.ev==='hostfail'){if(hosting)hosting.state(e.ev==='hosting');return}
    if(e.ev==='open'&&e.in){if(hosting)hosting.door(e.id);else post({op:'close',id:e.id});return}
    const s=socks.get(e.id);if(!s)return;
    if(e.ev==='open')s.open();else if(e.ev==='data'){let w=null;try{w=JSON.parse(e.text)}catch(_){}if(w&&typeof w==='object')s.data(w)}else if(e.ev==='close'){socks.delete(e.id);s.close()}};
  const put=(id,w,quick)=>post({op:'send',id,text:JSON.stringify(w),quick:!!quick}),shutSock=id=>post({op:'close',id});

  async function host(o){
    const links=new Map();let shut=false,q=Date.now(),out=null,retry=0;
    const hear=(l,w,id)=>{if(shut||l.gone)return;
      if(w.bye){l.gone=true;links.delete(l.id);if(l.sock)shutSock(l.sock);o.onChange&&o.onChange();return}
      if(typeof w.p==='number')put(id,{e:w.p});
      if(!w.d||typeof w.d!=='object'||!(+w.q>l.q))return;
      l.q=+w.q;l.last=now();if(typeof w.rt==='number')l.rtt=w.rt;l.msg=w.d;links.set(l.id,l);o.onInput(l.id,w.d)};
    let up;const ready=new Promise(r=>up=r);
    const h={state(ok){if(ok){retry=0;up(true)}else if(!shut)setTimeout(()=>{if(!shut)post({op:'host',code:o.code})},Math.min(5000,500*2**Math.min(3,retry++)))},
      door(id){let l=null;socks.set(id,{data(w){if(!l){const who=cleanId(String(w.hi||''));if(!who)return;l=links.get(who);if(!l||l.gone){l={id:who,q:0,last:now(),rtt:null,msg:null};links.set(who,l)}
          const old=l.sock;l.sock=id;l.last=now();if(old&&old!==id)shutSock(old);if(out)put(id,out);o.onOpen&&o.onOpen(who);o.onChange&&o.onChange();return}hear(l,w,id)},
        close(){if(l&&l.sock===id){l.sock=null;if(!shut)o.onChange&&o.onChange()}}})}};
    hosting=h;post({op:'host',code:o.code});
    const ok=await Promise.race([ready,new Promise(r=>setTimeout(()=>r(false),6000))]);
    return{routes:{direct:ok,relay:false},
      send(msg){out={q:++q,d:msg};const t=JSON.stringify(out);for(const l of links.values())if(l.sock)post({op:'send',id:l.sock,text:t})},
      fastTo(id,x,ready){const l=links.get(id);if(l&&l.sock)post({op:'send',id:l.sock,text:ready?x:JSON.stringify({x}),quick:true})},
      forget(id){const l=links.get(id);links.delete(id);if(l&&l.sock)shutSock(l.sock)},
      sendTo(id,x){const l=links.get(id);if(l&&l.sock)put(l.sock,{x})},ids:()=>[...links.keys()],
      phones:()=>[...links.values()].filter(l=>l.msg).map(l=>({id:l.id,msg:l.msg,quiet:now()-l.last,rtt:l.rtt,direct:!!l.sock})),
      close(){if(shut)return;shut=true;if(hosting===h){hosting=null;post({op:'unhost'})}}}}

  async function join(o){
    let sock=null,live=false,shut=false,q=Date.now(),hq=0,heard=-1e9,rtt=null,pinged=0,fails=0,next=0,since=0,first;const met=new Promise(r=>first=r);
    const drop=()=>{const was=live;if(sock){socks.delete(sock);shutSock(sock)}sock=null;live=false;rtt=null;fails++;next=now()+(was?0:Math.min(4000,400*2**Math.min(fails,3)));if(was&&!shut)o.onLink&&o.onLink()};
    function hear(w){if(shut)return;if(typeof w.e==='number'){const r=now()-w.e;if(r>=0&&r<10000)rtt=rtt==null?r:rtt*.7+r*.3;heard=now();return}
      if(w.x){o.onExtra&&o.onExtra(w.x);return}if(!w.d||!(+w.q>hq))return;hq=+w.q;const was=now()-heard>2500;heard=now();first(true);o.onState(w.d);if(was)o.onLink&&o.onLink()}
    function dial(){if(shut||sock)return;const id=sock='out'+(++dials);since=now();
      socks.set(id,{open(){if(sock!==id)return;live=true;fails=0;heard=now();put(id,{hi:me});o.onLink&&o.onLink()},data:hear,close(){if(sock===id)drop()}});post({op:'dial',id,code:o.code})}
    const check=quiet=>{if(shut)return;const t=now();if(live&&t-heard>quiet)drop();else if(sock&&!live&&t-since>7000)drop();if(!sock&&t>=next)dial()};
    const timer=setInterval(()=>check(2500),300),wake=()=>{if(!document.hidden){next=0;check(1200)}};document.addEventListener('visibilitychange',wake);
    const self={get direct(){return live},get rtt(){return rtt},taken:false,get ok(){return now()-heard<2500},
      send(msg,quick){if(shut||!live)return;const t=now(),w={q:++q,d:msg};if(rtt!=null)w.rt=Math.round(rtt);if(t-pinged>500){pinged=t;w.p=t}put(sock,w,quick)},
      close(){if(shut)return;shut=true;clearInterval(timer);document.removeEventListener('visibilitychange',wake);if(sock){if(live)put(sock,{bye:1});socks.delete(sock);shutSock(sock);sock=null;live=false}}};
    dial();
    if(!await Promise.race([met,new Promise(r=>setTimeout(()=>r(false),16000))])){self.close();return null}
    return self}
  post({op:'browse'});
  return{me,host,join,awake:true,near(f){lookers.add(f);f(near)}}})();
/* real haptics, in the web's own pattern format (Domestic Drift has its own channel) */
if(!window.BT||!BT.ownHaptics)try{Object.defineProperty(navigator,'vibrate',{value:p=>{try{webkit.messageHandlers.nearby.postMessage({op:'feel',p:[].concat(p)})}catch(e){}return true},configurable:true})}catch(e){}

