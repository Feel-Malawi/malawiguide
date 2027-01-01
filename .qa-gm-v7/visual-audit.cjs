const {chromium,webkit,devices}=require('playwright');
const fs=require('fs'),crypto=require('crypto'),assert=require('assert');
const rows=JSON.parse(fs.readFileSync('.qa-gm-v7/retest-inventory.json','utf8')),origin='https://feelmalawi.com/',engine=process.env.QA_ENGINE||'chromium',mobile=engine==='webkit',output='visual-qa';fs.mkdirSync(output,{recursive:true});
const expected={"js":"ffe3402abca63155bfced9f93041da37da5d04c3","css":"70a9b269eeb102d0605cb0ad1f9be1303b10f67e"};
const git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await (mobile?webkit:chromium).launch({headless:true}),context=await browser.newContext(mobile?{...devices['iPhone 13 Pro']}:{viewport:{width:1440,height:960},deviceScaleFactor:1});
 let verified=false,hashes={};
 for(let attempt=0;attempt<36;attempt++){let ok=true;for(const [path,h] of [['index.html',null],['assets/brand/subpage-ui.js',expected.js],['assets/brand/subpage-ui.css',expected.css]]){try{let r=await context.request.get(origin+path+'?focus-readback='+Date.now(),{timeout:30000}),b=await r.body();hashes[path]=git(b);ok&&=r.ok()&&(h?hashes[path]===h:b.toString().includes('subpage-ui.js?v=20270101-'+expected.js.slice(0,7)));}catch{ok=false;}}if(ok){verified=true;break;}await wait(10000);}
 assert(verified,'Actual live assets not deployed: '+JSON.stringify(hashes));
 let results=[],next=0;
 async function worker(){for(;;){let ix=next++;if(ix>=rows.length)return;let row=rows[ix],p=await context.newPage(),out={...row,engine},errors=[];p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
 try{
 const r=await p.goto(origin+'?focus-readback='+Date.now()+row.route,{waitUntil:'domcontentloaded',timeout:45000});
 await p.locator('#app h1').first().waitFor({state:'visible',timeout:18000});
 if(row.file)await p.locator('[data-fm-destination-lead] img').evaluate(async img=>{await img.decode()},{timeout:18000});
 await p.evaluate(async()=>{await document.fonts.ready;let a=[...document.querySelectorAll('#app img[src]')].filter(i=>{let b=i.getBoundingClientRect();return b.top<innerHeight&&b.bottom>0&&b.width>20;});await Promise.race([Promise.all(a.map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,8000))]);});
 await wait(300);
 out.metrics=await p.evaluate(({file,repair})=>{
 const root=document.querySelector('#app'),h=root.querySelector('h1'),hero=h.closest('.area-hero,.mg7-hero,.mg7-article-intro,.top10-hero')||h.parentElement.parentElement,img=hero.querySelector('img[src]'),prior=root.querySelector('[data-fm-destination-lead] img'),caption=prior?.closest('figure')?.querySelector('figcaption');
 const box=e=>{let r=e?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,right:r.right}:null};let hb=box(h),words=[],walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);while(walker.nextNode()){let t=walker.currentNode;for(const m of t.textContent.matchAll(/\S+/g)){let range=document.createRange();range.setStart(t,m.index);range.setEnd(t,m.index+m[0].length);words.push({word:m[0],parts:[...range.getClientRects()].filter(r=>r.width>1&&r.height>1).map(r=>({x:r.x,y:r.y,w:r.width,right:r.right}))});}}
 const strokes=[...h.querySelectorAll('.fm-accent-word')].map(e=>({word:e.textContent,stroke:getComputedStyle(e).webkitTextStrokeWidth,fill:getComputedStyle(e).webkitTextFillColor}));
 let first=[...root.querySelectorAll('img[src]')].filter(i=>{let b=box(i);return b.y<innerHeight&&b.bottom>0&&b.w>25}).map(i=>({src:i.currentSrc||i.src,width:i.naturalWidth,alt:i.alt,box:box(i)}));
 return {title:h.textContent.trim(),titleRepair:h.dataset.fmTitleRepair||null,head:hb,words,strokes,heroImage:img?.currentSrc||img?.src||null,heroBackground:getComputedStyle(hero).backgroundImage,first,photos:root.querySelectorAll('img[src]').length,mode:prior?.closest('[data-fm-destination-lead]')?.dataset.fmDestinationLead||null,destImage:prior?.src||null,destWidth:prior?.naturalWidth||0,credit:caption?.textContent.trim(),creditLinks:[...caption?.querySelectorAll('a[href]')||[]].map(a=>a.href),count:file?[...root.querySelectorAll('img[src]')].filter(i=>i.src.endsWith('/'+file)).length:null,overflow:document.documentElement.scrollWidth>innerWidth+3,robots:document.querySelector('meta[name=robots]')?.content||'',viewport:{w:innerWidth,h:innerHeight}};
 },row);
 let m=out.metrics;out.pass=(r?.status()===200||r===null)&&m.robots.includes('noindex')&&!m.overflow&&m.head.w>0&&m.head.right<=m.viewport.w+3&&m.head.y<m.viewport.h&&m.head.bottom>0;
 if(row.repair)out.pass&&=m.titleRepair===row.repair&&m.words.every(w=>w.parts.length<=1&&w.parts.every(b=>b.right<=m.viewport.w+3&&b.x>=-3))&&(row.repair!=='contrast'||m.strokes.length>0&&m.strokes.every(x=>x.stroke==='2px'));
 if(row.file){out.pass&&=m.destImage?.endsWith('/'+row.file)&&m.destWidth>0&&m.count===1&&m.creditLinks.length>=2;if(row.file.includes('misuku'))out.pass&&=m.mode==='satellite'&&/satellite/i.test(m.credit);out.creditTrial=true;for(const a of await p.locator('[data-fm-destination-lead] figcaption a').all()){try{await a.click({trial:true,timeout:6500});}catch(e){out.creditTrial=false;out.creditTrialError=String(e).slice(0,200);}}out.pass&&=out.creditTrial;}
 await p.evaluate(()=>scrollTo(0,0));await wait(160);await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:78,timeout:20000});out.captured=true;
 await p.evaluate(()=>scrollTo(0,innerHeight*.86));await wait(300);await p.evaluate(async()=>{let a=[...document.querySelectorAll('#app img[src]')].filter(i=>{let b=i.getBoundingClientRect();return b.top<innerHeight&&b.bottom>0&&b.width>20});await Promise.race([Promise.all(a.map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,4000))]);});await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-second.jpg',type:'jpeg',quality:76,timeout:20000});
 }catch(e){out.pass=false;out.error=String(e).slice(0,500);try{await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:78,timeout:5000});out.captured=true;}catch{}}
 finally{out.errors=errors;await p.close();results.push(out);console.log('FOCUS_ROUTE '+JSON.stringify(out));}}}
 await Promise.all(Array.from({length:3},()=>worker()));results.sort((a,b)=>a.i-b.i);fs.writeFileSync(output+'/results.json',JSON.stringify(results,null,2));console.log('FOCUS_READBACK '+JSON.stringify({engine,hashes,count:results.length,pass:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).map(x=>({route:x.route,error:x.error,creditTrialError:x.creditTrialError}))}));await browser.close();if(results.length!==rows.length||results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
