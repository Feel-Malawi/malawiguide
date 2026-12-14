const {chromium}=require('playwright');const {spawn}=require('node:child_process');const assert=require('node:assert/strict');
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'}); const expected=['reasons','hidden-gems','extraordinary','taste','people','stay','season','planning'];
(async()=>{let b;try{for(let i=0;i<30;i++){try{if((await fetch('http://127.0.0.1:8765/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}b=await chromium.launch({headless:true});let result=[];
for(const entry of ['index.html','design-v7.html'])for(const width of [390,1440]){
const page=await b.newPage({viewport:{width,height:900}});await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
await page.goto('http://127.0.0.1:8765/'+entry+'#/place/likoma-island',{waitUntil:'domcontentloaded'});
const a=page.locator('article[data-area-id="likoma-island"]');await a.waitFor({timeout:15000});
assert.equal(await a.locator('.area-nav').count(),0);
const order=await a.locator('section[id^="area-"]').evaluateAll(x=>x.map(z=>z.id.slice(5)).filter(z=>['reasons','hidden-gems','extraordinary','taste','people','stay','season','planning'].includes(z)));assert.deepEqual(order,expected);
const ids=['reasons','hidden-gems','extraordinary','taste','people','season','planning'];const counts=[];
for(const id of ids){const section=a.locator('#area-'+id);counts.push(await section.locator('.area-tile').count())}assert.deepEqual(counts,[5,8,5,3,3,3,3]);
const imgs=await a.locator(ids.map(id=>'#area-'+id+' .area-tile img').join(',')+',#area-gallery img').evaluateAll(async arr=>Promise.all(arr.map(async im=>{im.loading='eager';try{await im.decode();return [im.getAttribute('src'),im.naturalWidth]}catch{return [im.getAttribute('src'),0]}})));
assert.ok(imgs.every(x=>x[1]>0),JSON.stringify(imgs.filter(x=>!x[1])));assert.equal(new Set(imgs.map(x=>x[0])).size,imgs.length);
assert.match(await a.locator('.area-hero img').first().getAttribute('src'),/likoma-island-boats/);
assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
result.push({entry,width,cards:counts.reduce((x,y)=>x+y,0),decoded:imgs.length,illustratedCards:await a.locator(ids.map(id=>'#area-'+id+' .area-tile img').join(',')).count(),sourceLinks:await a.locator('.area-original-link').count()});await page.close();}
console.log('LIKOMA_MASTER_QA '+JSON.stringify(result));}finally{if(b)await b.close();server.kill()}})().catch(e=>{console.error(e);process.exit(1)});
