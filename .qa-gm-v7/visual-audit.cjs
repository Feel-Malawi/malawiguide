const {chromium,webkit,devices}=require('playwright');
const fs=require('fs'),crypto=require('crypto'),assert=require('assert');
const rows=JSON.parse(fs.readFileSync('.qa-gm-v7/retest-inventory.json','utf8')),origin='https://feelmalawi.com/',engine=process.env.QA_ENGINE||'chromium',mobile=engine==='webkit',output='visual-qa';fs.mkdirSync(output,{recursive:true});
const expected={"index.html":"3334cf5b3ba6541f14e7cc18c20d649b1a9f5495","assets/brand/subpage-ui.js":"5edbdb3233dc7bea474ffb52dee91e472e1f404e","assets/brand/subpage-ui.css":"d1a0556e63c9b51f584f90832c4c3ae8f5ac7cce"};
const git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await (mobile?webkit:chromium).launch({headless:true}),context=await browser.newContext(mobile?{...devices['iPhone 13 Pro']}:{viewport:{width:1440,height:960},deviceScaleFactor:1});
 let verified=false,hashes={};
 for(let attempt=0;attempt<36;attempt++){let ok=true;for(const [path,h] of Object.entries(expected)){try{let r=await context.request.get(origin+path+'?destination-readback='+Date.now(),{timeout:30000});let b=await r.body();hashes[path]=git(b);if(path==='index.html'){let html=b.toString();ok&&=r.ok()&&html.includes('subpage-ui.js?v=20261231-5edbdb3')&&html.includes('subpage-ui.css?v=20261231-d1a0556');}else ok&&=r.ok()&&hashes[path]===h;}catch{ok=false;}}if(ok){verified=true;break;}await wait(10000);}
 assert(verified,'Actual live assets not deployed: '+JSON.stringify(hashes));
 let results=[];
 for(const row of rows){let p=await context.newPage(),out={...row,engine};try{
 const r=await p.goto(origin+'?destination-readback='+Date.now()+row.route,{waitUntil:'domcontentloaded',timeout:45000});
 await p.waitForFunction(()=>document.querySelector('#app h1')||document.title,{timeout:15000});
 if(row.file){await p.locator('[data-fm-destination-lead]').waitFor({timeout:18000});await p.locator('[data-fm-destination-lead] img').evaluate(async img=>{await img.decode()});}
 else{const im=p.locator('.area-hero img,.mg7-hero img').first();if(await im.count())await im.evaluate(async img=>{await img.decode().catch(()=>{})});}
 await wait(600);
 out.metrics=await p.evaluate(({file,mode,title,protectedRoute})=>{
  const root=document.querySelector('#app'),h=root.querySelector('h1'),hero=root.querySelector('[data-fm-destination-lead]'),img=hero?.querySelector('img'),cap=hero?.querySelector('figcaption'),rect=el=>{const b=el?.getBoundingClientRect();return b?{x:b.x,y:b.y,w:b.width,h:b.height,bottom:b.bottom}:null};
  const b=rect(img),c=rect(cap),head=rect(h),links=[...cap?.querySelectorAll('a[href]')||[]].map(a=>a.href),count=file?[...root.querySelectorAll('img[src]')].filter(i=>new URL(i.src,document.baseURI).pathname.endsWith('/'+file)).length:null;
  const creditVisible=!!c&&c.h>0&&c.w>0&&getComputedStyle(cap).display!=='none'&&getComputedStyle(cap).visibility!=='hidden'&&Number(getComputedStyle(cap).opacity)>0;
  let hit=cap?.querySelector('a')&&(()=>{let a=cap.querySelector('a'),b=a.getBoundingClientRect();if(b.y<0||b.bottom>innerHeight)return null;return a.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));})();
  return {heading:h?.textContent.trim(),title:document.title,robots:document.querySelector('meta[name=robots]')?.content||'',mode:hero?.dataset.fmDestinationLead||null,image:img?.src||null,naturalWidth:img?.naturalWidth||0,photoRect:b,creditRect:c,headRect:head,links,creditVisible,creditHit:hit,count,overflow:document.documentElement.scrollWidth>innerWidth+3,heroLocked:!!root.querySelector('.area-golden-macro,.mg7-home'),firstViewport:b&&b.y<innerHeight&&b.bottom>0,headVisible:!!head&&head.y<innerHeight&&head.bottom>0};
 },{file:row.file,mode:row.mode,title:row.title,protectedRoute:row.protected});
 let m=out.metrics;out.pass=r?.status()===200&&m.robots.includes('noindex')&&!m.overflow&& (row.protected?m.mode===null: m.mode===row.mode&&m.heading.toLowerCase().includes(row.title.toLowerCase())&&m.naturalWidth>0&&m.count===1&&m.links.length>=2&&m.creditVisible&&m.firstViewport&&m.headVisible);
 await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-first.jpg',type:'jpeg',quality:90,timeout:20000});
 out.captured=true;
 if(row.file){const credit=p.locator('[data-fm-destination-lead] figcaption a').first();await credit.evaluate(a=>a.scrollIntoView({block:'center',inline:'nearest'}));await wait(250);out.creditHit=await credit.evaluate(a=>{let b=a.getBoundingClientRect();return a.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));});out.pass&&=out.creditHit;for(const link of await p.locator('[data-fm-destination-lead] figcaption a').all()){try{await link.click({trial:true,timeout:5000});}catch(e){out.pass=false;out.creditTrialError=String(e).slice(0,350);}}await p.screenshot({path:output+'/sheet-'+String(row.i).padStart(3,'0')+'-credit.jpg',type:'jpeg',quality:85,timeout:20000});}
 }catch(e){out.pass=false;out.error=String(e).slice(0,600)}finally{await p.close();results.push(out);console.log('DESTINATION_ROUTE '+JSON.stringify(out));}}
 fs.writeFileSync(output+'/results.json',JSON.stringify(results,null,2));console.log('DESTINATION_READBACK '+JSON.stringify({engine,hashes,count:results.length,pass:results.filter(x=>x.pass).length,fail:results.filter(x=>!x.pass)}));await browser.close();if(results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
