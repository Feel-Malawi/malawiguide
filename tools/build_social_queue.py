#!/usr/bin/env python3
"""Derive the Feel Malawi social queue from editorial.json without any network or publishing.
Preserve existing delivery evidence; new or changed material is never marked published.
"""
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlencode, quote
from hashlib import sha1

ROOT=Path(__file__).resolve().parent.parent
SOURCE=ROOT/'editorial.json'
def private_target():
    value=os.environ.get('FEEL_MALAWI_PRIVATE_QUEUE_PATH')
    if not value:
        raise SystemExit('BLOCKED: set FEEL_MALAWI_PRIVATE_QUEUE_PATH to a verified private destination outside the public checkout')
    target=Path(value).expanduser().resolve()
    if target==ROOT or ROOT in target.parents:
        raise SystemExit('BLOCKED: public checkout cannot hold unpublished social drafts')
    if not target.is_file():
        raise SystemExit('BLOCKED: existing private queue must be available to preserve publication evidence')
    return target

def author_name(value):
    return {'Thandi Banda':'Thandiwe Kaira','101 Malawi Editors':'Feel Malawi Editors'}.get(value,value)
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
        if author_name(a['author'])=='Thandiwe Kaira':
            caption+='\n\nThrough Thandiwe’s eyes · Fictional AI-assisted editorial persona.'
        caption+='\n\nRead the full story on Feel Malawi.'
        links={p:BASE+'?'+urlencode({'utm_source':p,'utm_medium':'social','utm_campaign':'editorial','utm_content':a['id']})+'#/edition/'+quote(a['id'],safe='') for p in ('instagram','facebook')}
        item={'id':uid,'articleId':a['id'],'title':a['title'],'publishedAt':a['publishedAt'],'sourceRevision':source_revision,'author':author_name(a['author']),'caption':caption,'destinations':['instagram','facebook'],'state':'draft_not_sent','publication':{'state':'blocked_unconnected_accounts','providerPostId':None,'verifiedAt':None},'media':{'state':'blocked_no_approved_unique_media','assetId':None},'links':links,'sources':a['sources']}
        existing=prior.get(uid)
        if existing and all(existing.get(k)==item[k] for k in ('caption','links','sources','author','publishedAt')):
            for k in ('state','publication','media'):
                if k in existing: item[k]=existing[k]
        elif existing and existing.get('publication',{}).get('providerPostId'):
            item['state']='review_required_previous_publication'
            item['previousPublication']=existing['publication']
        output.append(item)
    return {'schemaVersion':1,'project':'Feel Malawi','source':'editorial.json','sourceRevision':source_revision,'updatedAt':feed['updatedAt'],'mode':'draft_only','budgetEur':0,'delivery':{'connectedAccountsVerified':False,'automaticPublishingVerified':False,'centralAnalyticsVerified':False},'items':output}

if __name__=='__main__':
    TARGET=private_target()
    old=json.loads(TARGET.read_text(encoding='utf-8'))
    data=build(SOURCE.read_bytes(),old)
    TARGET.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(f"{len(data['items'])} editorial drafts; no social API called.")
