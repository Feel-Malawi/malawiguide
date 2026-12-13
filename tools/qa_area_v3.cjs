const {chromium,webkit}=require(process.env.RUNNER_TEMP+'/malawi-qa/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const origin='http://127.0.0.1:8765';
(async()=>{
let results=[];
for(const [engine,browserType] of [['chromium',chromium],['webkit',webkit]]){
const browser=await browserType.launch({headless:true});
for(const entry of ['index.html','design-v7.html'])for(const [width,height] of [[1440,900],[390,844]]){
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width===390,hasTouch:width===390});
let phase='initial';const errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
const id=engine+'-'+entry.split('.')[0]+'-'+width;
try{
await page.goto(origin+'/'+entry+'#/place/likoma-island',{waitUntil:'domcontentloaded'});
const area=page.locator('.area-v3');await area.waitFor();
assert.equal(await area.locator('.area-nav [data-area-scroll]').count(),6);
assert.equal(await area.locator('#area-contact .area-v3-useful > a').count(),4);
assert.equal(await area.locator('#area-journal img').count(),4);
assert.equal(await area.locator('[data-area-open]').count(),8);
assert.equal(await area.locator('#area-contact .contact-card').count(),0);
const sizes=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,nav:[...document.querySelectorAll('.area-nav [data-area-scroll]')].map(e=>{let r=e.getBoundingClientRect();return [r.left,r.right]})}));
assert(sizes.overflow<=2,JSON.stringify(sizes));assert(sizes.nav.every(r=>r[0]>=-2&&r[1]<=width+2),JSON.stringify(sizes));
const hero=area.locator('.area-hero img').first();await hero.evaluate(img=>img.loading='eager');
await page.waitForFunction(()=>document.querySelector('.area-hero img')?.naturalWidth>0);
phase='gallery-images';await area.locator('#area-gallery .area-gallery-item img').evaluateAll(imgs=>imgs.forEach(img=>img.loading='eager'));
await page.waitForFunction(()=>[...document.querySelectorAll('#area-gallery .area-gallery-item img')].every(i=>i.complete&&i.naturalWidth>0),{},{timeout:20000});
phase='gallery-interaction';assert.equal(await area.locator('#area-gallery .area-v3-real-photo figcaption a').count(),12);
await area.locator('[data-area-open]').first().click();await page.locator('dialog.area-dialog[open]').waitFor();
const count=await area.locator('[data-area-count]').innerText();await area.locator('[data-area-next]').click();assert.notEqual(await area.locator('[data-area-count]').innerText(),count);await area.locator('[data-area-close]').click();
phase='map';const map=await page.evaluate(()=>mgMapData());assert.equal(map.length,7);assert(map.some(x=>x.name.includes('Cathedral')));
assert(await area.locator('#mg-map-local-canvas path').count()>0);
for(const [name,sel] of [['hero','.area-hero'],['map','#area-map'],['useful','#area-contact']]){
continue;
await area.locator(sel).scrollIntoViewIfNeeded();await page.waitForTimeout(300);
let b=await page.screenshot({type:'jpeg',quality:40});
fs.writeFileSync(process.env.RUNNER_TEMP+'/v3-'+id+'-'+name+'.jpg',b);
console.log('V3_SCREEN:'+id+'-'+name+':'+b.toString('base64'));
}
phase='ask';await area.locator('[data-area-ask="likoma-island"]').click();
await page.waitForFunction(()=>document.querySelector('textarea')?.value?.includes('Likoma'),{},{timeout:10000});
await page.evaluate(()=>location.hash='#/place/kaya-mawa');await page.waitForFunction(()=>!document.querySelector('.fm-area-v2')&&document.querySelector('h1')?.textContent.includes('Kaya Mawa'));
const ids=await page.evaluate(()=>seed.filter(x=>x.cat!=='Stays').map(x=>x.id));
for(const dest of [...ids,'cape-maclear-mangochi']){
const hash=dest==='cape-maclear-mangochi'?'#/area/'+dest:'#/place/'+dest;
await page.evaluate(h=>location.hash=h,hash);
await page.locator('.area-v3[data-area-id="'+dest+'"]').waitFor({timeout:10000});
const added=page.locator('.area-v3 img[src*="assets/images/quality-first/"]');
const expected=['majete-wildlife-reserve','liwonde-national-park','mangochi-boadzulu-island'].includes(dest)?1:0;
assert.equal(await added.count(),expected);
if(expected){await added.evaluateAll(imgs=>imgs.forEach(img=>img.loading='eager'));await page.waitForFunction(()=>[...document.querySelectorAll('.area-v3 img[src*="assets/images/quality-first/"]')].every(i=>i.complete&&i.naturalWidth>0),{},{timeout:20000});}

const a=await page.evaluate(()=>{const el=document.querySelector('.area-v3');const nav=[...el.querySelectorAll('.area-nav [data-area-scroll]')];return {n:nav.length,anchors:nav.every(b=>el.querySelectorAll('#area-'+b.dataset.areaScroll).length===1),overflow:document.documentElement.scrollWidth-innerWidth,noindex:document.querySelector('meta[name=robots]').content.includes('noindex'),map:!!el.querySelector('#area-map'),id:el.dataset.areaId}});
assert(a.n>=1&&a.n<=6&&a.anchors&&a.overflow<=2&&a.noindex&&a.map,JSON.stringify(a));results.push({id:id+'-'+dest,pass:true});
}
await page.evaluate(()=>location.hash='#/home');await page.waitForFunction(()=>document.querySelector('.mg7-hero')&&!document.querySelector('.fm-area-v2'));
assert.equal(errors.length,0,JSON.stringify(errors));results.push({id,pass:true});
}catch(e){results.push({id,pass:false,phase,error:String(e),errors});}finally{await page.close();}
}
await browser.close();
}
console.log('AREA_V3_QA',JSON.stringify({results,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length}));if(results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
