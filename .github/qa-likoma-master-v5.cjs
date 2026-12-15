const {chromium}=require('playwright');const {spawn}=require('node:child_process');const assert=require('node:assert/strict');
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'}); const expected=['reasons','hidden-gems','extraordinary','taste','people','stay','season','planning'];
(async()=>{let b;try{for(let i=0;i<30;i++){try{if((await fetch('http://127.0.0.1:8765/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}b=await chromium.launch({headless:true});let result=[];
for(const entry of ['index.html','design-v7.html'])for(const width of [390,1440]){
const page=await b.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
await page.goto('http://127.0.0.1:8765/'+entry+'#/place/likoma-island',{waitUntil:'domcontentloaded'});
const a=page.locator('article[data-area-id="likoma-island"]');await a.waitFor({timeout:15000});
assert.equal(await a.locator('.area-nav').count(),0);
const order=await a.locator('section[id^="area-"]').evaluateAll(x=>x.map(z=>z.id.slice(5)).filter(z=>['reasons','hidden-gems','extraordinary','taste','people','stay','season','planning'].includes(z)));assert.deepEqual(order,expected);
const ids=['reasons','hidden-gems','extraordinary','taste','people','season','planning'];const counts=[];
for(const id of ids){const section=a.locator('#area-'+id);counts.push(await section.locator('.area-tile').count())}assert.deepEqual(counts,[5,8,5,3,3,3,3]);
const imgs=[];
const photoNodes=a.locator(ids.map(id=>'#area-'+id+' .area-tile img').join(',')+',#area-gallery .area-gallery-item img');
for(const im of await photoNodes.all()){
 await im.scrollIntoViewIfNeeded();
 await im.evaluate(im=>{im.loading='eager'});
 const src=await im.getAttribute('src');
 await page.waitForFunction(src=>[...document.images].some(im=>im.getAttribute('src')===src&&im.complete&&im.naturalWidth>0),src,{timeout:15000});
 const w=await im.evaluate(async im=>{for(let i=0;i<30;i++){try{await im.decode();if(im.naturalWidth>0)return im.naturalWidth}catch(e){}await new Promise(r=>setTimeout(r,150))}throw new Error(JSON.stringify({src:im.getAttribute('src'),current:im.currentSrc,complete:im.complete,width:im.naturalWidth,outer:im.outerHTML}))});
 imgs.push([src,w]);
}
assert.ok(imgs.every(x=>x[1]>0),JSON.stringify(imgs.filter(x=>!x[1])));assert.equal(new Set(imgs.map(x=>x[0])).size,imgs.length);
assert.match(await a.locator('.area-hero img').first().getAttribute('src'),/likoma-hero-01-owner\.jpeg/);
assert.equal(await a.locator('img[src$="likoma-hero-02-owner.jpeg"]').count(),1);
assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
assert.equal(await a.locator('.area-original-link').count(),30);
assert.equal(await a.locator(ids.map(id=>'#area-'+id+' .area-tile img').join(',')).count(),14);
const uniqueVisible=await a.locator('figure.photo img:not(dialog img)').evaluateAll(arr=>arr.map(im=>im.getAttribute('src')).filter(Boolean));
assert.equal(new Set(uniqueVisible).size,uniqueVisible.length,'duplicate visible photo in Likoma');
for(const id of ['likoma-cichlid-alexandra-tyers.webp','likoma-aerodrome-gju.webp','likoma-ambulance-gju.webp']){
 const img=a.locator('img[src$="'+id+'"]');assert.equal(await img.count(),1);
 assert.ok(await img.locator('..').locator('figcaption a').count()>0,'source credit missing');
}

assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
const gallery=a.locator('#area-gallery .area-gallery-open').first();
await gallery.click();
const dialog=page.locator('dialog[open]');
await dialog.waitFor();
const lightbox=dialog.locator('img');
assert.ok(await lightbox.evaluate(async im=>{for(let i=0;i<50;i++){try{await im.decode();if(im.naturalWidth>0)return true}catch(e){}await new Promise(r=>setTimeout(r,150))}throw new Error(JSON.stringify({src:im.getAttribute('src'),current:im.currentSrc,width:im.naturalWidth}))}),'lightbox failed to decode');
await page.keyboard.press('Escape');
await dialog.waitFor({state:'hidden'});
assert.deepEqual(errors,[]);
result.push({entry,width,cards:counts.reduce((x,y)=>x+y,0),decoded:imgs.length,illustratedCards:await a.locator(ids.map(id=>'#area-'+id+' .area-tile img').join(',')).count(),sourceLinks:await a.locator('.area-original-link').count()});await page.close();}
console.log('LIKOMA_MASTER_QA '+JSON.stringify(result));}finally{if(b)await b.close();server.kill()}})().catch(e=>{console.error(e);process.exit(1)});
