const {chromium,webkit}=require(process.env.RUNNER_TEMP+'/malawi-qa/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const live=process.argv.includes('--live');
const origin=live?'https://feelmalawi.com':'http://127.0.0.1:8765';
const crypto=require('node:crypto');
async function verifyPublicAssets(){
 const expected={'assets/brand/subpage-ui.css':'91d79c5e3da5569c1a25dce2720c269d2e9322a4','assets/brand/subpage-ui.js':'b393ad81878404ae7364e9bb6fb2f59a4c1fda34'};
 for(const [path,sha] of Object.entries(expected)){
  const r=await fetch(origin+'/'+path+'?verify=v3-03be1879',{cache:'no-store',signal:AbortSignal.timeout(20000)});
  assert(r.ok,'Public asset HTTP '+r.status);const b=Buffer.from(await r.arrayBuffer());
  const actual=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
  assert.equal(actual,sha,'Public blob mismatch '+path);console.log('PUBLIC_V3_ASSET',JSON.stringify({path,status:r.status,actual,bytes:b.length}));
 }
}
const liveRoutes=['top10','discover','experiences','stay','stay/all-stays','itineraries/7','journal','news','thandi','social','music','essentials','attractions','getting-around','when-to-go','giving-back','story/lake','thandi-article/lake-islands','restaurant/21-grill-on-hannover','place/kaya-mawa','edition/nyika-beyond-the-view-2026-12-01'];
const routes=['top10','discover','discover/Safari','discover/Mountains','discover/Lake','experiences','stay','stay/private','stay/lake','stay/safari','stay/highlands','stay/all-stays','itineraries/7','itineraries/10','itineraries/14','itineraries/21','journal','news','thandi','thandi/features','thandi/news','thandi/video','social','music','essentials','attractions','sitemap','getting-around','when-to-go','visas','health','etiquette','food-culture','conservation','giving-back','operators','curiosities','films','gallery','community','credits','saved','story/lake','thandi-article/lake-islands','restaurant/21-grill-on-hannover','place/kaya-mawa','edition/nyika-beyond-the-view-2026-12-01'];
const staticPages=['flora.html','wildlife.html','taste.html','history.html','deep-time/index.html','culture/the-unseen/index.html','culture/masks-art/index.html','extraordinary-stories/index.html','journal/index.html','editorial-policy/index.html',...fs.readdirSync('journal',{withFileTypes:true}).filter(x=>x.isDirectory()&&fs.existsSync('journal/'+x.name+'/index.html')).map(x=>'journal/'+x.name+'/index.html')];
const check=async(page,entry,route)=>{
 const p=await page.goto(origin+'/'+entry+'?qa_route='+encodeURIComponent(route||'static')+(route?'#/'+route:''),{waitUntil:'domcontentloaded',timeout:15000});
 assert(p&&p.ok(),'HTTP '+p?.status());
 if(route){await page.waitForFunction(()=>!!document.querySelector('#app')?.children.length,{},{timeout:5000});if(route.startsWith('edition/'))await page.locator('.edition-full h1').waitFor({timeout:8000});}
 await page.waitForFunction(()=>[...document.styleSheets].some(s=>s.href?.includes('subpage-ui.css')),{},{timeout:8000});
 const result=await page.evaluate(()=>({marker:document.querySelector('#app')?.dataset.fmEditorialV3||'',staticMarker:document.body.dataset.fmStatic||'',h1:document.querySelector('main h1,#app h1,.hero h1,h1')?.textContent?.trim().slice(0,100)||'',robots:document.querySelector('meta[name=robots]')?.content||'',overflow:document.documentElement.scrollWidth-innerWidth,duplicate:!!document.querySelector('.fm-v3-cinematic .fm-v3-cinematic'),wrappers:document.querySelectorAll('.fm-v3-cinematic').length,creditLinks:document.querySelectorAll('figcaption a,.credit a').length,hasCSS:!![...document.styleSheets].find(s=>s.href?.includes('subpage-ui.css'))}));
 assert(result.robots.includes('noindex'),'noindex lost');assert(!result.duplicate,'nested hero');assert(result.hasCSS,'shared stylesheet missing');
 if(route==='home'||route?.startsWith('area/')||route==='place/likoma-island'){assert(!result.marker,'excluded route marked');assert.equal(result.wrappers,0);}
 else if(route){assert.equal(result.marker,route.split('/')[0],'incorrect route marker');}
 else assert(result.staticMarker,'static page not marked');
 assert(!/not found|page unavailable/i.test(result.h1),'route unavailable');assert(result.h1||['home','giving-back','gallery','saved','social','community'].includes(route),'heading missing');
 if(live&&result.marker&&['story','thandi-article','edition','place','restaurant','giving-back'].includes(result.marker)||live&&!route&&result.staticMarker!=='legal'){result.photos=await page.evaluate(async()=>{const imgs=[...document.querySelectorAll('#app figure img,main figure img,.hero figure img,.hero img,article figure img')].filter(i=>i.getBoundingClientRect().width>0);const first=imgs.slice(0,20);first.forEach(i=>i.loading='eager');await Promise.race([Promise.allSettled(first.map(i=>i.decode())),new Promise(r=>setTimeout(r,1500))]);const unique=new Set(imgs.map(i=>i.currentSrc||i.src));return {displayed:imgs.length,unique:unique.size,loadedFirst20:first.filter(i=>i.naturalWidth>0).length,sourceCredit:imgs.filter(i=>i.closest('figure')?.querySelector('figcaption a')).length,external:imgs.filter(i=>i.src.startsWith('http')&&!i.src.startsWith(location.origin+'/')).length};});}
 return result;
};
(async()=>{if(live)await verifyPublicAssets();let rows=[];for(const [engine,browserType] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await browserType.launch({headless:true});
 for(const [width,height] of [[1440,900],[390,844]]){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width===390,hasTouch:width===390});
 let errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 const cases=[...(live?liveRoutes:routes).map(r=>['index.html',r]),...['home','area/cape-maclear-mangochi','place/likoma-island'].map(r=>['index.html',r]),...['home','journal','story/lake','place/kaya-mawa','place/likoma-island','edition/nyika-beyond-the-view-2026-12-01'].map(r=>['design-v7.html',r]),...staticPages.map(r=>[r,null])];
 for(const [entry,route] of cases){errors=[];try{const data=await check(page,entry,route);assert.equal(errors.length,0,JSON.stringify(errors));rows.push({engine,width,entry,route,pass:true,...data});}catch(e){rows.push({engine,width,entry,route,pass:false,error:String(e),errors});}}
 await page.close();
 }
 await browser.close();
}if(live)for(const r of rows.filter(r=>r.pass&&r.photos&&r.engine==='chromium'&&r.width===1440))console.log('PUBLIC_V3_PHOTO_AUDIT',JSON.stringify({entry:r.entry,route:r.route,photos:r.photos}));console.log('SUBPAGES_V3_SUMMARY',JSON.stringify({total:rows.length,passed:rows.filter(x=>x.pass).length,failed:rows.filter(x=>!x.pass).length,overflow:rows.filter(x=>x.pass&&x.overflow>2).map(x=>({engine:x.engine,width:x.width,entry:x.entry,route:x.route,overflow:x.overflow}))}));for(const row of rows.filter(x=>!x.pass))console.log('SUBPAGES_V3_FAIL',JSON.stringify(row));if(rows.some(x=>!x.pass||x.overflow>2))process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1;});
