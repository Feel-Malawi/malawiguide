import re,json,html,hashlib,os, pathlib,unicodedata
from collections import defaultdict
import sys,subprocess
repo=pathlib.Path(sys.argv[1]).resolve();root=pathlib.Path(sys.argv[2]).resolve();assert root!=repo and repo not in root.parents;out=root/'release';out.mkdir(exist_ok=True)
src=(repo/'index.html').read_text();src=re.sub(r'<script[^>]*src="/assets/seo-v1/routes.js"[^>]*></script>','',src);src=re.sub(r'<meta name="google-site-verification"[^>]*>','',src);rows=json.loads((root/'capture.json').read_text());assert len(rows)==192 and all(not x.get('error') for x in rows)
base='https://feelmalawi.com';bundle='/assets/seo-v1/';asset=out/bundle.strip('/');asset.mkdir(parents=True,exist_ok=True)
def write(p,s):
 p=out/p.lstrip('/');p.parent.mkdir(parents=True,exist_ok=True);p.write_text(s,encoding='utf-8')
def slug(s):return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip('-')
def routepath(r):
 parts=r['route'][2:].split('/');cat=parts[0];rest='/'.join(slug(x) for x in parts[1:]);
 if cat=='place':cat='stays' if r['type']=='accommodation' else 'destinations'
 elif cat=='restaurant':cat='restaurants'
 elif cat=='edition':cat='guide/edition'
 elif cat=='story':cat='stories'
 elif cat=='stay':cat='guide/stays'
 else:cat='guide/'+slug(cat)
 return '/'+cat+'/'+(rest+'/' if rest else '')
paths={r['route']:routepath(r) for r in rows};assert len(paths)==len(set(paths.values()))==192
alias={'#/edition/music-new-voices':'/journal/music-new-voices/','#/edition/music-peter-mawanga':'/journal/music-peter-mawanga/','#/stay/all':paths['#/stay'],'#/itineraries/7':paths['#/itineraries'],'#/top10/all/malawi':paths['#/top10']}
navmap={**paths,**alias,'#/home':'/','#/history':'/history.html','#/wildlife':'/wildlife.html','#/flora':'/flora.html','#/taste':'/taste.html','#/deep-time':'/deep-time/','#/extraordinary':'/extraordinary-stories/','#/unseen':'/culture/the-unseen/','#/masks-art':'/culture/masks-art/','#/gems-geology':'/gems-geology/'}
meta=lambda s:html.escape(s,quote=True)
def rewrite_links(s,current):
 def repl(m):
  h=html.unescape(m[1]);
  if h.startswith('#/'):
   h=navmap.get(h,h)
  elif h.startswith('#') and current!='/':h=current+h
  return 'href="'+meta(h)+'"'
 return re.sub(r'href="([^"]*)"',repl,s)
# The legacy app never changes. Clean URLs use exact shared runtime source; only the
# route reader and native hash navigation are adapted. No duplicated editorial store.
helper='''(()=>{const map=Object.freeze(MAP);const node=document.querySelector('meta[name="fm-seo-route"]');const initial=node?.content||'';window.fmSeoHash=()=>location.hash.startsWith('#/')?location.hash:(initial||location.hash);const deep=!!initial;function target(h){try{return map[decodeURIComponent(h)]||map[h]}catch{return map[h]}}function links(root){for(const a of root.querySelectorAll('a[href]')){const h=a.getAttribute('href');if(h.startsWith('#/')){const p=target(h);if(p)a.setAttribute('href',p);}else if(deep&&h.startsWith('#'))a.setAttribute('href',location.pathname+h);}}let queued=false;const update=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;links(document);});}};document.addEventListener('DOMContentLoaded',()=>{links(document);new MutationObserver(update).observe(document.body,{childList:true,subtree:true});});if(deep)window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#/')){const p=target(location.hash);if(p&&p!==location.pathname)location.replace(p);}});})();'''.replace('MAP',json.dumps(navmap,ensure_ascii=False,separators=(',',':')))
write(bundle+'routes.js',helper)
def route_reads(s):
 # Literal read replacements only, never assignments. Keep legacy hash navigation semantics.
 s=s.replace('win.location.hash','win.fmSeoHash()')
 return re.sub(r'(?<![\w.])location\.hash(?!\s*=)', 'window.fmSeoHash()', s)
