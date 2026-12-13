const {chromium,webkit}=require(process.env.RUNNER_TEMP+'/malawi-qa/node_modules/playwright');
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:8765';
(async()=>{for(const engine of [chromium,webkit]){
const browser=await engine.launch({headless:true});
for(const entry of ['index.html','design-v7.html']) for(const width of [390,1440]){
const page=await browser.newPage({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390});
await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
await page.goto(origin+'/'+entry+'#/home',{waitUntil:'domcontentloaded'});
await page.locator('.fm-stay-all-card').first().waitFor({timeout:20000});
const counts=await page.evaluate(()=>({all:Object.keys(mgStaySelection).length,signature:mgStayHomeV7.length,robots:document.querySelector('meta[name=robots]')?.content,tiles:document.querySelectorAll('.mg7-stay-tile').length,link:document.querySelector('.fm-stay-all-card a')?.getAttribute('href')}));
assert.equal(counts.all,70);assert.equal(counts.signature,20);assert.equal(counts.tiles,20);assert.match(counts.robots,/noindex/);assert.match(counts.link,/stay\/all/);
await page.locator('.fm-stay-all-card a').first().click();
await page.waitForFunction(()=>location.hash.includes('stay/all'));
for(const [k,n] of Object.entries({signature:20,lake:27,safari:14,private:10,highlands:12,boutique:7,all:70})){
await page.evaluate(k=>location.hash='#/stay/'+k,k);
await page.waitForFunction(n=>document.querySelectorAll('.mg-stays .mg-stay-card').length===n,n,{timeout:15000});
}
console.log('PASS',engine.name(),entry,width,JSON.stringify(counts));await page.close();
}await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
