#!/usr/bin/env python3
"""Copies the two website games into the apps and swaps in the nearby link. The website's own files are only read."""
import json,os,re,shutil,sys
here=os.path.dirname(os.path.abspath(__file__));site=os.path.join(here,'..');read=lambda p:open(p,encoding='utf8').read()
def write(p,s): open(p,'w',encoding='utf8').write(s)
def once(s,a,b):
    if a not in s: sys.exit(f'The game changed and this text is gone: {a[:70]}')
    return s.replace(a,b)
link=read(f'{here}/web/phones-bt.js');ui=read(f'{here}/web/bt-ui.js')
def fresh(name):
    out=f'{here}/build/{name}/web';shutil.rmtree(out,ignore_errors=True);os.makedirs(out);shutil.copytree(f'{here}/web/fonts',f'{out}/fonts');return out
def fonts(s):
    s=re.sub(r'<link rel="preconnect"[^>]*>','',s);return re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis[^>]*>','<link rel="stylesheet" href="fonts/fonts.css">',s)
def conf(**k): return 'window.BT='+json.dumps(k)+';\n'

# ---- Fondant Frenzy BT
out=fresh('fondant');shutil.copytree(f'{site}/fondantfrenzy',out,ignore=shutil.ignore_patterns('peerjs*','face-*'),dirs_exist_ok=True)
s=fonts(read(f'{out}/index.html'));s=once(s,'<h1>Fondant Frenzy</h1>','<h1>Fondant Frenzy BT</h1>');s=re.sub(r'<title>[^<]*</title>','<title>Fondant Frenzy BT</title>',s)
s=once(s,'<script src="phones.js"></script>','<script src="phones.js"></script>\n<script src="bt-ui.js"></script>')
for a,b in (('It is quickest on the same Wi-Fi as this screen.','Open Fondant Frenzy BT on each phone and tap Join. No Wi-Fi network is needed.'),
 ('that this phone is on the same Wi-Fi.','that this phone is close by with Wi-Fi switched on.'),('that both screens are on the same Wi-Fi.','that both screens are close by with Wi-Fi switched on.')): s=once(s,a,b)
for a,b in (('Everyone scans one code here and picks a team.','Everyone joins here on their phone and picks a team.'),('Everyone: scan and pick a team','Everyone: join and pick a team'),('Late players can still scan.','Late players can still join.'),
 ("Open the camera on the Red team\\'s iPad and point it at this code.","On the Red team\\'s iPad, open Fondant Frenzy BT, tap Team vs team, then Second screen."),('No camera on it? Open the same page there, tap Team vs team, then Second screen, and type','On the second screen, tap Team vs team, then Second screen. The code is')): s=s.replace(a,b)
write(f'{out}/index.html',s);p=read(f'{out}/phones.js')
write(f'{out}/phones.js',conf(name='Fondant Frenzy BT',word='kitchen',css='#how>div:first-child,.near:has(~#jGo[hidden]){display:none!important}',lists=[['#jGo','#jCode','#jGo'],['#vCode','#vCode','#vGo']])+link+p[p.index('/* ---- tiny QR code generator'):]);write(f'{out}/bt-ui.js',ui)

# ---- Domestic Drift BT
out=fresh('drift');s=fonts(read(f'{site}/index.html'));s=re.sub(r'<title>[^<]*</title>','<title>Domestic Drift BT</title>',s);s=re.sub(r'<link rel="manifest"[^>]*>','',s)
a=s.index('window.PhoneLink=(()=>{');b=s.index('\n})();',a)+6;s=s[:a]+conf(name='Domestic Drift BT',word='race',ownHaptics=1,css='.jstep:has(#pQR),.jstep .num,.near:has(+#jStep1[hidden]){display:none!important}',lists=[['#jStep1','#jCode','#jGo']])+link+s[b:]
i=s.rindex('</script>')+9;s=s[:i]+'\n<script src="bt-ui.js"></script>'+s[i:]
for a,b in (('and that everyone is on the same Wi-Fi.','and that everyone is close by with Wi-Fi switched on.'),('Fastest when the phones and this screen are on the same Wi-Fi.','Open Domestic Drift BT on each phone and tap JOIN PARTY. No Wi-Fi network is needed.'),('Best when everyone is on the same Wi-Fi.','Everyone needs Domestic Drift BT. No Wi-Fi network is needed.')): s=once(s,a,b)
write(f'{out}/index.html',s);write(f'{out}/bt-ui.js',ui)
for f in os.listdir(site):
    if re.fullmatch(r'icon-\d+\.png',f): shutil.copy(f'{site}/{f}',out)
print('ready:',{n:sum(len(f) for _,_,f in os.walk(f'{here}/build/{n}/web')) for n in ('fondant','drift')})
