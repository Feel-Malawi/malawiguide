const {chromium,webkit,devices}=require('playwright');
const fs=require('fs');const crypto=require('crypto');
const origin='https://feelmalawi.com', out='visual-qa', root='.qa-gm-v7/stories-history-candidate';
const candidate=fs.existsSync(root+'/candidate.json');
const storyAsset='/assets/images/quality-first/stories-tumaini-andrew-datu-cc-by-sa-4.jpg';
const historyAsset='/assets/images/quality-first/history-lake-nyasa-lantern-slide-public-domain.jpg';
const storyImage='https://upload.wikimedia.org/wikipedia/commons/1/15/Chisamba_women_performing_at_TF_2016_%28Photo_Andrew_Datu%29.jpg';
const thirdAsset='/assets/images/quality-first/history-taking-loads-livingstonia-public-domain.jpg';
const thirdImage='https://upload.wikimedia.org/wikipedia/commons/5/57/%22Taking_Loads_up_from_the_Lake%22%2C_Malawi%2C_ca._1894-1904_%28imp-cswc-GB-237-CSWC47-LS5-1-038%29.jpg';
const historyImage='https://upload.wikimedia.org/wikipedia/commons/6/64/Lake_Nyasa%2C_Malawi%2C_Africa%2C_ca.1860-ca.1900_%28imp-cswc-GB-237-CSWC47-LS16-042%29.jpg';
const files={'/extraordinary-stories/': ['extraordinary.html','text/html; charset=utf-8','9d6a70a937c5ae4a58ff7068827eed41e1507293'],'/history.html':['history.html','text/html; charset=utf-8','2c26900260a3268f7c423728f3eb2f11f3bf9026'],[storyAsset]:['tumaini.jpg','image/jpeg','75b84518bfcae6b8b47e6d81438be4467abbada3'],[historyAsset]:['history.jpg','image/jpeg','4e634dfa92be59eb3fc92b7661602032e16bd944'],[thirdAsset]:['third.jpg','image/jpeg','b4b6151e84ad5ef14d9f0d41e9090e831dd8e740']};
const localized=[{"asset":"/assets/images/quality-first/history-chilembwe-church-cc-by-sa-4.jpg","fixture":"church.jpg","hash":"d5f3c0983a502dfd7572d46e3d34d7eb98ac8ccc","original":"https://upload.wikimedia.org/wikipedia/commons/4/49/Demolition_of_Chilembwe_church.jpg","width":816,"height":941,"count":2},{"asset":"/assets/images/quality-first/history-livingstonia-plan-public-domain.jpg","fixture":"plan.jpg","hash":"92b85ff883ac71db50fdcea072f70c5995061a0b","original":"https://upload.wikimedia.org/wikipedia/commons/f/f7/Plan_of_Livingstonia_Institiution%2C_Malawi%2C_ca._1894-1904_%28imp-cswc-GB-237-CSWC47-LS5-1-037%29.jpg","width":4877,"height":4880,"count":3},{"asset":"/assets/images/quality-first/history-blantyre-1930s-society-malawi-cc-by-sa-4.jpg","fixture":"blantyre.jpg","hash":"f12f6939c9bebc9ce3334ff7601d4d46abad5cdd","original":"https://upload.wikimedia.org/wikipedia/commons/2/27/Late_1930s._View_down_Haile_Selassie_Road%2C_Blantyre%2C_Malawi.jpg","width":1179,"height":833,"count":3},{"asset":"/assets/images/quality-first/history-david-livingstone-thomas-annan-public-domain.jpg","fixture":"livingstone.jpg","hash":"0ebbc074aac6bb90e6e7bc6445c92dbb95948b6b","original":"https://upload.wikimedia.org/wikipedia/commons/f/f2/David_Livingstone_by_Thomas_Annan.jpg","width":1920,"height":2347,"count":2},{"asset":"/assets/images/quality-first/history-bakili-muluzi-ec-dereymaeker-cc-by-4.jpg","fixture":"muluzi.jpg","hash":"a8258331047468db0ed0079732a0aa5ec31cb357","original":"https://upload.wikimedia.org/wikipedia/commons/f/f2/Visit_of_Bakili_Muluzi%2C_President_of_Malawi%2C_to_the_EC_-_2002.jpg","width":2000,"height":1312,"count":3},{"asset":"/assets/images/quality-first/history-conforzi-building-society-malawi-cc-by-sa-4.jpg","fixture":"conforzi.jpg","hash":"9ee978e80dda4f25dd0dc9f5246bbbde8b0072ca","original":"https://upload.wikimedia.org/wikipedia/commons/4/48/March_1980._Conforzi_Building_on_Victoria_Avenue%2C_Blantyre%2C_Malawi.jpg","width":1359,"height":866,"count":3}];
for(const x of localized)files[x.asset]=[x.fixture,"image/jpeg",x.hash];
const sunsetAsset='/assets/images/quality-first/stories-lake-sunset-martin-lopatka-cc-by-sa-2.jpg';
files[sunsetAsset]=['sunset.jpg','image/jpeg','88532d1c75f1eac77f430e4a08a0bf8c7d2767bf'];
const gitBlob=b=>crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
const engine=process.env.QA_ENGINE||'chromium',mobile=engine==='webkit';
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const decode=async loc=>{await loc.scrollIntoViewIfNeeded({timeout:15000});await loc.evaluate(i=>Promise.race([i.decode().catch(()=>{}),new Promise(r=>setTimeout(r,20000))]));return loc.evaluate(i=>({width:i.naturalWidth,height:i.naturalHeight,visible:!i.hidden,original:i.dataset.originalSrc,source:i.dataset.source,license:i.dataset.license,src:i.getAttribute('src'),complete:i.complete}));};
async function run(){
 fs.mkdirSync(out,{recursive:true}); const browser=await (mobile?webkit:chromium).launch({headless:true});
 const results=[];
 for(let attempt=0;attempt<2;attempt++){
 const ctx=await browser.newContext(mobile?{...devices['iPhone 16 Pro'],serviceWorkers:'block'}:{viewport:{width:1363,height:936},serviceWorkers:'block'});
 try{
  let proof={};
  if(candidate) for(const [path,[f,ct,hash]] of Object.entries(files)){const b=fs.readFileSync(root+'/'+f);assert(gitBlob(b)===hash,'candidate bytes '+path);proof[path]={sha:gitBlob(b),bytes:b.length};}
  else for(const [path,[f,ct,hash]] of Object.entries(files)){const res=await ctx.request.get(origin+path+'?audit=stories-history-'+attempt,{timeout:30000});const b=await res.body();assert(res.ok()&&gitBlob(b)===hash,'actual live bytes '+path+' '+res.status()+' '+gitBlob(b));proof[path]={sha:gitBlob(b),bytes:b.length};}
  for(const [path,hash] of [['/assets/brand/subpage-ui.css','88f7c16eead43d377f5f354dbb8b0d56100aeb88'],['/assets/brand/subpage-ui.js','2ea3a80940a71320bf281525891698118491c0c3']]){const res=await ctx.request.get(origin+path+'?audit=stories-history-'+attempt);assert(res.ok()&&gitBlob(await res.body())===hash,'unchanged shared '+path);}
  if(candidate) await ctx.route(origin+'/**',async route=>{const path=new URL(route.request().url()).pathname;const f=files[path]; if(f)await route.fulfill({status:200,contentType:f[1],body:fs.readFileSync(root+'/'+f[0])}); else await route.continue();});
  for(const [i,path,title] of [[attempt*2,'/extraordinary-stories/','Extraordinary Stories'],[attempt*2+1,'/history.html','History']]){
    let p=await ctx.newPage(),errors=[],network=[];p.on('pageerror',e=>errors.push(String(e.message)));p.on('requestfailed',r=>{if(r.url().includes('history-lake-nyasa')||r.url().includes('stories-tumaini')||r.url().includes('history-taking-loads')||localized.some(x=>r.url().includes(x.asset)))network.push({url:r.url(),error:r.failure()?.errorText});});
    let result={i,title,route:path,engine,candidate,attempt,proof,technicalPass:false};
    try{
      const response=await p.goto(origin+path+'?audit=stories-history-'+attempt,{waitUntil:'domcontentloaded',timeout:45000});assert(response?.ok(),'page status');
      assert((await p.locator('meta[name=robots]').getAttribute('content')).includes('noindex')&&(await p.locator('meta[name=robots]').getAttribute('content')).includes('nofollow'),'robots lock');
      if(path.includes('stories')){
        assert(await p.locator('a.tile').count()===36,'36 tiles');
        assert(await p.locator('article[id^="field-note-"]').count()===9,'9 notes');
        const sources=await p.locator('article[id^="field-note-"] .sources a[href^="https://"]').evaluateAll(as=>as.map(a=>a.href));assert(sources.length===29,'29 sources');
        const eight=["https://skagit.edu/currents-magazine/assets/Currents-Winter-2011.pdf#page=3","https://blogs.ncl.ac.uk/speccoll/2020/10/23/black-history-month-oct-2020/","https://www.insidehook.com/music/grammy-nominated-prison-musicians-zomba-prison-project-release-second-album-will-not-stop-singing","https://www.transaid.org/wp-content/uploads/2025/03/4-Transaid-Technical-Case-Study-The-MchinjiMwami-bicycle-ambulance-project.pdf#page=1","https://www.unima.ac.mw/images/bulletin/Volume2Issue2.pdf#page=9","https://www.saatchiart.com/artmyck","https://musicinafrica.net/node/390561","https://www.flickr.com/photos/skipr/7761571342"];assert(eight.every(u=>sources.includes(u)),'eight source links retained');
        let photo=await decode(p.locator('a.tile[href="#field-note-s04"] img'));assert(photo.complete&&photo.width===3696&&photo.height===2448&&photo.visible&&photo.src===storyAsset&&photo.original===storyImage&&photo.source.includes('commons.wikimedia.org')&&photo.license==='CC BY-SA 4.0','authentic local Tumaini decode and credit '+JSON.stringify(photo));
        const sunset=p.locator('img[src="'+sunsetAsset+'"]');assert(await sunset.count()===2,'two existing sunset placements');for(let n=0;n<2;n++){const q=await decode(sunset.nth(n));assert(q.complete&&q.width>0&&q.height>0&&q.visible&&q.original==='https://upload.wikimedia.org/wikipedia/commons/b/b6/Sun_setting_over_Lake_Malawi.jpg','exact sunset '+JSON.stringify(q));}
        assert(await p.locator('#photo-credits details').count()===37,'37 credits');assert((await p.locator('#field-note-s04 .sources').textContent()).includes('original photograph served locally for reliable display; source and licence retained; no file changes.'),'accurate original transport credit');
        await p.locator('.filters button[data-cat="Extraordinary people"]').click();assert((await p.locator('#count').innerText()).includes('11 stories'),'category');
        await p.locator('.filters button[data-cat="all"]').click();await p.locator('#search').fill('Legson Kayira');assert((await p.locator('#count').innerText()).includes('1 story'),'search');await p.locator('#search').fill('');
        await p.locator('a.tile[href="#field-note-s04"]').click();assert(p.url().endsWith('#field-note-s04')&&await p.locator('article#field-note-s04 h2').isVisible(),'story anchored');
        await p.screenshot({path:out+'/'+String(i).padStart(3,'0')+'-content.jpg',type:'jpeg',quality:65,timeout:15000,animations:'disabled'});
        result.story={photo,tiles:36,notes:9,sources:29,sourceOnly:8,credits:37,category:true,search:true,anchor:true};
      }else{
        const exact=p.locator('img[src="'+historyAsset+'"]');assert(await exact.count()===2,'two existing History placements');
        let hero=await decode(exact.first());assert(hero.width===4888&&hero.height===4874&&hero.visible&&hero.original===historyImage,'unchanged History cover decoded '+JSON.stringify(hero));
        await p.screenshot({path:out+'/'+String(i).padStart(3,'0')+'.jpg',type:'jpeg',quality:65,timeout:15000,animations:'disabled'});
        let tile=await decode(exact.nth(1));assert(tile.width===4888&&tile.height===4874&&tile.visible,'archive gallery tile loaded');
        let third=p.locator('img[src="'+thirdAsset+'"]');assert(await third.count()===2,'two existing Livingstonia placements');const thirdPhotos=[];for(let n=0;n<2;n++){const q=await decode(third.nth(n));assert(q.width===4861&&q.height===4864&&q.visible&&q.original===thirdImage,'Livingstonia original '+JSON.stringify(q));thirdPhotos.push(q);}
        const localizedPhotos=[];for(const x of localized){const loc=p.locator('img[src="'+x.asset+'"]');assert(await loc.count()===x.count,'existing placements '+x.asset);for(let n=0;n<x.count;n++){const q=await decode(loc.nth(n));assert(await loc.nth(n).getAttribute('loading')==='eager','eager transport '+x.asset);assert(q.complete&&q.width===x.width&&q.height===x.height&&q.visible&&q.original===x.original,'exact local original '+JSON.stringify(q));localizedPhotos.push(q);}}
        let open=p.locator('.fm-gm-gallery .fm-gm-open:visible:enabled').first();await open.scrollIntoViewIfNeeded({timeout:15000});
        const snapshot=await open.evaluate(b=>[...b.closest('.fm-gm-gallery').children].filter(t=>t.classList.contains('fm-gm-tile')).map(t=>{const i=t.querySelector('.fm-gm-frame img');return {src:i?.getAttribute('src'),alt:i?.alt,hidden:!!i?.closest('[hidden],.no-photo,.mg7-provisional,.mg-exact-photo-pending,[data-photo-integrity=missing]'),complete:i?.complete,width:i?.naturalWidth,source:t.querySelector('figcaption a[href]')?.href}}));
        const eligible=snapshot.filter(i=>i.src&&!i.hidden&&(!i.complete||i.width>0));assert(snapshot.length===30&&eligible.length>=2,'History gallery layout intact and eligible entries '+JSON.stringify(snapshot));
        await open.click({timeout:15000});
        let dialog=p.locator('dialog.fm-gm-dialog[open]');await dialog.waitFor({state:'visible',timeout:10000});
        let im=dialog.locator('[data-gm-image]'),initial=await dialog.locator('[data-gm-count]').innerText();
        await im.evaluate(i=>Promise.race([i.decode().catch(()=>{}),new Promise(r=>setTimeout(r,20000))]));
        let first=await im.evaluate(i=>({width:i.naturalWidth,height:i.naturalHeight,visible:!i.hidden,src:i.getAttribute('src')}));
        let credit=await dialog.locator('.fm-gm-dialog-credit').innerText(), sourceLinks=await dialog.locator('.fm-gm-dialog-credit a[href*="commons.wikimedia.org"]').count();
        assert(first.width===4888&&first.height===4874&&first.visible&&first.src.includes(historyAsset)&&initial==='1 / '+eligible.length&&credit.includes('Public domain')&&sourceLinks,'History lightbox exact first '+JSON.stringify({first,initial,credit,sourceLinks}));
        await p.screenshot({path:out+'/'+String(i).padStart(3,'0')+'-gallery.jpg',type:'jpeg',quality:65,timeout:15000,animations:'disabled'});
        await dialog.locator('[data-gm-next]').click();
        await im.evaluate(i=>Promise.race([i.decode().catch(()=>{}),new Promise(r=>setTimeout(r,20000))]));
        let next=await im.evaluate(i=>({width:i.naturalWidth,visible:!i.hidden,src:i.getAttribute('src')}));
        let count=await dialog.locator('[data-gm-count]').innerText();
        assert(count!==initial&&next.width>0&&next.visible,'History second photo '+JSON.stringify({count,next}));
        await dialog.locator('[data-gm-prev]').click();await im.evaluate(i=>i.decode());assert(await im.evaluate(i=>i.naturalWidth===4888),'back navigation');await dialog.locator('[data-gm-close]').click();await dialog.waitFor({state:'hidden',timeout:8000});
        result.history={hero,tile,thirdPhotos,localizedPhotos,first,initial,credit,sourceLinks,next,count,previous:true,closed:true,galleryTiles:snapshot.length,availableAtOpen:eligible.length,excludedAtOpen:snapshot.filter(i=>!eligible.includes(i))};
      }
      result.errors=errors;result.network=network;result.overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);assert(!result.overflow&&!errors.length&&!network.length,'overflow or page errors on target');
      result.technicalPass=true; if(path.includes('stories'))await p.screenshot({path:out+'/'+String(i).padStart(3,'0')+'.jpg',type:'jpeg',quality:65,timeout:15000,animations:'disabled'});
    }catch(e){result.error=String(e);result.errors=errors;result.network=network;}finally{await p.close();results.push(result);console.log('STORIES_HISTORY_PAGE '+JSON.stringify(result));}
  }
 }finally{await ctx.close();}
 }
 await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));console.log('STORIES_HISTORY_FINAL '+JSON.stringify({engine,candidate,passed:results.filter(x=>x.technicalPass).length,total:results.length,failures:results.filter(x=>!x.technicalPass).map(x=>[x.route,x.error])}));if(results.length!==4||results.some(r=>!r.technicalPass))process.exit(1);
}
run().catch(e=>{console.error(e);process.exit(1)});
