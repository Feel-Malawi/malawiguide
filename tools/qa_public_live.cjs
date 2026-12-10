// Checkpoint 03: reuse the existing isolated, read-only browser QA workflow.
const assert=require("node:assert/strict"),path=require("node:path"),crypto=require("node:crypto");
const {chromium}=require(path.join(process.env.RUNNER_TEMP,"malawi-qa/node_modules/playwright"));
const origin="https://feelmalawi.com/",revision="c89aab27f8fd654fb749c1b065916410523a6d7a";
const raw="https://raw.githubusercontent.com/Feel-Malawi/malawiguide/"+revision+"/";
const hash=buffer=>crypto.createHash("sha256").update(buffer).digest("hex");
async function bytes(url){const res=await fetch(url,{signal:AbortSignal.timeout(20000),cache:"no-store"});assert.equal(res.status,200,url);return Buffer.from(await res.arrayBuffer())}
const pages=["index.html","design-v7.html","wildlife.html","taste.html","flora.html","history.html","deep-time/index.html","culture/the-unseen/index.html","extraordinary-stories/index.html","live/live.js","live/live.css","live/snapshot.json","editorial.json","social-queue.json","design-v5.html","design-v6.html","sitemap.xml"];
const guides=[["wildlife.html","Wild by"],["taste.html","A taste of"],["flora.html","Rooted"],["history.html","Every land"],["deep-time/index.html","Before time"],["culture/the-unseen/index.html","The unseen Malawi"],["extraordinary-stories/index.html","Stranger"]];
const spaRoutes=["home","discover","stay","top10","attractions","experiences","itineraries","journal","news","thandi","thandi/features","music","essentials","food-culture","conservation","giving-back","social","sitemap"];
async function fullAudit(){
 const failures=[],matches=[];
 for(const p of pages){try{const [served,source]=await Promise.all([bytes(origin+p+"?qa="+revision),bytes(raw+p)]);const ok=hash(served)===hash(source);matches.push({path:p,match:ok});console.log("PUBLIC_HTTP_MATCH "+p+" "+ok);if(!ok)failures.push("revision drift: "+p)}catch(e){failures.push("HTTP "+p+": "+String(e))}}

 for(const p of ["editorial/history-sprint1.html","editorial/history-sprint1.json","editorial/culture-sprint1.html","editorial/culture-sprint1.json"]){try{const r=await fetch(origin+p+"?qa="+revision,{signal:AbortSignal.timeout(15000),cache:"no-store"});console.log("PRIVATE_DRAFT_HTTP "+p+" "+r.status);if(r.status!==404)failures.push("draft still reachable "+p+" "+r.status)}catch(e){failures.push("privacy probe "+p+" "+String(e))}}
 try{const queue=JSON.parse((await bytes(origin+"social-queue.json?qa="+revision)).toString());assert.equal(queue.items.length,0);assert.equal(queue.privateDraftCustody,true);const feed=JSON.parse((await bytes(origin+"editorial.json?qa="+revision)).toString());assert.equal(feed.articles.length,9);assert.ok(feed.articles.every(a=>a.author==="Thandiwe Kaira"&&a.editorialScope==="neutral_tourism"&&a.publicationStatus==="published"&&a.owners?.length===2&&a.owners.includes("Thandiwe Kaira")&&a.owners.includes("Feel Malawi")));const wildlife=(await bytes(origin+"wildlife.html?qa="+revision)).toString();for(const key of ['"visual_brief":','"publication_date":null','"carousel":','"reel":'])assert.ok(!wildlife.includes(key),"Wildlife draft field exposed "+key);console.log("PRIVATE_QUEUE_AND_PUBLIC_BRAND_PASS "+JSON.stringify({publicQueueItems:0,feedArticles:feed.articles.length,authors:[...new Set(feed.articles.map(a=>a.author))],wildlifeDraftFields:false}))}catch(e){failures.push("privacy/brand "+String(e))}

 const browser=await chromium.launch({channel:"chrome",headless:true});
 const results=[],externalInventory=new Set(),imageInventory=new Set(),videoInventory=new Set();
 try {
  for(const [name,viewport,entry] of [["desktop",{width:1440,height:900},"index.html"],["mobile",{width:390,height:844},"design-v7.html"]]){
   const page=await browser.newPage({viewport,isMobile:name==="mobile",hasTouch:name==="mobile",reducedMotion:"reduce"});page.setDefaultTimeout(9000);
   let scope="home";const errors=[];page.on("pageerror",e=>errors.push({scope,error:String(e.message||e)}));
   // Structural browser coverage only: avoid bulk third-party photo/video requests.
   await page.route("**/*",route=>["image","media","font"].includes(route.request().resourceType())?route.abort():route.continue());
   const one=async(label,fn)=>{try{const data=await fn();results.push({viewport:name,test:label,pass:true,data});console.log("CHECKPOINT_PASS "+name+" "+label+" "+JSON.stringify(data??{}))}catch(e){results.push({viewport:name,test:label,pass:false,error:String(e)});failures.push(name+" "+label+" "+String(e));console.log("CHECKPOINT_FAIL "+name+" "+label+" "+String(e))}};
   const measure=()=>page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,heading:document.querySelector("#app h1, main h1, h1")?.textContent?.trim()||"",textLength:(document.querySelector("#app")||document.body).innerText.trim().length}));
   const collectMedia=async()=>{if(name!=="desktop")return;const m=await page.evaluate(()=>({images:[...document.querySelectorAll("img[src]")].map(x=>x.currentSrc||x.src).filter(u=>/^https?:/.test(u)),videos:[...document.querySelectorAll("video[src],video source[src],iframe[data-mg73-src],iframe[src]")].map(x=>x.getAttribute("data-mg73-src")||x.src).filter(u=>/^https?:/.test(u)),external:[...document.querySelectorAll('a[href^="https://"]')].map(x=>x.href).filter(u=>!u.startsWith(location.origin))}));for(const u of m.images)imageInventory.add(u);for(const u of m.videos)videoInventory.add(u);for(const u of m.external)externalInventory.add(u)};
   const navigate=async p=>{scope=p;const r=await page.goto(origin+p+"?qa="+revision,{waitUntil:"domcontentloaded",timeout:25000});assert.equal(r.status(),200);};
   await one("home",async()=>{await navigate(entry);await page.waitForSelector("#app .mg7-home",{state:"attached"});const d=await measure();assert.ok(d.textLength>400);assert.ok(d.scrollWidth<=d.width+3,"horizontal overflow "+d.scrollWidth);const info=await page.evaluate(()=>({welcomeAfterPlaces:!!document.querySelector(".mg7-places + .mg7-culture"),rootMap:!!document.querySelector(".mg7-home-map"),wildlife:!!document.querySelector('#app a[href="wildlife.html"]'),persona:document.body.innerText.includes("THANDIWE")||document.body.innerText.includes("Thandiwe")}));assert.ok(info.rootMap);assert.ok(info.wildlife);assert.ok(info.persona);return {...d,...info}});
   await one("hamburger",async()=>{await page.locator("#menuBtn").click();await page.locator("#closeMenu").waitFor({state:"visible"});const links=await page.evaluate(()=>[...document.querySelectorAll('a[href="wildlife.html"],a[href="taste.html"],a[href="extraordinary-stories/"],a[href="flora.html"]')].map(a=>a.getAttribute("href")));for(const p of ["wildlife.html","taste.html","extraordinary-stories/","flora.html"])assert.ok(links.includes(p),p+" menu link missing");await page.locator("#closeMenu").click();return {links:[...new Set(links)]}});
   for(const route of spaRoutes)await one("route:"+route,async()=>{scope=route;await page.evaluate(r=>{location.hash="#/"+r},route);await page.waitForFunction(r=>document.body.dataset.mg7Route===r.split("/")[0],route,{timeout:6000});const d=await measure();assert.ok(d.textLength>80);assert.ok(!(await page.locator("#app").innerText()).includes("This page is not available."));assert.ok(d.scrollWidth<=d.width+3,"horizontal overflow "+d.scrollWidth);if(route==="sitemap"){const urls=await page.evaluate(()=>[...document.querySelectorAll("#app a")].map(x=>x.getAttribute("href")));for(const p of ["wildlife.html","taste.html","extraordinary-stories/","flora.html","deep-time/","culture/the-unseen/"])assert.ok(urls.includes(p),p+" site directory missing");}if(route==="thandi")assert.ok((await page.locator("#app").innerText()).includes("Two distinct editorial channels"));if(route==="giving-back")assert.equal(await page.locator(".fm-give-card").count(),10);if(route==="social")assert.ok((await page.locator("#app").innerText()).includes("Independent creator sources"));return d});
   for(const [p,needle] of guides)await one("guide:"+p,async()=>{await navigate(p);await page.waitForSelector("h1",{state:"attached"});const d=await measure();assert.ok(d.heading.toLowerCase().replace(/\s+/g," ").includes(needle.toLowerCase().replace(/\s+/g," "))||d.heading.toLowerCase().replace(/\s+/g,"").includes(needle.toLowerCase().replace(/\s+/g,"")),d.heading);assert.ok(d.textLength>500);assert.ok(d.scrollWidth<=d.width+3,"horizontal overflow "+d.scrollWidth);const data=await page.evaluate(()=>({internalAnchors:[...document.querySelectorAll('a[href^="#"]')].map(a=>a.getAttribute("href")).filter(x=>x.length>1&&!x.startsWith("#/")),imageElements:document.querySelectorAll("img").length,back:!![...document.querySelectorAll("a[href]")].find(a=>/index\.html|^\.\.\/(?:\.\.\/)?#|^\.\.\/$|design-v7\.html/.test(a.getAttribute("href")))}));assert.ok(await page.locator(".fm-editorial-byline").count());assert.ok(await page.locator('meta[name="robots"][content*="noindex"]').count());await collectMedia();return {...d,images:data.imageElements,anchorCount:data.internalAnchors.length,backLink:data.back}});

   await one("all-reachable-SPA",async()=>{
    await navigate(entry);
    const getRoutes=()=>page.evaluate(()=>[...new Set([...document.querySelectorAll('a[href^="#/"]')].map(a=>{try{return decodeURIComponent(a.hash.slice(2))}catch{return ""}}).filter(Boolean))]);
    const queue=[...new Set([...spaRoutes,...await getRoutes()])],seen=new Set(),problems=[],overflow=[],external=new Set();
    for(let i=0;i<queue.length&&i<400;i++){const route=queue[i];if(seen.has(route))continue;seen.add(route);scope=route;
     try{if(route==="history"){await page.goto(origin+entry+"?qa="+revision+"#/history",{waitUntil:"domcontentloaded",timeout:12000});await page.waitForFunction(()=>location.pathname.endsWith("/history.html"),{},{timeout:8000});await page.waitForSelector("h1",{state:"attached"});await navigate(entry);continue;}if(route==="hero-review"){continue;}await page.evaluate(r=>{location.hash="#/"+r},route);await page.waitForFunction(r=>decodeURIComponent(location.hash)==="#/"+r&&document.body.dataset.mg7Route===r.split("/")[0],route,{timeout:3500});await page.waitForTimeout(15);
      const v=await page.evaluate(()=>({len:document.querySelector("#app")?.innerText.trim().length||0,missing:document.querySelector("#app")?.innerText.includes("This page is not available."),width:document.documentElement.scrollWidth,viewport:innerWidth,external:[...document.querySelectorAll('#app a[href^="https://"]')].map(a=>a.href)}));if(v.len<20||v.missing)throw Error("empty or not found");if(v.width>v.viewport+3)overflow.push({route,width:v.width,viewport:v.viewport});for(const u of v.external)external.add(u);await collectMedia();for(const r of await getRoutes())if(!queue.includes(r))queue.push(r);
     }catch(e){problems.push({route,error:String(e)})}
    }
    const result={checked:seen.size,queued:queue.length,routeFailures:problems,overflow,externalLinksInventoried:external.size};console.log("FULL_ROUTE_AUDIT "+name+" "+JSON.stringify(result));assert.ok(queue.length<=400,"crawl bounded");assert.equal(problems.length,0,JSON.stringify(problems));if(overflow.length)console.log("VIEWPORT_SNAGS "+name+" "+JSON.stringify(overflow));return result;
   });
   await one("journal-feed-ownership",async()=>{await navigate(entry);await page.evaluate(()=>location.hash="#/journal");await page.waitForFunction(()=>document.querySelectorAll('[data-edition="journal"] .edition-card').length===9,{},{timeout:12000});const cards=await page.locator('[data-edition="journal"] .edition-card').allTextContents();assert.ok(cards.every(t=>t.includes("By Thandiwe Kaira")&&t.includes("Co-owned with Feel Malawi")));await page.evaluate(()=>location.hash="#/thandi");await page.waitForFunction(()=>document.querySelectorAll('[data-edition^="thandi:"] .edition-card').length===9,{},{timeout:8000});return {journal:cards.length,thandiwe:9,neutralOnly:true}});
   await one("live-panel",async()=>{await navigate(entry);const snapshot=JSON.parse((await bytes(origin+"live/snapshot.json?qa="+revision)).toString());assert.equal(snapshot.locations.length,16);await page.locator("#mg-live-bar .ml-header-toggle").click();await page.locator("#ml-weather-dropdown").waitFor({state:"visible"});await page.waitForFunction(()=>document.querySelectorAll("#ml-weather-dropdown .ml-dropdown-tile").length===16);await page.locator("#ml-weather-dropdown .ml-dropdown-full").click();await page.locator("#mg-live-panel").waitFor({state:"visible"});await page.waitForFunction(()=>document.querySelectorAll("#ml-weather .ml-grid .ml-tile").length===16,{},{timeout:10000});await page.locator("#mg-live-panel").getByRole("button",{name:"Close",exact:true}).click();return {locations:16,generatedAt:snapshot.generated_at,ageHours:Math.round((Date.now()-Date.parse(snapshot.generated_at))/360000)/10}});
   for(const old of ["design-v5.html","design-v6.html"])await one("redirect:"+old,async()=>{scope=old;await page.goto(origin+old+"?qa="+revision+"#/journal",{waitUntil:"domcontentloaded",timeout:25000});await page.waitForFunction(()=>location.pathname.endsWith("/index.html")&&location.hash==="#/journal",{},{timeout:8000});await page.waitForSelector("#app",{state:"attached"});return {redirected:true,hash:await page.evaluate(()=>location.hash)}});

   console.log("CHECKPOINT_PAGE_ERRORS "+name+" "+JSON.stringify(errors));if(errors.length)failures.push(...errors.map(e=>name+" "+e.scope+" "+e.error));
   await page.close();
  }
 }finally{await browser.close()}
 console.log("OVERALL_V2_INVENTORY "+JSON.stringify({external:externalInventory.size,images:imageInventory.size,videoReferences:videoInventory.size}));

 const repaired=[
  "https://www.malawi.si/Malawi/Chindongo/Chindongo%20saulosi/slides/Chindongo%20saulosi%20%27Taiwanee%20Reef%27.html",
  "https://malawi.si/MalawiByLocations/Lundo%20Island/slides/Genyochromis%20mento%20%27Lundo%20Island%27.html",
  "https://tanzaniabirds.net/African_birds/swallow_montane_blue/blue.htm",
  "https://lindianresources.com.au/projects/kangankunde/"
 ];
 for(const u of repaired){
  assert.ok(externalInventory.has(u)||[...externalInventory].some(x=>decodeURI(x)===decodeURI(u)), "repaired link absent "+u);
  try{const r=await fetch(u,{method:"HEAD",redirect:"follow",signal:AbortSignal.timeout(6000)});console.log("REPAIRED_SOURCE_PROBE "+JSON.stringify({url:u,status:r.status}));if([404,410].includes(r.status))failures.push("still unavailable "+u)}catch(e){console.log("REPAIRED_SOURCE_PROBE "+JSON.stringify({url:u,status:"unverified",error:String(e)}))}
 }
 console.log("OVERALL_V2_SUMMARY "+JSON.stringify({revision,httpMatches:matches.filter(x=>x.match).length,httpTotal:pages.length,desktop:results.filter(x=>x.viewport==="desktop"&&x.pass).length,mobile:results.filter(x=>x.viewport==="mobile"&&x.pass).length,checks:results.length,failures,mediaDelivery:"PREVIOUS_IDENTICAL_IMAGE_REFERENCES_PROBE",externalPlayback:"PREVIOUS_NATIVE_PROBE"}));
 assert.equal(failures.length,0,JSON.stringify(failures));
}

/* Scoped recovery QA — same isolated workflow, no production mutations.
 * Full legacy regression suite retained as opt-in FM_QA_FULL=1.
 */
async function weatherAudit(){
 const expected=await bytes(raw+"live/snapshot.json");
 const served=await bytes(origin+"live/snapshot.json?qa="+revision);
 assert.equal(hash(served),hash(expected),"production snapshot differs from pinned release");
 const snapshot=JSON.parse(served.toString());
 assert.equal(snapshot.weather_acquisition.run_id,48074881842);
 assert.equal(snapshot.locations.length,16);
 assert.equal(snapshot.locations.reduce((n,x)=>n+x.forecast.reduce((k,y)=>k+y.hour.length,0),0),1152);
 assert.ok(Date.now()-Date.parse(snapshot.generated_at)<14*3600000);
 const script=await bytes(origin+"live/live.js?qa="+revision);
 assert.equal(hash(script),hash(await bytes(raw+"live/live.js")),"weather script differs from release");
 const ids=snapshot.locations.map(x=>x.id);
 console.log("PUBLIC_WEATHER_HTTP_PASS "+JSON.stringify({revision,generatedAt:snapshot.generated_at,locations:16,hourly:1152,snapshotSHA256:hash(served)}));
 const direct=[["cape-maclear","cape-maclear"],["mangochi-boadzulu-island","mangochi"],["likoma-island","likoma"],["nkhata-bay","nkhata-bay"],["senga-bay","senga-bay"],["chintheche","chintheche"],["karonga-cultural-and-museum-centre","karonga"],["mount-mulanje","mulanje"],["zomba-plateau","zomba"],["nyika-national-park","nyika"],["viphya-highlands","viphya"],["liwonde-national-park","liwonde"],["majete-wildlife-reserve","majete"],["nkhotakota-wildlife-reserve","nkhotakota"],["lilongwe","lilongwe"],["blantyre","blantyre"]];
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const results=[];
 try{
 for(const [name,viewport] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]]){
  const page=await browser.newPage({viewport,isMobile:name==="mobile",hasTouch:name==="mobile",reducedMotion:"reduce"});
  page.setDefaultTimeout(9000);
  const errors=[];page.on("pageerror",e=>errors.push(String(e.message||e)));
  await page.route("**/*",route=>["image","media","font"].includes(route.request().resourceType())?route.abort():route.continue());
  const resp=await page.goto(origin+"?qa="+revision,{waitUntil:"domcontentloaded",timeout:25000});assert.equal(resp.status(),200);
  assert.equal(new URL(page.url()).hostname,"feelmalawi.com");
  await page.waitForFunction(()=>{const a=[...document.querySelectorAll(".ml-header-summary b")];return a.length===3&&a.every(x=>/-?\d+°/.test(x.textContent))});
  await page.locator("#mg-live-bar .ml-header-toggle").click();
  await page.locator("#ml-weather-dropdown").waitFor({state:"visible"});
  await page.waitForFunction(()=>{const a=[...document.querySelectorAll(".ml-dropdown-tile")];return a.length===16&&a.every(x=>/-?\d+°/.test(x.querySelector("b")?.textContent||"")&&x.textContent.includes("Forecast"))});
  const tiles=await page.locator(".ml-dropdown-tile").evaluateAll(xs=>xs.map(x=>({id:x.dataset.forecastId,value:x.querySelector("b").textContent})));
  assert.deepEqual(tiles.map(x=>x.id),ids);
  for(const t of tiles){const row=snapshot.locations.find(x=>x.id===t.id);const now=Date.now();const hour=row.forecast.flatMap(x=>x.hour).reduce((a,b)=>Math.abs(Date.parse(b.valid_at)-now)<Math.abs(Date.parse(a.valid_at)-now)?b:a);assert.equal(t.value.trim(),Math.round(hour.temp_c)+"°",t.id);}
  await page.locator("#ml-weather-dropdown .ml-dropdown-full").click();
  await page.locator("#mg-live-panel").waitFor({state:"visible"});
  await page.waitForFunction(()=>{const a=[...document.querySelectorAll("#ml-weather .ml-grid .ml-temp")];return a.length===16&&a.every(x=>/-?\d+(?:\.\d+)?°C/.test(x.textContent))});
  assert.equal(await page.locator("#ml-map-section svg").count(),1);
  let details=0;
  for(let i=0;i<ids.length;i++){
   await page.locator("#ml-weather .ml-grid .ml-tile").nth(i).click();
   await page.waitForFunction(()=>document.querySelectorAll("#ml-detail .ml-hour").length>=48);
   const hours=await page.locator("#ml-detail .ml-hour").count();
   assert.equal(hours,72,ids[i]);
   details++;
  }
  await page.locator("#mg-live-panel").getByRole("button",{name:"Close",exact:true}).click();
  const zoneFailures=[],zones=[];
  for(const [slug,id] of direct){
   await page.evaluate(slug=>{location.hash="#/place/"+slug},slug);
   try{await page.waitForFunction(id=>{const el=document.querySelector("[data-ml-zone]");return el?.dataset.weatherStatus==="forecast"&&el.dataset.weatherReference===id&&/-?\d+°/.test(el.querySelector("strong")?.textContent||"")},id,{timeout:3500});zones.push(id);}catch(e){zoneFailures.push({slug,id,error:String(e).slice(0,200)});}
  }
  const result={viewport:name,header:3,dropdown:tiles.length,map:1,details,zones:zones.length,zoneFailures,pageErrors:errors};
  console.log("WEATHER_BROWSER_RESULT "+JSON.stringify(result));results.push(result);
  await page.close();
 }
 }finally{await browser.close()}
 assert.ok(results.length===2&&results.every(r=>r.dropdown===16&&r.details===16&&r.zones===16&&r.zoneFailures.length===0&&r.pageErrors.length===0),JSON.stringify(results));
 console.log("WEATHER_PUBLIC_QA_PASS "+JSON.stringify({revision,desktop:results[0],mobile:results[1]}));
}
/* Responsive header test: same isolated QA runner, candidate served only in browser until deployed. */
async function responsiveHeaderAudit(){
 const fs=require("node:fs"),candidate=fs.readFileSync("live/live.js"),publicScript=await bytes(origin+"live/live.js?responsiveqa="+Date.now());
 const deployed=hash(candidate)===hash(publicScript);
 const live=JSON.parse((await bytes(origin+"live/snapshot.json?responsiveqa="+Date.now())).toString());
 assert.equal(live.locations.length,16);
 assert.ok(Date.now()-Date.parse(live.generated_at)<14*3600000);
 const browser=await chromium.launch({channel:"chrome",headless:true}),results=[];
 try{
  for(const [mode,widths] of [["mobile",[320,390,680]],["desktop",[768,1024,1440,1920,2560]]]){
   const page=await browser.newPage({viewport:{width:widths[0],height:850},isMobile:mode==="mobile",hasTouch:mode==="mobile",reducedMotion:"reduce"}),errors=[];
   page.on("pageerror",e=>errors.push(String(e.message||e)));
   await page.route("**/*",route=>{const u=new URL(route.request().url());if(!deployed&&u.hostname==="feelmalawi.com"&&u.pathname==="/live/live.js")return route.fulfill({status:200,contentType:"application/javascript",body:candidate});return ["image","media","font"].includes(route.request().resourceType())?route.abort():route.continue()});
   await page.goto(origin+"?responsiveqa="+Date.now(),{waitUntil:"domcontentloaded",timeout:25000});
   await page.waitForFunction(()=>document.querySelectorAll(".ml-header-cell").length===16&&[...document.querySelectorAll(".ml-header-cell b")].every(x=>/-?\d+°/.test(x.textContent)),{},{timeout:20000});
   const counts=[];
   for(const width of widths){
    await page.setViewportSize({width,height:850});await page.waitForTimeout(250);
    const d=await page.evaluate(()=>{
     const s=document.querySelector(".ml-header-summary"),bar=document.querySelector("#mg-live-bar"),brand=document.querySelector("#brand"),tools=document.querySelector("header.top .tools");
     const all=[...s.children],shown=all.filter(c=>!c.hidden),hidden=all.filter(c=>c.hidden),r=s.getBoundingClientRect(),b=bar.getBoundingClientRect(),l=brand.getBoundingClientRect(),t=tools.getBoundingClientRect(),gap=parseFloat(getComputedStyle(s).columnGap)||0;
     const used=shown.reduce((n,c)=>n+c.getBoundingClientRect().width,0)+Math.max(0,shown.length-1)*gap;
     let next=null;if(hidden[0]){hidden[0].hidden=false;next=hidden[0].getBoundingClientRect().width;hidden[0].hidden=true}
     return {viewport:innerWidth,barWidth:b.width,summaryWidth:r.width,visible:shown.length,declared:Number(s.dataset.visibleCount),used,next,gap,logoRight:l.right,barLeft:b.left,barRight:b.right,menuLeft:t.left,all:all.length,overlap:shown.some(c=>{const x=c.getBoundingClientRect();return x.left<r.left-1||x.right>r.right+1}),maxWidth:getComputedStyle(bar).maxWidth};
    });
    assert.equal(d.all,16);assert.equal(d.visible,d.declared);assert.ok(d.visible>=1,JSON.stringify(d));assert.ok(d.barLeft>=d.logoRight-1&&d.barRight<=d.menuLeft+1,JSON.stringify(d));assert.equal(d.overlap,false,JSON.stringify(d));assert.equal(d.maxWidth,"none");
    assert.ok(d.used<=d.summaryWidth+1,JSON.stringify(d));
    if(d.next!==null)assert.ok(d.used+(d.visible?d.gap:0)+d.next>d.summaryWidth-1,JSON.stringify(d));
    counts.push(d.visible);results.push({...d,mode});console.log("RESPONSIVE_HEADER_VIEWPORT "+JSON.stringify({...d,mode}));
   }
   assert.ok(counts.every((n,i)=>i===0||n>=counts[i-1]),JSON.stringify(counts));
   await page.locator("#mg-live-bar .ml-header-toggle").click();
   await page.waitForFunction(()=>document.querySelectorAll("#ml-weather-dropdown .ml-dropdown-tile").length===16);
   await page.keyboard.press("Escape");assert.equal(await page.locator("#ml-weather-dropdown").isVisible(),false);assert.equal(errors.length,0,JSON.stringify(errors));await page.close();
  }
 }finally{await browser.close()}
 assert.ok(results.at(-1).visible>results[0].visible&&results.at(-1).visible>3,JSON.stringify(results));
 console.log("RESPONSIVE_HEADER_QA_PASS "+JSON.stringify({mode:deployed?"PRODUCTION":"STAGING",candidateSHA256:hash(candidate),counts:results.map(x=>[x.viewport,x.visible]),allDropdown:16}));
}

// One-off master release audit, independent of weather data age.
// Read-only requests; no analytics credentials, no external media playback.
async function masterReleaseAudit(){
 const pin="f569f976abc21cd9a2efd47d5951ce1948bc5c50",root="https://feelmalawi.com/",src="https://raw.githubusercontent.com/Feel-Malawi/malawiguide/"+pin+"/";
 const tests=[],test=async(name,fn)=>{try{const result=await fn();tests.push({name,pass:true,result});console.log("MASTER_PASS "+name+" "+JSON.stringify(result));}catch(e){tests.push({name,pass:false,error:String(e)});console.log("MASTER_FAIL "+name+" "+String(e));}};
 await test("public-revision",async()=>{const files=["index.html","design-v7.html","live/live.js","editorial.json","sitemap.xml","robots.txt","editorial-policy/index.html","journal/index.html"];const checks=await Promise.all(files.map(async p=>({p,match:hash(await bytes(root+p+"?masterqa="+pin))===hash(await bytes(src+p))})));assert.ok(checks.every(x=>x.match),JSON.stringify(checks));return checks});
 await test("redirects",async()=>{let out=[];for(const u of ["http://feelmalawi.com/","https://www.feelmalawi.com/"]){const r=await fetch(u,{redirect:"follow",signal:AbortSignal.timeout(15000)});out.push({url:u,status:r.status,final:r.url});assert.equal(r.status,200);assert.equal(new URL(r.url).origin,"https://feelmalawi.com");}return out});
 await test("operational-files-not-served",async()=>{let results=[];for(const p of ["operations/2026-12-08-launch-master-checkpoint.json","tools/build_public_articles.mjs",".aihq/project-link.json"]){let r=await fetch(root+p,{signal:AbortSignal.timeout(12000)});results.push([p,r.status]);assert.equal(r.status,404,p);}return results});
 await test("public-sitemap",async()=>{const xml=(await bytes(root+"sitemap.xml")).toString();const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);assert.equal(urls.length,19);assert.equal(new Set(urls).size,19);const results=await Promise.all(urls.map(async u=>{let r=await fetch(u,{signal:AbortSignal.timeout(20000)}),s=await r.text();return {url:u,status:r.status,canonical:s.includes('href="'+u+'"'),noindex:/noindex,nofollow/.test(s)};}));assert.ok(results.every(x=>x.status===200&&x.canonical&&x.noindex),JSON.stringify(results));return results});
 await test("public-dns",async()=>{const answers={};for(const type of ["A","DS","MX","TXT"]){const r=await fetch("https://dns.google/resolve?name=feelmalawi.com&type="+type,{signal:AbortSignal.timeout(12000)});assert.equal(r.status,200);let j=await r.json();answers[type]={status:j.Status,validated:j.AD,records:j.Answer?.map(x=>({type:x.type,data:x.data}))??[]};}assert.ok(answers.A.records.length>0);return answers});
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{for(const [name,width] of [["mobile",390],["desktop",1440]]){
 await test("browser-"+name,async()=>{const page=await browser.newPage({viewport:{width,height:844},reducedMotion:"no-preference",isMobile:name==="mobile",hasTouch:name==="mobile"});let errors=[],requests=[],phase="initial";page.on("pageerror",e=>errors.push(String(e.message)));const optional=u=>/^(player\.vimeo\.com|www\.youtube-nocookie\.com|unpkg\.com|tile\.openstreetmap\.org)$/.test(new URL(u).hostname)||/upload\.wikimedia\.org.*\.webm/.test(u);try{
 await page.route("**/*",route=>{const r=route.request(),u=r.url();if(optional(u)){requests.push({phase,host:new URL(u).hostname});return route.abort()}if(["image","media","font"].includes(r.resourceType()))return route.abort();return route.continue()});
 let resp=await page.goto(root+"?masterqa="+pin,{waitUntil:"domcontentloaded",timeout:25000});assert.equal(resp.status(),200);await page.waitForSelector("#app .mg7-home",{state:"attached"});await page.waitForTimeout(600);const initial=await page.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,title:document.title,privacy:!!document.querySelector('a[href="editorial-policy/"]'),journal:!!document.querySelector('a[href="journal/"]'),timing:performance.getEntriesByType("navigation").map(x=>({ttfb:Math.round(x.responseStart),dom:Math.round(x.domContentLoadedEventEnd)}))}));assert.ok(initial.scroll<=initial.w+3,JSON.stringify(initial));assert.ok(initial.privacy&&initial.journal);assert.equal(requests.length,0,JSON.stringify(requests));
 phase="films-opt-in";await page.locator(".mg7-hero-credit [data-mg73-motion]").click();await page.waitForTimeout(500);assert.ok(requests.some(r=>r.phase===phase&&r.host==="player.vimeo.com"));await page.locator(".mg7-hero-credit [data-mg73-motion]").click();
 phase="cameras-opt-in";const camera=page.locator(".ml-camera-placeholder").first();await camera.scrollIntoViewIfNeeded();await camera.click();await page.waitForTimeout(500);assert.ok(requests.some(r=>r.phase===phase&&r.host==="www.youtube-nocookie.com"));
 phase="map-before-click";await page.evaluate(()=>location.hash="#/attractions");await page.waitForSelector("#mg-map-load",{state:"visible"});await page.waitForTimeout(300);assert.ok(!requests.some(r=>r.phase===phase&&r.host==="unpkg.com"));
 phase="map-opt-in";await page.locator("#mg-map-load").click();await page.waitForTimeout(500);assert.ok(requests.some(r=>r.phase===phase&&r.host==="unpkg.com"));assert.deepEqual(errors,[]);return {initial,optionalRequests:requests,errors,coverage:"structural; image/media blocked; no Lighthouse or playback claim"};
 }finally{await page.close()}});}}finally{await browser.close()}
 console.log("MASTER_RELEASE_SUMMARY "+JSON.stringify({pin,tests}));assert.ok(tests.every(t=>t.pass),"One or more release checks failed");
}


