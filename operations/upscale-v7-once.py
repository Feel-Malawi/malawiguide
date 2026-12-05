import io, json, hashlib, urllib.request, re, tempfile, pathlib, os
from PIL import Image, ImageOps, ImageFilter
import cv2
import numpy as np
from pathlib import Path
entries=json.loads("[[\"world-of-blue\",\"assets/images/destinations/world-of-blue-8679.jpeg\",true],[\"liwonde\",\"assets/images/destinations/liwonde-hero-8709.jpeg\",true],[\"mulanje\",\"assets/images/destinations/mount-mulanje-hero-8699.jpeg\",true],[\"gule-wamkulu\",\"https://upload.wikimedia.org/wikipedia/commons/6/64/Gule_Wamkulu_2.jpg\",true],[\"likoma\",\"assets/images/destinations/likoma-island-hero-8687.jpeg\",false],[\"mangochi\",\"assets/images/destinations/mangochi-hero-8028.jpeg\",false],[\"thyolo\",\"assets/images/destinations/thyolo-tea-hero-8716.jpeg\",false],[\"nyika\",\"https://upload.wikimedia.org/wikipedia/commons/2/23/Altopiano_nyika-malawi.jpg\",false],[\"shoreline\",\"assets/images/conforzi/panoramic/conforzi-40254bc0c0327d23.webp\",false],[\"cichlids\",\"assets/images/destinations/lake-malawi-cichlids-hero-8696.jpeg\",false],[\"safari\",\"assets/images/destinations/safari-hero-8708.jpeg\",false],[\"lake-view\",\"assets/images/conforzi/panoramic/conforzi-d2756746d05d2543.webp\",false],[\"lake-waves\",\"assets/images/conforzi/panoramic/conforzi-8d66caf5112c44a7.webp\",false],[\"lake-house\",\"assets/images/conforzi/lake-house/conforzi-84b044511cd4bd3d.webp\",false],[\"likoma-island-context\",\"https://upload.wikimedia.org/wikipedia/commons/d/d9/Likoma_Island_Malawi.jpg\",false],[\"majete-context\",\"https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Elephant_at_Majete_wildlife_reserve.jpg/1280px-Elephant_at_Majete_wildlife_reserve.jpg\",false],[\"tea-context\",\"https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Trees_on_a_Mulanje_tea_estate_%2815508762610%29.jpg/1280px-Trees_on_a_Mulanje_tea_estate_%2815508762610%29.jpg\",false],[\"otter-point-context\",\"https://upload.wikimedia.org/wikipedia/commons/8/80/Otter_Point%2C_Cape_Maclear_%28Malawi%29.jpg\",false]]")
root=Path("assets/images/upscale-v7")
root.mkdir(parents=True,exist_ok=True)
manifest=Path("operations/v7-upscale-20261205.json")
cv2.setNumThreads(2)
Image.MAX_IMAGE_PIXELS=80000000
def get(url):
    req=urllib.request.Request(url,headers={"User-Agent":"MalawiGuideMedia/1.0 (public travel guide photo optimization; https://github.com/mconforzi/malawiguide)"})
    with urllib.request.urlopen(req,timeout=25) as f:
        data=f.read(40*1024*1024+1)
    if len(data)>40*1024*1024: raise ValueError("Source exceeds 40 MB")
    return data
model_url="https://raw.githubusercontent.com/Saafke/FSRCNN_Tensorflow/master/models/FSRCNN_x4.pb"
model_sha="64b4911c7ae590af775327722aa06347961225d4"
model=get(model_url)
assert hashlib.sha1(("blob "+str(len(model))+"\0").encode()+model).hexdigest()==model_sha,"Unexpected model weights"
with tempfile.NamedTemporaryFile(suffix=".pb") as f:
    f.write(model); f.flush()
    sr=cv2.dnn_superres.DnnSuperResImpl_create()
    sr.readModel(f.name); sr.setModel("fsrcnn",4)
def source_bytes(src):
    if not src.startswith("https://"): return Path(src).read_bytes(),src
    if not src.startswith("https://upload.wikimedia.org/wikipedia/commons/"): raise ValueError("Unapproved source host")
    if "/thumb/" in src:
        original=src.replace("/thumb/","/").rsplit("/",1)[0]
        try: return get(original),original
        except Exception as e: print("Original unavailable, using existing licensed thumbnail:",e,flush=True)
    return get(src),src
def scaled(im,long):
    w,h=im.size
    return im.resize((max(1,round(w*long/max(w,h))),max(1,round(h*long/max(w,h)))),Image.Resampling.LANCZOS)
def save(im,p,quality):
    im.save(p,"WEBP",quality=quality,method=5)
    with Image.open(p) as check:
        check.load()
        assert check.size==im.size
    return {"path":str(p),"width":im.width,"height":im.height,"bytes":p.stat().st_size,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()}
records=[]
for name,src,macro in entries:
    r={"name":name,"source":src,"macro":macro,"status":"failed"}
    try:
        raw,actual=source_bytes(src)
        with Image.open(io.BytesIO(raw)) as im:
            im=ImageOps.exif_transpose(im).convert("RGB")
            w,h=im.size
            r.update({"retrieved_source":actual,"original_width":w,"original_height":h,"original_sha256":hashlib.sha256(raw).hexdigest()})
            if min(w,h)<64: raise ValueError("Original dimensions insufficient")
            if max(w,h)<1300:
                out=sr.upsample(cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR))
                im=Image.fromarray(cv2.cvtColor(out,cv2.COLOR_BGR2RGB))
                method="FSRCNN x4 plus Lanczos to target"
            elif max(w,h)<3840:
                method="Lanczos with gentle sharpening"
            else:
                method="Original high-resolution source downsampled"
            large=scaled(im,3840)
            if max(w,h)<3840:
                large=large.filter(ImageFilter.UnsharpMask(radius=1.1,percent=40,threshold=3))
            mobile=scaled(large,1600)
            assert abs(large.width/large.height-w/h)<0.02
            desktop=save(large,root/(name+"-4k.webp"),88)
            small=save(mobile,root/(name+"-1600.webp"),86)
            r.update({"status":"ok","method":method,"desktop":desktop,"mobile":small})
    except Exception as e:
        r["error"]=str(e)[:400]
    records.append(r)
    print(json.dumps(r),flush=True)
result={"source_commit":"c843d14b3e0866b95c03ec1635109ad9d491bc37","scope":"V7 homepage photographs, 23 placements, 18 distinct sources; one external-gallery fallback excluded","method":"Authentic source preservation; non-generative FSRCNN detail approximation for smaller sources; Lanczos; WebP responsive derivatives","model_url":model_url,"model_git_blob_sha":model_sha,"originals_unchanged":True,"records":records,"completed":sum(r["status"]=="ok" for r in records),"macro_completed":sum(r["macro"] and r["status"]=="ok" for r in records)}
manifest.write_text(json.dumps(result,indent=2,ensure_ascii=False)+"\n")
print("MEDIA_RESULT",json.dumps({"completed":result["completed"],"macro_completed":result["macro_completed"]}),flush=True)
assert result["macro_completed"]==4,"Required macro photos not all processed; fail closed"
