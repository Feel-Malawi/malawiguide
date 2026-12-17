const assert=require('node:assert/strict');
const crypto=require('node:crypto');const fs=require('node:fs');const candidate=fs.readFileSync('live/live.js');
const {chromium,webkit,devices}=require(process.env.RUNNER_TEMP+'/malawi-qa/node_modules/playwright');
const origin='https://feelmalawi.com/';
const expected={'':'1baa30276b14e88a9d6d6b6d4b54dcce633f379b','live/live.js':'123e74c5de8f19acca2322280c0629c37fb67617','live/snapshot.json':'85710c829228941867f4fd64305fce9cb43ea906'};
const sha=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const modes=[['chromium-desktop',chromium,{viewport:{width:1440,height:900}},{channel:'chrome'}],['chromium-mobile',chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true},{channel:'chrome'}],['webkit-desktop',webkit,{viewport:{width:1440,height:900}},{}],['webkit-iphone',webkit,{...devices['iPhone 13']},{}]];
async function test(mode,engine,opts,launch){
 let browser,p;const result={mode,checks:{},errors:[]};
 try {
 browser=await engine.launch({headless:true,...launch});const ctx=await browser.newContext(opts);p=await ctx.newPage();p.setDefaultTimeout(15000);await p.addInitScript(()=>{window.__guardEvents=[];document.addEventListener('click',e=>{const b=e.target.closest?.('button,summary');if(!b)return;window.__guardEvents.push({text:b.textContent?.slice(0,70),label:b.getAttribute('aria-label'),trusted:e.isTrusted,hidden:document.hidden,scrollY:window.scrollY});if(window.__guardEvents.length>80)window.__guardEvents.shift()},true)});
 for(const path of Object.keys(expected)){const res=await ctx.request.get(origin+path+'?qa=live-final-20261216');assert.equal(res.status(),200);const digest=sha(await res.body());result.checks[path||'homepage']=digest===expected[path]?'EXACT':'SOURCE_CHANGED:'+digest;}
 assert.equal(result.checks['live/live.js'],'EXACT');assert.equal(result.checks['live/snapshot.json'],'EXACT');
 const requested=[];let nativeSatellite=false;
 const clickStable=async (button)=>{await button.scrollIntoViewIfNeeded();await button.evaluate(async n=>{let previous='',stable=0;const until=performance.now()+2500;while(performance.now()<until){await new Promise(r=>requestAnimationFrame(r));const q=n.getBoundingClientRect();const hit=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);const current=[q.left,q.top,q.width,q.height,window.scrollY].map(Math.round).join(',');if(current===previous&&(hit===n||n.contains(hit)))stable++;else stable=0;if(stable>=8)return;previous=current;} });await button.click();};await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===new URL(origin).origin&&u.pathname==='/live/live.js')return r.fulfill({status:200,contentType:'application/javascript',body:candidate});if(nativeSatellite&&u.hostname.endsWith('youtube-nocookie.com')&&u.pathname.includes('U3jRSL3y8Vc'))return r.continue();if(nativeSatellite&&/(^|\.)(youtube\.com|googlevideo\.com|ytimg\.com|gstatic\.com|google\.com|youtube-nocookie\.com)$/.test(u.hostname)&&!u.pathname.startsWith('/embed/'))return r.continue();if(/youtube-nocookie\.com$/.test(u.hostname)){requested.push(u.href);return r.fulfill({status:200,contentType:'text/html',body:'<html>Isolated player fixture</html>'});}if(u.hostname==='gibs.earthdata.nasa.gov'||(u.hostname==='earth.gsfc.nasa.gov'&&u.pathname==='/gwm/timeseries/lake000317.10d.2.txt')||u.origin===new URL(origin).origin)return r.continue();return r.abort()});
 p.on('pageerror',e=>result.errors.push(String(e)));
 await p.goto(origin+'?qa=live-final-20261216',{waitUntil:'domcontentloaded',timeout:30000});
 const s=p.locator('#app .fm-right-now').first();await s.waitFor({state:'attached'});assert.equal(await s.locator('.rn-scene').count(),5);
 assert.equal(await s.locator('[data-rn-select] option').count(),16);assert.equal(requested.length,0);
 assert.equal(await p.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow');result.checks.initialPrivacy='PASS';
 await s.locator('.rn-orbit').scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('#app .rn-orbit')?.naturalWidth>0);
 await s.locator('.rn-map-outline').scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('#app .rn-map-outline')?.naturalWidth>0);
 assert(await s.evaluate(n=>n.scrollWidth<=n.clientWidth+2));result.checks.layout='PASS';
 assert.equal(await s.locator('[data-rn-weather-map] g[role=button]').count(),16);
 await s.locator('[data-rn-select]').selectOption('likoma');assert.match(await s.locator('[data-rn-field=sun]').textContent(),/Sunrise/);
 assert.match(await s.locator('[data-rn-field=laketext]').textContent(),/Likoma/);result.checks.mapSolar='PASS';for(const layer of ['temp','wind','rain','cloud']){await s.locator('[data-rn-wx-layer='+layer+']').click();assert.equal(await s.locator('[data-rn-wx-layer='+layer+']').getAttribute('aria-pressed'),'true');assert.equal(await s.locator('[data-rn-weather-map] g[role=button]').count(),16)}for(const hour of [6,12,24,48,0]){await s.locator('[data-rn-wx-hour="'+hour+'"]').click();assert.equal(await s.locator('[data-rn-wx-hour="'+hour+'"]').getAttribute('aria-pressed'),'true')}const sky=new URL(await s.locator('[data-rn-sky-link=now]').getAttribute('href'));assert.equal(sky.searchParams.get('lat'),'-12.06');assert.equal(sky.searchParams.get('lng'),'34.73');assert(sky.searchParams.get('date'));result.checks.mapLayersAndSky='PASS';
 await p.evaluate(()=>{localStorage.setItem('mg4-external-media-consent','true');window.dispatchEvent(new Event('fm-external-media-change'))});
 if(mode==='chromium-desktop'){
  try{result.checks.lakeCors=await p.evaluate(async()=>{const r=await fetch('https://earth.gsfc.nasa.gov/gwm/timeseries/lake000317.10d.2.txt',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});const body=await r.text();const rows=body.split(/\r?\n/).map(x=>x.trim().split(/\s+/)).filter(x=>x.length===16&&/^\d{8}$/.test(x[2])&&Number.isFinite(Number(x[14]))&&Number(x[14])>400&&Number(x[14])<600);return {http:r.status,records:rows.length,last:rows.at(-1)?.slice(0,3),level:rows.at(-1)?.[14]}})}catch(e){result.checks.lakeCors={result:'NOT_VERIFIED',error:String(e).slice(0,250)}}
  try{const res=await ctx.request.get('https://api.inaturalist.org/v1/observations?place_id=7113&quality_grade=research&photo_license=cc0%2Ccc-by&order_by=observed_on&order=desc&per_page=12',{timeout:12000});const data=await res.json();const safe=(data.results||[]).filter(o=>o.quality_grade==='research'&&['cc0','cc-by'].includes(o.license_code)&&o.observed_on&&(o.photos||[]).some(p=>['cc0','cc-by'].includes(p.license_code)&&p.attribution&&p.url));result.checks.iNaturalistProbe={http:res.status(),returned:data.results?.length||0,licenceQualified:safe.length,dates:safe.map(o=>o.observed_on).slice(0,6),noImagesPublished:true};}catch(e){result.checks.iNaturalistProbe={result:'NOT_VERIFIED',error:String(e).slice(0,250)}}
 }
 const cam=p.locator('#app .mg6-live-watch').first();const items=cam.locator('.ml-camera-item');assert.equal(await items.count(),8);await items.first().locator('.ml-camera-screen').scrollIntoViewIfNeeded();
 await p.waitForFunction(()=>document.querySelectorAll('#app .mg6-live-watch .ml-camera-screen iframe').length===8);

 const list=cam.locator('.ml-guard-list');await list.locator('summary').scrollIntoViewIfNeeded();await list.locator('summary').click();await p.waitForFunction(()=>document.querySelector('#app .mg6-live-watch .ml-guard-list')?.open);
 for(let cycle=0;cycle<2;cycle++){
 for(const [n,id] of [[1,'s4HYejcrzm4'],[2,'l4BNvBiSWWM']]){
  const btn=list.locator('[data-ml-camera-id="'+id+'"] button');await clickStable(btn);await p.waitForFunction(i=>document.querySelectorAll('#app .mg6-live-watch .ml-camera-item')[i]?.hidden,n);assert.match(await btn.textContent(),/Restore/);
 }
 await p.waitForFunction(()=>document.querySelectorAll('#app .mg6-live-watch .ml-camera-screen iframe').length===6);
 for(const [n,id] of [[1,'s4HYejcrzm4'],[2,'l4BNvBiSWWM']]){
  const btn=list.locator('[data-ml-camera-id="'+id+'"] button');await clickStable(btn);await p.waitForFunction(i=>!document.querySelectorAll('#app .mg6-live-watch .ml-camera-item')[i]?.hidden,n);
 }
 await p.waitForFunction(()=>document.querySelectorAll('#app .mg6-live-watch .ml-camera-screen iframe').length===8);
 assert.match(await list.locator('summary').textContent(),/8\/8 shown/);}
 const trace=await p.evaluate(()=>window.__guardEvents);assert.equal(trace.filter(x=>x.trusted&&/^(Hide|Restore) (Majete · Camera 2|Thawale Lodge · Waterhole)$/.test(x.label||'')).length,8);result.checks.manualGuard='PASS_FIXTURE_TRUSTED_POINTER';
 await list.locator('summary').click();
 for(let attempt=0;attempt<2;attempt++){await clickStable(s.locator('[data-rn-play]'));await p.waitForFunction(()=>!!document.querySelector('#app .fm-right-now [data-rn-stream] iframe[src*=U3jRSL3y8Vc]'));await clickStable(s.locator('[data-rn-stop]'));await p.waitForFunction(()=>!document.querySelector('#app .fm-right-now [data-rn-stream] iframe'));}result.checks.eumetsatPlayer='PASS_FIXTURE_REOPEN_NOT_NATIVE';

 if(mode==='webkit-desktop'){
  await s.locator('[data-rn-animate]').click();await p.waitForFunction(()=>document.querySelector('#app .fm-right-now [data-rn-offset="1"]')?.getAttribute('aria-pressed')==='true',{},{timeout:65000});
  await p.waitForFunction(()=>{const n=document.querySelector('#app .fm-right-now [data-rn-field=satstatus]');return n&&!n.textContent.startsWith('Loading')},{},{timeout:20000});
  result.checks.nasaAutomaticSequence={last:await s.locator('[data-rn-field=satstatus]').textContent(),visible:await s.locator('[data-rn-sat-image]').isVisible(),button:await s.locator('[data-rn-animate]').textContent()};
 }
 if(mode==='chromium-desktop'){
  nativeSatellite=true;
  try{await s.locator('[data-rn-play]').click();const f=s.locator('[data-rn-stream] iframe').contentFrame();const video=f.locator('video').first();await video.waitFor({state:'attached',timeout:12000});const first=await video.evaluate(v=>({ready:v.readyState,time:v.currentTime,width:v.videoWidth}));await p.waitForTimeout(3000);const second=await video.evaluate(v=>({ready:v.readyState,time:v.currentTime,width:v.videoWidth}));result.checks.eumetsatNative={result:second.ready>=2&&second.width>0&&second.time>first.time?'PLAYBACK_VERIFIED':'NOT_VERIFIED',first,second};}catch(e){result.checks.eumetsatNative={result:'NOT_VERIFIED',error:String(e).slice(0,350)}}finally{if(await s.locator('[data-rn-stop]').isVisible())await s.locator('[data-rn-stop]').click();nativeSatellite=false}
 }
 await p.evaluate(()=>{localStorage.removeItem('mg4-external-media-consent');window.dispatchEvent(new Event('fm-external-media-change'))});await p.waitForFunction(()=>!document.querySelector('#app .ml-camera-screen iframe')&&!document.querySelector('#app .fm-right-now [data-rn-stream] iframe'));assert.equal(await s.locator('[data-rn-sat-image]').getAttribute('src'),null);result.checks.revocation='PASS';assert.equal(result.errors.length,0,result.errors.join('\n'));result.result='PASS';
 await ctx.close();
 }catch(e){result.result='FAIL';result.failure=String(e.stack||e);try{result.diagnostics=await p.evaluate(()=>({clicks:window.__guardEvents,guard:Array.from(document.querySelectorAll('#app .ml-guard-row')).map(n=>({id:n.dataset.mlCameraId,label:n.querySelector('button')?.getAttribute('aria-label')})),cameraCount:document.querySelectorAll('#app .ml-camera-screen iframe').length,streamCount:document.querySelectorAll('#app [data-rn-stream] iframe').length,viewport:{y:window.scrollY,w:window.innerWidth,h:window.innerHeight},rects:Array.from(document.querySelectorAll('#app [data-rn-play],#app [data-rn-stop]')).map(n=>({text:n.textContent,hidden:n.hidden,rect:n.getBoundingClientRect().toJSON()}))}))}catch{}}finally{await browser?.close();console.log('LIVE_FINAL_QA '+JSON.stringify(result));}return result;
}
(async()=>{const results=[];for(const m of modes)results.push(await test(...m));if(results.some(r=>r.result!=='PASS'))process.exitCode=1;})().catch(e=>{console.error(e);process.exit(1)});