// One-off local Lighthouse lab run; no PageSpeed API key or metered provider.
async function masterPerformanceAudit(){
 const fs=require("node:fs"),cp=require("node:child_process"),dir=path.join(process.env.RUNNER_TEMP,"malawi-lighthouse");
 fs.mkdirSync(dir,{recursive:true});
 cp.execFileSync("npm",["install","--prefix",dir,"--no-audit","--no-fund","--ignore-scripts","lighthouse@12.6.0"],{stdio:"inherit",timeout:60000});
 const binary=path.join(dir,"node_modules","lighthouse","cli","index.js"),out=[];
 for(const mode of ["mobile","desktop"]){
  const filename=path.join(dir,mode+".json"),args=[binary,"https://feelmalawi.com/","--only-categories=performance","--output=json","--output-path="+filename,"--quiet","--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage","--max-wait-for-load=45000"];
  if(mode==="desktop")args.push("--preset=desktop");
  cp.execFileSync(process.execPath,args,{stdio:"inherit",timeout:95000});
  const j=JSON.parse(fs.readFileSync(filename,"utf8"));assert.ok(!j.runtimeError,JSON.stringify(j.runtimeError));const metrics={};for(const k of ["first-contentful-paint","largest-contentful-paint","speed-index","total-blocking-time","cumulative-layout-shift","total-byte-weight","server-response-time"]){const a=j.audits[k];metrics[k]={numeric:a?.numericValue,display:a?.displayValue};}
  const opportunities=Object.values(j.audits).filter(a=>a.details?.type==="opportunity"&&a.details?.overallSavingsMs>0).map(a=>({id:a.id,ms:a.details.overallSavingsMs,bytes:a.details.overallSavingsBytes??0,items:a.details.items?.slice(0,6).map(i=>({url:i.url,totalBytes:i.totalBytes,wastedBytes:i.wastedBytes,wastedMs:i.wastedMs}))})).sort((a,b)=>b.ms-a.ms).slice(0,8);
  const resources=(j.audits["network-requests"]?.details?.items??[]).map(x=>({url:x.url,bytes:x.transferSize,type:x.resourceType})).sort((a,b)=>b.bytes-a.bytes).slice(0,12);
  if(mode==='mobile'){const compact={};for(const k of ['largest-contentful-paint-element','lcp-breakdown','lcp-discovery','mainthread-work-breakdown','bootup-time','long-tasks','third-party-summary','diagnostics']){const a=j.audits[k];if(a)compact[k]={display:a.displayValue,numeric:a.numericValue,items:(a.details?.items??[]).slice(0,12)};}console.log('FM_MOBILE_DIAGNOSTICS '+JSON.stringify(compact));}
  const result={mode,version:j.lighthouseVersion,fetchTime:j.fetchTime,finalUrl:j.finalDisplayedUrl??j.finalUrl,score:Math.round(j.categories.performance.score*100),metrics,opportunities,resources};out.push(result);console.log("MASTER_LIGHTHOUSE "+JSON.stringify(result));
 }
 assert.equal(out.length,2);console.log("MASTER_LIGHTHOUSE_COMPLETE "+JSON.stringify(out.map(x=>({mode:x.mode,score:x.score}))));
}


