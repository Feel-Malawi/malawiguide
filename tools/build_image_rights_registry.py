#!/usr/bin/env python3
"""Read-only source-derived photo inventory; no network, no licence inference, no uploads.
Run: python tools/build_image_rights_registry.py --write
     python tools/build_image_rights_registry.py --find <source, asset or title>
"""
import argparse,json,re,hashlib
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'photo-pack/image-rights-register.json'
MAPS=('photos','mgAllocation','mgCoverageExactV7','mgPhotoIntegrityExtraV7','mgOwnerPhotoV7','mgDestinationHeroV7','mgOwnerSlotsV7','mgOwnerCoverV7','mgOwnerMobileV7','fmAreaQualityPhotosV3')
STATIC=('culture/masks-art/index.html','culture/the-unseen/index.html','deep-time/index.html','extraordinary-stories/index.html','flora.html','history.html','taste.html')
def load_js_json(s,name):
    m=re.search(r'\bconst '+re.escape(name)+r'\s*=\s*(?:/\*.*?\*/)?',s)
    if not m:return None
    try:return json.JSONDecoder().raw_decode(s[m.end():])[0]
    except ValueError:return None
def records(v,path=()):
    if isinstance(v,dict):
        if any(isinstance(v.get(k),str) for k in ('url','path','sourceUrl','candidate_image_url')) and any(k in v for k in ('author','credit','caption','license','source','sourceUrl','title','rights')):
            yield path,v
        for k,x in v.items():
            if isinstance(x,(dict,list)):yield from records(x,path+(str(k),))
    elif isinstance(v,list):
        for i,x in enumerate(v):yield from records(x,path+(str(i),))
def status(credit,licence,source):
    c=(credit+' '+licence).lower()
    if re.search(r'\bCC\s*BY\b',licence,re.I) and re.search(r'\b(?:NC|ND)\b',licence,re.I):return 'RESTRICTED_REVIEW'
    if any(w in c for w in ('not verified','unverified','not independently verified','not confirmed','permission pending','rights unclear','permission not','not established')):return 'REVIEW_REQUIRED'
    if licence and source and re.search(r'cc\s*(by|0)|public domain|pexels|unsplash',licence,re.I):
        if re.search(r'\bNC\b|\bND\b',licence,re.I):return 'RESTRICTED_REVIEW'
        return 'RECORDED_LICENCE_RECHECK_TERMS'
    if 'property archive' in c:return 'OWNER_ARCHIVE_RELEASE_RECORDED'
    return 'REVIEW_REQUIRED'
