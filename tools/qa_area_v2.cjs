const {chromium,webkit}=require(process.env.RUNNER_TEMP+'/malawi-qa/node_modules/playwright');
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:8765';
(async()=>{
 const results=[];
 for(const [engine,browserType] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await browserType.launch({headless:true});
  for(const entry of ['index.html','design-v7.html']){
   for(const [width,height] of [[1440,900],[390,844]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width===390,hasTouch:width===390});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e.message)));
    await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    try{
     await page.goto(origin+'/'+entry+'#/place/likoma-island',{waitUntil:'domcontentloaded'});
     await page.locator('[data-area-id="likoma-island"]').waitFor({timeout:15000});
     const ids=await page.evaluate(()=>seed.filter(x=>x.cat!=='Stays').map(x=>x.id));
     assert.equal(ids.length,40);
     const testIds=engine==='chromium'?ids:['likoma-island','cape-maclear','mangochi-boadzulu-island','liwonde-national-park','dedza-pottery','mount-mulanje'];
     for(const id of testIds){
      await page.evaluate(id=>{location.hash='#/place/'+id},id);
      await page.locator('[data-area-id="'+id+'"]').waitFor({timeout:12000});
      const a=await page.evaluate(()=>{
       const root=document.querySelector('.fm-area-v2');
       const nav=[...root.querySelectorAll('.area-nav [data-area-scroll]')].map(b=>b.dataset.areaScroll);
       const hero=root.querySelector('.area-hero').getBoundingClientRect();
       return {nav:nav.length,unique:new Set(nav).size,anchors:nav.every(id=>root.querySelectorAll('#area-'+id).length===1),overflow:document.documentElement.scrollWidth-innerWidth,hero:hero.height,noindex:document.querySelector('meta[name=robots]').content.includes('noindex'),map:!!root.querySelector('#mg-map-fallback'),status:root.dataset.areaStatus};
      });
      assert(a.anchors&&a.nav===a.unique,JSON.stringify({id,a}));
      assert(a.overflow<=2,JSON.stringify({id,a}));
      assert(a.hero>=height*.75,JSON.stringify({id,a}));
      assert(a.noindex&&a.map&&a.status==='catalogue',JSON.stringify({id,a}));
      results.push({engine,entry,width,id,pass:true});
     }
     await page.evaluate(()=>{location.hash='#/area/cape-maclear-mangochi'});
     await page.locator('[data-area-id="cape-maclear-mangochi"]').waitFor({timeout:12000});
     assert(await page.locator('.fm-area-v2').innerText().then(s=>s.includes('Conforzi Lake House')&&s.includes('Kips Mangochi')));
     await page.evaluate(()=>{location.hash='#/place/likoma-island'});
     await page.locator('[data-area-id="likoma-island"]').waitFor({timeout:12000});
     const hero=page.locator('.area-hero img').first();
     await hero.evaluate(img=>{img.loading='eager'});
     await page.waitForFunction(()=>{const img=document.querySelector('.area-hero img');return img?.complete&&img.naturalWidth>0},{timeout:20000});
     await page.locator('[data-area-open]').first().click();
     await page.locator('dialog.area-dialog[open]').waitFor({timeout:5000});
     const first=await page.locator('[data-area-count]').innerText();
     await page.locator('[data-area-next]').click();
     assert.notEqual(await page.locator('[data-area-count]').innerText(),first);
     await page.locator('[data-area-close]').click();
     assert.equal(await page.locator('dialog.area-dialog[open]').count(),0);
     await page.evaluate(()=>{location.hash='#/place/kaya-mawa'});
     await page.waitForFunction(()=>!document.querySelector('.fm-area-v2')&&document.querySelector('h1')?.textContent.includes('Kaya Mawa'));
     await page.evaluate(()=>{location.hash='#/home'});
     await page.waitForFunction(()=>!!document.querySelector('.mg7-hero')&&!document.querySelector('.fm-area-v2'));
     results.push({engine,entry,width,id:'gallery-region-stay-home',pass:true});
     assert.equal(errors.length,0,JSON.stringify(errors));
    }catch(error){results.push({engine,entry,width,pass:false,error:String(error),pageErrors:errors});}
    finally{await page.close()}
   }
  }
  await browser.close();
 }
 console.log('AREA_V2_QA',JSON.stringify({passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass),checks:results.length}));
 if(results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
