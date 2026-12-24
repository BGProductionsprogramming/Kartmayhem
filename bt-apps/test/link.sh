#!/bin/bash
# An iPad hosts and an iPhone joins through the real network code, with nobody touching the screens.
set -e
APP=$(ls -d build/dd/Build/Products/Debug-iphonesimulator/*.app); ID=com.bgproductions.fondantfrenzybt; S=build/shots; mkdir -p $S
pick(){ xcrun simctl list devices available | grep "$1" | tail -1 | grep -oE '[0-9A-F-]{36}'; }
PAD=$(pick "iPad"); PHONE=$(pick "iPhone"); echo "iPad $PAD iPhone $PHONE"
for d in $PAD $PHONE; do xcrun simctl boot $d; done; for d in $PAD $PHONE; do xcrun simctl bootstatus $d -b >/dev/null; xcrun simctl install $d "$APP"; done
LOG="const say=t=>webkit.messageHandlers.nearby.postMessage({op:'log',text:t});addEventListener('error',e=>say('ERROR '+e.message));"
SIMCTL_CHILD_BT_TEST="$LOG;setTimeout(()=>document.querySelector('#hostB').click(),1500);let go=0;setInterval(()=>{const k=window.__k;say('PAD phones='+(k.net?k.net.phones().length:'-')+' direct='+(k.net?k.net.routes.direct:'-')+' playing='+!!k.S+' 3d='+(k.chefs&&k.chefs.is3D));if(k.net&&k.net.phones().length&&!go){go=1;setTimeout(()=>document.querySelector('#pGo').click(),4000)}},2000)" xcrun simctl launch $PAD $ID
SIMCTL_CHILD_BT_TEST="$LOG;setTimeout(()=>document.querySelector('#joinB').click(),1000);setInterval(()=>{const k=window.__k,b=document.querySelector('#join .near button');if(!k.net&&b)b.click();const w=document.querySelector('#jWho button');if(k.net&&w&&!window.W){window.W=1;w.click()}say('PHONE near='+!!b+' linked='+!!(k.net&&k.net.direct)+' ms='+(k.net&&k.net.rtt!=null?Math.round(k.net.rtt):'-')+' station='+k.me+' playing='+!!k.S)},2000)" xcrun simctl launch $PHONE $ID
sleep 22; xcrun simctl io $PAD screenshot $S/pad1.png; xcrun simctl io $PHONE screenshot $S/phone1.png
sleep 25; xcrun simctl io $PAD screenshot $S/pad2.png; xcrun simctl io $PHONE screenshot $S/phone2.png
for d in $PAD $PHONE; do xcrun simctl spawn $d log show --last 3m --style compact --predicate 'eventMessage CONTAINS "GAME " OR eventMessage CONTAINS "LINK "' | sed 's/.*\(GAME\|LINK\)/\1/' | awk '!s[$0]++' | tail -25 | tee -a $S/log.txt; done
grep -q "PHONE near=true linked=true.*playing=true" $S/log.txt
