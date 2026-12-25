#!/bin/bash
# Opens each app on a simulated iPhone and checks that its game loads and keeps running.
S=build/shots; mkdir -p $S; BAD=0
say(){ echo "$(date +%T) $*"; }
lim(){ perl -e 'alarm shift; exec @ARGV' "$@"; }
PHONE=$(xcrun simctl list devices available | awk '/^-- iOS 27/{p=1;next} /^--/{p=0} p' | grep "iPhone 17 (" | tail -1 | grep -oE '[0-9A-F-]{36}')
say "iPhone 17: $PHONE"
lim 60 xcrun simctl boot "$PHONE"; say "starting it"; lim 420 xcrun simctl bootstatus "$PHONE" > build/boot.txt 2>&1; say "started ($?)"
JS="setInterval(()=>webkit.messageHandlers.nearby.postMessage({op:'log',text:'opened '+document.title+', '+document.querySelectorAll('button').length+' buttons'}),3000)"
for x in "FondantFrenzyBT com.bgproductions.fondantfrenzybt" "DomesticDriftBT com.bgproductions.domesticdriftbt"; do set -- $x
  say "$1: installing"; lim 120 xcrun simctl install "$PHONE" "build/dd/Build/Products/Debug-iphonesimulator/$1.app"; say "$1: opening"
  OK=
  for try in 1 2; do   # a freshly started simulator can be very slow with the first app
    SIMCTL_CHILD_BT_TEST="$JS" lim 200 xcrun simctl launch --console-pty "$PHONE" "$2" > "build/$1.txt" 2>&1 < /dev/null &
    for i in $(seq 1 30); do sleep 5; [ "$(grep -c 'GAME opened' "build/$1.txt")" -ge 4 ] && break; done
    RUN=$(pgrep -f "/$1.app/$1" | head -1); say "$1: try $try, process ${RUN:-gone}"; grep -oE 'GAME .*' "build/$1.txt" | sort | uniq -c
    [ -n "$RUN" ] && [ "$(grep -c 'GAME opened' "build/$1.txt")" -ge 4 ] && { OK=1; break; }
    tail -20 "build/$1.txt"; lim 30 xcrun simctl terminate "$PHONE" "$2" 2> /dev/null
  done
  for c in ~/Library/Logs/DiagnosticReports/$1*; do [ -f "$c" ] && { say "CRASH REPORT $c"; head -c 6000 "$c"; echo; OK=; }; done
  lim 40 xcrun simctl io "$PHONE" screenshot "$S/$1.png" > /dev/null 2>&1
  if [ -n "$OK" ]; then say "OK: $1 opened and is still running"; else say "FAILED: $1"; BAD=1; fi
  lim 30 xcrun simctl terminate "$PHONE" "$2"
  [ -f "$S/$1.png" ] && sips -s format jpeg -s formatOptions 45 -Z 620 "$S/$1.png" --out "build/$1.jpg" > /dev/null && echo "PIC $1 $(base64 -i "build/$1.jpg" | tr -d '\n')"
done
exit $BAD
