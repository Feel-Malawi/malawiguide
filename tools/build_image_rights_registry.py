#!/usr/bin/env python3
"""Read-only source-derived photo inventory; no network, no licence inference, no uploads.
Run: python tools/build_image_rights_registry.py --write
     python tools/build_image_rights_registry.py --find <source, asset or title>
"""
import argparse,json,re,hashlib,posixpath
from collections import defaultdict
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'photo-pack/image-rights-register.json'
MAPS=('photos','mgAllocation','mgCoverageExactV7','mgPhotoIntegrityExtraV7','mgOwnerPhotoV7','mgDestinationHeroV7','mgOwnerSlotsV7','mgOwnerCoverV7','mgOwnerMobileV7','fmAreaQualityPhotosV3')
ADDITIONAL_MAPS=('fmAreaEditorialV4',)
STATIC=('culture/masks-art/index.html','culture/the-unseen/index.html','deep-time/index.html','extraordinary-stories/index.html','flora.html','history.html','taste.html')
LIKOMA_MANIFEST='assets/images/likoma-v3/media-manifest.json'
OWNER_MANIFEST='assets/images/conforzi/manifest.json'
OWNER_RELEASE='operations/CONFORZI-PHOTO-RELEASE.md'
LEGACY_ENTRYPOINTS={'design-v5.html','design-v6.html'}
MIRROR_ENTRYPOINTS={'design-v7.html'}

def html_inputs():
    return sorted(str(p.relative_to(ROOT).as_posix()) for p in ROOT.rglob('*.html') if not any(x.startswith('.') or x in {'node_modules','operations','tools'} for x in p.relative_to(ROOT).parts[:-1]))

def asset_key(ref,asset):
    if not asset:return ''
    if asset.startswith(('http://','https://','//','data:')):return asset
    document=ref.split(':',1)[0]
    if asset.startswith('/'):return posixpath.normpath(asset.lstrip('/'))
    if document.endswith('.html'):return posixpath.normpath(posixpath.join(posixpath.dirname(document),asset))
    return posixpath.normpath(asset)

def photographic(src):
    return bool(src and not src.startswith(('data:','${','{{')) and not re.search(r'\.svg(?:[?#]|$)',src,re.I))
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
    # Editorial date/location caveats in captions are not copyright caveats.
    # Preserve rights-related uncertainty and never convert recorded licence metadata into clearance.
    rights_credit=credit
    if licence and source and re.search(r'cc\s*(by|0)|public domain|pexels|unsplash',licence,re.I):
        rights_credit=re.sub(r'\b(?:location not verified|(?:original )?date not established)\b','',credit,flags=re.I)
    c=(rights_credit+' '+licence).lower()
    if 'all rights reserved' in c or 'permission denied' in c:return 'RESTRICTED_REVIEW'
    if re.search(r'\bCC\s*BY\b',licence,re.I) and re.search(r'\b(?:NC|ND)\b',licence,re.I):return 'RESTRICTED_REVIEW'
    if any(w in c for w in ('not verified','unverified','not independently verified','not confirmed','permission pending','rights unclear','permission not','not established')):return 'REVIEW_REQUIRED'
    if licence and source and re.search(r'cc\s*(by|0)|public domain|pexels|unsplash',licence,re.I):
        if re.search(r'\bNC\b|\bND\b',licence,re.I):return 'RESTRICTED_REVIEW'
        return 'RECORDED_LICENCE_RECHECK_TERMS'
    if 'property archive' in c:return 'OWNER_ARCHIVE_RELEASE_RECORDED'
    return 'REVIEW_REQUIRED'