// One-off responsive image derivatives. Public, already attributed local originals only.
// Read-only QA runner, transfer encoded WebP bytes through bounded diagnostic log chunks.
async function masterImageDerivatives(){
 const fs=require("node:fs"),cp=require("node:child_process"),dir=path.join(process.env.RUNNER_TEMP,"malawi-webp");
 fs.mkdirSync(dir,{recursive:true});
 cp.execFileSync("npm",["install","--prefix",dir,"--no-audit","--no-fund","sharp@0.33.5"],{stdio:"inherit",timeout:60000});
 const sharp=require(path.join(dir,"node_modules","sharp"));
 const pin="f569f976abc21cd9a2efd47d5951ce1948bc5c50",src="https://raw.githubusercontent.com/Feel-Malawi/malawiguide/"+pin+"/assets/images/commons-originals/";
 const items=[["elephants","acd08d41f43825c0707cf154cbadd2c7a4890bc615211cd1b13742febe53c19e.jpg",3909899],["lake","7435a298e808f1979d17afa2baf1fa39bddc45c532b08e59b24632b83af84278.jpg",2302715],["nyika","de8205cd8c644aed3839b7134a2f9eedfa36df4fd2614ba07e4c6ce52348b371.jpg",2019895]];
 for(const [key,file,expected] of items){
  const original=await bytes(src+file);assert.equal(original.length,expected,"source length changed");
  const sourceMeta=await sharp(original).metadata();
  const data=await sharp(original).rotate().resize({width:1600,height:1600,fit:"inside",withoutEnlargement:true}).webp({quality:84,effort:5}).toBuffer();
  const meta=await sharp(data).metadata();assert.equal(meta.format,"webp");assert.ok(Math.max(meta.width,meta.height)<=1600);assert.ok(data.length<original.length*.6);assert.ok(data.length<750000);
  const originalOriented=sourceMeta.orientation>=5&&sourceMeta.orientation<=8?[sourceMeta.height,sourceMeta.width]:[sourceMeta.width,sourceMeta.height];assert.ok(Math.abs(meta.width/meta.height-originalOriented[0]/originalOriented[1])<.006,"aspect ratio changed");
  const b64=data.toString("base64"),chunks=b64.match(/.{1,12000}/g);console.log("FM_WEBP_META "+JSON.stringify({key,file,originalBytes:original.length,newBytes:data.length,width:meta.width,height:meta.height,sourceWidth:sourceMeta.width,sourceHeight:sourceMeta.height,sha256:hash(data),chunks:chunks.length}));
  chunks.forEach((s,i)=>console.log("FM_WEBP_CHUNK "+key+" "+i+" "+s));
 }
 console.log("FM_WEBP_COMPLETE 3");
}


