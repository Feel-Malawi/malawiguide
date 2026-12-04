#!/usr/bin/env python3
"""Local-only media compiler. Requires Pillow. No network or paid services.
Preview mode uses user references only. Production mode requires a documented original,
rights, identity and location verification and never enlarges source pixels.
"""
import argparse, json, hashlib, sys
from pathlib import Path
from PIL import Image, ImageOps

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def compile_media(manifest, sources, output, preview=False):
    output.mkdir(parents=True,exist_ok=True)
    results=[]; seen=set(); slots=set()
    for a in manifest['assets']:
        uid=a['asset_id']
        if preview:
            path=sources/a['reference_filename']
            if not path.is_file() or digest(path)!=a['reference_sha256']:
                results.append({'id':uid,'status':'BLOCKED_REFERENCE_MISSING_OR_CHANGED'}); continue
        else:
            r=a['rights']; orig=a.get('original_file_local'); native=a.get('native_dimensions')
            if not (r.get('commercial_and_web_reuse_verified') and r.get('evidence_url') and r.get('license') and r.get('author') and a.get('identity_verified') is True and a.get('location_verified') is True and a.get('authenticity_verified') is True and orig and native and a.get('original_sha256') and a.get('placement_confirmed')):
                results.append({'id':uid,'status':'BLOCKED_APPROVAL_OR_ORIGINAL'}); continue
            path=sources/orig
            if not path.is_file() or digest(path)!=a['original_sha256']:
                results.append({'id':uid,'status':'BLOCKED_ORIGINAL_MISSING_OR_CHANGED'}); continue
            if a['placement_confirmed'] in slots:
                results.append({'id':uid,'status':'BLOCKED_DUPLICATE_PLACEMENT'}); continue
        sha=digest(path)
        if sha in seen:
            results.append({'id':uid,'status':'BLOCKED_DUPLICATE_CONTENT'}); continue
        im=ImageOps.exif_transpose(Image.open(path)).convert('RGB'); w,h=im.size
        if not preview and (list(im.size)!=native or max(im.size)<manifest['rules']['minimum_native_long_edge']):
            results.append({'id':uid,'status':'BLOCKED_NATIVE_SIZE'}); continue
        seen.add(sha)
        if not preview: slots.add(a['placement_confirmed'])
        dest=output/uid;dest.mkdir(exist_ok=True)
        sizes=sorted({min(max(w,h),n) for n in ([480,960] if preview else [480,768,1280,1920,2400])})
        variants=[]
        for size in sizes:
            v=im.copy();v.thumbnail((size,size),Image.Resampling.LANCZOS); fp=dest/f'{size}.webp';v.save(fp,'WEBP',quality=84,method=4)
            assert v.width<=w and v.height<=h
            variants.append({'path':str(fp.relative_to(output)),'width':v.width,'height':v.height,'bytes':fp.stat().st_size})
        results.append({'id':uid,'status':'LOCAL_REFERENCE_ONLY' if preview else 'APPROVED_LOCAL_VARIANTS','native':[w,h],'variants':variants})
    report={'mode':'reference_preview_not_public' if preview else 'production_approval_gate','assets':results,'count':len(results)}
    (output/'compile_report.json').write_text(json.dumps(report,indent=2))
    return report

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('manifest',type=Path);p.add_argument('sources',type=Path);p.add_argument('output',type=Path);p.add_argument('--preview',action='store_true');a=p.parse_args()
    report=compile_media(json.loads(a.manifest.read_text()),a.sources,a.output,a.preview)
    from collections import Counter
    print(dict(Counter(x['status'] for x in report['assets'])))