# External scripts whose route reads are required by the shared UI/widgets.
external={'live/live.js':'live.js','assets/brand/subpage-ui.js':'subpage-ui.js','assets/feelmalawi-stories/widget.js':'stories-widget.js'}
for srcpath,name in external.items():write(bundle+name,route_reads((repo/srcpath).read_text()))
head,body=src.split('</head>',1);head=re.sub(r'<link rel="preload" as="image"[^>]+(?:intro-portrait|intro-landscape)[^>]*>','',head)
head=re.sub(r'<script id="fm-hero-logo-preload">.*?</script>','',head,flags=re.S)
# Preserve stylesheet cascade, combining only consecutive inline blocks between
# external stylesheet links. Adjust CSS asset URLs for external file location.
style_re=re.compile(r'<style(?:\s[^>]*)?>(.*?)</style>|<link[^>]*rel="stylesheet"[^>]*>',re.S);segments=[];start=0;group=[];idx=0;pieces=[]
def flush():
 global group,idx
 if not group:return ''
 idx+=1;s='\n'.join(group);s=re.sub(r'url\((\s*[\"\']?)(assets/)',r'url(\1/assets/',s);write(bundle+f'cascade-{idx}.css',s);group=[];return f'<link rel="stylesheet" href="{bundle}cascade-{idx}.css">'
# Maintain stylesheet order, even around other head elements. Place batch at last
# style position before the next external stylesheet.
for m in style_re.finditer(head):
 pieces.append(head[start:m.start()]);start=m.end()
 if m[1] is not None:group.append(m[1]);continue
 pieces.append(flush());pieces.append(m[0])
pieces.append(flush());pieces.append(head[start:]);head=''.join(pieces)
# scripts from original source, exact ordering and route-read compatibility.
count=0
def split_script(m):
 global count
 attrs,code=m[1],m[2]
 if 'src=' in attrs:
  for p,n in external.items():
   if ('src="'+p) in attrs:return '<script'+re.sub(r'src="[^\"]+"','src="'+bundle+n+'"',attrs)+'></script>'
  return m[0]
 if 'application/ld+json' in attrs:return m[0]
 if not code.strip():return m[0]
 count+=1;name=f'legacy-{count}.js';write(bundle+name,route_reads(code));return '<script'+attrs+' src="'+bundle+name+'"></script>'