// Verify the exact deployed derivatives before reusing the same Lighthouse measurement.
async function masterPostOptimizationAudit(){
 const root="https://feelmalawi.com/",rev="ed376d09006395bdff449d13c5748bbe5efc1b4c",source="https://raw.githubusercontent.com/Feel-Malawi/malawiguide/"+rev+"/";
 const manifest=JSON.parse((await bytes(source+"assets/images/optimized-v1/manifest.json")).toString());
 const expected=hash(await bytes(source+"index.html"));let matched=false;
 for(let i=0;i<5;i++){try{matched=hash(await bytes(root+"index.html?verified="+rev))===expected;if(matched)break}catch{}await new Promise(r=>setTimeout(r,5000))}
 assert.ok(matched,"Production release not yet equal to optimized source");
 const checks=await Promise.all(manifest.assets.map(async a=>{const [webp,original]=await Promise.all([bytes(root+a.display),bytes(root+a.original)]);assert.equal(hash(webp),a.sha256);assert.equal(webp.length,a.display_bytes);assert.equal(original.length,a.old_bytes);return {photo:a.photo_key,webpBytes:webp.length,originalBytes:original.length,shaMatch:true}}));
 console.log("MASTER_OPTIMIZED_PUBLIC_PASS "+JSON.stringify({rev,checks}));
 await masterPerformanceAudit();
}


