const assert=require("node:assert/strict"),path=require("node:path"),crypto=require("node:crypto");
const {chromium}=require(path.join(process.env.RUNNER_TEMP,"malawi-qa/node_modules/playwright"));
const origin="https://mconforzi.github.io/malawiguide/",revision="20c6e3c0959a8b10073f959865ad5af9b3ac099e";
const raw="https://raw.githubusercontent.com/mconforzi/malawiguide/"+revision+"/";
const hash=buffer=>crypto.createHash("sha256").update(buffer).digest("hex");
async function bytes(url){const res=await fetch(url,{signal:AbortSignal.timeout(25000),cache:"no-store"});assert.equal(res.status,200,url);return Buffer.from(await res.arrayBuffer())}
async function go(page,route){await page.evaluate(async r=>{const h="#/"+r;if(decodeURIComponent(location.hash)===h)return;await new Promise(resolve=>{window.addEventListener("hashchange",()=>setTimeout(resolve,0),{once:true});location.hash=h})},route);await page.waitForFunction(r=>document.body.dataset.mg7Route===r.split("/")[0],route,{timeout:5000})}
const getLinks=page=>page.evaluate(()=>[...new Set([...document.querySelectorAll('#app a[href^="#/"],header.top a[href^="#/"],#mg74-interest-menu a[href^="#/"]')].map(a=>{try{return decodeURIComponent(a.hash.slice(2))}catch{return ""}}).filter(Boolean))]);
(async()=>{
 for(const p of ["index.html","design-v7.html","live/live.js","live/live.css","live/snapshot.json"]){
  const [served,source]=await Promise.all([bytes(origin+p+"?qa="+revision),bytes(raw+p)]);
  assert.equal(hash(served),hash(source),p+" deployed content mismatch");
  console.log("PUBLIC_HTTP_MATCH "+p);
 }
 const browser=await chromium.launch({channel:"chrome",headless:true});const allFailures=[];
 try {
 for(const [name,viewport,entry] of [["desktop",{width:1440,height:900},"index.html"],["mobile",{width:390,height:844},"design-v7.html"]]){
  const page=await browser.newPage({viewport,isMobile:name==="mobile",hasTouch:name==="mobile",reducedMotion:"no-preference"});page.setDefaultTimeout(12000);
  const errors=[];let current="home";page.on("pageerror",e=>{errors.push({route:current,error:String(e.message||e)});console.log("PAGE_ERROR "+name+" "+current+" "+String(e.message||e))});
  await page.goto(origin+entry+"?qa="+revision,{waitUntil:"domcontentloaded",timeout:35000});
  await page.waitForSelector("#app .mg7-home-map",{state:"attached"});
  const home=await page.evaluate(()=>{const e=document.querySelector(".mg7-editorial"),m=document.querySelector(".mg7-home-map"),p=document.querySelector(".mg7-plan");return {ordered:e?.nextElementSibling===m&&m?.nextElementSibling===p,sections:[...document.querySelectorAll(".mg7-home > section")].map(s=>({class:s.className,heading:s.querySelector("h1,h2")?.textContent?.trim()||""})),pins:m?.querySelectorAll("#mg-map-fallback svg circle").length,entries:m?.querySelectorAll(".mg-map-index article[data-map-kind]").length,duplicate:document.querySelectorAll("#mg-map-load").length,overflow:m.scrollWidth>m.clientWidth+1}});
  assert.equal(home.ordered,true);assert.equal(home.pins,53);assert.equal(home.entries,53);assert.equal(home.duplicate,1);assert.equal(home.overflow,false);
  console.log("HOME_SECTIONS "+name+" "+JSON.stringify(home));
  if(name==="mobile"){
   const bottom=page.locator("#mg7-mobile-nav .mg7-bottom");
   await bottom.waitFor({state:"visible"});assert.equal(await page.locator("#mg7-mobile-nav").getAttribute("inert"),null);
   await page.evaluate(()=>window.scrollTo({top:500,behavior:"instant"}));
   await page.waitForFunction(()=>document.body.classList.contains("mg76-menu-hidden")&&document.getElementById("mg7-mobile-nav").hasAttribute("inert"));
   await bottom.waitFor({state:"hidden"});
   await page.evaluate(()=>window.scrollTo({top:400,behavior:"instant"}));
   await page.waitForFunction(()=>!document.body.classList.contains("mg76-menu-hidden")&&!document.getElementById("mg7-mobile-nav").hasAttribute("inert"));
   await bottom.waitFor({state:"visible"});await page.waitForFunction(()=>Math.abs(document.querySelector(".mg7-bottom").getBoundingClientRect().bottom-innerHeight)<2);
   await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
   await page.waitForFunction(()=>window.scrollY===0);
   console.log("BOTTOM_SCROLL_NAV_PASS mobile hidden on downward scroll, visible on upward scroll, inert while hidden");
  }else{assert.equal(await page.locator("#mg7-mobile-nav .mg7-bottom").isVisible(),false);console.log("BOTTOM_SCROLL_NAV_PASS desktop unchanged")}
  const bar=page.locator("#mg-live-bar button"),panel=page.locator("#mg-live-panel");
  await bar.click();await panel.waitFor({state:"visible"});await page.waitForFunction(()=>document.querySelectorAll("#ml-weather .ml-grid .ml-tile").length===16);await panel.getByRole("button",{name:"Close",exact:true}).click();
  console.log("LIVE_PANEL_PASS "+name);
  await page.locator("#menuBtn").click();await page.locator("#closeMenu").click();
  const cameras=page.locator("#app .mg7-live-camera-section .ml-camera-feed").first();
  await page.waitForFunction(()=>document.querySelectorAll("#app .mg7-live-camera-section .ml-camera-feed iframe").length===3);
  const dropdown=cameras.locator("summary");await dropdown.scrollIntoViewIfNeeded();await dropdown.click();
  await page.waitForFunction(()=>document.querySelectorAll("#app .mg7-live-camera-section .ml-camera-feed iframe").length===7);
  assert.equal(new Set(await cameras.locator("iframe").evaluateAll(es=>es.map(e=>new URL(e.src).pathname))).size,7);await dropdown.click();
  await page.waitForFunction(()=>document.querySelectorAll("#app .mg7-live-camera-section .ml-camera-feed iframe").length===3);console.log("WEBCAM_DOM_PASS "+name);
  const map=page.locator("#mg-live-map");await map.scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector("#mg-map-status")?.hidden&&document.querySelector("#mg-live-map .leaflet-tile-loaded"),{},{timeout:25000});assert.equal(await page.locator("#mg-map-load").isVisible(),false);assert.equal(await page.locator("#mg-map-fallback").isVisible(),false);console.log("AUTO_MAP_NO_CLICK_PASS "+name);
  const mapObservation=await page.evaluate(async()=>{for(let i=0;i<60;i++){const m=document.querySelector("#mg-live-map"),f=document.querySelector("#mg-map-fallback"),b=document.querySelector("#mg-map-load");if(m?.classList.contains("leaflet-container")&&f?.hidden&&document.querySelector("#mg-map-status")?.hidden&&m.querySelector(".leaflet-tile-loaded"))return {state:"TILES_LOADED",markers:m.querySelectorAll(".leaflet-interactive").length,attribution:!!m.querySelector(".leaflet-control-attribution")};if(b&&!b.disabled)return {state:"FALLBACK_AVAILABLE",visible:!f.hidden,reason:b.textContent};await new Promise(r=>setTimeout(r,150))}const m=document.querySelector("#mg-live-map"),f=document.querySelector("#mg-map-fallback");return {state:"TILES_NOT_VERIFIED",fallback:!f?.hidden,markers:m?.querySelectorAll(".leaflet-interactive").length||0}});
  console.log("MAP_OBSERVATION "+name+" "+JSON.stringify(mapObservation));assert.equal(mapObservation.state,"TILES_LOADED");assert.equal(mapObservation.markers,46);assert.ok(mapObservation.attribution);
  const categories=page.locator("[data-map-filter]");assert.equal(await categories.count(),3);
  assert.equal(await page.locator("#mg-map-index article[data-map-kind=zones]").count(),27);
  assert.equal(await page.locator("#mg-map-index article[data-map-kind=stays]").count(),17);
  assert.equal(await page.locator("#mg-map-index article[data-map-kind=restaurants]").count(),9);
  const marker=page.locator(".mg-map-marker").filter({has:page.locator(".mg-map-pin")});
  const clh=page.locator('.mg-map-marker[title*="Conforzi Lake House"][title*="Conforzi Beach House"]');assert.equal(await clh.count(),1);
  await page.locator('[data-map-filter="zones"]').uncheck();
  await page.locator('[data-map-filter="restaurants"]').uncheck();
  assert.equal(await page.locator("#mg-map-index article[data-map-kind]").count(),17);
  assert.equal(await marker.count(),16);
  await page.locator('[data-map-locate="stay:Conforzi Lake House"]').click();
  await page.waitForFunction(()=>document.querySelector(".leaflet-popup-content")?.textContent.includes("Conforzi Lake House")&&document.querySelector(".leaflet-popup-content")?.textContent.includes("Conforzi Beach House"));
  assert.equal(await page.locator(".leaflet-popup-content a").filter({hasText:"Open guide"}).count(),2);
  await page.locator('[data-map-filter="stays"]').uncheck();
  assert.equal(await marker.count(),0);
  await page.locator('[data-map-filter="restaurants"]').check();
  assert.equal(await page.locator("#mg-map-index article[data-map-kind]").count(),9);
  assert.equal(await marker.count(),8);
  await page.locator('[data-map-filter="zones"]').check();await page.locator('[data-map-filter="stays"]').check();
  assert.equal(await marker.count(),46);assert.equal(await page.locator("#mg-map-index article[data-map-kind]").count(),53);
  console.log("MAP_CATEGORY_FILTERS_PASS "+name+" 27 zones, 17 stays, 9 restaurants, shared Conforzi popup, empty and combined selections");
  const homeLinks=await getLinks(page);await go(page,"sitemap");const sitemapLinks=await getLinks(page);
  const required=[...new Set(["home","sitemap","attractions","top10","discover/Islands","stay/all","itineraries","experiences","films",...homeLinks,...sitemapLinks])];
  // Route coverage is structural. Block heavy media during crawl, not app JS/data.
  await page.route("**/*",route=>["image","media","font"].includes(route.request().resourceType())?route.abort():route.continue());
  let checked=0;const failures=[];const queue=[...required];const seen=new Set();
  for(let k=0;k<queue.length&&k<280;k++){const route=queue[k];if(seen.has(route))continue;seen.add(route);current=route;
   try{await go(page,route);const status=await page.evaluate(()=>{const a=document.querySelector("#app"),h=a?.querySelector("h1");return {len:a?.textContent?.trim().length||0,heading:h?.textContent||"",missing:a?.textContent?.includes("This page is not available.")||false}});if(status.len<20||status.missing)throw Error("empty or not found");checked++;if(route==="attractions"){assert.equal(await page.locator("#mg-map-fallback svg circle").count(),53);assert.equal(await page.locator("#mg-map-load").count(),1)}if(route==="home")assert.ok(await page.locator(".mg7-editorial + .mg7-home-map").count());if(/^(top10|discover|stay|journal|news|thandi|social|essentials|sitemap)(\/|$)/.test(route)){for(const p of await getLinks(page))if(!queue.includes(p))queue.push(p)}
   }catch(e){failures.push({route,error:String(e)});console.log("ROUTE_FAIL "+name+" "+route+" "+String(e))}
  }
  console.log("ALL_SECTIONS_RESULT "+name+" "+JSON.stringify({checked,attempted:seen.size,queued:queue.length,failures,errors,coverage:"sitemap, home, menu and discovered section links; media delivery excluded from route smoke"}));
  allFailures.push(...failures,...errors);if(queue.length>280)allFailures.push({route:"coverage",error:"route limit exceeded"});
  await page.close();
 }
 }finally{await browser.close()}
 assert.equal(allFailures.length,0,JSON.stringify(allFailures));console.log("ALL_SECTIONS_QA_PASS 2/2");
})().catch(e=>{console.error(e);process.exitCode=1;});
