const {chromium,webkit,devices}=require('playwright');
const fs=require('fs');const crypto=require('crypto');
const origin='https://feelmalawi.com', out='visual-qa', root='.qa-gm-v7/stories-history-candidate';
const candidate=false; // actual published site only; no interception
const storyAsset='/assets/images/quality-first/stories-tumaini-andrew-datu-cc-by-sa-4.jpg';
const historyAsset='/assets/images/quality-first/history-lake-nyasa-lantern-slide-public-domain.jpg';
const storyImage='https://upload.wikimedia.org/wikipedia/commons/1/15/Chisamba_women_performing_at_TF_2016_%28Photo_Andrew_Datu%29.jpg';
const thirdAsset='/assets/images/quality-first/history-taking-loads-livingstonia-public-domain.jpg';
const thirdImage='https://upload.wikimedia.org/wikipedia/commons/5/57/%22Taking_Loads_up_from_the_Lake%22%2C_Malawi%2C_ca._1894-1904_%28imp-cswc-GB-237-CSWC47-LS5-1-038%29.jpg';
const historyImage='https://upload.wikimedia.org/wikipedia/commons/6/64/Lake_Nyasa%2C_Malawi%2C_Africa%2C_ca.1860-ca.1900_%28imp-cswc-GB-237-CSWC47-LS16-042%29.jpg';
const files={"/history.html":["history.html","text/html; charset=utf-8","be2d836aa61d5eac861a0f26eb9113ff4e65e9ba"],"/assets/images/quality-first/history-wellcome-market-1911-cc-by-4.jpg":["history-wellcome-market-1911-cc-by-4.jpg","image/jpeg","c06113a6eb99959f8e7d00f0fac6f2f86110c757"],"/assets/images/quality-first/history-blantyre-first-train-1908-cc-by-sa-4.jpg":["history-blantyre-first-train-1908-cc-by-sa-4.jpg","image/jpeg","c7b58b2fbd332ff9fd30fce07e98fdd5e7d5e326"],"/assets/images/quality-first/history-banda-chiume-1960s-cc-by-sa-4.jpg":["history-banda-chiume-1960s-cc-by-sa-4.jpg","image/jpeg","0299e45bf4feddbf847d6d1be79f838257d4d9b5"],"/assets/images/quality-first/history-chief-kapeni-cc-by-sa-4.jpg":["history-chief-kapeni-cc-by-sa-4.jpg","image/jpeg","11ea29613e8bd67bb4ab80e0899ec5120f82b8c3"],"/assets/images/quality-first/history-slave-dhow-lantern-public-domain.jpg":["history-slave-dhow-lantern-public-domain.jpg","image/jpeg","879bf2cd3399042f230340b16bb24dca00dbe034"]};
const archives=[{"path":"/assets/images/quality-first/history-livingstonia-plan-public-domain.jpg","src":"https://upload.wikimedia.org/wikipedia/commons/f/f7/Plan_of_Livingstonia_Institiution%2C_Malawi%2C_ca._1894-1904_%28imp-cswc-GB-237-CSWC47-LS5-1-037%29.jpg","w":4877,"h":4880,"n":3},{"path":"/assets/images/quality-first/history-chilembwe-church-cc-by-sa-4.jpg","src":"https://upload.wikimedia.org/wikipedia/commons/4/49/Demolition_of_Chilembwe_church.jpg","w":816,"h":941,"n":2},{"path":"/assets/images/quality-first/history-blantyre-1930s-society-malawi-cc-by-sa-4.jpg","src":"https://upload.wikimedia.org/wikipedia/commons/2/27/Late_1930s._View_down_Haile_Selassie_Road%2C_Blantyre%2C_Malawi.jpg","w":1179,"h":833,"n":3},{"path":"/assets/images/quality-first/history-wellcome-market-1911-cc-by-4.jpg","src":"https://upload.wikimedia.org/wikipedia/commons/e/e8/Royal_Society_of_Tropical_Medicine_Wellcome_L0032523.jpg","w":4838,"h":3692,"n":2},{"path":"/assets/images/quality-first/history-blantyre-first-train-1908-cc-by-sa-4.jpg","src":"https://upload.wikimedia.org/wikipedia/commons/6/6d/1908_first_train_arrives_in_Blantyre.jpg","w":1441,"h":937,"n":2},{"path":"/assets/images/quality-first/history-banda-chiume-1960s-cc-by-sa-4.jpg","src":"https://upload.wikimedia.org/wikipedia/commons/3/34/Dr_Banda_and_Kanyama_Chiume_on_an_official_visit%2C_early_1960s.jpg","w":720,"h":973,"n":2},{"path":"/assets/images/quality-first/history-chief-kapeni-cc-by-sa-4.jpg","src":"https://upload.wikimedia.org/wikipedia/commons/f/fc/Chief_Kapeni%2C_Yao_Tribe.jpg","w":922,"h":1346,"n":2},{"path":"/assets/images/quality-first/history-slave-dhow-lantern-public-domain.jpg","src":"https://upload.wikimedia.org/wikipedia/commons/7/73/Slave_Dhow_or_sailing_ship%2C_Malawi%2C_%28s.d.%29_%28imp-cswc-GB-237-CSWC47-LS5-1-012%29.jpg","w":4863,"h":4866,"n":3}];
const verifiedUnchanged={"extraordinary-stories/":"9d6a70a937c5ae4a58ff7068827eed41e1507293","assets/brand/subpage-ui.css":"88f7c16eead43d377f5f354dbb8b0d56100aeb88","assets/brand/subpage-ui.js":"0413aee71cd092f6bd84aaade8c4760fe1977b25","assets/images/quality-first/stories-tumaini-andrew-datu-cc-by-sa-4.jpg":"75b84518bfcae6b8b47e6d81438be4467abbada3","assets/images/quality-first/history-lake-nyasa-lantern-slide-public-domain.jpg":"4e634dfa92be59eb3fc92b7661602032e16bd944","assets/images/quality-first/history-taking-loads-livingstonia-public-domain.jpg":"b4b6151e84ad5ef14d9f0d41e9090e831dd8e740","assets/images/quality-first/history-livingstonia-plan-public-domain.jpg":"92b85ff883ac71db50fdcea072f70c5995061a0b","assets/images/quality-first/history-chilembwe-church-cc-by-sa-4.jpg":"d5f3c0983a502dfd7572d46e3d34d7eb98ac8ccc","assets/images/quality-first/history-blantyre-1930s-society-malawi-cc-by-sa-4.jpg":"f12f6939c9bebc9ce3334ff7601d4d46abad5cdd"};
const gitBlob=b=>crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
const engine=process.env.QA_ENGINE||'chromium',mobile=engine==='webkit';
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const decode=async loc=>{await loc.scrollIntoViewIfNeeded({timeout:15000});await loc.evaluate(async i=>{const deadline=Date.now()+25000;while(!i.hidden&&Date.now()<deadline){if(i.complete&&i.naturalWidth>0)break;if(i.complete&&i.naturalWidth===0)break;await new Promise(r=>setTimeout(r,150));}if(i.complete&&i.naturalWidth>0)await i.decode().catch(()=>{});});return loc.evaluate(i=>({width:i.naturalWidth,height:i.naturalHeight,visible:!i.hidden,original:i.dataset.originalSrc,source:i.dataset.source,license:i.dataset.license,src:i.getAttribute('src'),complete:i.complete}));};
async function run(){
 fs.mkdirSync(out,{recursive:true}); const browser=await (mobile?webkit:chromium).launch({headless:true});
 const results=[];
 for(let attempt=0;attempt<2;attempt++){
 const ctx=await browser.newContext(mobile?{...devices['iPhone 16 Pro'],serviceWorkers:'block'}:{viewport:{width:1363,height:936},serviceWorkers:'block'});
 try{
  let proof={};
  if(candidate) for(const [path,[f,ct,hash]] of Object.entries(files)){const b=fs.readFileSync(root+'/'+f);assert(gitBlob(b)===hash,'candidate bytes '+path);proof[path]={sha:gitBlob(b),bytes:b.length};}
  else for(const [path,[f,ct,hash]] of Object.entries(files)){const res=await ctx.request.get(origin+path+'?audit=stories-history-'+attempt,{timeout:30000});const b=await res.body();assert(res.ok()&&gitBlob(b)===hash,'actual live bytes '+path+' '+res.status()+' '+gitBlob(b));proof[path]={sha:gitBlob(b),bytes:b.length};}
  for(const [path,hash] of Object.entries(verifiedUnchanged)){const res=await ctx.request.get(origin+'/'+path+'?audit=archive-transport-'+attempt,{timeout:30000});const b=await res.body();assert(res.ok()&&gitBlob(b)===hash,'unchanged shared '+path+' '+gitBlob(b));proof['/'+path]={sha:gitBlob(b),bytes:b.length};}
  if(candidate) await ctx.route(origin+'/**',async route=>{const path=new URL(route.request().url()).pathname;const f=files[path]; if(f)await route.fulfill({status:200,contentType:f[1],body:fs.readFileSync(root+'/'+f[0])}); else await route.continue();});
  for(const [i,path,title] of [[attempt*2,'/extraordinary-stories/','Extraordinary Stories'],[attempt*2+1,'/history.html','History']]){
    let p=await ctx.newPage(),errors=[],network=[];p.on('pageerror',e=>errors.push(String(e.message)));p.on('requestfailed',r=>{if(r.url().includes('history-lake-nyasa')||r.url().includes('stories-tumaini')||r.url().includes('history-taking-loads'))network.push({url:r.url(),error:r.failure()?.errorText});});
    let result={i,title,route:path,engine,candidate,attempt,proof,technicalPass:false};
    try{
      const response=await p.goto(origin+path+'?audit=stories-history-'+attempt,{waitUntil:'domcontentloaded',timeout:45000});assert(response?.ok(),'page status');
      assert((await p.locator('meta[name=robots]').getAttribute('content')).includes('noindex'),'robots lock');
      if(path.includes('stories')){
        assert(await p.locator('a.tile').count()===36,'36 tiles');
        assert(await p.locator('article[id^="field-note-"]').count()===9,'9 notes');
        const sources=await p.locator('article[id^="field-note-"] .sources a[href^="https://"]').evaluateAll(as=>as.map(a=>a.href));assert(sources.length===29,'29 sources');
        const eight=["https://skagit.edu/currents-magazine/assets/Currents-Winter-2011.pdf#page=3","https://blogs.ncl.ac.uk/speccoll/2020/10/23/black-history-month-oct-2020/","https://www.insidehook.com/music/grammy-nominated-prison-musicians-zomba-prison-project-release-second-album-will-not-stop-singing","https://www.transaid.org/wp-content/uploads/2025/03/4-Transaid-Technical-Case-Study-The-MchinjiMwami-bicycle-ambulance-project.pdf#page=1","https://www.unima.ac.mw/images/bulletin/Volume2Issue2.pdf#page=9","https://www.saatchiart.com/artmyck","https://musicinafrica.net/node/390561","https://www.flickr.com/photos/skipr/7761571342"];assert(eight.every(u=>sources.includes(u)),'eight source links retained');
        let photo=await decode(p.locator('a.tile[href="#field-note-s04"] img'));assert(photo.complete&&photo.width===3696&&photo.height===2448&&photo.visible&&photo.src===storyAsset&&photo.original===storyImage&&photo.source.includes('commons.wikimedia.org')&&photo.license==='CC BY-SA 4.0','authentic local Tumaini decode and credit '+JSON.stringify(photo));
        assert(await p.locator('#photo-credits details').count()===37,'37 credits');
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
        const archived=[]; for(const a of archives){let photos=p.locator('img[src="'+a.path+'"]');assert(await photos.count()===a.n,'exact placement count '+a.path+' '+await photos.count());for(let n=0;n<a.n;n++){let q=await decode(photos.nth(n));assert(q.complete&&q.width===a.w&&q.height===a.h&&q.visible&&q.original===a.src,'same archive decode '+a.path+' '+JSON.stringify(q));archived.push(q);}}
        const gallery=p.locator('.fm-gm-gallery').first();const galleryImages=gallery.locator('.fm-gm-tile .fm-gm-frame img');assert(await galleryImages.count()===30,'30 existing gallery tiles');for(let z=0;z<30;z++){let loc=galleryImages.nth(z);if(await loc.isVisible()){await loc.scrollIntoViewIfNeeded({timeout:15000}).catch(()=>{});await loc.evaluate(i=>Promise.race([i.decode().catch(()=>{}),new Promise(r=>setTimeout(r,15000))]));}}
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
        result.history={hero,tile,thirdPhotos,archived,all30Decoded:snapshot.filter(i=>!i.hidden&&i.complete&&i.width>0).length===30,decodedAtOpen:snapshot.filter(i=>!i.hidden&&i.complete&&i.width>0).length,first,initial,credit,sourceLinks,next,count,previous:true,closed:true,galleryTiles:snapshot.length,availableAtOpen:eligible.length,excludedAtOpen:snapshot.filter(i=>!eligible.includes(i))};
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