// Isolated candidate: exact current production HTML, mobile derivative bytes from this QA branch.
async function mobileDestinationImageAudit(){
 const fs=require('node:fs');const root='https://feelmalawi.com/';const dir=path.join(process.cwd(),'tools','qa-mobile-candidate');
 const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 const base=await bytes(root+'index.html'); assert.equal(hash(base),m.source_html_sha256,'main changed; rebase candidate rather than overwrite');
 const candidate=fs.readFileSync(path.join(dir,'index.html'));assert.equal(hash(candidate),m.candidate_html_sha256);assert.ok(candidate.toString().includes('noindex,nofollow'));
 const assets=new Map(m.assets.map(a=>[a.original,a]));const variants=new Map(m.assets.map(a=>[a.display_mobile,a]));const originalBytes=new Map();for(const a of m.assets){const b=await bytes(root+a.original);assert.equal(b.length,a.original_bytes);originalBytes.set(a.original,b);}
 for(const a of m.assets){const b=fs.readFileSync(a.display_mobile);assert.equal(hash(b),a.sha256);assert.equal(b.length,a.bytes);assert.ok(a.bytes<a.original_bytes);}
 const browser=await chromium.launch({channel:'chrome',headless:true});const findings=[];
 const routes=[['','assets/images/destinations/mangochi-hero-8028.jpeg'],['','assets/images/destinations/likoma-hero-01-owner.jpeg'],['','assets/images/destinations/thyolo-tea-hero-8716.jpeg'],['','assets/images/destinations/mount-mulanje-hero-8699.jpeg'],['#/place/likoma-island','assets/images/destinations/likoma-hero-01-owner.jpeg'],['#/place/mount-mulanje','assets/images/destinations/mount-mulanje-hero-8699.jpeg']];
 try{for(const width of [390,1440]){const results={};for(const mode of ['baseline','candidate']){
 const page=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
 try{await page.route('**/*',async r=>{const req=r.request(),u=new URL(req.url()),p=u.pathname.replace(/^\//,'');if(u.origin!==new URL(root).origin)return r.abort();if(req.resourceType()==='document'&&(!p||p==='index.html'))return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:mode==='candidate'?candidate:base});if(variants.has(p))return r.fulfill({status:200,contentType:'image/webp',body:fs.readFileSync(p)});if(originalBytes.has(p))return r.fulfill({status:200,contentType:'image/jpeg',body:originalBytes.get(p)});if(req.resourceType()==='image'&&!assets.has(p))return r.abort();if(['media','font'].includes(req.resourceType()))return r.abort();return r.continue();});
 await page.goto(root+'?mobile-image-qa='+mode,{waitUntil:'domcontentloaded',timeout:25000});await page.waitForSelector('#app .mg7-home',{state:'attached'});await page.addStyleTag({content:'*, *::before, *::after {animation:none!important;transition:none!important;scroll-behavior:auto!important}'});
 const data=[];for(const [route,original] of routes){if(route)await page.evaluate(h=>{location.hash=h},route);console.log('MOBILE_IMAGE_ROUTE '+JSON.stringify({route,width,mode,original}));const fig=page.locator('figure.photo[data-media-role][data-subject]:has(img[src="'+original+'"]):visible').first();await fig.waitFor({state:'visible',timeout:12000});await fig.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));const img=fig.locator('img[src="'+original+'"]').first();await img.evaluate(el=>{el.loading='eager'});const v=await img.evaluate(async el=>{await el.decode();const f=el.closest('figure'),ir=el.getBoundingClientRect(),fr=f.getBoundingClientRect(),s=getComputedStyle(el);return {src:new URL(el.currentSrc).pathname.slice(1),alt:el.alt,credit:f.querySelector('figcaption a')?.getAttribute('href'),w:ir.width,h:ir.height,fw:fr.width,fh:fr.height,fit:s.objectFit,pos:s.objectPosition,overflow:document.documentElement.scrollWidth-innerWidth,naturalWidth:el.naturalWidth,naturalHeight:el.naturalHeight};});const expected=mode==='candidate'&&width===390?assets.get(original).display_mobile:original;assert.equal(v.src,expected,JSON.stringify({route,width,mode,v}));assert.equal(v.credit,original,'original credit changed');assert.ok(v.naturalWidth>0&&v.naturalHeight>0&&v.w>0&&v.h>0,JSON.stringify({route,width,mode,v}));assert.ok(v.overflow<=3);data.push({route,original,...v});console.log('MOBILE_IMAGE_ROUTE_PASS '+JSON.stringify({route,width,mode,src:v.src,w:v.w,h:v.h}));}
 assert.deepEqual(errors,[]);results[mode]=data;
 }finally{await page.close();}}
 for(let i=0;i<routes.length;i++){const a=results.baseline[i],b=results.candidate[i];for(const k of ['w','h','fw','fh'])assert.ok(Math.abs(a[k]-b[k])<=1,JSON.stringify({route:a.route,width,k,baseline:a[k],candidate:b[k]}));for(const k of ['alt','credit','fit','pos'])assert.equal(a[k],b[k],JSON.stringify({route:a.route,width,k}));}
 findings.push({width,checks:results.candidate.length,originalsRetained:true,geometryParity:true,decoded:true,selected:results.candidate.map(x=>({route:x.route,src:x.src,naturalWidth:x.naturalWidth,naturalHeight:x.naturalHeight}))});
 console.log('MOBILE_IMAGE_CANDIDATE_PASS '+JSON.stringify(findings.at(-1)));
 }}finally{await browser.close()}
 console.log('MOBILE_IMAGE_CANDIDATE_COMPLETE '+JSON.stringify({base:m.revision_base,sourceSHA:m.source_html_sha256,candidateSHA:m.candidate_html_sha256,assets:m.assets.length,results:findings}));
}


async function mobileDestinationReleaseAudit(){
 const fs=require('node:fs');const m=JSON.parse(fs.readFileSync('tools/qa-mobile-candidate/manifest.json','utf8')),root='https://feelmalawi.com/';const expected=m.candidate_html_sha256;
 for(const name of ['index.html','design-v7.html'])assert.equal(hash(await bytes(root+name)),expected,name);
 const checks=await Promise.all(m.assets.map(async a=>{const [webp,original]=await Promise.all([bytes(root+a.display_mobile),bytes(root+a.original)]);assert.equal(hash(webp),a.sha256);assert.equal(webp.length,a.bytes);assert.equal(original.length,a.original_bytes);return {original:a.original,mobile:a.display_mobile,bytes:webp.length,originalBytes:original.length,shaMatch:true};}));
 console.log('MOBILE_IMAGE_PRODUCTION_PASS '+JSON.stringify({revision:'89b6a590ba5395cf7a2091776e088c970d14081c',checks}));await masterPerformanceAudit();
}


async function externalImageLocalizationAudit(){
 const fs=require('node:fs');const dir='tools/qa-external-candidate',m=JSON.parse(fs.readFileSync(dir+'/manifest.json','utf8')),base=await bytes(origin+'index.html'),candidate=fs.readFileSync(dir+'/index.html');assert.equal(hash(base),m.source_html_sha256);assert.equal(hash(candidate),m.candidate_html_sha256);assert.ok(candidate.toString().includes('noindex,nofollow'));
 const [lake,gule]=m.assets;const variants=new Map(m.assets.flatMap(a=>a.variants.map(v=>[v.path,v])));for(const [p,v] of variants){const b=fs.readFileSync(p);assert.equal(hash(b),v.sha256);assert.equal(b.length,v.size);}
 const originals=new Map();for(const a of m.assets){const b=await bytes(a.original_url);assert.equal(hash(b),a.original_sha256);originals.set(a.original_url,b);}
 const browser=await chromium.launch({channel:'chrome',headless:true});const findings=[];
 try{for(const width of [390,1440]){let baseline=null;for(const mode of ['baseline','candidate']){const page=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});const errors=[],external=[];page.on('pageerror',e=>errors.push(String(e.message)));
 try{await page.route('**/*',async r=>{const q=r.request(),url=q.url(),u=new URL(url),p=u.pathname.replace(/^\//,'');if(originals.has(url)){external.push(url);return r.fulfill({status:200,contentType:'image/jpeg',body:originals.get(url)});}if(u.origin!==new URL(origin).origin)return r.abort();if(q.resourceType()==='document'&&(!p||p==='index.html'))return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:mode==='candidate'?candidate:base});if(variants.has(p))return r.fulfill({status:200,contentType:'image/webp',body:fs.readFileSync(p)});if(['image','font','media'].includes(q.resourceType()))return r.abort();return r.continue();});
 await page.goto(origin+'?external-image-qa='+mode,{waitUntil:'domcontentloaded',timeout:25000});await page.waitForSelector('#app .mg7-home',{state:'attached'});await page.addStyleTag({content:'*, *::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'});
 const hero=page.locator('.mg7-hero-film').first();await hero.waitFor({state:'attached'});const hb=await hero.evaluate(async el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect(),url=s.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];const im=new Image();im.src=url;await im.decode();return {url,w:r.width,h:r.height,size:s.backgroundSize,pos:s.backgroundPosition,naturalW:im.naturalWidth,naturalH:im.naturalHeight};});
 const culture=page.locator('figure[data-placement="home/v7/culture"]:visible').first();await culture.waitFor({state:'visible',timeout:12000});await culture.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));const image=culture.locator('img').first();await image.evaluate(e=>{e.loading='eager'});const cb=await image.evaluate(async el=>{await el.decode();let s=getComputedStyle(el),r=el.getBoundingClientRect(),f=el.closest('figure');return {url:el.currentSrc,w:r.width,h:r.height,fit:s.objectFit,pos:s.objectPosition,alt:el.alt,credits:f.querySelector('figcaption')?.innerText,links:[...f.querySelectorAll('figcaption a')].map(a=>a.href),naturalW:el.naturalWidth,naturalH:el.naturalHeight};});
 assert.ok(hb.naturalW>0&&cb.naturalW>0&&cb.w>0);assert.deepEqual(errors,[]);const result={width,mode,hero:hb,culture:cb,external:external.length};
 if(mode==='baseline'){assert.equal(hb.url,lake.original_url);assert.equal(cb.url,gule.original_url);baseline=result;}else{const k=width===390?'mobile':'desktop';assert.equal(hb.url,origin+lake[k]);assert.equal(cb.url,origin+gule[k]);assert.equal(external.length,0);for(const part of ['hero','culture'])for(const dim of ['w','h'])assert.ok(Math.abs(result[part][dim]-baseline[part][dim])<=1,JSON.stringify({part,dim,baseline:baseline[part],actual:result[part]}));for(const key of ['size','pos'])assert.equal(hb[key],baseline.hero[key]);for(const key of ['fit','pos','alt'])assert.equal(cb[key],baseline.culture[key]);assert.deepEqual(cb.links,baseline.culture.links);assert.ok(cb.credits.includes('resized and encoded as WebP'));assert.ok(await page.locator('.mg7-hero-credit a[href="'+lake.source_url+'"]').count());findings.push(result);console.log('EXTERNAL_IMAGE_CANDIDATE_PASS '+JSON.stringify(result));}
 }finally{await page.close()}}}}finally{await browser.close()}
 console.log('EXTERNAL_IMAGE_CANDIDATE_COMPLETE '+JSON.stringify({checks:findings.length,base:m.base_revision,source:m.source_html_sha256,candidate:m.candidate_html_sha256}));assert.equal(findings.length,2);
}


