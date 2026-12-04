#!/usr/bin/env python3
"""Derive the 101 Malawi social queue from editorial.json without any network or publishing.
Preserve existing delivery evidence; new or changed material is never marked published.
"""
import json
from pathlib import Path
from urllib.parse import urlencode, quote
from hashlib import sha1

ROOT=Path(__file__).resolve().parent.parent
SOURCE=ROOT/'editorial.json'
TARGET=ROOT/'social-queue.json'
BASE='https://mconforzi.github.io/malawiguide/design-v7.html'

def build(raw, old=None):
    feed=json.loads(raw)
    if feed.get('schemaVersion')!=1 or not isinstance(feed.get('articles'),list):
        raise ValueError('Invalid editorial feed')
    # Git blob SHA, the same revision identity returned by GitHub.
    source_revision=sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()
    prior={x['id']:x for x in (old or {}).get('items',[])}
    output=[]
    seen=set()
    for a in feed['articles']:
        for k in ('id','title','summary','publishedAt','author','sources'):
            if not a.get(k): raise ValueError('Missing field: '+k)
        uid='editorial:'+a['id']
        if uid in seen: raise ValueError('Duplicate article ID')
        seen.add(uid)
        caption=a['title']+'\n\n'+a['summary']
        if a['author']=='Thandi Banda':
            caption+='\n\nThrough Thandi’s eyes · Fictional AI-assisted editorial persona.'
        caption+='\n\nRead the full story on 101 Malawi.'
        links={p:BASE+'?'+urlencode({'utm_source':p,'utm_medium':'social','utm_campaign':'editorial','utm_content':a['id']})+'#/edition/'+quote(a['id'],safe='') for p in ('instagram','facebook')}
        item={'id':uid,'articleId':a['id'],'title':a['title'],'publishedAt':a['publishedAt'],'sourceRevision':source_revision,'author':a['author'],'caption':caption,'destinations':['instagram','facebook'],'state':'draft_not_sent','publication':{'state':'blocked_unconnected_accounts','providerPostId':None,'verifiedAt':None},'media':{'state':'blocked_no_approved_unique_media','assetId':None},'links':links,'sources':a['sources']}
        existing=prior.get(uid)
        if existing and all(existing.get(k)==item[k] for k in ('caption','links','sources','author','publishedAt')):
            for k in ('state','publication','media'):
                if k in existing: item[k]=existing[k]
        elif existing and existing.get('publication',{}).get('providerPostId'):
            item['state']='review_required_previous_publication'
            item['previousPublication']=existing['publication']
        output.append(item)
    return {'schemaVersion':1,'project':'101 Malawi','source':'editorial.json','sourceRevision':source_revision,'updatedAt':feed['updatedAt'],'mode':'draft_only','budgetEur':0,'delivery':{'connectedAccountsVerified':False,'automaticPublishingVerified':False,'centralAnalyticsVerified':False},'items':output}

if __name__=='__main__':
    old=json.loads(TARGET.read_text()) if TARGET.exists() else None
    data=build(SOURCE.read_bytes(),old)
    TARGET.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(f"{len(data['items'])} editorial drafts; no social API called.")
