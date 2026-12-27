const {chromium,webkit,devices}=require('playwright');
const fs=require('fs');
const path=require('path');
const crypto=require('crypto');
const origin='https://feelmalawi.com/';
const mobile=process.env.QA_ENGINE==='webkit';
const profiles=mobile?{...devices['iPhone 16 Pro'],serviceWorkers:'block'}:{viewport:{width:1363,height:936},serviceWorkers:'block'};
const macros=['likoma-island','nkhata-bay','nyika-national-park','livingstonia','senga-bay','nkhotakota-wildlife-reserve','dedza-mountain','cape-maclear','mangochi-boadzulu-island','liwonde-national-park','majete-wildlife-reserve','mount-mulanje','zomba-plateau','satemwa-thyolo-tea-estates'];
const changed=['index.html','assets/brand/subpage-ui.css','assets/brand/subpage-ui.js'];
const allStandalone=["culture/masks-art/index.html", "culture/the-unseen/index.html", "deep-time/index.html", "editorial-policy/index.html", "extraordinary-stories/index.html", "flora.html", "history.html", "journal/index.html", "journal/lake-malawi-living-world-2026-12-04/index.html", "journal/mulanje-beyond-the-summit-2026-12-04/index.html", "journal/music-a-country-in-rhythm/index.html", "journal/music-dance-and-community/index.html", "journal/music-festival-travel/index.html", "journal/music-instruments/index.html", "journal/music-new-voices/index.html", "journal/music-peter-mawanga/index.html", "journal/nyika-beyond-the-view-2026-12-01/index.html", "taste.html", "wildlife.html"];
const expectedNew={"#/place/butterfly-space":2,"#/place/mayoka-village":2,"#/place/njaya-lodge":2,"#/place/mango-drift":2,"#/place/ulisa-bay-lodge":2,"#/place/luwawa-forest-lodge":1,"#/place/safari-beach-lodge":2,"#/place/wheelhouse-marina":2,"#/place/kumbali-lake-retreat":2,"#/place/kuwona-cottage":2,"#/place/thawale-lodge":2,"#/place/zua-safari-lodge":2,"#/place/chawani-bungalow":2,"#/place/the-bay-cottage":2,"#/place/escapes":2,"#/place/the-cabana":2};
const expectedLinks={"#/place/kachere-kastle":"https://www.kacherekastle.com/galler","#/place/game-haven-lodge":"https://gamehavenmw.com/gallery/","#/place/president-hotel-at-umodzi-park":"https://umodzipark.co.mw/home-2-2/rooms-suites/","#/place/amaryllis-hotel":"https://www.booking.com/hotel/mw/amaryllis-blantyre.html","#/place/latitude-13":"https://www.expertafrica.com/malawi/lilongwe/latitude-13/our-pictures","#/restaurant/mayoka-village-restaurant":"https://www.mayokavillagebeachlodge.com/restaurant-bar"};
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
  await p.goto(origin+route,{waitUntil:'domcontentloaded',timeout:120000});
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
    metrics.exactUnique=await exact.evaluateAll(imgs=>imgs.every(i=>[...document.querySelectorAll('#app img[src]')].filter(j=>j.src===i.src).length===1));metrics.exactPhotos=await exact.count();metrics.exactLoaded=await exact.evaluateAll(images=>images.filter(i=>i.complete&&i.naturalWidth>0).length);
   }
  }
  if(!lock&&['#/top10','#/top10/all/malawi'].includes(route)){
   const f=p.locator('.fm-gm-top10-card figure img');
   await f.evaluateAll(imgs=>imgs.forEach(i=>i.loading='eager'));
   await p.waitForFunction(()=>[...document.querySelectorAll('.fm-gm-top10-card img')].every(i=>i.complete),null,{timeout:10000});
   metrics.top10=await f.count()===6&&await f.evaluateAll(imgs=>imgs.every(i=>i.naturalWidth>0))&&await p.locator('.fm-gm-top10-card figcaption a').count()===12&&await p.locator('.fm-gm-top10-card > a').count()===6;
  } else if(!lock&&route.startsWith('#/top10/')) metrics.top10=await p.locator('.fm-gm-top10-card').count()===0;
  if(!lock&&metrics.galleries){
   try {
    const button=p.locator(expectedNew[route]?'[data-fm-gm-exact] .fm-gm-open:visible:not([disabled])':'.fm-gm-gallery .fm-gm-open:visible:not([disabled])').first();await button.click({timeout:12000});
    const dialog=p.locator('dialog.fm-gm-dialog[open]');await dialog.waitFor({state:'visible',timeout:12000});
    let before=await dialog.locator('[data-gm-count]').textContent(),next=dialog.locator('[data-gm-next]');
    const single=await next.isDisabled();if(!single)await next.click({timeout:12000});
    let after=await dialog.locator('[data-gm-count]').textContent();await dialog.locator('[data-gm-close]').click({timeout:12000});
    metrics.lightbox=(single?before==='1 / 1':before!==after)&&await dialog.count()===0;
   } catch(e){metrics.lightbox=false;metrics.lightboxError=String(e).slice(0,250)}
  }
  if(lock&&route){metrics.map=await p.evaluate(()=>({fallback:!!document.querySelector("#mg-map-fallback"),svg:!!document.querySelector("#mg-map-fallback svg, .mg-map-svg"),pins:document.querySelectorAll("#mg-map-fallback [data-map-id], #mg-map-fallback [data-map-pin], #mg-map-index a").length,button:!!document.querySelector("#mg-map-load"),regional:!!document.querySelector(".likoma-region-canvas"),status:document.querySelector("#mg-map-status")?.textContent?.trim()||""}));} if(!lock&&expectedLinks[route])metrics.sourceLink=await p.locator('#app a[href]').evaluateAll((as,target)=>as.some(a=>{let u=new URL(a.href),v=new URL(target);return u.hostname===v.hostname&&u.pathname===v.pathname&&(!v.search||u.search===v.search)}),expectedLinks[route]);if(!lock&&expectedNew[route])metrics.contextDisclosure=await p.locator('.fm-gm-exact-section').innerText().then(x=>x.includes('not photographs of the accommodation'));metrics.liveVersion=await p.evaluate(()=>[...document.scripts].some(s=>s.src.includes('subpage-ui.js?v=20261227-uix-context-v3')));metrics.errors=errors;await p.close();return metrics;
 }
 const fail=[];
 for(const route of []){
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
 for(const id of []){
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
 const discovered=await discovery.locator('#app a[href]').evaluateAll(links=>links.map(x=>x.getAttribute('href')).filter(x=>x.startsWith('#/')));
 await discovery.close();
 for(const url of [...new Set(discovered)])if(!locked.has(url)&&!routes.includes(url))routes.push(url);
 console.log('GM_INVENTORY '+JSON.stringify({routes:routes.length,discovered:discovered.length}));
 const previously=new Set(["wildlife.html","taste.html","flora.html","culture/the-unseen/","deep-time/","history.html","culture/masks-art/","journal/music-a-country-in-rhythm/","extraordinary-stories/","journal/","journal/music-dance-and-community/","journal/music-instruments/","journal/music-festival-travel/","journal/music-new-voices/","journal/lake-malawi-living-world-2026-12-04/","journal/music-peter-mawanga/","journal/nyika-beyond-the-view-2026-12-01/","journal/mulanje-beyond-the-summit-2026-12-04/","editorial-policy/","#/edition/music-peter-mawanga","#/stay","#/edition/music-new-voices","#/stay/signature","#/experiences","#/discover","#/films","#/social","#/gallery","#/music","#/journal","#/essentials","#/attractions","#/itineraries","#/saved","#/credits","#/sitemap","#/restaurant/21-grill-on-hannover","#/restaurant/kabula-grill","#/restaurant/kumbali-country-lodge-restaurant","#/restaurant/the-thyolo-house-restaurant","#/restaurant/mayoka-village-restaurant","#/restaurant/ryalls-restaurant","#/restaurant/ama-khofi","#/restaurant/kaya-mawa-dining","#/restaurant/kips-mangochi","#/restaurant/orchid-caf-restaurant","#/place/chintheche","#/place/vwaza-marsh-wildlife-reserve","#/place/kaya-mawa","#/place/pure-likoma","#/place/makuzi-beach-lodge","#/place/mzuzu","#/place/karonga-cultural-and-museum-centre","#/place/viphya-highlands","#/place/chizumulu-island","#/place/bandawe-mission","#/place/chitimba","#/place/misuku-hills","#/place/butterfly-space","#/place/mayoka-village","#/place/mango-drift","#/place/luwawa-forest-lodge","#/place/mushroom-farm-eco-lodge","#/place/jb-shoreline-villa","#/place/chelinda-lodge","#/place/lakeshore-romantic-bungalow","#/place/ndomo-private-house","#/place/ulisa-bay-lodge","#/place/sunbird-chintheche","#/place/kande-beach","#/place/njaya-lodge","#/place/chelinda-camp","#/place/kachere-kastle","#/place/chongoni-rock-art-area","#/place/mua-mission-kungoni","#/place/lilongwe","#/place/safari-beach-lodge","#/place/blue-zebra-island-lodge","#/place/wheelhouse-marina","#/place/ntchisi-forest-lodge","#/place/tongole-wilderness-lodge","#/place/ntchisi-forest-reserve","#/place/dzalanyama-forest-reserve","#/place/kasungu-national-park","#/place/dedza-pottery","#/place/lilongwe-wildlife-centre","#/place/nkhotakota-town","#/place/kumbali-country-lodge","#/place/latitude-13","#/place/bua-river-lodge","#/place/kachenga-bush-camp","#/place/rafiki-safari-camp","#/place/kumbali-lake-retreat","#/place/sunbird-livingstonia-beach","#/place/president-hotel-at-umodzi-park","#/place/africa-house-malawi","#/place/kuwona-cottage","#/place/dzalanyama-forest-lodge","#/place/blantyre","#/place/conforzi-lake-house","#/place/conforzi-beach-house","#/place/mvuu-lodge","#/place/kuthengo-camp","#/place/mkulumadzi-lodge","#/place/huntingdon-house","#/place/mumbo-island-camp","#/place/zomba-forest-lodge","#/place/pumulani-lodge","#/place/thawale-lodge","#/place/chembe-eagles-nest","#/place/lengwe-national-park","#/place/lake-chilwa","#/place/monkey-bay","#/place/elephant-marsh","#/place/mwabvi-wildlife-reserve","#/place/mangochi-forest-reserve","#/place/mandala-house","#/place/the-makokola-retreat","#/place/sunbird-nkopola","#/place/domwe-island-adventure-camp","#/place/chawani-bungalow","#/place/sunbird-ku-chawe","#/place/the-bay-cottage","#/place/escapes","#/place/the-thyolo-house","#/place/mvuu-camp","#/place/protea-hotel-blantyre-ryalls","#/place/the-cabana","#/place/norman-carr-cottage","#/place/mgoza-lodge","#/place/africawildtruck-camp-lodge","#/place/thumbi-view-lodge","#/place/kara-o-mula-country-lodge","#/place/amaryllis-hotel","#/place/sunbird-mount-soche","#/place/game-haven-lodge","#/place/zua-safari-lodge","#/place/thangadzi-lodge","#/place/hill-springs-lodge","#/place/fisherman-s-rest","#/place/warm-heart-adventure-lodge"]); const q=["#/place/butterfly-space","#/place/mayoka-village","#/place/njaya-lodge","#/place/mango-drift","#/place/ulisa-bay-lodge","#/place/luwawa-forest-lodge","#/place/safari-beach-lodge","#/place/wheelhouse-marina","#/place/kumbali-lake-retreat","#/place/kuwona-cottage","#/place/thawale-lodge","#/place/zua-safari-lodge","#/place/chawani-bungalow","#/place/the-bay-cottage","#/place/escapes","#/place/the-cabana","#/place/kachere-kastle","#/place/game-haven-lodge","#/place/president-hotel-at-umodzi-park","#/place/amaryllis-hotel","#/place/latitude-13","#/restaurant/mayoka-village-restaurant"]; const testedCount=q.length;
 async function worker(){
  while(q.length){
   const route=q.shift();
   try {
    const b=await snap(candidate,route);
    const ok=b.liveVersion===true&&b.sourceLink!==false&&b.contextDisclosure!==false&&b.exactUnique!==false&&b.top10!==false&&!!b.title&&b.robots.includes('noindex')&&!b.overflow&&b.errors.length===0&&b.multiImageTiles===0&&b.lightbox!==false&&(!b.exactPhotos||b.exactPhotos===b.exactLoaded)&&(!expectedNew[route]||(b.exactPhotos===expectedNew[route]&&b.exactLoaded===expectedNew[route]&&b.lightbox===true));
    console.log('GM_PAGE '+JSON.stringify({route,title:b.title,marker:b.marker,photos:b.photoCount,galleries:b.galleries,tiles:b.tiles,overflow:b.overflow,robots:b.robots,view:b.view,errors:b.errors,lightbox:b.lightbox,lightboxError:b.lightboxError,exactPhotos:b.exactPhotos,exactLoaded:b.exactLoaded,sourceLink:b.sourceLink,liveVersion:b.liveVersion,contextDisclosure:b.contextDisclosure,pass:ok}));
    if(!ok)fail.push({route,reason:'candidate check failed'});
   }catch(e){fail.push({route,reason:String(e).slice(0,300)})}
  }
 }
 await Promise.all([worker(),worker()]);
 console.log('GM_FINAL '+JSON.stringify({engine:process.env.QA_ENGINE,locks:0,pages:testedCount,fail,pass:fail.length===0}));
 await browser.close();if(fail.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