async function externalImageReleaseAudit(){
 const fs=require('node:fs');const m=JSON.parse(fs.readFileSync('tools/qa-external-candidate/manifest.json','utf8'));for(const name of ['index.html','design-v7.html'])assert.equal(hash(await bytes(origin+name)),m.candidate_html_sha256,name);
 const checks=[];for(const a of m.assets)for(const v of a.variants){const b=await bytes(origin+v.path);assert.equal(hash(b),v.sha256);assert.equal(b.length,v.size);checks.push({key:a.key,path:v.path,size:b.length,hashMatch:true});}
 console.log('EXTERNAL_IMAGE_PRODUCTION_PASS '+JSON.stringify({checks,revision:'3f1965959e8fbf275b6180002a74a948f9dea451'}));await masterPerformanceAudit();
}


async function launchPrivacyNetworkAudit(){
 const browser=await chromium.launch({channel:'chrome',headless:true});const findings=[];
 const routes=['','#/films','#/attractions','#/place/likoma-island','culture/masks-art/','editorial-policy/'];
 try{for(const route of routes){const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});const page=await context.newPage();const attempts=new Map(),errors=[];const firstParty=new Map();
  page.on('pageerror',e=>errors.push(String(e.message).slice(0,200)));
  await context.route('**/*',async r=>{const q=r.request(),u=new URL(q.url());if(!['http:','https:'].includes(u.protocol))return r.continue();const key=u.hostname+'|'+q.resourceType();const map=u.origin===new URL(origin).origin?firstParty:attempts;map.set(key,(map.get(key)||0)+1);if(map===attempts)return r.abort();return r.continue();});
  await page.goto(origin+route,{waitUntil:'domcontentloaded',timeout:22000});await page.waitForTimeout(1400);
  const state=await page.evaluate(()=>({storageKeys:Object.keys(localStorage).sort(),sessionKeys:Object.keys(sessionStorage).sort(),activeExternalFrames:[...document.querySelectorAll('iframe[src]')].map(e=>{try{return new URL(e.src).hostname}catch{return 'invalid'}}).filter(h=>h!==location.hostname),activeOptionalVideos:[...document.querySelectorAll('video[src],video source[src]')].map(e=>{try{return new URL(e.src).hostname}catch{return 'invalid'}}).filter(h=>h!==location.hostname),hasNoindex:document.querySelector('meta[name=robots]')?.content?.includes('noindex')??false,title:document.title}));
  assert.ok(!state.title.includes('This page is not available.'),route);if(route==='#/attractions')assert.ok(await page.locator('#mg-map-load').count(),'map control missing');const cookieNames=(await context.cookies()).map(c=>c.name).sort();const result={route,attempts:[...attempts].map(([key,count])=>({host:key.split('|')[0],type:key.split('|')[1],count})),firstParty:[...firstParty].map(([key,count])=>({type:key.split('|')[1],count})),state,cookieNames,errors};findings.push(result);console.log('FM_PRIVACY_ROUTE '+JSON.stringify(result));await context.close();
 }}finally{await browser.close()}
 console.log('FM_PRIVACY_AUDIT_COMPLETE '+JSON.stringify({routes:findings.length,method:'fresh anonymous contexts, external requests intercepted before transmission, no consent/control clicks; captures attempted requests, not provider cookies or full compliance',activeExternalFrames:findings.reduce((n,r)=>n+r.state.activeExternalFrames.length,0),nonImageThirdPartyAttempts:findings.flatMap(r=>r.attempts.filter(x=>x.type!=='image').map(x=>({route:r.route,...x})))}));assert.equal(findings.length,6);
 await masterPerformanceAudit();
}


async function heroPreloadCandidateAudit(){
 const fs=require('node:fs'),m=JSON.parse(fs.readFileSync('tools/qa-preload-candidate/manifest.json','utf8')),base=await bytes('https://raw.githubusercontent.com/Feel-Malawi/malawiguide/'+m.base_revision+'/index.html'),candidate=fs.readFileSync('tools/qa-preload-candidate/index.html');assert.equal(hash(base),m.source_html_sha256);assert.equal(hash(candidate),m.candidate_html_sha256);assert.ok(candidate.toString().includes('noindex,nofollow'));const logoPath='assets/brand/feel-malawi-hero-reference.svg',logo=await bytes(origin+logoPath);assert.equal(hash(logo),m.logo_sha256);
 const browser=await chromium.launch({channel:'chrome',headless:true});const findings=[];
 try{for(const width of [390,1440]){let baseline=null;for(const mode of ['baseline','candidate']){const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});const page=await context.newPage();const errors=[];const logoRequests=[];page.on('pageerror',e=>errors.push(String(e.message)));page.on('request',q=>{if(q.url().includes(logoPath))logoRequests.push(q.url())});
  await page.route('**/*',async r=>{const q=r.request(),u=new URL(q.url()),p=u.pathname.replace(/^\//,'');if(u.origin!==new URL(origin).origin)return r.abort();if(q.resourceType()==='document'&&(!p||p==='index.html'))return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:mode==='candidate'?candidate:base});if(p===logoPath)return r.fulfill({status:200,contentType:'image/svg+xml',body:logo});if(['image','font','media'].includes(q.resourceType()))return r.abort();return r.continue();});
  await page.goto(origin+'?preload-qa='+mode,{waitUntil:'domcontentloaded',timeout:22000});const image=page.locator('.fm-reference-hero img').first();await image.waitFor({state:'visible',timeout:12000});const result=await image.evaluate(async el=>{await el.decode();let r=el.getBoundingClientRect(),s=getComputedStyle(el),entries=performance.getEntriesByName(el.currentSrc);return {url:el.currentSrc,alt:el.alt,w:r.width,h:r.height,naturalW:el.naturalWidth,naturalH:el.naturalHeight,objectFit:s.objectFit,preloads:document.querySelectorAll('link[rel=preload][as=image][href="assets/brand/feel-malawi-hero-reference.svg"]').length,startTime:entries[0]?.startTime??null,initiator:entries[0]?.initiatorType??null,noindex:document.querySelector('meta[name=robots]').content.includes('noindex')};});
  assert.deepEqual(errors,[]);assert.ok(result.naturalW>0&&result.noindex);assert.equal(logoRequests.length,1,'unexpected duplicate logo requests');if(mode==='baseline'){assert.equal(result.preloads,0);baseline=result;}else{assert.equal(result.preloads,1);for(const k of ['url','alt','naturalW','naturalH','objectFit'])assert.equal(result[k],baseline[k]);for(const k of ['w','h'])assert.ok(Math.abs(result[k]-baseline[k])<=1,k);findings.push({width,baseline,result});console.log('FM_PRELOAD_CANDIDATE_PASS '+JSON.stringify(findings.at(-1)));}
  await context.close();}}
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();let requests=0;page.on('request',q=>{if(q.url().includes(logoPath))requests++});await page.route('**/*',async r=>{const q=r.request(),u=new URL(q.url()),p=u.pathname.replace(/^\//,'');if(u.origin!==new URL(origin).origin)return r.abort();if(q.resourceType()==='document'&&(!p||p==='index.html'))return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:candidate});if(['image','font','media'].includes(q.resourceType()))return r.abort();return r.continue();});await page.goto(origin+'#/place/likoma-island',{waitUntil:'domcontentloaded'});await page.waitForTimeout(600);assert.equal(await page.locator('link[rel=preload][href="'+logoPath+'"]').count(),0);assert.equal(requests,0);assert.ok((await page.title()).includes('Likoma Island'));await context.close();
 }finally{await browser.close()}
 console.log('FM_PRELOAD_CANDIDATE_COMPLETE '+JSON.stringify({checks:findings.length,deepLinkNoExtraLogo:true,source:m.source_html_sha256,candidate:m.candidate_html_sha256}));assert.equal(findings.length,2);
 await launchPrivacyNetworkAudit();
}


async function finalLaunchLiveAudit(){
 const fs=require('node:fs');const m=JSON.parse(fs.readFileSync('tools/qa-final-launch/manifest.json','utf8'));const checks=await Promise.all(Object.entries(m.files).map(async ([p,h])=>{const b=await bytes(origin+p+'?closeout='+m.revision);return {p,match:hash(b)===h};}));assert.ok(checks.every(c=>c.match),JSON.stringify(checks));
 const home=(await bytes(origin+'index.html')).toString();assert.ok(home.includes('fm-hero-logo-preload'));assert.ok(home.includes('noindex,nofollow'));const policy=(await bytes(origin+'editorial-policy/index.html')).toString();assert.ok(policy.includes('i.ytimg.com')&&policy.includes('not a complete legal privacy notice'));
 console.log('FINAL_LAUNCH_PUBLIC_PARITY '+JSON.stringify({revision:m.revision,checks}));
 const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const width of [390,1440]){const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});const page=await context.newPage();const errors=[];const logo=[];page.on('pageerror',e=>errors.push(String(e.message)));page.on('request',q=>{if(q.url().includes('feel-malawi-hero-reference.svg'))logo.push(q.url())});await page.goto(origin,{waitUntil:'domcontentloaded',timeout:25000});const image=page.locator('.fm-reference-hero img');await image.waitFor({state:'visible',timeout:12000});const info=await image.evaluate(async el=>{await el.decode();const r=el.getBoundingClientRect();const p=performance.getEntriesByName(el.currentSrc)[0];return {w:r.width,h:r.height,alt:el.alt,preloads:document.querySelectorAll('link[rel=preload][as=image][href="assets/brand/feel-malawi-hero-reference.svg"]').length,startTime:p?.startTime,initiator:p?.initiatorType};});assert.equal(info.preloads,1);assert.equal(logo.length,1);assert.ok(info.w>0&&info.h>0);assert.deepEqual(errors,[]);console.log('FINAL_LAUNCH_PRELOAD_LIVE '+JSON.stringify({width,info}));await context.close();}}finally{await browser.close()}
 await launchPrivacyNetworkAudit();
}


