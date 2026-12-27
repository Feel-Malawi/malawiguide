const {chromium,webkit,devices}=require('playwright');
const fs=require('fs');
const path=require('path');
const crypto=require('crypto');
const origin='http://127.0.0.1:8765/';
const mobile=process.env.QA_ENGINE==='webkit';
const profiles=mobile?{...devices['iPhone 16 Pro'],serviceWorkers:'block'}:{viewport:{width:1363,height:936},serviceWorkers:'block'};
const macros=['likoma-island','nkhata-bay','nyika-national-park','livingstonia','senga-bay','nkhotakota-wildlife-reserve','dedza-mountain','cape-maclear','mangochi-boadzulu-island','liwonde-national-park','majete-wildlife-reserve','mount-mulanje','zomba-plateau','satemwa-thyolo-tea-estates'];
const changed=['assets/brand/subpage-ui.css','assets/brand/subpage-ui.js'];
const allStandalone=["culture/masks-art/index.html", "culture/the-unseen/index.html", "deep-time/index.html", "editorial-policy/index.html", "extraordinary-stories/index.html", "flora.html", "history.html", "journal/index.html", "journal/lake-malawi-living-world-2026-12-04/index.html", "journal/mulanje-beyond-the-summit-2026-12-04/index.html", "journal/music-a-country-in-rhythm/index.html", "journal/music-dance-and-community/index.html", "journal/music-festival-travel/index.html", "journal/music-instruments/index.html", "journal/music-new-voices/index.html", "journal/music-peter-mawanga/index.html", "journal/nyika-beyond-the-view-2026-12-01/index.html", "taste.html", "wildlife.html"];
const expectedNew={'#/place/makuzi-beach-lodge':2,'#/place/kande-beach':1,'#/place/sunbird-livingstonia-beach':2,'#/place/sunbird-ku-chawe':1,'#/place/protea-hotel-blantyre-ryalls':1,'journal/':3,'journal/music-festival-travel/':2,'journal/music-new-voices/':3,'journal/music-peter-mawanga/':1,'#/place/chelinda-camp':1,'#/place/bua-river-lodge':1,'#/place/dzalanyama-forest-lodge':2,'#/edition/music-new-voices':3,'#/edition/music-peter-mawanga':1,'#/place/kara-o-mula-country-lodge':3,'#/place/sunbird-nkopola':1};
const sitemap=fs.readFileSync('sitemap.xml','utf8');
const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]).map(u=>{const x=new URL(u);return x.pathname.replace(/^\//,'')+x.hash;});
const restaurants=['21-grill-on-hannover','kabula-grill','kumbali-country-lodge-restaurant','the-thyolo-house-restaurant','mayoka-village-restaurant','ryalls-restaurant','ama-khofi','kaya-mawa-dining','kips-mangochi','orchid-caf-restaurant'];
const locked=new Set(['',...macros.map(id=>'#/place/'+id)]);
const routes=[...new Set([...urls.filter(x=>!locked.has(x)),...allStandalone.map(x=>x.replace(/index\.html$/,'')),'#/edition/music-new-voices','#/edition/music-peter-mawanga','#/stay','#/stay/signature','#/discover','#/experiences','#/gallery','#/films','#/social','#/music','#/journal','#/essentials','#/attractions','#/itineraries','#/saved','#/credits','#/sitemap',...restaurants.map(id=>'#/restaurant/'+id)])].filter(Boolean);
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
(async()=>{
 const browser=await (mobile?webkit:chromium).launch({headless:true});
 const candidate=await browser.newContext(profiles),baseline=await browser.newContext(profiles);
 // Baseline receives exactly the original versions of the changed files; all other checkout assets are shared.
 await baseline.route(origin+'**/*',async r=>{
  const u=new URL(r.request().url()),p=u.pathname.replace(/^\//,'');
  const actual=!p?'index.html':p.endsWith('/')?p+'index.html':p;
  if(changed.includes(actual)){
   const mime=actual.endsWith('.json')?'application/json':actual.endsWith('.css')?'text/css':actual.endsWith('.js')?'application/javascript':'text/html';
   return r.fulfill({path:path.join('/tmp/gm-baseline',actual),contentType:mime});
  }
  return r.continue();
 });
 async function snap(ctx,route,lock=false){
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e.message)));
  await p.goto(origin+route,{waitUntil:'domcontentloaded',timeout:30000});
  if(route.startsWith('#/place/'))await p.locator('#app h1').first().waitFor({state:'attached',timeout:15000});
  else if(route.startsWith('#/'))await p.locator('#app').waitFor({state:'attached',timeout:15000});
  if(!lock&&expectedNew[route])await p.locator('[data-fm-gm-exact] img').first().waitFor({state:'attached',timeout:15000});
  await p.waitForTimeout(140);if(lock)await p.evaluate(async()=>{await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1500))]);});
  const metrics=await p.evaluate(({lock})=>{
   const root=document.querySelector('#app')||document.querySelector('main')||document.body;
   const box=(e)=>{const a=e.getBoundingClientRect(),s=getComputedStyle(e);return [Math.round(a.x),Math.round(a.y),Math.round(a.width),Math.round(a.height),s.fontFamily,s.fontSize,s.color,s.backgroundColor,s.display]};
   const images=[...root.querySelectorAll('img[src]')].map(i=>[i.getAttribute('src'),i.getAttribute('alt')]);
   const gal=[...root.querySelectorAll('.fm-gm-gallery')];
   return {title:root.querySelector('h1')?.textContent.trim()??document.title,headings:[...root.querySelectorAll('h1,h2,h3')].map(x=>x.textContent.trim()),marker:root.dataset.fmGm||document.body.dataset.fmGmStatic||null,images,photoCount:images.length,galleries:gal.length,tiles:gal.reduce((n,g)=>n+g.children.length,0),multiImageTiles:gal.flatMap(g=>[...g.children]).filter(t=>t.querySelectorAll('.fm-gm-frame img').length!==1).length,robots:document.querySelector('meta[name=robots]')?.content||'',overflow:document.documentElement.scrollWidth>innerWidth+2,view:innerWidth,style:lock?[...root.querySelectorAll('h1,h2,h3,figure,img,section,p')].slice(0,120).map(e=>[e.tagName,e.textContent.trim().slice(0,100),box(e)]):[],hero:root.querySelector('.area-hero img,.mg7-home img,[data-placement$="/article-hero"] img')?.getAttribute('src')||null};
  },{lock});
  if(!lock){
   const exact=p.locator('[data-fm-gm-exact] img');
   if(await exact.count()){
    await exact.evaluateAll(images=>images.forEach(i=>i.loading='eager'));
    await p.waitForFunction(()=>[...document.querySelectorAll('[data-fm-gm-exact] img')].every(i=>i.complete),null,{timeout:10000}).catch(()=>{});
    metrics.exactPhotos=await exact.count();metrics.exactLoaded=await exact.evaluateAll(images=>images.filter(i=>i.complete&&i.naturalWidth>0).length);
   }
  }
  if(!lock&&metrics.galleries){
   try {
    const button=p.locator(expectedNew[route]?'[data-fm-gm-exact] .fm-gm-open:visible:not([disabled])':'.fm-gm-gallery .fm-gm-open:visible:not([disabled])').first();await button.click({timeout:3000});
    const dialog=p.locator('dialog.fm-gm-dialog[open]');await dialog.waitFor({state:'visible',timeout:3000});
    let before=await dialog.locator('[data-gm-count]').textContent(),next=dialog.locator('[data-gm-next]');
    const single=await next.isDisabled();if(!single)await next.click({timeout:3000});
    let after=await dialog.locator('[data-gm-count]').textContent();await dialog.locator('[data-gm-close]').click({timeout:3000});
    metrics.lightbox=(single?before==='1 / 1':before!==after)&&await dialog.count()===0;
   } catch(e){metrics.lightbox=false;metrics.lightboxError=String(e).slice(0,250)}
  }
  if(lock&&route){metrics.map=await p.evaluate(()=>({fallback:!!document.querySelector("#mg-map-fallback"),svg:!!document.querySelector("#mg-map-fallback svg, .mg-map-svg"),pins:document.querySelectorAll("#mg-map-fallback [data-map-id], #mg-map-fallback [data-map-pin], #mg-map-index a").length,button:!!document.querySelector("#mg-map-load"),regional:!!document.querySelector(".likoma-region-canvas"),status:document.querySelector("#mg-map-status")?.textContent?.trim()||""}));} metrics.errors=errors;await p.close();return metrics;
 }
 const fail=[];
 for(const route of locked){
  try{
   const a=await snap(baseline,route,true), b=await snap(candidate,route,true);
   const fields=x=>[x.title,x.headings,x.hero,x.robots,x.images,x.style];
   const same=digest(fields(a))===digest(fields(b))&&!b.marker;
   console.log('GM_LOCK '+JSON.stringify({route:route||'home',same,baselineImages:a.photoCount,candidateImages:b.photoCount,baselineViewport:a.view,candidateViewport:b.view,baselineOverflow:a.overflow,candidateOverflow:b.overflow,baselineErrors:a.errors,candidateErrors:b.errors}));
   if(route)console.log('GM_MAP '+JSON.stringify({route,...b.map}));
   if(!same)fail.push({route,reason:'locked visual/computed fingerprint changed'});
  }catch(e){fail.push({route,reason:String(e).slice(0,300)})}
 }
 const mapTests=[];
 for(const id of macros){
  const page=await candidate.newPage();try{
   await page.route('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',r=>r.abort('failed'));
   await page.goto(origin+'#/place/'+id,{waitUntil:'domcontentloaded'});
   const b=page.locator('#mg-map-load'),fallback=page.locator('#mg-map-fallback');
   await b.waitFor({state:'attached',timeout:15000});
   if(id==='likoma-island'){const local=await page.evaluate(()=>({fallback:!document.querySelector('#mg-map-fallback')?.hidden,svg:!!document.querySelector('#mg-map-fallback svg'),externalHidden:getComputedStyle(document.querySelector('#mg-map-load')).display==='none'}));const ok=local.fallback&&local.svg&&local.externalHidden;console.log('GM_MAP_LOCAL '+JSON.stringify({id,...local,ok}));if(!ok)fail.push({route:id,reason:'locked local map unavailable'});continue;}
   if(id!=='cape-maclear' && await b.isVisible())await b.click({timeout:5000});
   await page.waitForFunction(()=>document.querySelector('#mg-map-load')?.textContent==='Retry map'&&!document.querySelector('#mg-map-fallback')?.hidden&&document.querySelector('.mg-map-frame')?.hidden,null,{timeout:15000}).catch(()=>{});
   const info=await page.evaluate(()=>({retry:document.querySelector('#mg-map-load')?.textContent==='Retry map',fallback:!document.querySelector('#mg-map-fallback')?.hidden,frame:document.querySelector('.mg-map-frame')?.hidden,orphanScripts:[...document.scripts].filter(s=>s.src.includes('unpkg.com/leaflet')).length,sourceCount:document.querySelectorAll('#mg-map-index a').length}));
   const ok=info.retry&&info.fallback&&info.frame&&info.orphanScripts===0;
   console.log('GM_MAP_FAILURE '+JSON.stringify({id,...info,ok}));if(!ok)fail.push({route:id,reason:'map fallback/retry'});
  }catch(e){fail.push({route:id,reason:String(e).slice(0,200)})}finally{await page.close();}
 }
 const discovery=await candidate.newPage();
 await discovery.goto(origin+'#/sitemap',{waitUntil:'domcontentloaded'});
 const discovered=await discovery.locator('#app a[href]').evaluateAll(links=>links.map(x=>x.getAttribute('href')).filter(x=>x.startsWith('#/place/')||x.startsWith('#/restaurant/')));
 await discovery.close();
 for(const url of [...new Set(discovered)])if(!locked.has(url)&&!routes.includes(url))routes.push(url);
 console.log('GM_INVENTORY '+JSON.stringify({routes:routes.length,discovered:discovered.length}));
 const q=[...routes];
 async function worker(){
  while(q.length){
   const route=q.shift();
   try {
    const b=await snap(candidate,route);
    const ok=!!b.title&&b.robots.includes('noindex')&&!b.overflow&&b.errors.length===0&&b.multiImageTiles===0&&b.lightbox!==false&&(!b.exactPhotos||b.exactPhotos===b.exactLoaded)&&(!expectedNew[route]||(b.exactPhotos===expectedNew[route]&&b.exactLoaded===expectedNew[route]&&b.lightbox===true));
    console.log('GM_PAGE '+JSON.stringify({route,title:b.title,marker:b.marker,photos:b.photoCount,galleries:b.galleries,tiles:b.tiles,overflow:b.overflow,robots:b.robots,view:b.view,errors:b.errors,lightbox:b.lightbox,lightboxError:b.lightboxError,exactPhotos:b.exactPhotos,exactLoaded:b.exactLoaded,pass:ok}));
    if(!ok)fail.push({route,reason:'candidate check failed'});
   }catch(e){fail.push({route,reason:String(e).slice(0,300)})}
  }
 }
 await Promise.all([worker(),worker(),worker()]);
 console.log('GM_FINAL '+JSON.stringify({engine:process.env.QA_ENGINE,locks:locked.size,pages:routes.length,fail,pass:fail.length===0}));
 await browser.close();if(fail.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
