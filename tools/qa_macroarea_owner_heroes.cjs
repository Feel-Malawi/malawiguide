const {chromium,webkit}=require(process.env.RUNNER_TEMP+'/malawi-qa/node_modules/playwright');
const assert=require('node:assert/strict');const crypto=require('node:crypto'),fs=require('node:fs');
const photos=JSON.parse("{\"cape-maclear\": {\"path\": \"assets/images/destinations/cape-maclear-owner-9073.jpeg\", \"sha256\": \"2659b0a7cff6522ef8ffa56127cba4a656e3160cb9d895d25a6c975f1a46f36e\", \"dimensions\": [864, 1536]}, \"nyika-national-park\": {\"path\": \"assets/images/destinations/nyika-national-park-owner-9075.jpeg\", \"sha256\": \"9c7e265c451fef40d00a297d8b8701e661235ef8cf4d24bdcc5573ab8661b7fc\", \"dimensions\": [1512, 2688]}, \"livingstonia\": {\"path\": \"assets/images/destinations/livingstonia-owner-9076.jpeg\", \"sha256\": \"0dc7f5d12b2f0110fea2b4310b2153e985203ef6d22df59109d17566319277d6\", \"dimensions\": [1440, 1920]}, \"zomba-plateau\": {\"path\": \"assets/images/destinations/zomba-plateau-owner-9079.jpeg\", \"sha256\": \"8018900903a305cfc10f46aab98c339863ef2d5ed7c94eff4b517df456159d69\", \"dimensions\": [1052, 1536]}, \"nkhata-bay\": {\"path\": \"assets/images/destinations/nkhata-bay-owner-9077.jpeg\", \"sha256\": \"82371b61b67090d3e4364c8b39baed4635a87c6954bbbc9764174ddd5ac9bc73\", \"dimensions\": [576, 768]}, \"dedza-mountain\": {\"path\": \"assets/images/destinations/dedza-mountain-owner-9087.jpeg\", \"sha256\": \"24da2104e2ac0d8347d64ae8b87c995bd49b2ae9586a87e33e0893924c5a04c9\", \"dimensions\": [1408, 2850]}, \"nkhotakota-wildlife-reserve\": {\"path\": \"assets/images/destinations/nkhotakota-wildlife-reserve-owner-9085.jpeg\", \"sha256\": \"390756c532dde565098143de202520423c35fdafa95c41bea8357a0f33f20c31\", \"dimensions\": [1512, 2688]}, \"senga-bay\": {\"path\": \"assets/images/destinations/senga-bay-owner-9081.jpeg\", \"sha256\": \"23e23e7a45e8b940374d2ace0b674ba196bca50f6240fd61dee28c9c41e54008\", \"dimensions\": [864, 1536]}}");
const expected=['likoma-island','mangochi-boadzulu-island','cape-maclear','liwonde-national-park','mount-mulanje','satemwa-thyolo-tea-estates','nyika-national-park','majete-wildlife-reserve','livingstonia','nkhata-bay','zomba-plateau','senga-bay','nkhotakota-wildlife-reserve','dedza-mountain'];
const origin='http://127.0.0.1:8765';
(async()=>{for(const [id,p] of Object.entries(photos)){assert.equal(crypto.createHash('sha256').update(fs.readFileSync(p.path)).digest('hex'),p.sha256,id)}
for(const engine of [chromium,webkit]){const browser=await engine.launch({headless:true});
for(const entry of ['index.html','design-v7.html'])for(const width of [390,1440]){
const page=await browser.newPage({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390});
await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
await page.goto(origin+'/'+entry+'#/home',{waitUntil:'domcontentloaded'});
const rail=page.locator('#mg7-start .mg7-destination-track');
await rail.locator('.mg7-destination').last().waitFor({timeout:20000});
assert.equal(await rail.locator('.mg7-destination').count(),14);
const cards=await rail.locator('.mg7-destination').evaluateAll(nodes=>nodes.map(el=>({href:el.querySelector('a.mg7-destination-link')?.getAttribute('href'),src:el.querySelector('img')?.getAttribute('src')})));
assert.deepEqual(cards.map(c=>c.href.split('/').pop()),expected,entry+' order');
for(const [id,p] of Object.entries(photos)){
const card=rail.locator('article').filter({has:page.locator('a.mg7-destination-link[href$="/'+id+'"]')});
assert.equal(await card.locator('img').getAttribute('src'),p.path,id);
await card.scrollIntoViewIfNeeded();
await card.locator('img').evaluate(i=>i.loading='eager');
await card.locator('img').evaluate(i=>i.decode());
const size=await card.locator('img').evaluate(i=>[i.naturalWidth,i.naturalHeight]);
assert.deepEqual(size,p.dimensions,id+' decoded dimensions');
}
assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
for(const [id,p] of Object.entries(photos)){
 await page.evaluate(id=>location.hash='#/place/'+id,id);
 const hero=page.locator('figure[data-placement="place/'+id+'/article-hero"] img[src="'+p.path+'"]').first();
 await hero.waitFor({state:'attached',timeout:12000});
 await hero.evaluate(i=>i.loading='eager');await hero.evaluate(i=>i.decode());
 assert.deepEqual(await hero.evaluate(i=>[i.naturalWidth,i.naturalHeight]),p.dimensions);
}
console.log('PASS',engine.name(),entry,width,'14 cards ordered; eight original menu images and area heroes decoded; SHA256 exact; noindex');
await page.close();
}await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