head=re.sub(r'<script\b([^>]*)>(.*?)</script>',split_script,head,flags=re.S)
body=re.sub(r'<script\b([^>]*)>(.*?)</script>',split_script,body,flags=re.S)
# insert map before all runtime scripts. Base URL is root, as in original app.
head=head.replace('<head>','<head><base href="/">'+'<meta name="fm-seo-route" content="__ROUTE__"><script src="'+bundle+'routes.js"></script>',1)
# snapshot texts remain actual locally rendered source, not AI-generated parallel content.
manifest=[]
for r in rows:
 route=r['route'];path=paths[route];snap=json.loads((root/'snapshots'/f'{r["i"]}.json').read_text());h1=' '.join((snap.get('h1') or r['title']).split()).strip('.');title=h1
 if route.startswith('#/discover/'):title=route.split('/')[-1]+' destinations in Malawi'
 elif route=='#/discover':title='Malawi destinations and travel guide'
 elif route.startswith('#/itineraries/'):title=route.split('/')[-1]+' day Malawi itinerary'
 elif route=='#/itineraries':title='Malawi itineraries and suggested journeys'
 elif route.startswith('#/thandi/'):title='Thandiwe Kaira — '+route.split('/')[-1].capitalize()
 elif route=='#/journal':title='Malawi stories and editorial features'
 elif route=='#/stay':title='Where to stay in Malawi — Accommodation guide'
 elif route=='#/stay/all-stays':title='Malawi accommodation directory'
 elif route=='#/top10':title='Top 10 things to do and see in Malawi'
 elif route=='#/place/mchenga-nkwichi':title='Mchenga Nkwichi, Mozambique — Lake Niassa'
 elif 'Malawi' not in title and r['type'] in ('destination','accommodation','restaurant','locked'):title+=', Malawi'
 title=title+' | Feel Malawi';paras=snap.get('paragraphs',[]);desc=next((x for x in paras if len(x)>=65 and not x.startswith(('Source:','Photo:','©','Confirm current','Sources:'))),h1);desc=' '.join(desc.split());desc=desc[:157].rsplit(' ',1)[0]+'…' if len(desc)>160 else desc
 status='alias' if route in alias else 'private-view' if route=='#/saved' else 'indexable' if len(snap['text'])>=400 and snap.get('h1') else 'thin-unverified'
 canonical=alias.get(route,path);robots='index,follow,noimageindex' if status=='indexable' else 'noindex,follow,noimageindex'
 if status=='alias':
  # Existing canonical content wins. Alias is navigable but not offered as a duplicate.
  page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow,noimageindex"><link rel="canonical" href="'+base+canonical+'"><meta http-equiv="refresh" content="0;url='+canonical+'"><title>'+meta(title)+'</title></head><body><main><h1>'+meta(h1)+'</h1><p><a href="'+canonical+'">Continue to the guide</a></p></main></body></html>'
 else:
  h=head.replace('__ROUTE__',meta(route));h=re.sub(r'<title>.*?</title>','<title>'+meta(title)+'</title>',h,flags=re.S);h=re.sub(r'<meta name="robots" content="[^"]*">','<meta name="robots" content="'+robots+'">',h);h=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="'+meta(desc)+'">',h);h=re.sub(r'<link rel="canonical" href="[^"]*">','<link rel="canonical" href="'+base+canonical+'">',h);h=re.sub(r'<meta property="og:title" content="[^"]*">','<meta property="og:title" content="'+meta(title)+'">',h);h=re.sub(r'<meta property="og:url" content="[^"]*">','<meta property="og:url" content="'+base+canonical+'">',h);h=re.sub(r'<meta property="og:description" content="[^"]*">','<meta property="og:description" content="'+meta(desc)+'">',h)
  schema={'@context':'https://schema.org','@type':'WebPage','@id':base+canonical+'#webpage','url':base+canonical,'name':title,'description':desc,'inLanguage':'en','isPartOf':{'@id':base+'/#website'},'publisher':{'@id':base+'/#publisher'}}
  h=re.sub(r'<script type="application/ld\+json">.*?</script>',lambda m:'<script type="application/ld+json">'+json.dumps(schema,ensure_ascii=False).replace('<','\\u003c')+'</script>',h,flags=re.S)
  b=body;attrs=' '.join('data-'+re.sub(r'([A-Z])',lambda m:'-'+m[1].lower(),k)+'="'+meta(str(v))+'"' for k,v in snap['dataset'].items());b=re.sub(r'<body[^>]*>','<body '+attrs+'>',b,count=1);b=re.sub(r'<header class="top">.*?</header>',lambda m:rewrite_links(snap['header'],path),b,count=1,flags=re.S);b=b.replace('<main id="app" tabindex="-1"></main>','<main id="app" tabindex="-1">'+rewrite_links(snap['html'],path)+'</main>',1);b=b.replace('<footer class="footer" id="footer"></footer>','<footer class="footer" id="footer">'+rewrite_links(snap['footer'],path)+'</footer>',1);page=h+'</head>'+b
 write(path+'index.html',page);manifest.append({'legacy':route,'path':path,'canonical':canonical,'status':status,'title':title,'text_chars':len(snap['text']),'content_sha256':hashlib.sha256(page.encode()).hexdigest()})
# Complete canonical sitemap from verified existing endpoints + policy + new unique URLs.
old=['/','/flora.html','/wildlife.html','/taste.html','/history.html','/culture/the-unseen/','/deep-time/','/extraordinary-stories/','/culture/masks-art/','/journal/','/journal/music-a-country-in-rhythm/','/journal/music-dance-and-community/','/journal/music-festival-travel/','/journal/music-instruments/','/journal/music-new-voices/','/journal/music-peter-mawanga/','/journal/lake-malawi-living-world-2026-12-04/','/journal/mulanje-beyond-the-summit-2026-12-04/','/journal/nyika-beyond-the-view-2026-12-01/','/editorial-policy/'];old=list(dict.fromkeys([u.removeprefix(base) for u in re.findall(r'<loc>([^<]+)</loc>',(repo/'sitemap.xml').read_text()) if u.startswith(base) and u.removeprefix(base) not in paths.values()]+['/editorial-policy/']));urls=old+[r['path'] for r in manifest if r['status']=='indexable'];assert len(urls)==len(set(urls));write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('  <url><loc>'+base+p+'</loc></url>\n' for p in urls)+'</urlset>\n')
write('operations/seo-autonomous-routes-20270102.json',json.dumps({'source':subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip(),'total_audit_views':212,'dynamic':192,'static':20,'sitemap_urls':len(urls),'routes':manifest},ensure_ascii=False,indent=2)+'\n')
print('ROUTES',len(manifest),'SITEMAP',len(urls),'STATUS',dict((s,sum(r['status']==s for r in manifest)) for s in set(r['status'] for r in manifest)),'assets',idx,count)
