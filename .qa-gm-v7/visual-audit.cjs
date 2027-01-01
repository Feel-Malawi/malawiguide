const {chromium,webkit,devices}=require('playwright');
const fs=require('fs'),crypto=require('crypto'),assert=require('assert');
const rows=JSON.parse(fs.readFileSync('.qa-gm-v7/retest-inventory.json','utf8')),origin='https://feelmalawi.com/',engine=process.env.QA_ENGINE||'chromium',mobile=engine==='webkit',output='visual-qa';fs.mkdirSync(output,{recursive:true});
const expected={"js":"f578f6d07d6133b5d67cfb66f61188deabef7645","css":"8ee041763568c5429407a173e5281a9372a8e506"};
const git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await (mobile?webkit:chromium).launch({headless:true}),context=await browser.newContext(mobile?{...devices['iPhone 13 Pro']}:{viewport:{width:1440,height:960},deviceScaleFactor:1});
 let verified=false,hashes={};
 for(let attempt=0;attempt<36;attempt++){let ok=true;for(const [path,h] of [['index.html',null],['assets/brand/subpage-ui.js',expected.js],['assets/brand/subpage-ui.css',expected.css]]){try{let r=await context.request.get(origin+path+'?residual-readback='+Date.now(),{timeout:30000}),b=await r.body();hashes[path]=git(b);ok&&=r.ok()&&(h?hashes[path]===h:b.toString().includes('subpage-ui.js?v=20270101-residual-visual37')&&b.toString().includes('subpage-ui.css?v=20270101-residual-visual37'));}catch{ok=false;}}if(ok){verified=true;break;}await wait(10000);}
 assert(verified,'Actual live assets not deployed: '+JSON.stringify(hashes));
 let results=[],next=0;const refined=new Set(["#/restaurant/21-grill-on-hannover","#/restaurant/kumbali-country-lodge-restaurant","#/restaurant/the-thyolo-house-restaurant","#/restaurant/ryalls-restaurant","#/restaurant/ama-khofi","#/restaurant/kips-mangochi","#/restaurant/orchid-caf-restaurant","#/place/mayoka-village","#/place/misuku-hills","#/place/mango-drift","#/place/jb-shoreline-villa","#/place/luwawa-forest-lodge","#/place/lakeshore-romantic-bungalow","#/place/njaya-lodge","#/place/safari-beach-lodge","#/place/wheelhouse-marina","#/place/dedza-pottery","#/place/kumbali-country-lodge","#/place/latitude-13","#/place/kachenga-bush-camp","#/place/rafiki-safari-camp","#/place/kumbali-lake-retreat","#/place/africa-house-malawi","#/place/kuwona-cottage","#/place/dzalanyama-forest-lodge","#/place/chawani-bungalow","#/place/sunbird-nkopola","#/place/the-bay-cottage","#/place/escapes","#/place/sunbird-ku-chawe","#/place/protea-hotel-blantyre-ryalls","#/place/the-cabana","#/place/norman-carr-cottage","#/place/zua-safari-lodge","#/place/hill-springs-lodge","#/place/thangadzi-lodge","#/top10/eat/malawi"]);
 const selectors={venue:'[data-fm-decision]',destination:'[data-fm-destination-decision]',collection:'[data-fm-collection-filter]'};
 async function worker(){for(;;){let ix=next++;if(ix>=rows.length)return;let row=rows[ix],p=await context.newPage(),out={...row,engine},errors=[];p.on('pageerror',e=>errors.push(String(e).slice(0,180)));
 try{
 const r=await p.goto(origin+'?residual-readback='+Date.now()+row.route,{waitUntil:'domcontentloaded',timeout:45000});
 await p.locator('#app h1').first().waitFor({state:'visible',timeout:20000});const sel=selectors[row.kind],panel=sel?p.locator(sel):null;if(panel)await panel.waitFor({state:'visible',timeout:15000});
 await p.evaluate(async()=>{await document.fonts.ready;let a=[...document.querySelectorAll('#app img[src]')].filter(i=>{let b=i.getBoundingClientRect();return b.top<innerHeight&&b.bottom>0&&b.width>20;});await Promise.race([Promise.all(a.map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,7000))]);});
 await wait(100);
 out.metrics=await p.evaluate(({sel,row})=>{
 let root=document.querySelector('#app'),h=root.querySelector('h1'),panel=sel?root.querySelector(sel):null,lead=root.querySelector('[data-fm-venue-lead]'),dest=root.querySelector('[data-fm-destination-lead]');
 let box=e=>{let r=e?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}:null};
 let cards=[...panel?.querySelectorAll('.fm-decision-card')||[]].map(e=>({title:e.querySelector('h3')?.textContent.trim(),body:e.querySelector('p')?.textContent.trim(),links:[...e.querySelectorAll('a[href]')].map(a=>({href:a.href,label:a.textContent.trim()})),rect:box(e)}));
 let img=lead?.querySelector('[data-fm-venue-documentary] img')||dest?.querySelector('img')||root.querySelector('.mg7-article-photo img');
 let photos=[...root.querySelectorAll('img[src]')],first=photos.filter(i=>{let b=box(i);return b.y<innerHeight&&b.bottom>0&&b.w>25}).map(i=>({src:i.currentSrc||i.src,width:i.naturalWidth,alt:i.alt}));
 return {refined:root.dataset.fmResidualRefine||null,refLinks:[...root.querySelectorAll('.fm-residual-photoref a')].map(a=>a.href),movedByline:!!lead?.querySelector('.fm-venue-source-panel .fm-refined-byline'),photoCredit:lead?.querySelector('[data-fm-venue-documentary] figcaption')?.textContent.trim()||null,photoCreditLinks:lead?.querySelectorAll('[data-fm-venue-documentary] figcaption a').length||0,heading:h?.textContent.trim(),head:box(h),panel:box(panel),cards,photos:photos.length,first,lead:img?.src||null,leadWidth:img?.naturalWidth||0,leadMode:lead?.dataset.fmVenueLead||dest?.dataset.fmDestinationLead||null,level:'',overflow:document.documentElement.scrollWidth>innerWidth+3,robots:document.querySelector('meta[name=robots]')?.content||'',view:{w:innerWidth,h:innerHeight},modules:root.querySelectorAll('[data-fm-decision],[data-fm-destination-decision],[data-fm-collection-filter]').length,filterTitle:panel?.querySelector('h2')?.textContent.trim()};
 },{sel,row});
 const m=out.metrics;out.pass=(r?.status()===200||r===null)&&m.robots.includes('noindex')&&!m.overflow&&m.head.w>0&&m.head.right<=m.view.w+4;
 out.pass&&=(refined.has(row.route)?m.refined===row.route.slice(2):!m.refined);
 if(row.route==='#/place/luwawa-forest-lodge'||row.route==='#/place/sunbird-nkopola'){const suffix=row.route.includes('luwawa')?'a49ec5ed24cd561444692fa8a2dc54fedc7b845b19de1bf0163ad8dd6f38a700.jpg':'mangochi-obs-60511089.jpg';out.pass&&=m.lead?.endsWith(suffix)&&m.leadWidth>0&&m.photoCreditLinks>=2;}
 if(row.kind==='protected')out.pass&&=m.modules===0;
 if(row.route==='#/place/mvuu-camp')out.pass&&=m.head.y<m.panel.y&&m.head.bottom<m.panel.y;
 if(panel)out.pass&&=m.modules===1&&m.panel.w>0&&m.panel.right<=m.view.w+3;
 if(row.kind==='venue'||row.kind==='destination'){out.pass&&=m.cards.length===3&&m.cards.every(x=>x.title&&x.rect.w>0&&x.rect.right<=m.view.w+5&&x.rect.x>=-3);}
 if(row.kind==='venue'){out.pass&&=m.cards[0]?.title===row.heading&&m.cards[2]?.links.length===1&&m.cards[1]?.links.length===1;}
 if(row.kind==='destination'){out.pass&&=m.filterTitle===row.heading&&m.cards.every(x=>x.links.length===1&&x.links[0].href.startsWith('https:'));}
 if(row.lead){let path=new URL(row.lead).pathname;out.pass&&=(m.lead?.includes(path)||m.first.some(x=>x.src.includes(path)))&&(m.leadWidth>0||m.first.some(x=>x.width>0&&x.src.includes(path)));}
 if(refined.has(row.route)){const d=p.locator('.fm-residual-photoref');out.referenceTrials=0;for(const x of await d.all()){await x.locator('summary').click({timeout:5000});await x.locator('a').click({trial:true,timeout:5000});out.referenceTrials++;await x.locator('summary').click({timeout:5000});}}
 await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:67,timeout:16000});out.captured=true;
 if(panel){await panel.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await wait(180);await panel.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-decision.jpg',type:'jpeg',quality:74,timeout:18000});
 out.sourceTrial=true;for(const a of await panel.locator('a[href^="https:"]').all()){try{await a.click({trial:true,timeout:5000});}catch(e){out.sourceTrial=false;out.sourceTrialError=String(e).slice(0,240);}}
 out.pass&&=out.sourceTrial;
 }
 if(row.kind==='destination'){const jump=panel.locator('.fm-residual-photo-jump');if(await jump.count()){await jump.click({timeout:5000});await wait(700);out.jump=await p.locator('.fm-residual-photo-target').evaluate(el=>{let b=el.getBoundingClientRect();return b.top>=0&&b.top<innerHeight&&document.activeElement===el;});out.pass&&=out.jump;}}
 if(row.kind==='venue'){
 const a=panel.locator('.fm-decision-nearby a');out.guideHref=await a.getAttribute('href');
 await a.click({timeout:8000});await p.waitForFunction(({target,oldTitle})=>location.hash==='#/'+target&&document.querySelector('#app h1')?.textContent.trim()!==oldTitle,{target:row.related,oldTitle:m.heading},{timeout:12000});
 out.relatedReadback=await p.locator('#app h1').first().textContent();out.relatedPass=!!out.relatedReadback?.trim()&&!/not found/i.test(out.relatedReadback);out.pass&&=out.relatedPass&&out.guideHref==='#/'+row.related;
 }
 if(row.kind==='collection'){
 const btn=panel.locator('button');const n=await btn.count();out.filters=[];for(let i=1;i<n;i++){await btn.nth(i).click({timeout:6000});const count=await p.locator('.mg-top-grid>.mg101-entry:visible').count();const label=await btn.nth(i).textContent();const status=await panel.locator('.fm-filter-count').textContent();const pressed=await btn.nth(i).getAttribute('aria-pressed');out.filters.push({label,count,status,pressed});out.pass&&=count>0&&count<10&&status===count+' of 10 selections'&&pressed==='true';}await btn.first().click();out.reset=await p.locator('.mg-top-grid>.mg101-entry:visible').count();out.pass&&=out.reset===10&&n>=5&&out.filters.reduce((x,y)=>x+y.count,0)===10;
 if(row.route==='#/top10/eat/malawi'){const input=panel.locator('[data-fm-restaurant-search]');await input.fill('Kumbali');out.searchHit=await p.locator('.mg-top-grid>.mg101-entry:visible').count();await input.fill('xxxx-no-venue');out.searchMiss=await p.locator('.mg-top-grid>.mg101-entry:visible').count();out.searchMessage=await panel.locator('.fm-filter-count').textContent();await btn.first().click();out.searchReset=await p.locator('.mg-top-grid>.mg101-entry:visible').count();out.pass&&=out.searchHit===1&&out.searchMiss===0&&out.searchReset===10&&out.searchMessage.includes('No matching places');}
 }
 }catch(e){out.pass=false;out.error=String(e).slice(0,500);try{if(!out.captured){await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:67,timeout:5000});out.captured=true;}}catch{}}
 finally{out.errors=errors;await p.close();results.push(out);console.log('RESIDUAL_ROUTE '+JSON.stringify(out));}}}
 await Promise.all(Array.from({length:5},()=>worker()));results.sort((a,b)=>a.i-b.i);fs.writeFileSync(output+'/results.json',JSON.stringify(results,null,2));console.log('RESIDUAL_READBACK '+JSON.stringify({engine,hashes,count:results.length,pass:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).map(x=>({route:x.route,error:x.error,sourceTrialError:x.sourceTrialError,guideHref:x.guideHref,metrics:x.metrics}))}));await browser.close();if(results.length!==rows.length||results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
