#!/usr/bin/env python3
"""Read official public YouTube Atom feeds; emit review candidates, never publish."""
import argparse
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse, parse_qs
NS={'a':'http://www.w3.org/2005/Atom','yt':'http://www.youtube.com/xml/schemas/2015'}
CHANNEL=re.compile(r'UC[A-Za-z0-9_-]{22}')
VIDEO=re.compile(r'[A-Za-z0-9_-]{11}')
LIMIT=512000

def canonical_video(url):
    p=urlparse(url or '')
    if p.scheme!='https' or p.netloc not in ('www.youtube.com','youtube.com'):return None
    if p.path=='/watch':v=parse_qs(p.query).get('v',[''])[0]
    elif p.path.startswith('/shorts/'):v=p.path.split('/')[-1]
    else:return None
    return v if VIDEO.fullmatch(v) else None

def video_ids(posts):
    return {v for p in posts if (v:=canonical_video(p.get('url')) or p.get('video')) and VIDEO.fullmatch(v)}

def known_channels(rows):
    out=[]; seen=set()
    for r in rows:
        for p in r.get('profiles',[]):
            u=urlparse(p.get('url','')); c=u.path.removeprefix('/channel/').rstrip('/')
            if p.get('platform')=='YouTube' and u.scheme=='https' and u.netloc in ('www.youtube.com','youtube.com') and u.path.startswith('/channel/') and CHANNEL.fullmatch(c) and c not in seen:
                seen.add(c);out.append((r['id'],r['name'],c))
    return out

def parse_feed(raw,cid,author,source_id,now):
    if len(raw)>LIMIT:raise ValueError('Feed exceeds size limit')
    root=ET.fromstring(raw);actual=root.findtext('yt:channelId',namespaces=NS);name=root.findtext('a:author/a:name',default='',namespaces=NS)
    if actual not in (cid,cid[2:]) or name.strip().casefold()!=author.strip().casefold():raise ValueError('Channel or author mismatch')
    result=[];seen=set()
    for e in root.findall('a:entry',NS)[:15]:
        vid=e.findtext('yt:videoId',default='',namespaces=NS); title=e.findtext('a:title',default='',namespaces=NS).strip(); date=e.findtext('a:published',default='',namespaces=NS); link=e.find("a:link[@rel='alternate']",NS)
        url=link.get('href','') if link is not None else ''
        if not title or not VIDEO.fullmatch(vid) or vid in seen or canonical_video(url)!=vid or e.findtext('yt:channelId',namespaces=NS)!=cid:continue
        try:
            published=datetime.fromisoformat(date.replace('Z','+00:00'))
            if published.tzinfo is None or published>now:continue
        except ValueError:continue
        seen.add(vid);result.append({'sourceId':source_id,'author':author,'platform':'YouTube','title':title,'url':url,'video':vid,'date':date,'timestamp':int(published.timestamp()*1000),'sourceEvidence':'https://www.youtube.com/feeds/videos.xml?channel_id='+cid,'dateSource':'Official YouTube Atom published timestamp','reviewStatus':'candidate_not_published'})
    return sorted(result,key=lambda p:p['timestamp'],reverse=True)

def read_array(html,name):
    m=re.search(r'const '+re.escape(name)+r'=(\[[\s\S]*?\]);',html)
    if not m:raise ValueError('Missing canonical source array: '+name)
    return json.loads(m.group(1))

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--html',type=Path,default=Path(__file__).resolve().parent.parent/'index.html');args=ap.parse_args()
    html=args.html.read_text(encoding='utf-8');seen=video_ids(read_array(html,'fmSocialPosts'));now=datetime.now(timezone.utc);feeds=[];candidates=[]
    for source_id,author,cid in known_channels(read_array(html,'mgCreatorSources')):
        url='https://www.youtube.com/feeds/videos.xml?channel_id='+cid
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Feel Malawi public QA/1.0'}),timeout=12) as response:raw=response.read(LIMIT+1)
            posts=parse_feed(raw,cid,author,source_id,now)
            fresh=[p for p in posts if p['video'] not in seen];seen.update(p['video'] for p in fresh);candidates.extend(fresh)
            feeds.append({'sourceId':source_id,'status':'retrieved','entries':len(posts),'newCandidates':len(fresh),'url':url})
        except Exception as exc:feeds.append({'sourceId':source_id,'status':'unavailable','error':type(exc).__name__,'url':url})
    print(json.dumps({'retrievedAt':now.isoformat(),'mode':'review_only_no_writes','feeds':feeds,'candidates':sorted(candidates,key=lambda p:p['timestamp'],reverse=True)},ensure_ascii=False,indent=2))

if __name__=='__main__':main()
