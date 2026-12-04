const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const {chromium}=require(path.join(process.env.RUNNER_TEMP,"malawi-qa/node_modules/playwright"));
const origin="https://mconforzi.github.io/malawiguide/";
async function verifyFile(p){
 const res=await fetch(new URL(p,origin),{signal:AbortSignal.timeout(25000),cache:"no-store"});
 assert.equal(res.status,200,p);
 const bytes=Buffer.from(await res.arrayBuffer());
 const expected=fs.readFileSync(p);
 assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"),crypto.createHash("sha256").update(expected).digest("hex"),p+" deployed content mismatch");
 console.log("PUBLIC_HTTP_MATCH "+p+" "+bytes.length);
}
(async()=>{
 for(const p of ["live/live.js","live/live.css","live/snapshot.json"])await verifyFile(p);
 const snapshot=JSON.parse(fs.readFileSync("live/snapshot.json","utf8"));
 assert.equal(snapshot.weather_acquisition.locations,16);
 assert.equal(snapshot.weather_acquisition.hourly_records,1168);
 assert.equal(snapshot.locations.filter(x=>x.status==="available").length,16);
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try {
 for(const [name,viewport,p] of [["desktop",{width:1440,height:900},"design-v7.html"],["mobile",{width:390,height:844},"design-v7.html"],["desktop",{width:1440,height:900},"index.html"],["mobile",{width:390,height:844},"index.html"]]){
  const page=await browser.newPage({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
  const errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  await page.goto(new URL(p,origin).href,{waitUntil:"domcontentloaded",timeout:35000});
  const bar=page.locator("#mg-live-bar");
  await bar.waitFor({state:"visible",timeout:15000});
  await bar.getByRole("button",{name:"MALAWI LIVE",exact:true}).click({timeout:15000});
  const panel=page.locator("#mg-live-panel");
  await panel.waitFor({state:"visible",timeout:15000});
  await page.waitForFunction(()=>document.querySelector("#mg-live-panel .ml-grid")?.children.length===16,{},{timeout:20000});
  const grid=panel.locator(".ml-grid").first();
  assert.equal(await grid.locator(".ml-tile").count(),16);
  assert.equal(await grid.getByText("Model ·",{exact:false}).count(),16,"All 16 tiles must show model data");
  const detail=panel.locator("#ml-detail");
  assert.ok((await detail.innerText()).includes("Model issued"));
  assert.ok((await detail.innerText()).includes("Rain rate"));
  assert.ok(await detail.locator(".ml-hour").count()>=48);
  const bounds=await panel.boundingBox();
  assert.ok(bounds.width<=viewport.width+1,"Modal wider than viewport");
  assert.equal(errors.filter(x=>x.includes("/live/live.js")).length,0,"LIVE JavaScript errors");
  await panel.getByRole("button",{name:"Close",exact:true}).click();
  assert.equal(await panel.isVisible(),false);
  console.log("LIVE_BROWSER_PASS "+p+" "+name+" "+viewport.width+"px 16 locations; model source, details, close, fit");
  await page.close();
 }

 for(const [age,expected] of [[12,16],[14.1,0]]){
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const target=Date.parse(snapshot.weather_acquisition.fetched_at)+age*3600000;
  await page.addInitScript(t=>{Date.now=()=>t;},target);
  await page.goto(new URL("design-v7.html",origin).href,{waitUntil:"domcontentloaded",timeout:35000});
  const bar=page.locator("#mg-live-bar");await bar.getByRole("button",{name:"MALAWI LIVE",exact:true}).click({timeout:15000});
  await page.waitForFunction(()=>document.querySelector("#mg-live-panel .ml-grid")?.children.length===16,{},{timeout:20000});
  assert.equal(await page.locator("#mg-live-panel .ml-grid").first().getByText("Model ·",{exact:false}).count(),expected);
  console.log("LIVE_CLOCK_REGRESSION_PASS "+age+"h "+expected+" model tiles (simulated time only)");
  await page.close();
 }
 } finally {await browser.close();}
 console.log("LIVE_QA_PASS 4/4");
})().catch(e=>{console.error(e);process.exitCode=1;});
