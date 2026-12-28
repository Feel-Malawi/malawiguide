from PIL import Image,ImageDraw,ImageFont
import json, pathlib
p=pathlib.Path('visual-qa');rows=json.loads((p/'results.json').read_text());mobile=rows[0]['engine']=='webkit';cols=5 if mobile else 4;w,h=(216,470) if mobile else (328,250);per=cols*4
for suffix in ('','-gallery','-content'):
 selected=[r for r in rows if (p/(f"{r['i']:03d}"+suffix+'.jpg')).exists()]
 for offset in range(0,len(selected),per):
  batch=selected[offset:offset+per];sheet=Image.new('RGB',(cols*w,((len(batch)+cols-1)//cols)*(h+28)), '#f2f0ec');draw=ImageDraw.Draw(sheet)
  for n,r in enumerate(batch):
   x=(n%cols)*w;y=(n//cols)*(h+28);im=Image.open(p/(f"{r['i']:03d}"+suffix+'.jpg'));im.thumbnail((w-8,h));sheet.paste(im,(x+(w-im.width)//2,y));draw.text((x+4,y+h+3),f"{r['i']:03d} {r['title'][:36]}",fill='black')
  sheet.save(p/(f"sheet{suffix}-{offset//per:02d}.jpg"),quality=82)
