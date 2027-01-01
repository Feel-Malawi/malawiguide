const {chromium,webkit,devices}=require('playwright');
const fs=require('fs'),crypto=require('crypto'),assert=require('assert');
const rows=JSON.parse(fs.readFileSync('.qa-gm-v7/retest-inventory.json','utf8')),origin='https://feelmalawi.com/',engine=process.env.QA_ENGINE||'chromium',mobile=engine==='webkit',output='visual-qa';fs.mkdirSync(output,{recursive:true});
const expected={"js":"1017d76a136999c816ffa9054489f9402829d125","css":"fcfee583327db04b00ff24c97961a2888bc64203"};
const git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await (mobile?webkit:chromium).launch({headless:true}),context=await browser.newContext(mobile?{...devices['iPhone 13 Pro']}:{viewport:{width:1440,height:960},deviceScaleFactor:1});
 let verified=false,hashes={};
 for(let attempt=0;attempt<36;attempt++){let ok=true;for(const [path,h] of [['index.html',null],['assets/brand/subpage-ui.js',expected.js],['assets/brand/subpage-ui.css',expected.css]]){try{let r=await context.request.get(origin+path+'?residual-readback='+Date.now(),{timeout:30000}),b=await r.body();hashes[path]=git(b);ok&&=r.ok()&&(h?hashes[path]===h:b.toString().includes('subpage-ui.js?v=20270101-80ce4a3-mvuu-order')&&b.toString().includes('subpage-ui.css?v=20270101-'+expected.css.slice(0,7)));}catch{ok=false;}}if(ok){verified=true;break;}await wait(10000);}
 assert(verified,'Actual live assets not deployed: '+JSON.stringify(hashes));
 let results=[],next=0;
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
 return {heading:h?.textContent.trim(),head:box(h),panel:box(panel),cards,photos:photos.length,first,lead:img?.src||null,leadWidth:img?.naturalWidth||0,leadMode:lead?.dataset.fmVenueLead||dest?.dataset.fmDestinationLead||null,level:'',overflow:document.documentElement.scrollWidth>innerWidth+3,robots:document.querySelector('meta[name=robots]')?.content||'',view:{w:innerWidth,h:innerHeight},modules:root.querySelectorAll('[data-fm-decision],[data-fm-destination-decision],[data-fm-collection-filter]').length,filterTitle:panel?.querySelector('h2')?.textContent.trim()};
 },{sel,row});
 const m=out.metrics;out.pass=(r?.status()===200||r===null)&&m.robots.includes('noindex')&&!m.overflow&&m.head.w>0&&m.head.right<=m.view.w+4;
 if(row.kind==='protected')out.pass&&=m.modules===0;
 if(row.route==='#/place/mvuu-camp')out.pass&&=m.head.y<m.panel.y&&m.head.bottom<m.panel.y;
 if(panel)out.pass&&=m.modules===1&&m.panel.w>0&&m.panel.right<=m.view.w+3;
 if(row.kind==='venue'||row.kind==='destination'){out.pass&&=m.cards.length===3&&m.cards.every(x=>x.title&&x.rect.w>0&&x.rect.right<=m.view.w+5&&x.rect.x>=-3);}
 if(row.kind==='venue'){out.pass&&=m.cards[0]?.title===row.heading&&m.cards[2]?.links.length===1&&m.cards[1]?.links.length===1;}
 if(row.kind==='destination'){out.pass&&=m.filterTitle===row.heading&&m.cards.every(x=>x.links.length===1&&x.links[0].href.startsWith('https:'));}
 if(row.lead){let path=new URL(row.lead).pathname;out.pass&&=(m.lead?.includes(path)||m.first.some(x=>x.src.includes(path)))&&(m.leadWidth>0||m.first.some(x=>x.width>0&&x.src.includes(path)));}
 await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:67,timeout:16000});out.captured=true;
 if(panel){await panel.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await wait(180);await panel.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-decision.jpg',type:'jpeg',quality:74,timeout:18000});
 out.sourceTrial=true;for(const a of await panel.locator('a[href^="https:"]').all()){try{await a.click({trial:true,timeout:5000});}catch(e){out.sourceTrial=false;out.sourceTrialError=String(e).slice(0,240);}}
 out.pass&&=out.sourceTrial;
 }
 if(row.kind==='venue'){
 const a=panel.locator('.fm-decision-nearby a');out.guideHref=await a.getAttribute('href');
 await a.click({timeout:8000});await p.waitForFunction(({target,oldTitle})=>location.hash==='#/'+target&&document.querySelector('#app h1')?.textContent.trim()!==oldTitle,{target:row.related,oldTitle:m.heading},{timeout:12000});
 out.relatedReadback=await p.locator('#app h1').first().textContent();out.relatedPass=!!out.relatedReadback?.trim()&&!/not found/i.test(out.relatedReadback);out.pass&&=out.relatedPass&&out.guideHref==='#/'+row.related;
 }
 if(row.kind==='collection'){
 const btn=panel.locator('button');const n=await btn.count();out.filters=[];for(let i=1;i<n;i++){await btn.nth(i).click({timeout:6000});const count=await p.locator('.mg-top-grid>.mg101-entry:visible').count();const label=await btn.nth(i).textContent();const status=await panel.locator('.fm-filter-count').textContent();const pressed=await btn.nth(i).getAttribute('aria-pressed');out.filters.push({label,count,status,pressed});out.pass&&=count>0&&count<10&&status===count+' of 10 selections'&&pressed==='true';}await btn.first().click();out.reset=await p.locator('.mg-top-grid>.mg101-entry:visible').count();out.pass&&=out.reset===10&&n>=5&&out.filters.reduce((x,y)=>x+y.count,0)===10;
 }
 }catch(e){out.pass=false;out.error=String(e).slice(0,500);try{if(!out.captured){await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:67,timeout:5000});out.captured=true;}}catch{}}
 finally{out.errors=errors;await p.close();results.push(out);console.log('RESIDUAL_ROUTE '+JSON.stringify(out));}}}
 await Promise.all(Array.from({length:5},()=>worker()));results.sort((a,b)=>a.i-b.i);fs.writeFileSync(output+'/results.json',JSON.stringify(results,null,2));console.log('RESIDUAL_READBACK '+JSON.stringify({engine,hashes,count:results.length,pass:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).map(x=>({route:x.route,error:x.error,sourceTrialError:x.sourceTrialError,guideHref:x.guideHref,metrics:x.metrics}))}));await browser.close();if(results.length!==rows.length||results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
