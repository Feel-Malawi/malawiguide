#!/usr/bin/env python3
"""Resolve public share-cover links, not video files or copied images.
Consumes the existing sanitized feed. No credentials, cookies, hidden API,
HTML bodies persisted, audio/video requests, or retry of restricted content.
"""
import argparse, datetime as dt, html.parser, json, os, re, tempfile
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from urllib.request import Request, build_opener, HTTPRedirectHandler

URL=re.compile(r'^https://www\.instagram\.com/(?:reel|p)/([A-Za-z0-9_-]{3,64})/$')
CDN=re.compile(r'(?:^|\.)(?:cdninstagram\.com|fbcdn\.net)$',re.I)
UTC=dt.timezone.utc
MAX_REQUESTS=32
class Meta(html.parser.HTMLParser):
    def __init__(self): super().__init__(); self.fields={}
    def handle_starttag(self,tag,attributes):
        if tag!='meta':return
        a=dict(attributes);k=a.get('property',a.get('name',''));v=a.get('content','')
        if k in ('og:url','og:image','og:title') and v and k not in self.fields:self.fields[k]=v
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None

def valid_source(url,key):
    try:
        u=urlsplit(url);p=u.path.strip('/').split('/')
        return u.scheme=='https' and u.hostname in ('www.instagram.com','instagram.com') and not u.port and not u.username and not u.password and len(p)==2 and p[0] in ('p','reel') and p[1]==key
    except (ValueError,TypeError):return False

def cover_from_html(source,key,body,now=None):
    now=now or dt.datetime.now(UTC)
    if not URL.fullmatch(source) or URL.fullmatch(source).group(1)!=key:raise ValueError('source mismatch')
    m=Meta();m.feed(body);f=m.fields
    if not valid_source(f.get('og:url',''),key):raise ValueError('canonical metadata mismatch')
    cover=f.get('og:image','');u=urlsplit(cover)
    if u.scheme!='https' or not u.hostname or not CDN.search(u.hostname) or u.username or u.password or u.port:raise ValueError('invalid cover host')
    # The source provides a signed, expiring public share-image link. Never alter it.
    raw=parse_qs(u.query).get('oe',[''])[0]
    try: expires=dt.datetime.fromtimestamp(int(raw,16),UTC)
    except (ValueError,OverflowError,OSError):raise ValueError('unknown expiry')
    if expires<=now+dt.timedelta(hours=24):raise ValueError('cover expires too soon')
    title=f.get('og:title','');credit=title.split(' on Instagram:',1)[0].strip()
    if not credit or len(credit)>150 or ' on Instagram:' not in title:raise ValueError('missing source credit')
    return {'id':key,'source_url':source,'poster_url':cover,'poster_kind':'provider_share_cover','credit':credit,'expires_at':expires.isoformat()}

def fetch_cover(item,opener=None):
    opener=opener or build_opener(NoRedirect())
    private=opener.open(Request(item['url'],headers={'Accept':'text/html'}),timeout=15)
    with private as response:
        if response.headers.get_content_type()!='text/html':raise ValueError('non HTML metadata')
        body=response.read(2_000_000).decode('utf-8','replace')
    out=cover_from_html(item['url'],item['id'],body)
    # HEAD only validates image type. No image or video file is copied or cached.
    with opener.open(Request(out['poster_url'],method='HEAD',headers={'Accept':'image/*'}),timeout=12) as res:
        if not res.headers.get_content_type().startswith('image/'):raise ValueError('non-image cover response')
    return out

def resolve(feed,previous=None,fetch=fetch_cover,now=None,max_requests=MAX_REQUESTS):
    now=now or dt.datetime.now(UTC)
    if feed.get('source')!='feelmalawi' or feed.get('schema_version')!=1:raise ValueError('feed identity mismatch')
    old={x['id']:x for x in (previous or {}).get('items',[]) if isinstance(x,dict) and 'id' in x}
    result=[];statuses=[];seen=set();requests=0
    for i in feed['items']:
        key=i['id'];url=i['url'];match=URL.fullmatch(url)
        if not match or match.group(1)!=key or key in seen:raise ValueError('invalid feed item')
        seen.add(key)
        prior=old.get(key);valid=None
        if prior and prior.get('source_url')==url and prior.get('poster_kind')=='provider_share_cover':
            try:
                u=urlsplit(prior['poster_url']);expires=dt.datetime.fromisoformat(prior['expires_at'])
                signed_expiry=dt.datetime.fromtimestamp(int(parse_qs(u.query)['oe'][0],16),UTC)
                if expires!=signed_expiry or u.scheme!='https' or not CDN.search(u.hostname or '') or u.username or u.password or u.port or not prior.get('credit'):raise ValueError('invalid prior')
                if expires>now:valid=prior
                if expires>now+dt.timedelta(hours=48):result.append(prior);statuses.append((key,'fresh'));continue
            except (KeyError,ValueError,TypeError,OverflowError,OSError):pass
        if requests>=max_requests:
            if valid:result.append(valid)
            statuses.append((key,'budget_deferred'));continue
        requests+=1
        try:
            rec=fetch(i)
            if rec.get('id')!=key or rec.get('source_url')!=url:raise ValueError('resolver identity mismatch')
            result.append(rec);statuses.append((key,'resolved'))
        except Exception as e:
            # Keep still-valid verified metadata. No retry or proxy for restrictions.
            if valid:result.append(valid)
            statuses.append((key,'temporarily_unavailable:'+type(e).__name__))
    return {'schema_version':1,'source':'feelmalawi','items':result},statuses

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--feed',required=True,type=Path);p.add_argument('--previous',type=Path);p.add_argument('--output',required=True,type=Path);a=p.parse_args()
    feed=json.loads(a.feed.read_text());previous=json.loads(a.previous.read_text()) if a.previous and a.previous.exists() else None
    result,status=resolve(feed,previous)
    a.output.parent.mkdir(exist_ok=True,parents=True)
    fd,tmp=tempfile.mkstemp(dir=a.output.parent,prefix='.fm-preview-')
    try:
        with os.fdopen(fd,'w',encoding='utf-8') as f:json.dump(result,f,ensure_ascii=False,indent=2);f.write('\n')
        os.replace(tmp,a.output)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)
    for i,s in status:print(i,s)
    print(len(result['items']),'valid public share-cover links; no media downloaded or published by resolver')
if __name__=='__main__':main()