async function tribalCandidateAudit(){
 const baseline=await bytes('https://raw.githubusercontent.com/Feel-Malawi/malawiguide/5cbc7b81c197c68109450476f2b1e22fc0b34de2/culture/the-unseen/index.html');
 const targets={"heritage-photo-02":"assets/images/masks-art/atlas/gule-archive-main-1440.jpg","heritage-photo-03":"assets/images/masks-art/gule-wamkulu-1600.jpg","heritage-photo-04":"assets/images/masks-art/gule-mask-1600.jpg","heritage-photo-05":"assets/images/masks-art/chewa-mask-1600.jpg","heritage-photo-07":"assets/images/commons-originals/294f5dc53cb2b98751c1c5c614860d7c3123730440233f0512f77b35e293c313.jpg"};
 const re=/<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
 const before=baseline.toString('utf8');let changed=0;
 const candidate=before.replace(re,t=>{const id=t.match(/\sid="([^"]*)"/)?.[1];if(!targets[id])return t;changed++;const p='../../'+targets[id];return t.replace(/(\s)(src|data-alternate)="[^"]*"/g,(_,s,k)=>s+k+'="'+p+'"')});
 assert.equal(changed,5);assert.equal(before.replace(re,''),candidate.replace(re,''));assert.ok(candidate.includes('noindex,nofollow'));
 const imageBodies=new Map();for(const p of Object.values(targets))imageBodies.set('/'+p,await bytes(origin+p));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});
 const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
 await page.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());
 if(req.resourceType()==='document'&&u.pathname==='/culture/the-unseen/')return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:candidate});
 if(u.origin===new URL(origin).origin&&imageBodies.has(u.pathname))return route.fulfill({status:200,contentType:'image/jpeg',body:imageBodies.get(u.pathname)});
 if(['image','font','media'].includes(req.resourceType())||u.origin!==new URL(origin).origin)return route.abort();return route.continue();});
 await page.goto(origin+'culture/the-unseen/?tribal-candidate=1',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('img').count(),29);
 for(const [id,p] of Object.entries(targets)){const loc=page.locator('#'+id);await loc.scrollIntoViewIfNeeded();const v=await loc.evaluate(async el=>{await el.decode();return {w:el.naturalWidth,h:el.naturalHeight,visible:!el.hidden&&el.getBoundingClientRect().width>0,src:new URL(el.currentSrc).pathname,credit:el.closest('figure').querySelector('figcaption').textContent.trim()}});assert.ok(v.w>0&&v.h>0&&v.visible&&v.credit);assert.equal(v.src,'/'+p);console.log('TRIBAL_IMAGE_PASS '+JSON.stringify({width,id,...v}));}
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3));assert.deepEqual(errors,[]);await context.close();
 }}finally{await browser.close()}
 console.log('TRIBAL_CANDIDATE_PASS '+JSON.stringify({base:'5cbc7b81c197c68109450476f2b1e22fc0b34de2',candidateSHA256:hash(Buffer.from(candidate)),images:5,viewports:2}));
}


async function tribalFullCandidateAudit(){
 const fs=require('node:fs'),m=JSON.parse(fs.readFileSync('assets/images/tribal/manifest.json','utf8')),candidate=fs.readFileSync('tools/qa-tribal-candidate/index.html');
 const original=await bytes('https://raw.githubusercontent.com/Feel-Malawi/malawiguide/509226af43c8f145bc73c6e718016302ab5a1cd1/culture/the-unseen/index.html');
 const re=/<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
 assert.equal([...candidate.toString().matchAll(re)].length,29);
 assert.equal([...original.toString().matchAll(re)].length,29);
 assert.ok(candidate.toString().includes('noindex,nofollow'));
 const imageBodies=new Map();
 for(const x of m.records){const b=fs.readFileSync(x.path);assert.equal(hash(b),x.sha256);imageBodies.set('/'+x.path,{body:b,type:'image/webp'});}
 const old={"heritage-photo-02":"assets/images/masks-art/atlas/gule-archive-main-1440.jpg","heritage-photo-03":"assets/images/masks-art/gule-wamkulu-1600.jpg","heritage-photo-04":"assets/images/masks-art/gule-mask-1600.jpg","heritage-photo-05":"assets/images/masks-art/chewa-mask-1600.jpg","heritage-photo-07":"assets/images/commons-originals/294f5dc53cb2b98751c1c5c614860d7c3123730440233f0512f77b35e293c313.jpg"};
 for(const p of Object.values(old))imageBodies.set('/'+p,{body:await bytes(origin+p),type:'image/jpeg'});
 const browser=await chromium.launch({channel:'chrome',headless:true});let checks=0;
 try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
 await page.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());
 if(req.resourceType()==='document'&&u.pathname==='/culture/the-unseen/')return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:candidate});
 if(u.origin===new URL(origin).origin&&imageBodies.has(u.pathname)){const x=imageBodies.get(u.pathname);return route.fulfill({status:200,contentType:x.type,body:x.body});}
 if(['image','font','media'].includes(req.resourceType())||u.origin!==new URL(origin).origin)return route.abort();return route.continue();});
 await page.goto(origin+'culture/the-unseen/?tribal-full-candidate=1',{waitUntil:'domcontentloaded'});
 const selector=[...imageBodies.keys()].map(p=>'img[src="../..'+p+'"]').join(',');const locs=page.locator(selector);assert.equal(await locs.count(),17);
 for(let i=0;i<17;i++){const loc=locs.nth(i);const licensedHero=await loc.evaluate(el=>!!el.closest('.licensed-hero'));if(licensedHero){assert.equal(await loc.isVisible(),false);await page.locator('#rights-toggle').click();assert.equal(await page.locator('#rights-toggle').getAttribute('aria-pressed'),'true');}await loc.scrollIntoViewIfNeeded({timeout:12000});const v=await loc.evaluate(async el=>{await el.decode();return {w:el.naturalWidth,h:el.naturalHeight,visible:!el.hidden&&el.getBoundingClientRect().width>0,src:new URL(el.currentSrc).pathname,credit:el.closest('figure').querySelector('figcaption').textContent.trim()}});assert.ok(v.w>0&&v.h>0&&v.visible&&v.credit);assert.ok(imageBodies.has(v.src));checks++;console.log('TRIBAL_FULL_IMAGE_PASS '+JSON.stringify({width,licensedHero,...v}));if(licensedHero){await page.locator('#rights-toggle').click();assert.equal(await page.locator('#rights-toggle').getAttribute('aria-pressed'),'false');}}
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3));assert.deepEqual(errors,[]);await context.close();
 }}finally{await browser.close()}
 assert.equal(checks,34);console.log('TRIBAL_FULL_CANDIDATE_PASS '+JSON.stringify({candidateSHA256:hash(candidate),checks,uniqueNewAssets:m.records.length,localizedPlacements:17}));
}