class FigureScan(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.stack=[];self.items=[];self.loose=[];self.image_count=0;self.illustration_count=0
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='figure':self.stack.append({'images':[],'text':[],'links':[],'caption':False})
        if tag=='img' and a.get('src'):
            self.image_count+=1
            if not photographic(a.get('src')):self.illustration_count+=1
            item={k:a[k] for k in ('src','alt','data-source','data-credit','data-license','data-license-url','data-alternate','id') if k in a}
            if self.stack:self.stack[-1]['images'].append(item)
            else:self.loose.append(item)
        if not self.stack:return
        f=self.stack[-1]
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
    # Macroarea source tables drive editorial galleries, stay covers and map-linked cards.
    # Enumerate runtime source records without inferring which candidate actually rendered.
    def add_runtime(ref,v,scope):
        add(ref,v.get('url') or v.get('path') or '',v.get('title') or v.get('caption') or v.get('subject') or '',str(v.get('author') or v.get('credit') or ''),v.get('sourceUrl') or v.get('source') or '',v.get('license') or '',v.get('licenseUrl') or '',v.get('modification') or v.get('displayDerivative') or '',{'placement_scope':scope,'declared_delivery_mode':v.get('mode') or v.get('display') or '', 'declared_sha256':v.get('sha256') or ''})
    for name in ADDITIONAL_MAPS:
        d=load_js_json(s,name)
        if not isinstance(d,dict):unparsed.append('index.html:'+name);continue
        for keys,v in records(d):
            add_runtime('index.html:'+name+':'+'.'.join(keys),v,'macroarea editorial source; visible placement not certified')
    # The canonical script extends the photos object with literal Object.assign records.
    runtime_photos=dict(load_js_json(s,'photos') or {})
    for i,m in enumerate(re.finditer(r'Object\.assign\(photos\s*,\s*',s)):
        try:d=json.JSONDecoder().raw_decode(s[m.end():])[0]
        except ValueError:unparsed.append('index.html:photos:Object.assign:'+str(i));continue
        if not isinstance(d,dict):unparsed.append('index.html:photos:Object.assign:'+str(i));continue
        runtime_photos.update(d)
        for keys,v in records(d):
            add_runtime('index.html:photos:Object.assign:'+str(i)+':'+'.'.join(keys),v,'runtime photo source; visible placement not certified')
    photos_by_url={v.get('url'):v for v in runtime_photos.values() if isinstance(v,dict) and v.get('url')}
    signature=load_js_json(s,'mgStayHomeV7') or []
    # Cover map includes eleven JSON entries and two historical shorthand entries.
    cover_start=re.search(r'\bconst mgLodgePhotoCandidates\s*=\s*\{',s)
    cover_end=s.find('\n};',cover_start.end()) if cover_start else -1
    if not cover_start or cover_end<0:unparsed.append('index.html:mgLodgePhotoCandidates')
    else:
        for i,line in enumerate(s[cover_start.end():cover_end].splitlines()):
            line=line.strip().rstrip(',')
            if not line:continue
            if line.startswith('"'):
                try:item=json.loads('{'+line+'}');name,v=next(iter(item.items()))
                except ValueError:unparsed.append('index.html:mgLodgePhotoCandidates:cover:'+str(i));continue
                add_runtime('index.html:mgLodgePhotoCandidates:cover:'+name,{**v,'url':v['image'],'title':name+' · '+v.get('subject',''),'license':'Third-party hosted reference; reuse rights not independently verified'},'signature cover source reference' if name in signature else 'source candidate only')
            else:
                # The two historical non-display entries are source-only, not licensed covers.
                name=re.match(r"'([^']+)'",line)
                image=re.search(r"image:'([^']+)'",line);subject=re.search(r"subject:'([^']+)'",line)
                src=re.search(r"source:'([^']+)'",line)
                if not(name and image and subject):unparsed.append('index.html:mgLodgePhotoCandidates:cover:'+str(i));continue
                provider=src.group(1) if src else ''
                if not provider:
                    lookup=re.search(r"'"+re.escape(name.group(1))+r"'\s*:\s*'([^']+)'",s[s.find('const mgLodgeGalleryOverrides='):cover_start.start()])
                    provider=lookup.group(1) if lookup else ''
                add_runtime('index.html:mgLodgePhotoCandidates:cover:'+name.group(1),{'url':image.group(1),'title':name.group(1)+' · '+subject.group(1),'source':provider,'license':'Reuse rights not verified'},'source candidate only; non-display cover')
    # Recognize the existing literal gallery additions (not arbitrary JS evaluation).
    # Resolve local references by exact URL against the effective runtime photos table.
    galleries=defaultdict(list)
    for i,m in enumerate(re.finditer(r'\(mgLodgePhotoCandidates\["([^"]+)"\]\|\|=\{\}\)\.gallery\s*=\s*([^;]+);',s)):
        name,expression=m.groups();start=expression.find('[[')
        try:rows=json.JSONDecoder().raw_decode(expression[start:])[0] if start>=0 else None
        except ValueError:rows=None
        if not isinstance(rows,list):unparsed.append('index.html:mgLodgePhotoCandidates:gallery:'+str(i));continue
        if expression.startswith('[['):galleries[name]=rows
        else:galleries[name].extend(rows)
    mushroom=load_js_json(s,'mgMushroomVerifiedGalleryV7') or []
    for m in re.finditer(r'mgMushroomVerifiedGalleryV7\.push\(\.\.\.',s):
        try:mushroom.extend(json.JSONDecoder().raw_decode(s[m.end():])[0])
        except ValueError:unparsed.append('index.html:mgMushroomVerifiedGalleryV7:push')
    def append_gallery(name,rows,kind):
        seen=set()
        for i,row in enumerate(rows):
            if not isinstance(row,list) or len(row)!=5:unparsed.append('index.html:gallery:'+name+':'+str(i));continue
            url,src,title,author,pos=row
            if url in seen:continue
            seen.add(url)
            known=photos_by_url.get(url)
            v={**known,'title':title} if known else {'url':url,'source':src,'title':title,'author':author,'license':'Third-party hosted reference; reuse rights not independently verified'}
            add_runtime('index.html:'+kind+':'+name+':'+str(pos)+':'+str(i),v,'existing signature gallery source; exact visible placement not certified' if name in signature else 'non-signature source candidate')
    for name,rows in sorted(galleries.items()):
        append_gallery(name,rows,'mgLodgePhotoCandidates:gallery')
    append_gallery('Mushroom Farm Eco-Lodge',mushroom,'mgMushroomVerifiedGalleryV7')
    # Existing route-scoped supplement is a runtime photography source, not a second registry.
    supplement_path='assets/brand/subpage-ui.js'
    supplement=load_js_json((ROOT/supplement_path).read_text(),'exactSupplement')
    if not isinstance(supplement,dict):unparsed.append(supplement_path+':exactSupplement')
    else:
        for keys,v in records(supplement):
            add(supplement_path+':exactSupplement:'+ '.'.join(keys),v.get('url') or '',v.get('title') or '',v.get('author') or '',v.get('source') or '',v.get('license') or '',v.get('licenseUrl') or '',v.get('displayDerivative') or '',{'original_asset':v.get('originalUrl') or '', 'declared_sha256':v.get('sha256') or '', 'placement_scope':'route-scoped supplemental gallery; dynamic browser verification required'})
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
    mirror_text=(ROOT/'design-v7.html').read_text()
    mirror_audit=[]
    for name in (*MAPS,'fmAreaV3LikomaPhotos'):
        left=load_js_json(s,name);right=load_js_json(mirror_text,name)
        missing=[] if not isinstance(left,dict) or not isinstance(right,dict) else sorted(set(left)^set(right))
        different=[] if not isinstance(left,dict) or not isinstance(right,dict) else sorted(k for k in set(left)&set(right) if left[k]!=right[k])
        canonical_only=sorted(set(left)-set(right)) if isinstance(left,dict) and isinstance(right,dict) else []
        mirror_only=sorted(set(right)-set(left)) if isinstance(left,dict) and isinstance(right,dict) else []
        mirror_audit.append({'map':name,'equal':left==right,'missing_on_one_side':missing,'different_values':different,'canonical_only':canonical_only,'mirror_only':mirror_only,'disposition':'MATCH' if left==right else 'CANONICAL_INDEX_AUTHORITATIVE; historical mirror not overwritten under HERO/UI LOCK'})
        # The old public mirror is a separate entrypoint. Record its discrepant source records once.
        if isinstance(right,dict):
            for key in sorted(set(mirror_only+different)):
                for keys,v in records(right[key]):
                    add_runtime('design-v7.html:'+name+':'+'.'.join((key,*keys)),v,'historical mirror discrepancy; not canonical index; visual source preserved')
    page_audit=[]
    for p in html_inputs():
        parser=FigureScan();parser.feed((ROOT/p).read_text())
        role='legacy_entrypoint' if p in LEGACY_ENTRYPOINTS else 'mirror_entrypoint' if p in MIRROR_ENTRYPOINTS else 'canonical_dynamic_entrypoint' if p in {'index.html','wildlife.html'} else 'static_page'
        page_audit.append({'page':p,'role':role,'literal_image_tags':parser.image_count,'excluded_nonphotographic_or_unresolved_literal':parser.illustration_count,'loose_image_tags':len(parser.loose),'dynamic_render_qa_required':role!='static_page'})
        if role in {'legacy_entrypoint','mirror_entrypoint'}:continue
        for i,f in enumerate(parser.items):
            credit=' '.join(x for x in f['text'] if x);links=f['links'];licence_url=next((x for x in links if 'creativecommons.org/' in x),'')
            licence=next(iter(re.findall(r'CC BY(?:-SA|-NC|-ND)*(?:\s+[0-9.]+)?(?:\s+(?:IGO|DE))?|CC0(?:\s+[0-9.]+)?|Public domain|Pexels License|Unsplash License',credit,re.I)),'')
            for j,im in enumerate(f['images']):
                src=im.get('src','')
                if not photographic(src):continue
                source=im.get('data-source') or next((x for x in links if x.startswith('http') and 'creativecommons.org/' not in x),'')
                add(p+':figure:'+str(i+1)+':image:'+str(j+1),src,im.get('alt',''),credit,source,licence,licence_url,'',{'all_caption_links':links,'alternate_asset':im.get('data-alternate',''),'figure_id':im.get('id','')})
        for j,im in enumerate(parser.loose):
            src=im.get('src','')
            if not photographic(src):continue
            add(p+':loose-image:'+str(j+1),src,im.get('alt',''),im.get('data-credit',''),im.get('data-source',''),im.get('data-license',''),im.get('data-license-url',''),'',{'placement_scope':'literal img outside figure; actual visible occurrence not certified'})
    # Explicit Likoma manifest includes both responsive renditions under one identity.
    likoma=json.loads((ROOT/LIKOMA_MANIFEST).read_text())['photos']
    if likoma!=load_js_json(s,'fmAreaV3LikomaPhotos'):raise ValueError('Likoma manifest and canonical inline table differ')
    for k,v in sorted(likoma.items()):
        add(LIKOMA_MANIFEST+':'+k,'assets/images/likoma-v3/'+v['file'],v['alt'],v['author'],v['source'],v['license'],v['licenseUrl'],v.get('modifications',''),{'mobile_variant':'assets/images/likoma-v3/'+v['small'],'declared_sha256':v.get('sha256',''),'mobile_sha256':v.get('mobile_sha256',''),'source_kind':'EXTERNAL_SOURCE_RECORDED','placement_scope':'one manifest identity; responsive variants not separate photos'})
    # Prior candidate archive remains the acquisition source, not a second editable registry.
    prior=json.loads((ROOT/'photo-pack/photo_manifest.json').read_text())
    for v in prior.get('assets',[]):
        rights=v.get('rights',{})
        out.append({'reference':'photo-pack/photo_manifest.json:'+v['asset_id'],'asset':v.get('candidate_image_url') or '', 'title':v.get('description',''),'credit':rights.get('author') or '', 'source':v.get('source_page') or rights.get('evidence_url') or '', 'licence':rights.get('license') or '', 'licence_url':rights.get('evidence_url') or '', 'rights_state':'ACQUISITION_CANDIDATE_RECHECK','recorded_candidate_status':v.get('status'),'evidence_scope':'Prior candidate record; no permission inferred'})
    for entity in prior.get('quality_first_research',{}).get('entities',[]):
        for c in entity.get('candidates',[]):
            u=c.get('image_url','')
            ref='photo-pack/photo_manifest.json:quality-first:'+entity['id']+':'+hashlib.sha256(u.encode()).hexdigest()[:16]
            out.append({'reference':ref,'asset':u,'title':c.get('caption') or entity['name'],'credit':c.get('author') or c.get('source_credit') or '', 'source':c.get('source_page') or '', 'licence':'','licence_url':'','rights_state':'ACQUISITION_CANDIDATE_RECHECK','recorded_candidate_status':c.get('editorial_selection'),'evidence_scope':'Public source reference only; no permission inferred'})
    # SOURCE_PROVENANCE_V3: resolve archive metadata by exact asset, not by subject similarity.
    archive=json.loads((ROOT/OWNER_MANIFEST).read_text())
    archive_by_asset={v['url']:v for v in archive['assets'].values()}
    archive_originals={v['key']:v for group in archive.get('originals',{}).values() for v in group}
    archive_key_by_asset={v['url']:k for k,v in archive['assets'].items()}
    for x in out:
        if x['rights_state']!='OWNER_ARCHIVE_RELEASE_RECORDED':continue
        a=archive_by_asset.get(x['asset'])
        if not a:continue
        k=archive_key_by_asset[x['asset']];o=archive_originals.get(k,{})
        if o.get('sha256')!=a.get('sha256_original'):raise ValueError('Archive original digest mismatch: '+k)
        x.update({'source':a.get('source') or x['source'],'source_kind':'PUBLISHER_ARCHIVE_DERIVATIVE','source_evidence':OWNER_MANIFEST+'#'+k,'release_evidence':OWNER_RELEASE,'archive_original_sha256':a.get('sha256_original',''),'declared_sha256':a.get('sha256_webp',''),'archive_original_reference':o.get('file',''),'credit':a.get('author') or x['credit'],'licence':a.get('license') or x['licence'],'licence_url':a.get('licenseUrl') or x['licence_url'],'evidence_scope':'Exact manifest asset and recorded archive release; original author and current bytes not independently certified'})
    groups=defaultdict(list)
    for x in out:
        k=asset_key(x['reference'],x['asset'])
        if k:groups[k].append(x)
    # Carry existing source metadata to literal occurrences only if all known sources agree.
    for k,g in groups.items():
        known=[x for x in g if x['source'] and x['credit'] and x['rights_state']!='ACQUISITION_CANDIDATE_RECHECK']
        tuples={(x['source'],x['credit'],x['licence'],x['licence_url']) for x in known}
        if len(tuples)!=1:continue
        v=known[0]
        for x in g:
            if ':loose-image:' not in x['reference'] or x['source'] or x['credit']:continue
            for field in ('source','credit','licence','licence_url'):x[field]=v[field]
            x['rights_state']=status(x['credit'],x['licence'],x['source']);x['metadata_from_reference']=v['reference'];x['evidence_scope']='Same exact asset reference; metadata copied, not a fresh clearance'
    repeated=[{'asset_key':k,'references':sorted(x['reference'] for x in g),'candidate_references':sum(x['rights_state']=='ACQUISITION_CANDIDATE_RECHECK' for x in g),'scope':'repeated reference, not confirmed duplicate editorial placement'} for k,g in sorted(groups.items()) if len(g)>1]
    out.sort(key=lambda x:x['reference'])
    counts={}
    for x in out:counts[x['rights_state']]=counts.get(x['rights_state'],0)+1
    return {'schema_version':1,'kind':'DERIVED_SOURCE_INVENTORY','policy':'photo-pack/RIGHTS_POLICY.md','canonical_inputs':[*html_inputs(),LIKOMA_MANIFEST,OWNER_MANIFEST,OWNER_RELEASE,'photo-pack/photo_manifest.json','assets/brand/subpage-ui.js'],'page_audit':page_audit,'mirror_map_audit':mirror_audit,'repeated_asset_groups':repeated,'scope_limits':['index.html is canonical; design-v7 is a historical mirror with explicitly recorded divergent references','All HTML entrypoints inspected for literal photo markup; canonical dynamic tables and explicit media manifests enumerated. Legacy and mirror pages are audited; only discrepant historical mirror source records are added, and dynamic gallery references remain separate from unique images. CSS backgrounds, dynamic runtime placement and raw repository history require separate QA','No external rights, authorship, current asset availability or provider permission independently confirmed by this inventory','Rights requests and personal contact data must never be written to this public repository'],'unparsed_maps':unparsed,'record_count':len(out),'counts_by_state':counts,'records':out}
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
