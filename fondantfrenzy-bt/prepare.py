#!/usr/bin/env python3
"""Copies the live website game into the app and swaps in the nearby link. The website's own files are only read."""
import os,re,shutil,sys
here=os.path.dirname(os.path.abspath(__file__));src=os.path.join(here,'..','fondantfrenzy');out=os.path.join(here,'build','web')
shutil.rmtree(out,ignore_errors=True);shutil.copytree(src,out,ignore=shutil.ignore_patterns('peerjs*','face-*'))
def once(s,a,b,least=1):
    n=s.count(a)
    if n<least: sys.exit(f'The game changed and this text is gone: {a[:70]}')
    return s.replace(a,b)
s=open(f'{out}/index.html',encoding='utf8').read()
s,n=re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis[^>]*>','<link rel="stylesheet" href="fonts/fonts.css">',s);assert n==1
s=re.sub(r'<link rel="preconnect"[^>]*>','',s)
s=once(s,'<h1>Fondant Frenzy</h1>','<h1>Fondant Frenzy BT</h1>');s=re.sub(r'<title>[^<]*</title>','<title>Fondant Frenzy BT</title>',s)
s=once(s,'<script src="phones.js"></script>','<script src="phones.js"></script>\n<script src="bt-ui.js"></script>')
for a,b in(('It is quickest on the same Wi-Fi as this screen.','Open Fondant Frenzy BT on each phone and tap Join. No Wi-Fi network is needed.'),
 ('that this phone is on the same Wi-Fi.','that this phone is close by with Wi-Fi switched on.'),('that both screens are on the same Wi-Fi.','that both screens are close by with Wi-Fi switched on.')): s=once(s,a,b)
s=s.replace('Everyone scans one code here and picks a team.','Everyone joins here on their phone and picks a team.').replace('Everyone: scan and pick a team','Everyone: join and pick a team').replace('Late players can still scan.','Late players can still join.').replace("Open the camera on the Red team\\'s iPad and point it at this code.","On the Red team\\'s iPad, open Fondant Frenzy BT, tap Team vs team, then Second screen.").replace('No camera on it? Open the same page there, tap Team vs team, then Second screen, and type','On the second screen, tap Team vs team, then Second screen. The code is')
open(f'{out}/index.html','w',encoding='utf8').write(s)
p=open(f'{out}/phones.js',encoding='utf8').read();i=p.index('/* ---- tiny QR code generator')
open(f'{out}/phones.js','w',encoding='utf8').write(open(f'{here}/web/phones-bt.js',encoding='utf8').read()+p[i:])
shutil.copy(f'{here}/web/bt-ui.js',out);shutil.copytree(f'{here}/web/fonts',f'{out}/fonts')
print('ready:',sum(len(f) for _,_,f in os.walk(out)),'files')
