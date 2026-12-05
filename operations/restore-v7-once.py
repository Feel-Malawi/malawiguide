"""One-shot CPU photo restoration. Architecture and pretrained weights:
Xintao Wang et al., Real-ESRGAN, BSD-3-Clause, https://github.com/xinntao/Real-ESRGAN.
Restoration infers detail; candidate images require visual approval before public use.
"""
import io, json, hashlib, urllib.request, os, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps, ImageDraw, ImageFont
import torch
from torch import nn
from torch.nn import functional as F
torch.set_num_threads(min(4,os.cpu_count() or 2))
torch.set_num_interop_threads(1)
class Network(nn.Module):
    def __init__(self):
        super().__init__()
        self.body=nn.ModuleList([nn.Conv2d(3,64,3,1,1),nn.PReLU(64)])
        for _ in range(32):
            self.body.extend([nn.Conv2d(64,64,3,1,1),nn.PReLU(64)])
        self.body.append(nn.Conv2d(64,48,3,1,1))
        self.upsampler=nn.PixelShuffle(4)
    def forward(self,x):
        z=x
        for layer in self.body: z=layer(z)
        return self.upsampler(z)+F.interpolate(x,scale_factor=4,mode="nearest")
root=Path("assets/images/restore-v7")
root.mkdir(parents=True,exist_ok=True)
model_url="https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth"
request=urllib.request.Request(model_url,headers={"User-Agent":"MalawiGuidePhotoRestoration/1.0"})
with urllib.request.urlopen(request,timeout=60) as response:
    raw=response.read(12*1024*1024+1)
assert len(raw)<12*1024*1024
checkpoint=torch.load(io.BytesIO(raw),map_location="cpu",weights_only=True)
net=Network()
net.load_state_dict(checkpoint.get("params_ema",checkpoint.get("params",checkpoint)),strict=True)
net.eval().to(memory_format=torch.channels_last)
@torch.inference_mode()
def restore(im):
    x=torch.from_numpy(np.array(im).copy()).permute(2,0,1).unsqueeze(0).float()/255
    h,w=im.height,im.width
    out=np.empty((h*4,w*4,3),dtype=np.uint8)
    tile,pad=256,36
    for y in range(0,h,tile):
        for a in range(0,w,tile):
            y1,b=min(y+tile,h),min(a+tile,w)
            t,l=max(0,y-pad),max(0,a-pad)
            bt,r=min(h,y1+pad),min(w,b+pad)
            z=net(x[:,:,t:bt,l:r].contiguous(memory_format=torch.channels_last))
            z=z[0,:,4*(y-t):4*(y1-t),4*(a-l):4*(b-l)]
            out[4*y:4*y1,4*a:4*b,:]=(z.clamp(0,1).permute(1,2,0).mul(255).round().byte().numpy())
    return Image.fromarray(out)
def scale(im,n):
    w,h=im.size
    return im.resize((max(1,round(w*n/max(w,h))),max(1,round(h*n/max(w,h)))),Image.Resampling.LANCZOS)
def write(im,p):
    im.save(p,"WEBP",quality=90,method=5)
    with Image.open(p) as check: assert check.size==im.size
    return {"path":str(p),"width":im.width,"height":im.height,"bytes":p.stat().st_size,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()}
entries=[("world-of-blue","assets/images/destinations/world-of-blue-8679.jpeg"),("liwonde","assets/images/destinations/liwonde-hero-8709.jpeg"),("mulanje","assets/images/destinations/mount-mulanje-hero-8699.jpeg")]
records=[]
for name,source in entries:
    print("Restoring",name,flush=True)
    t=time.monotonic()
    im=ImageOps.exif_transpose(Image.open(source)).convert("RGB")
    enhanced=scale(restore(im),3840)
    original=scale(im,3840)
    previous=Image.open("assets/images/upscale-v7/"+name+"-4k.webp").convert("RGB")
    p=root/(name+"-4k.webp")
    d=write(enhanced,p)
    # Identical on-screen 3:5 crop and output dimensions in all three columns.
    canvas=Image.new("RGB",(1080,640),"white")
    draw=ImageDraw.Draw(canvas)
    for i,(label,panel) in enumerate([("ORIGINAL",original),("FIRST UPSCALE",previous),("REAL-ESRGAN CANDIDATE",enhanced)]):
        draw.text((i*360+8,8),label,fill="black")
        canvas.paste(ImageOps.fit(panel,(360,600),Image.Resampling.LANCZOS),(i*360,40))
    compare=root/(name+"-comparison.jpg")
    canvas.save(compare,quality=92,optimize=True)
    records.append({"name":name,"source":source,"source_sha256":hashlib.sha256(Path(source).read_bytes()).hexdigest(),"original_size":list(im.size),"candidate":d,"comparison":str(compare),"seconds":round(time.monotonic()-t,1)})
    print(json.dumps(records[-1]),flush=True)
result={"model_url":model_url,"model_sha256":hashlib.sha256(raw).hexdigest(),"model":"Real-ESRGAN general x4v3","state":"CANDIDATES_ONLY_VISUAL_REVIEW_REQUIRED","source_commit":"26f2a1d70df8ec28f629677c1681b47b3e8dbb69","native_high_res_culture_preserved":True,"records":records}
Path("operations/v7-restore-review.json").write_text(json.dumps(result,indent=2)+"\n")
