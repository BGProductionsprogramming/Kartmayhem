#!/bin/bash
# Opens each app on a simulated device and takes a picture. Every step has a time limit.
S=build/shots; mkdir -p $S; lim(){ perl -e 'alarm shift; exec @ARGV' "$@"; }
xcrun simctl list devices available | grep -E "^--|iPhone|iPad" | head -30
D=$(xcrun simctl list devices available | awk '/^-- iOS/{r=$0} /iPhone 16 \(|iPhone 15 \(|iPhone SE/{print r"|"$0}' | grep -m1 "iOS 18" | grep -oE '[0-9A-F-]{36}'); [ -z "$D" ] && D=$(xcrun simctl list devices available | grep -m1 "iPhone" | grep -oE '[0-9A-F-]{36}')
lim 60 xcrun simctl boot $D; lim 600 xcrun simctl bootstatus $D -b | tail -3
for n in FondantFrenzyBT:com.bgproductions.fondantfrenzybt DomesticDriftBT:com.bgproductions.domesticdriftbt; do A=${n%%:*}; I=${n##*:}
 lim 180 xcrun simctl install $D build/dd/Build/Products/Debug-iphonesimulator/$A.app
 SIMCTL_CHILD_BT_TEST="const say=t=>webkit.messageHandlers.nearby.postMessage({op:'log',text:t});addEventListener('error',e=>say('ERROR '+e.message));say('$A title='+document.title+' link='+!!window.PhoneLink+' heading='+(document.querySelector('h1')||{}).textContent);setTimeout(()=>say('$A 3d='+!!(window.__k&&__k.chefs&&__k.chefs.is3D)+' fonts='+document.fonts.size),9000)" lim 120 xcrun simctl launch $D $I
 sleep 25; lim 60 xcrun simctl io $D screenshot $S/$A.png; done
lim 90 xcrun simctl spawn $D log show --last 5m --style compact --predicate 'eventMessage CONTAINS "GAME " OR eventMessage CONTAINS "LINK "' | sed 's/.*\(GAME\|LINK\)/\1/' | awk '!s[$0]++' | tail -30
exit 0
