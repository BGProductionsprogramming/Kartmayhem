#!/bin/bash
# For each app: a simulated iPad hosts, a simulated iPhone joins and they start playing. Nobody touches the screens.
S=build/shots; mkdir -p $S; lim(){ perl -e 'alarm shift; exec @ARGV' "$@"; }
find(){ xcrun simctl list devices available | awk '/^-- iOS 27/{p=1;next} /^--/{p=0} p' | grep -m1 "$1" | grep -oE '[0-9A-F-]{36}'; }
PAD=$(find "iPad (A16)"); [ -z "$PAD" ] && PAD=$(find "iPad"); PHONE=$(find "iPhone 17 (")
for d in $PAD $PHONE; do lim 60 xcrun simctl boot $d; lim 420 xcrun simctl bootstatus $d -b | tail -1; done
SAY="const say=t=>webkit.messageHandlers.nearby.postMessage({op:'log',text:t}),q=s=>document.querySelector(s),btn=r=>[...document.querySelectorAll('button')].find(b=>r.test(b.textContent)&&b.offsetParent);addEventListener('error',e=>say('ERROR '+e.message));"
run(){ # app id hostjs phonejs
 for d in $PAD $PHONE; do lim 180 xcrun simctl install $d build/dd/Build/Products/Debug-iphonesimulator/$1.app; done
 SIMCTL_CHILD_BT_TEST="$SAY$3" lim 100 xcrun simctl launch --console-pty $PAD $2 > build/pad.txt 2>&1 & 
 SIMCTL_CHILD_BT_TEST="$SAY$4" lim 100 xcrun simctl launch --console-pty $PHONE $2 > build/phone.txt 2>&1 &
 sleep 75; for x in "$PAD pad" "$PHONE phone"; do set -- $x "$1"; lim 40 xcrun simctl io $1 screenshot $S/$3-$2.png >/dev/null 2>&1; done
 sleep 2; for f in pad phone; do echo "== $f"; grep -oE "(GAME|LINK) .*" build/$f.txt | awk '!s[$0]++' | tail -14; grep -q 'GAME ' build/$f.txt || { echo "FAILED: $1 did not open on the $f"; BAD=1; }; done; wait; }
run FondantFrenzyBT com.bgproductions.fondantfrenzybt \
 "setTimeout(()=>q('#hostB').click(),1500);let go=0;setInterval(()=>{const k=window.__k,n=k.net?k.net.phones().length:0;say('iPad: phones '+n+', playing '+!!k.S+', 3D '+!!(k.chefs&&k.chefs.is3D));if(n&&!go){go=1;setTimeout(()=>q('#pGo').click(),5000)}},4000)" \
 "setTimeout(()=>q('#joinB').click(),1500);let w=0;setInterval(()=>{const k=window.__k,b=q('#join .near button');if(!k.net&&b)b.click();const f=q('#jWho button');if(k.net&&f&&!w){w=1;f.click()}say('iPhone: linked '+!!(k.net&&k.net.direct)+', delay '+(k.net&&k.net.rtt!=null?Math.round(k.net.rtt)+' ms':'-')+', station '+k.me+', playing '+!!k.S)},4000)"
run DomesticDriftBT com.bgproductions.domesticdriftbt \
 "setTimeout(()=>btn(/HOST PARTY/).click(),2500);let go=0;setInterval(()=>{const t=q('#party').innerText.match(/direct[^\\n]*/g)||[];say('iPad: phones '+t.join(' / '));if(t.length&&!go){go=1;setTimeout(()=>btn(/START RACE/).click(),6000)}},4000)" \
 "setTimeout(()=>btn(/JOIN PARTY/).click(),2500);setInterval(()=>{const b=q('.near button');if(b&&b.offsetParent)b.click();say('iPhone: '+(q('#jStatus').textContent||'driving')+' | race started '+!q('#join').offsetParent)},4000)"
for f in $S/*.png; do n=$(basename $f .png); sips -s format jpeg -s formatOptions 45 -Z 620 $f --out build/$n.jpg >/dev/null; echo "PIC $n $(base64 -i build/$n.jpg | tr -d '\n')"; done
exit ${BAD:-0}