class FigureScan(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.stack=[];self.items=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='figure':self.stack.append({'images':[],'text':[],'links':[],'caption':False})
        if not self.stack:return
        f=self.stack[-1]
        if tag=='img':f['images'].append({k:a[k] for k in ('src','alt','data-source','data-alternate','id') if k in a})
        if tag=='figcaption':f['caption']=True
        if tag=='a' and f['caption'] and a.get('href'):f['links'].append(a['href'])
    def handle_endtag(self,tag):
        if not self.stack:return
        if tag=='figcaption':self.stack[-1]['caption']=False
        if tag=='figure':self.items.append(self.stack.pop())
    def handle_data(self,data):
        if self.stack and self.stack[-1]['caption']:self.stack[-1]['text'].append(data.strip())
def build():
    out=[];unparsed=[]
    def add(ref,asset,title,credit,source,licence,licence_url,mod='',extra=None):
        out.append({'reference':ref,'asset':asset,'title':title,'credit':credit,'source':source,'licence':licence,'licence_url':licence_url,'modifications':mod,'rights_state':status(credit,licence,source),'evidence_scope':'Source metadata only, not a new rights clearance',**(extra or {})})
    s=(ROOT/'index.html').read_text()
    for name in MAPS:
        d=load_js_json(s,name)
        if d is None:unparsed.append('index.html:'+name);continue
        for keys,v in records(d):
            ref='index.html:'+name+':'+'.'.join(keys)
            author=v.get('author') or v.get('credit') or ('Conforzi · property archive' if name.startswith('mgOwner') else 'Editor-supplied image')
            add(ref,v.get('url') or v.get('path') or '',v.get('title') or v.get('caption') or v.get('subject') or '',str(author),v.get('sourceUrl') or v.get('source') or '',v.get('license') or '',v.get('licenseUrl') or '',v.get('modification') or v.get('displayDerivative') or v.get('sourceDescription') or '',{'mobile_variant':v.get('mobilePath') or '', 'original_asset':v.get('originalUrl') or '', 'declared_sha256':v.get('sha256') or ''})
    w=(ROOT/'wildlife.html').read_text();d=load_js_json(w,'rows')
    if d is None:unparsed.append('wildlife.html:rows')
    else:
        for keys,v in records(d):
            if not (v.get('url') or v.get('path')):continue
            add('wildlife.html:rows:'+ '.'.join(keys),v.get('url') or v.get('path'),v.get('title') or v.get('caption') or '',v.get('author') or v.get('credit') or '',v.get('source') or v.get('sourceUrl') or '',v.get('license') or '',v.get('licenseUrl') or '',v.get('modification') or '')
    # Wildlife also contains a separate literal photos map, used by hero, categories and ecosystem cards.
    m=re.search(r',photos\s*=\s*',w)
    try: photo_map=json.JSONDecoder().raw_decode(w[m.end():])[0] if m else None
    except ValueError: photo_map=None
    if not isinstance(photo_map,dict):unparsed.append('wildlife.html:photos')
    else:
        for keys,v in records(photo_map):
            if not (v.get('url') or v.get('path')):continue
            add('wildlife.html:photos:'+ '.'.join(keys),v.get('url') or v.get('path'),v.get('title') or v.get('caption') or '',v.get('author') or v.get('credit') or '',v.get('source') or v.get('sourceUrl') or '',v.get('license') or '',v.get('licenseUrl') or '',v.get('modification') or '')
    for p in STATIC:
        parser=FigureScan();parser.feed((ROOT/p).read_text())
        for i,f in enumerate(parser.items):
            credit=' '.join(x for x in f['text'] if x);links=f['links'];licence_url=next((x for x in links if 'creativecommons.org/' in x),'')
            licence=next(iter(re.findall(r'CC BY(?:-SA|-NC|-ND)*(?:\s+[0-9.]+)?(?:\s+(?:IGO|DE))?|CC0(?:\s+[0-9.]+)?|Public domain|Pexels License|Unsplash License',credit,re.I)),'')
            for j,im in enumerate(f['images']):
                src=im.get('src','')
                if not src or src.endswith('.svg'):continue
                source=im.get('data-source') or next((x for x in links if x.startswith('http') and 'creativecommons.org/' not in x),'')
                add(p+':figure:'+str(i+1)+':image:'+str(j+1),src,im.get('alt',''),credit,source,licence,licence_url,'',{'all_caption_links':links,'alternate_asset':im.get('data-alternate',''),'figure_id':im.get('id','')})
    # Prior candidate archive remains the acquisition source, not a second editable registry.
    prior=json.loads((ROOT/'photo-pack/photo_manifest.json').read_text())
    for v in prior.get('assets',[]):
        rights=v.get('rights',{})
        out.append({'reference':'photo-pack/photo_manifest.json:'+v['asset_id'],'asset':v.get('candidate_image_url') or '', 'title':v.get('description',''),'credit':rights.get('author') or '', 'source':v.get('source_page') or rights.get('evidence_url') or '', 'licence':rights.get('license') or '', 'licence_url':rights.get('evidence_url') or '', 'rights_state':'ACQUISITION_CANDIDATE_RECHECK','recorded_candidate_status':v.get('status'),'evidence_scope':'Prior candidate record; no permission inferred'})
    for entity in prior.get('quality_first_research',{}).get('entities',[]):
        for c in entity.get('candidates',[]):
            u=c.get('image_url','')
            ref='photo-pack/photo_manifest.json:quality-first:'+entity['id']+':'+hashlib.sha256(u.encode()).hexdigest()[:16]
            out.append({'reference':ref,'asset':u,'title':c.get('caption') or entity['name'],'credit':c.get('author') or '', 'source':c.get('source_page') or '', 'licence':'','licence_url':'','rights_state':'ACQUISITION_CANDIDATE_RECHECK','recorded_candidate_status':c.get('editorial_selection'),'evidence_scope':'Public source reference only; no permission inferred'})
    out.sort(key=lambda x:x['reference'])
    counts={}
    for x in out:counts[x['rights_state']]=counts.get(x['rights_state'],0)+1
    return {'schema_version':1,'kind':'DERIVED_SOURCE_INVENTORY','policy':'photo-pack/RIGHTS_POLICY.md','canonical_inputs':['index.html','wildlife.html',*STATIC,'photo-pack/photo_manifest.json'],'scope_limits':['index.html is canonical; design-v7 mirrors its photo metadata','Static figure markup and enumerated JS tables (including wildlife rows and photos map) only, not exhaustive browser occurrences or raw repository history','No external rights, authorship, current asset availability or provider permission independently confirmed by this inventory','Rights requests and personal contact data must never be written to this public repository'],'unparsed_maps':unparsed,'record_count':len(out),'counts_by_state':counts,'records':out}
def main():
    parser=argparse.ArgumentParser();g=parser.add_mutually_exclusive_group(required=True);g.add_argument('--write',action='store_true');g.add_argument('--check',action='store_true');g.add_argument('--find')
    a=parser.parse_args();d=build()
    if a.find:
        term=a.find.casefold();print(json.dumps([x for x in d['records'] if term in json.dumps(x,ensure_ascii=False).casefold()],ensure_ascii=False,indent=2));return
    s=json.dumps(d,ensure_ascii=False,indent=2)+'\n'
    if a.write:OUT.write_text(s)
    else:
        if not OUT.exists() or OUT.read_text()!=s:raise SystemExit('Registry stale: regenerate from canonical sources')
    print(json.dumps({k:d[k] for k in ('kind','record_count','counts_by_state','unparsed_maps')}))
if __name__=='__main__':main()
