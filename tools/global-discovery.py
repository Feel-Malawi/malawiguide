#!/usr/bin/env python3
"""Read-only discovery audit and opt-in incremental IndexNow for Feel Malawi.
No external dependency, tokens, storage services, or scheduler. State is local/private.
The initial batch is only for a documented launch; subsequent batches require a previous audit.
"""
import argparse, concurrent.futures, hashlib, json, pathlib, re, urllib.request, urllib.error, urllib.parse, xml.etree.ElementTree as ET
from html.parser import HTMLParser
from datetime import datetime, timezone
HOST='feelmalawi.com'; BASE='https://'+HOST; ENDPOINT='https://api.indexnow.org/indexnow'
class Page(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True); self.meta={}; self.links=[]; self.canonical=[]; self.h1=0; self.images=0; self.alt_missing=0; self.schemas=0; self.lang=''; self.title=''; self.in_title=False
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='html': self.lang=a.get('lang','')
  if tag=='title': self.in_title=True
  if tag=='meta': self.meta[a.get('name',a.get('property','')).lower()]=a.get('content','')
  if tag=='link' and a.get('rel')=='canonical': self.canonical.append(a.get('href',''))
  if tag=='a' and a.get('href'): self.links.append(a['href'])
  if tag=='h1': self.h1+=1
  if tag=='img': self.images+=1; self.alt_missing+=('alt' not in a)
  if tag=='script' and a.get('type')=='application/ld+json':self.schemas+=1
 def handle_endtag(self,tag):
  if tag=='title':self.in_title=False
 def handle_data(self,data):
  if self.in_title:self.title+=data

def valid(u):
 p=urllib.parse.urlsplit(u);return p.scheme=='https' and p.netloc==HOST and not p.query and not p.fragment

def get(u,agent='FeelMalawi-DiscoveryAudit/1.0'):
 if not valid(u):raise ValueError('off-property URL')
 r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':agent}),timeout=20)
 if not valid(r.geturl()):raise ValueError('off-property redirect')
 return r.status,r.read(),r.headers

def page(u):
 try:
  status,body,headers=get(u);p=Page();p.feed(body.decode('utf-8','replace'));robots=p.meta.get('robots','')+' '+headers.get('X-Robots-Tag','');return {'url':u,'http':status,'sha256':hashlib.sha256(body).hexdigest(),'title':p.title,'description':p.meta.get('description',''),'canonical':p.canonical,'robots':robots.strip(),'indexable':status==200 and p.canonical==[u] and not re.search(r'\bnoindex\b',robots,re.I),'h1':p.h1,'lang':p.lang,'images':p.images,'alt_missing':p.alt_missing,'schema':p.schemas,'internal_links':sorted({urllib.parse.urljoin(u,l).split('#')[0] for l in p.links if valid(urllib.parse.urljoin(u,l).split('#')[0])})}
 except Exception as e:return {'url':u,'error':str(e),'indexable':False}

def submit(key,urls):
 if not re.fullmatch(r'[A-Za-z0-9-]{8,128}',key):raise ValueError('invalid key')
 keyurl=BASE+'/'+key+'.txt';status,b,_=get(keyurl)
 if status!=200 or b.decode().strip()!=key:raise ValueError('live key file not verified')
 if not urls:return {'status':'no_delta','accepted':0}
 if len(urls)>10000 or not all(valid(u) for u in urls):raise ValueError('invalid submission set')
 req=urllib.request.Request(ENDPOINT,data=json.dumps({'host':HOST,'key':key,'keyLocation':keyurl,'urlList':urls}).encode(),headers={'Content-Type':'application/json; charset=utf-8','User-Agent':'FeelMalawi-DiscoveryAudit/1.0'},method='POST')
 try:
  with urllib.request.urlopen(req,timeout=30) as r:code=r.status
 except urllib.error.HTTPError as e:code=e.code
 return {'http':code,'sent':len(urls),'status':{200:'received_key_validated',202:'pending_key_validation'}.get(code,'rejected_or_rate_limited'),'accepted':len(urls) if code in (200,202) else 0,'indexing_confirmed':False}

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--output',required=True);ap.add_argument('--previous');ap.add_argument('--key');ap.add_argument('--submit',action='store_true');ap.add_argument('--initial-launch',action='store_true');a=ap.parse_args()
 _,b,_=get(BASE+'/sitemap.xml');urls=[x.text for x in ET.fromstring(b).findall('.//{*}loc')];assert len(urls)==len(set(urls)) and all(valid(u) for u in urls)
 with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:rows=list(pool.map(page,urls))
 old=json.loads(pathlib.Path(a.previous).read_text()) if a.previous else {};oldmap={x['url']:x.get('sha256') for x in old.get('pages',[])};delta=[x['url'] for x in rows if x['indexable'] and x.get('sha256')!=oldmap.get(x['url'])] if a.previous or a.initial_launch else []
 report={'checked_at':datetime.now(timezone.utc).isoformat(),'sitemap_count':len(urls),'indexable_count':sum(x['indexable'] for x in rows),'pages':rows,'changed_indexable':delta,'deleted_candidates':sorted(set(oldmap)-set(urls)),'google_indexed_count':None,'note':'HTTP eligibility is not engine indexing; deletion candidates require manual verification.'}
 if a.submit:
  if not a.key or not(a.previous or a.initial_launch):raise ValueError('explicit key and baseline or launch evidence required')
  if any(not x['indexable'] for x in rows):raise ValueError('audit failed closed; do not send batch')
  report['indexnow']=submit(a.key,delta)
 pathlib.Path(a.output).write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({k:v for k,v in report.items() if k not in ('pages','changed_indexable','deleted_candidates')},indent=2))
if __name__=='__main__':main()
