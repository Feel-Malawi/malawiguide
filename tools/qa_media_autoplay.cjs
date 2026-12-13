const {chromium,webkit}=require(process.env.RUNNER_TEMP+'/malawi-qa/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{let results=[];for(const [engine,b] of [['chromium',chromium],['webkit',webkit]]){const browser=await b.launch({headless:true});for(const width of [1440,390]){const page=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});let mediaRequests=0;await page.route('**/*',r=>{if(r.request().url().startsWith('http://127.0.0.1:8765/'))return r.continue();if(/youtube-nocookie|player\.vimeo/.test(r.request().url()))mediaRequests++;return r.fulfill({status:200,contentType:'text/html',body:'<html>Test frame; not provider playback</html>'})});try{
await page.goto('http://127.0.0.1:8765/#/home',{waitUntil:'domcontentloaded'});
const host=page.locator('#app .ml-camera-feed').first();await host.waitFor();
assert.equal(await host.locator('.ml-camera-item').count(),8);assert.equal(await host.locator('iframe').count(),0);assert.equal(mediaRequests,0);
assert.equal(await host.locator('.ml-camera-controls button:visible').count(),1);assert.equal(await host.locator('.ml-camera-consent-button').count(),0);
await host.locator('.ml-camera-controls button').click();
await page.waitForFunction(()=>document.querySelectorAll('#app .ml-camera-feed iframe').length===8);
assert.equal(await host.locator('.ml-camera-controls button:visible').count(),0);assert.equal(await host.locator('iframe[src*="autoplay=1"][src*="mute=1"]').count(),8);
await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelectorAll('#app .ml-camera-feed iframe').length===8);
await page.evaluate(()=>{localStorage.setItem('mg4-external-media-consent','false');window.dispatchEvent(new Event('fm-external-media-change'))});
await page.waitForFunction(()=>document.querySelectorAll('#app .ml-camera-feed iframe').length===0);
assert.equal(await host.locator('.ml-camera-controls button:visible').count(),1);
assert.equal(await host.locator('.ml-camera-screen:visible').count(),0);
results.push({engine,width,pass:true});
}catch(e){results.push({engine,width,pass:false,error:String(e)})}finally{await page.close()}}await browser.close()}console.log('MEDIA_QA',JSON.stringify(results));if(results.some(x=>!x.pass))process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1});
