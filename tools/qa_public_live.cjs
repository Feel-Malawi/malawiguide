const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const {chromium}=require(path.join(process.env.RUNNER_TEMP,"malawi-qa/node_modules/playwright"));
const origin="https://mconforzi.github.io/malawiguide/";
(async()=>{
 for(const p of ["design-v7.html","live/live.js","live/live.css","live/snapshot.json"]){
  const res=await fetch(new URL(p,origin),{signal:AbortSignal.timeout(25000),cache:"no-store"});
  assert.equal(res.status,200,p);
  assert.equal(crypto.createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("hex"),crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"),p+" deployed content mismatch");
  console.log("PUBLIC_HTTP_MATCH "+p);
 }
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try {
 for(const [name,viewport] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]]){
  const page=await browser.newPage({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
  const errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  await page.goto(origin+"design-v7.html",{waitUntil:"domcontentloaded",timeout:35000});
  const section=page.locator("#mg7-live-home");
  await section.waitFor({state:"visible",timeout:20000});
  await page.waitForFunction(()=>document.querySelectorAll("#mg7-live-home .mg7-live-home-card").length===6,{},{timeout:20000});
  assert.equal(await section.getByText("Model ·",{exact:false}).count(),6);
  assert.ok(await section.getByText("NOAA GFS / dynamical.org").isVisible());
  assert.ok(await section.getByText("Official weather warning",{exact:false}).isVisible());
  assert.ok(await section.evaluate(e=>e.scrollWidth<=e.clientWidth+1),"Home weather section overflows");
  const button=section.getByRole("button",{name:"Open forecast for Mangochi",exact:true});
  await button.scrollIntoViewIfNeeded();
  await button.click({timeout:15000});
  const panel=page.locator("#mg-live-panel");
  await panel.waitFor({state:"visible"});
  assert.equal(await panel.locator(".ml-grid").first().locator(".ml-tile").count(),16);
  assert.ok((await panel.locator("#ml-detail").innerText()).includes("Mangochi"));
  assert.ok((await panel.locator("#ml-detail").innerText()).includes("Rain rate"));
  await panel.getByRole("button",{name:"Close",exact:true}).click();
  assert.ok(!(await panel.isVisible()));
  await page.evaluate(()=>location.hash="#/discover");
  await page.waitForFunction(()=>!document.getElementById("mg7-live-home"));
  await page.evaluate(()=>location.hash="#/home");
  await page.waitForFunction(()=>document.querySelectorAll("#mg7-live-home .mg7-live-home-card").length===6);
  assert.equal(errors.filter(x=>x.includes("/live/live.js")).length,0,"LIVE JavaScript errors");
  console.log("V7_NATIVE_LIVE_PASS "+name+" "+viewport.width+"px; six cards, attribution, warning, 16 locations, details, SPA remount, fit");
  await page.close();
 }
 }finally{await browser.close()}
 console.log("V7_NATIVE_LIVE_QA_PASS 2/2");
})().catch(e=>{console.error(e);process.exitCode=1;});
