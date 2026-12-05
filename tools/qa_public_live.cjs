const assert=require("node:assert/strict"),path=require("node:path"),crypto=require("node:crypto");
const {chromium}=require(path.join(process.env.RUNNER_TEMP,"malawi-qa/node_modules/playwright"));
const origin="https://mconforzi.github.io/malawiguide/",revision="789a1ea80a29be0ebe2fc5a4d75c1d3070c4e9e7";
const raw="https://raw.githubusercontent.com/mconforzi/malawiguide/"+revision+"/";
const hash=buffer=>crypto.createHash("sha256").update(buffer).digest("hex");
async function bytes(url){const res=await fetch(url,{signal:AbortSignal.timeout(25000),cache:"no-store"});assert.equal(res.status,200,url);return Buffer.from(await res.arrayBuffer())}
(async()=>{
 for(const p of ["index.html","design-v7.html","live/live.js","live/live.css","live/snapshot.json"]){
  const [served,source]=await Promise.all([bytes(origin+p+"?qa="+revision),bytes(raw+p)]);
  assert.equal(hash(served),hash(source),p+" deployed content mismatch");
  console.log("PUBLIC_HTTP_MATCH "+p+" "+hash(served));
 }
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try {
 for(const [name,viewport,entry] of [["desktop",{width:1440,height:900},"index.html"],["mobile",{width:390,height:844},"design-v7.html"]]){
  const page=await browser.newPage({viewport,isMobile:name==="mobile",hasTouch:name==="mobile",reducedMotion:"no-preference"});page.setDefaultTimeout(15000);
  const errors=[];page.on("pageerror",e=>{errors.push(String(e.stack||e));console.log("PAGE_ERROR "+name+" "+String(e.message||e))});
  await page.goto(origin+entry+"?qa="+revision,{waitUntil:"domcontentloaded",timeout:35000});
  await page.waitForFunction(()=>document.querySelector("#mg-live-bar")&&document.querySelector("#app button[data-ml-inline=\"local\"][data-ml-location=\"mangochi\"]")?.textContent.includes("Model "));
  const section=page.locator("#app"),panel=page.locator("#mg-live-panel"),bar=page.locator("#mg-live-bar button");
  assert.ok(await page.locator("#mg-live-bar").isVisible(),"LIVE bar missing");
  await bar.click();await panel.waitFor({state:"visible"});
  assert.equal(await panel.locator(".ml-grid").first().locator(".ml-tile").count(),16);
  await panel.getByRole("button",{name:"Close",exact:true}).click();
  assert.ok(!(await panel.isVisible()));
  console.log("HEADER_PANEL_PASS "+name);
  const menu=page.locator("#menuBtn");await menu.click();
  await page.waitForFunction(()=>document.getElementById("overlay").getAttribute("aria-hidden")==="false");
  await page.locator("#closeMenu").click();
  const hero=page.locator("#mg-cinematic-player");assert.ok(await hero.getAttribute("data-mg73-src"));
  const vimeo=await page.evaluate(async()=>{try{if(!window.Vimeo?.Player)return {verified:false,reason:"SDK unavailable"};const p=new window.Vimeo.Player(document.getElementById("mg-cinematic-player"));return await Promise.race([Promise.all([p.getCurrentTime(),p.getPaused()]).then(([time,paused])=>({verified:time>=38&&!paused,time,paused})),new Promise(r=>setTimeout(()=>r({verified:false,reason:"Vimeo API timeout"}),5000))])}catch(e){return {verified:false,reason:String(e)}}});
  console.log("VIMEO_OBSERVATION "+name+" "+JSON.stringify(vimeo));
  const cameras=page.locator("#app .mg7-live-camera-section .ml-camera-feed").first();
  await page.waitForFunction(()=>document.querySelectorAll("#app .mg7-live-camera-section .ml-camera-feed iframe").length===3);
  assert.equal(await cameras.locator("details").getAttribute("open"),null);
  const dropdown=cameras.locator("summary");await dropdown.scrollIntoViewIfNeeded();await dropdown.click();
  await page.waitForFunction(()=>document.querySelectorAll("#app .mg7-live-camera-section .ml-camera-feed iframe").length===7);
  const sources=await cameras.locator("iframe").evaluateAll(es=>es.map(e=>new URL(e.src).pathname));
  assert.equal(new Set(sources).size,7,"duplicate iframe source");
  assert.ok(await cameras.locator("iframe").evaluateAll(es=>es.every(e=>new URL(e.src).searchParams.get("autoplay")==="1")));
  await dropdown.click();await page.waitForFunction(()=>document.querySelectorAll("#app .mg7-live-camera-section .ml-camera-feed iframe").length===3);
  console.log("WEBCAM_DOM_PASS "+name+" three initial, seven unique expanded, three after close; actual external playback not certified");
  const button=section.locator('button[data-ml-inline="local"][data-ml-location="mangochi"]').first();
  await button.scrollIntoViewIfNeeded();await button.click();await panel.waitFor({state:"visible"});
  assert.ok((await panel.locator("#ml-detail").innerText()).includes("Mangochi"));await panel.getByRole("button",{name:"Close",exact:true}).click();
  for(const route of ["discover","stay","journal","news","thandi","social","essentials","home"]){
   await page.evaluate(r=>location.hash="#/"+r,route);
   await page.waitForFunction(r=>document.body.getAttribute("data-mg7-route")===r,route);
   assert.ok(await page.locator("#app").innerText().then(x=>x.trim().length>20),"empty route "+route);
  }
  await page.waitForFunction(()=>document.querySelector("#app button[data-ml-inline=\"local\"][data-ml-location=\"mangochi\"]")?.textContent.includes("Model "));
  assert.equal(errors.length,0,"Page errors: "+errors.join("\n"));
  console.log("V7_DEBUG_PASS "+name+" "+viewport.width+"px; header, menu, weather, cameras, 8 routes, zero page errors");
  await page.close();
 }
 }finally{await browser.close()}
 console.log("V7_DEBUG_QA_PASS 2/2");
})().catch(e=>{console.error(e);process.exitCode=1;});
