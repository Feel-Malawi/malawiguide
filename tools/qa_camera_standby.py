"""Offline, conservative EZ Streamer standby recognizer. Not wired to live feeds.
Only use a current, authorised camera image. UNKNOWN is never proof of standby.
"""
from pathlib import Path
from PIL import Image, ImageEnhance
import cv2
import numpy as np
import io, json, argparse

W,H=320,180

def normalise(image):
    rgb=np.asarray(image.convert('RGB'))
    # Accept only approximately 16:9 video frames, never arbitrary page screenshots.
    if not 1.65 <= rgb.shape[1]/rgb.shape[0] <= 1.9:
        return None
    return cv2.resize(rgb,(W,H),interpolation=cv2.INTER_AREA)

def detect(image, template):
    frame=normalise(image)
    if frame is None: return {'result':'UNKNOWN','reason':'not a 16:9 frame'}
    grey=cv2.cvtColor(frame,cv2.COLOR_RGB2GRAY)
    # Dark surround is a separate necessary signal. It is not sufficient by itself.
    surround=np.concatenate([grey[:25,:].ravel(),grey[-25:,:].ravel(),grey[:,:35].ravel(),grey[:,-35:].ravel()])
    dark=float(np.mean(surround<40))
    best=(-1,None)
    for scale in (.94,.97,1.,1.03,1.06):
        t=cv2.resize(template,None,fx=scale,fy=scale,interpolation=cv2.INTER_LINEAR)
        # Search only around the centre to avoid matching unrelated logo/text elsewhere.
        tw,th=t.shape[1],t.shape[0]; cx,cy=W//2,H//2
        x0,y0=max(0,cx-tw//2-8),max(0,cy-th//2-8)
        x1,y1=min(W,cx+(tw+1)//2+8),min(H,cy+(th+1)//2+8)
        roi=grey[y0:y1,x0:x1]
        if roi.shape[0]<th or roi.shape[1]<tw: continue
        score=cv2.matchTemplate(roi,t,cv2.TM_CCOEFF_NORMED)
        _,v,_,loc=cv2.minMaxLoc(score)
        if v>best[0]: best=(float(v),(x0+loc[0],y0+loc[1],tw,th))
    matched=best[0]>=.88 and dark>=.92
    return {'result':'STANDBY_MATCH' if matched else 'UNKNOWN','template_correlation':round(best[0],4),'dark_surround':round(dark,4),'bounds':best[1]}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Offline QA with the owner-supplied 707x1536 screenshot; no network access.')
    parser.add_argument('screenshot',type=Path)
    args=parser.parse_args()
    screenshot=Image.open(args.screenshot)
    if screenshot.size != (707,1536): raise ValueError('Expected the original owner screenshot (707x1536)')
    f1=screenshot.crop((0,413,707,810)); f2=screenshot.crop((0,902,707,1300))
    # Reference is the user's supplied first standby view. No external video capture.
    g=cv2.cvtColor(normalise(f1),cv2.COLOR_RGB2GRAY)
    template=g[39:141,70:250].copy()
    rng=np.random.default_rng(42)
    positives={'first reference':f1,'second camera screenshot':f2}
    for factor in [.68,1.15]: positives[f'brightness {factor}']=ImageEnhance.Brightness(f2).enhance(factor)
    for size in [(480,270),(1280,720)]: positives[f'resize {size}']=f2.resize(size)
    b=io.BytesIO();f2.save(b,'JPEG',quality=30);b.seek(0);positives['jpeg compression']=Image.open(b).copy()
    shifted=Image.new('RGB',f2.size);shifted.paste(f2,(6,-4));positives['shifted']=shifted
    negatives={'black':Image.new('RGB',(707,398)), 'grey':Image.new('RGB',(707,398),'#b5b5b5'), 'night noise':Image.fromarray(rng.integers(0,65,(398,707,3),dtype=np.uint8)), 'random daylight':Image.fromarray(rng.integers(0,256,(398,707,3),dtype=np.uint8))}
    blank=Image.new('RGB',(707,398));blank.paste(Image.new('RGB',(398,225),'#b5b5b5'),(155,87));negatives['blank grey card']=blank
    # Visible fragment of the third working camera, deliberately not considered a full test frame.
    negatives['partial real camera view']=screenshot.crop((0,1393,707,1453))
    records=[]
    for expected,items in [('STANDBY_MATCH',positives),('UNKNOWN',negatives)]:
        for name,im in items.items():
            r=detect(im,template);records.append({'case':name,'expected':expected,**r}); assert r['result']==expected,(name,r)
    print(json.dumps(records,indent=2));print(f'PASS {len(records)}/{len(records)} limited offline cases; no live feed validated.')