// Bounded approved UI regression: existing read-only QA runner, immutable candidate checkout.
async function subpageAudit(){
 const fs=require('node:fs'),http=require('node:http'),root=path.resolve(process.env.FM_QA_SUBPAGE_ROOT||'ui-candidate');
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.jpeg':'image/jpeg','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
 const server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');let p=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(p!==root&&!p.startsWith(root+path.sep)){res.writeHead(403);return res.end();}if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');let body=fs.readFileSync(p);if(u.searchParams.has('baseline')&&p.endsWith('.html'))body=Buffer.from(body.toString().replace(/<link id="fm-subpage-ui-css"[^>]+>/,'').replace('<script src="assets/brand/subpage-ui.js?v=1"></script>','').replace('renderResults();window.fmApplySubpageUI?.(route,cat,seed,mgSlot,path,mgStaySelection);mountEditorial();','renderResults();mountEditorial();').replace(/ data-fm-static="[^"]+" data-fm-ui-palette="[^"]+"/,''));res.end(body);}catch(e){res.writeHead(500);res.end(String(e))}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const local='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({channel:'chrome',headless:true});const failures=[],results=[];const routes=['home','discover','discover/Lake','discover/Safari','discover/Mountains','discover/Islands','discover/Culture','discover/Tea%20%26%20Coffee','stay','stay/private','stay/lake','stay/safari','stay/highlands','stay/all-stays','experiences','itineraries','top10','attractions','journal','news','music','essentials','food-culture','conservation','giving-back','social','sitemap','films','gallery','credits','saved','operators','thandi','thandi/features','community','curiosities','area/cape-maclear-mangochi','itineraries/7','itineraries/10','itineraries/14','itineraries/21','getting-around','visas','health','etiquette','when-to-go'];
 const statics=['history.html','flora.html','wildlife.html','taste.html','culture/the-unseen/','culture/masks-art/','deep-time/','extraordinary-stories/','editorial-policy/','journal/','journal/music-a-country-in-rhythm/','journal/music-dance-and-community/','journal/music-festival-travel/','journal/music-instruments/','journal/music-new-voices/','journal/music-peter-mawanga/','journal/lake-malawi-living-world-2026-12-04/','journal/mulanje-beyond-the-summit-2026-12-04/','journal/nyika-beyond-the-view-2026-12-01/'];
 try{for(const width of [390,1440]){const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});let page=await context.newPage(),errs=[],scope='home';page.on('pageerror',e=>errs.push({scope,error:String(e.message||e)}));await page.route('**/*',r=>{const req=r.request();return req.url().startsWith(local)&&!['media','font'].includes(req.resourceType())?r.continue():r.abort()});const entry=width===390?'design-v7.html':'index.html';
 const metric=()=>page.evaluate(()=>({w:innerWidth,sw:document.documentElement.scrollWidth,text:(document.querySelector('#app')||document.body).innerText.trim().length,heading:document.querySelector('#app h1,main h1,h1')?.textContent?.trim()||'',palette:document.querySelector('#app')?.dataset.fmUiPalette||document.body.dataset.fmUiPalette||'',subpage:document.querySelector('#app')?.dataset.fmSubpage||'',staticPage:document.body.dataset.fmStatic||'',cover:document.querySelectorAll('.fm-sp-cover').length,collections:document.querySelectorAll('.fm-sp-collection').length}));
 const visit=async(name,url,expected,staticPage=false)=>{scope=name;await page.goto(url,{waitUntil:'domcontentloaded',timeout:12000});if(!staticPage)await page.waitForFunction(r=>document.body.dataset.mg7Route===r,expected,{timeout:5000});await page.waitForTimeout(40);let d=await metric();if(staticPage)assert.ok(d.staticPage,name+' no shared UI');else if(expected==='home'){assert.equal(d.subpage,'');assert.equal(d.cover,0)}else assert.equal(d.subpage,expected,name+' shared UI not applied');assert.ok(d.text>60,name+' blank');
 const motifs=await page.evaluate(()=>Array.from(document.querySelectorAll('h1,h2')).filter(e=>e.getClientRects().length).map(e=>getComputedStyle(e,'::after')).filter(s=>s.display!=='none'&&s.backgroundImage.includes('/tribal/')).map(s=>({url:s.backgroundImage,width:parseFloat(s.width)})));
 if(expected==='home')assert.equal(motifs.length,0,name+' Tribal art leaked onto home');
 else {assert.ok(motifs.length>0,name+' lacks artwork');assert.ok(motifs.some(m=>m.width>0),name+' artwork has no width');const artUrls=[...new Set(motifs.map(m=>m.url.match(/url\(["']?(.*?)["']?\)/)?.[1]).filter(Boolean))];for(const u of artUrls){const ok=await page.evaluate(src=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im.naturalWidth>0);im.onerror=()=>resolve(false);im.src=src}),u);assert.ok(ok,name+' missing SVG '+u);}}
 if(name==='stay'){assert.equal(d.collections,4,'missing categories');assert.ok(await page.locator('.mg-stay-card').count()>0)}if(d.sw>d.w+3){const baseline=url.replace(/(#.*)?$/,(_,h)=>'?baseline=1'+(h||''));await page.goto(baseline,{waitUntil:'domcontentloaded',timeout:12000});if(!staticPage)await page.waitForFunction(r=>document.body.dataset.mg7Route===r,expected,{timeout:5000});const b=await metric();assert.ok(d.sw<=b.sw+3,name+' new horizontal overflow '+d.sw+' baseline '+b.sw);d.baselineOverflow=b.sw;}results.push({width,name,...d});};
 const test=async(name,fn)=>{try{await fn()}catch(e){failures.push({width,name,error:String(e)});console.log('SUBPAGE_FAIL '+JSON.stringify(failures[failures.length-1]))}};
 for(const r of routes)await test(r,()=>visit(r,local+entry+'#/'+r,r.split('/')[0]));
 await page.goto(local+entry+'#/home',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.body.dataset.mg7Route==='home');const ids=await page.evaluate(()=>typeof seed!=='undefined'?seed.map(x=>x.id):[]);assert.ok(ids.length>30,'seed not visible');for(const id of ids)await test('place/'+id,()=>visit('place/'+id,local+entry+'#/place/'+id,'place'));
 for(const s of statics)await test(s,()=>visit(s,local+s,'',true));
 const inlineExpected={"culture/the-unseen/": 10, "deep-time/": 2, "extraordinary-stories/": 2, "flora.html": 4, "history.html": 1, "wildlife.html": 2};
 for(const [s,n] of Object.entries(inlineExpected))await test('inline-art '+s,async()=>{await page.goto(local+s,{waitUntil:'domcontentloaded'});const d=await page.evaluate(()=>Array.from(document.querySelectorAll('svg[data-fm-inline-art]')).map(e=>({kind:e.dataset.fmInlineArt,view:e.viewBox.baseVal.width,rect:e.getBoundingClientRect().width,children:e.childElementCount,hidden:e.classList.contains('hero-fallback')})));assert.equal(d.length,n,s+' wrong SVG count');assert.ok(d.every(e=>e.view>0&&e.children>0&&(e.rect>0||e.hidden)),s+' invalid inline SVG rendering');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3));});
 
 for(const s of ['partner-access/','editorial-resources/'])await test(s,async()=>{await page.goto(local+s,{waitUntil:'domcontentloaded'});assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('h1,h2')).filter(e=>getComputedStyle(e,'::after').backgroundImage.includes('/tribal/')).length),0,s+' private entrance changed');});
 
 // Exercise existing directory filter and saved controls after template change.
 await test('stay filters and save',async()=>{await page.goto(local+entry+'#/stay',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelectorAll('.fm-sp-collection').length===4);await page.locator('.fm-sp-collection').first().click();await page.waitForFunction(()=>location.hash.includes('stay/private')&&document.querySelector('#app')?.dataset.fmSubpage==='stay');assert.ok(await page.locator('.mg-stay-card').count()>0);const s=page.locator('.mg-stay-card .save').first();if(await s.count()){await s.click();assert.ok(await s.evaluate(el=>el.classList.contains('saved')));await s.click();}await page.goto(local+entry+'#/home');await page.waitForFunction(()=>document.body.dataset.mg7Route==='home');assert.equal(await page.locator('#app').getAttribute('data-fm-subpage'),null)});
 console.log('SUBPAGE_VIEWPORT_SUMMARY '+JSON.stringify({width,checks:results.filter(x=>x.width===width).length,failures:failures.filter(x=>x.width===width).length,pageErrors:errs.slice(0,20)}));if(errs.length)failures.push({width,name:'page errors',errors:errs.slice(0,20)});await context.close();}}
 finally{await browser.close();await new Promise(r=>server.close(r))}console.log('SUBPAGE_UI_QA '+JSON.stringify({candidate:process.env.FM_QA_SUBPAGE_SHA,checks:results.length,failures,existingOverflow:results.filter(x=>x.baselineOverflow).map(x=>({width:x.width,name:x.name,baseline:x.baselineOverflow,candidate:x.sw})),covers:results.filter(x=>x.cover>0).length}));assert.deepEqual(failures,[]);
}

(process.env.FM_QA_SUBPAGE==='1'?subpageAudit():process.env.FM_QA_TRIBAL==='0'?(process.env.FM_QA_FULL==="1"?fullAudit():process.env.FM_QA_WEATHER==="1"?weatherAudit():process.env.FM_QA_HEADER==="1"?responsiveHeaderAudit():process.env.FM_QA_MASTER==="1"?masterReleaseAudit():process.env.FM_QA_PERF==="1"?masterPerformanceAudit():process.env.FM_QA_IMAGE==="1"?masterImageDerivatives():process.env.FM_QA_POST_OPTIMIZATION==="1"?masterPostOptimizationAudit():process.env.FM_QA_MOBILE_IMAGES==="1"?mobileDestinationImageAudit():process.env.FM_QA_MOBILE_RELEASE==="1"?mobileDestinationReleaseAudit():process.env.FM_QA_EXTERNAL_IMAGES==="1"?externalImageLocalizationAudit():process.env.FM_QA_EXTERNAL_RELEASE==="1"?externalImageReleaseAudit():process.env.FM_QA_PRIVACY==="1"?launchPrivacyNetworkAudit():process.env.FM_QA_PRELOAD_CANDIDATE==="1"?heroPreloadCandidateAudit():finalLaunchLiveAudit()):tribalFullCandidateAudit()).catch(e=>{console.error(e);process.exitCode=1;});
