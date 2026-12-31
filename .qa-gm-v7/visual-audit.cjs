const {chromium,webkit,devices}=require('playwright');
const fs=require('fs'),crypto=require('crypto'),assert=require('assert');
const rows=JSON.parse(fs.readFileSync('.qa-gm-v7/retest-inventory.json','utf8')),origin='https://feelmalawi.com/',engine=process.env.QA_ENGINE||'chromium',mobile=engine==='webkit',output='visual-qa';fs.mkdirSync(output,{recursive:true});
const expected={"index.html":"7b432a13e6306e1d4c60b46febac7b8b6da7cd81","assets/brand/subpage-ui.js":"68a91f0a229500c23699978bd2ca083094b41ded","assets/brand/subpage-ui.css":"70a9b269eeb102d0605cb0ad1f9be1303b10f67e"};
const git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await (mobile?webkit:chromium).launch({headless:true}),context=await browser.newContext(mobile?{...devices['iPhone 13 Pro']}:{viewport:{width:1440,height:960},deviceScaleFactor:1});
 let verified=false,hashes={};
 for(let attempt=0;attempt<36;attempt++){let ok=true;for(const [path,h] of Object.entries(expected)){try{let r=await context.request.get(origin+path+'?venue-readback='+Date.now(),{timeout:30000});let b=await r.body();hashes[path]=git(b);if(path==='index.html'){let html=b.toString();ok&&=r.ok()&&html.includes('subpage-ui.js?v=20261231-68a91f0')&&html.includes('subpage-ui.css?v=20261231-70a9b26');}else ok&&=r.ok()&&hashes[path]===h;}catch{ok=false;}}if(ok){verified=true;break;}await wait(10000);}
 assert(verified,'Actual live assets not deployed: '+JSON.stringify(hashes));
 let results=[],next=0;
 const runstamp=Date.now();
 async function worker(){
 for(;;){let ix=next++;if(ix>=rows.length)return;let row=rows[ix],p=await context.newPage(),out={...row,engine};let errors=[];p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
 try{
 const r=await p.goto(origin+'?venue-readback='+runstamp+row.route,{waitUntil:'domcontentloaded',timeout:45000});
 if(!row.protected){
 await p.locator('[data-fm-venue-lead]').waitFor({timeout:15000});
 if(row.file)await p.locator('[data-fm-venue-lead] [data-fm-venue-documentary] img').evaluate(async img=>{await img.decode()},{timeout:15000});
 }else if(row.existingHero){await p.locator('.mg7-article-photo img[src]').first().evaluate(async img=>{await img.decode()},{timeout:15000});}else if(row.previousFile){await p.locator('[data-fm-destination-lead] img').evaluate(async img=>{await img.decode()},{timeout:15000});}
 else{const im=p.locator('.area-hero img,.mg7-hero img').first();if(await im.count())await im.evaluate(async img=>{await img.decode().catch(()=>{})});}
 await wait(180);
 out.metrics=await p.evaluate(({file,mode,title,previousFile})=>{
  const root=document.querySelector('#app'),h=root.querySelector('h1'),lead=root.querySelector('[data-fm-venue-lead]'),img=lead?.querySelector('[data-fm-venue-documentary] img'),caption=lead?.querySelector('[data-fm-venue-documentary] figcaption'),src=lead?.querySelector('[data-fm-venue-source]'),placeholder=root.querySelector('.mg7-article-photo'),prior=root.querySelector('[data-fm-destination-lead] img');
  const box=el=>{const r=el?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}:null},hbox=box(h),ibox=box(img),sbox=box(src),creditbox=box(caption),links=[...lead?.querySelectorAll('[data-fm-venue-source]')||[]].map(a=>({href:a.href,label:a.textContent.trim()})),captionLinks=[...caption?.querySelectorAll('a[href]')||[]].map(a=>a.href),count=file?[...root.querySelectorAll('img[src]')].filter(i=>new URL(i.src,document.baseURI).pathname.endsWith('/'+file)).length:null;
  const colors=[h,...h?.querySelectorAll('em,i,span')||[]].filter(Boolean).map(e=>{const c=getComputedStyle(e),b=box(e);return {text:e.textContent.trim(),color:c.color,fill:c.webkitTextFillColor,width:b?.w,display:c.display,visibility:c.visibility}}),hero=placeholder?.querySelector('img[src]');
  return {colors,hero:hero?.src,heroWidth:hero?.naturalWidth||0,heroAlt:hero?.alt,heroSource:root.querySelector('a[href*="Mvuu_Camp_Reception"]')?.href,heading:h?.textContent.trim(),title:document.title,robots:document.querySelector('meta[name=robots]')?.content||'',mode:lead?.dataset.fmVenueLead||null,visual:lead?.dataset.fmVenueVisual||null,image:img?.src||null,naturalWidth:img?.naturalWidth||0,photoRect:ibox,creditRect:creditbox,headRect:hbox,sourceRect:sbox,sourceLinks:links,creditLinks:captionLinks,creditText:caption?.textContent.trim(),documentaryLabel:lead?.querySelector('.fm-venue-documentary-note')?.textContent.trim(),count,photos:root.querySelectorAll('img[src]').length,placeholderHidden:placeholder?getComputedStyle(placeholder).display==='none':null,overflow:document.documentElement.scrollWidth>innerWidth+3,firstViewport:!!ibox&&ibox.y<innerHeight&&ibox.bottom>0,sourceFirstViewport:!!sbox&&sbox.y<innerHeight&&sbox.bottom>0,headVisible:!!hbox&&hbox.y<innerHeight&&hbox.bottom>0,previousImage:prior?.src,previousWidth:prior?.naturalWidth||0};
 },row);
 let m=out.metrics;out.pass=(r?.status()===200||r===null)&&m.robots.includes('noindex')&&!m.overflow;
 if(row.protected)out.pass&&=m.mode===null&&(!row.previousFile||(m.previousImage?.endsWith('/'+row.previousFile)&&m.previousWidth>0))&&(!row.existingHero||(m.hero?.includes(row.existingHero)&&m.heroWidth>0&&m.heading.toLowerCase().includes(row.title.toLowerCase())));
 else out.pass&&=m.mode===row.mode&&m.heading.toLowerCase().includes(row.title.toLowerCase())&&m.headVisible&&m.colors.every(c=>c.color==='rgb(23, 62, 50)'&&c.fill==='rgb(23, 62, 50)'&&c.width>0&&c.visibility==='visible')&&m.placeholderHidden&&m.sourceLinks.length>=1&&m.sourceLinks.every(x=>x.href.startsWith('https:')&&x.label);
 if(row.file)out.pass&&=m.visual==='photo'&&m.naturalWidth>0&&m.count===1&&m.creditLinks.length>=2&&!!m.documentaryLabel&&(!mobile||m.photoRect.y<m.sourceRect.y);
 else if(!row.protected)out.pass&&=m.visual==='source'&&!m.image;
 await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:68,timeout:20000});out.captured=true;
 if(!row.protected){try{await p.locator('[data-fm-venue-source]').first().click({trial:true,timeout:6500});out.sourceTrial=true;}catch(e){out.sourceTrial=false;out.pass=false;out.sourceTrialError=String(e).slice(0,280);}}
 if(row.file){out.creditTrial=true;for(const a of await p.locator('[data-fm-venue-documentary] figcaption a').all()){try{await a.click({trial:true,timeout:6500});}catch(e){out.creditTrial=false;out.pass=false;out.creditTrialError=String(e).slice(0,280);}}
 try{await p.locator('[data-fm-venue-documentary] .fm-gm-open').click({timeout:6500});let dlg=p.locator('dialog.fm-gm-dialog[open]');await dlg.waitFor({timeout:4000});const dialogImg=dlg.locator('[data-gm-image]');await dialogImg.evaluate(async im=>{await im.decode()});out.lightbox=await dialogImg.evaluate((im,file)=>!!im.naturalWidth&&im.src.endsWith('/'+file),row.file);await dlg.locator('[data-gm-close]').click({timeout:5000});out.lightbox&&=!(await dlg.count());}catch(e){out.lightbox=false;out.lightboxError=String(e).slice(0,280);}
 out.pass&&=out.lightbox;
 }
 }catch(e){out.pass=false;out.error=String(e).slice(0,450);try{await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:68,timeout:5000});out.captured=true;}catch{}}
 finally{out.errors=errors;await p.close();results.push(out);console.log('VENUE_ROUTE '+JSON.stringify(out));}
 }}
 await Promise.all(Array.from({length:4},()=>worker()));
 results.sort((a,b)=>a.i-b.i);fs.writeFileSync(output+'/results.json',JSON.stringify(results,null,2));
 const checked=results.filter(x=>!x.protected),images=checked.filter(x=>x.file);
 console.log('VENUE_READBACK '+JSON.stringify({engine,hashes,count:results.length,pass:results.filter(x=>x.pass).length,venuePass:checked.filter(x=>x.pass).length,sourceFirst:checked.filter(x=>x.metrics?.sourceFirstViewport).length,photoFirst:images.filter(x=>x.metrics?.firstViewport).length,photoPass:images.filter(x=>x.pass).length,sourceTrial:checked.filter(x=>x.sourceTrial).length,creditTrial:images.filter(x=>x.creditTrial).length,lightboxPass:images.filter(x=>x.lightbox).length,fail:results.filter(x=>!x.pass).map(x=>({route:x.route,metrics:x.metrics,error:x.error,sourceTrialError:x.sourceTrialError,creditTrialError:x.creditTrialError,lightboxError:x.lightboxError}))}));await browser.close();if(results.length!==rows.length||results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
