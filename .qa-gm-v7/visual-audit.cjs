// Offline rendering QA of the exact production commit. No live traffic. Previous detailed legacy QA is preserved in Git history.
// No production mutations, no Gallery route, no external embeds or editorial runtime.
const {chromium,webkit,devices}=require('playwright');
const path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const fs=require('fs'),crypto=require('crypto');
const baselineRows=[{"url":"https://feelmalawi.com/restaurants/21-grill-on-hannover/","detail":true,"title":"21 Grill on Hannover, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/restaurants/kumbali-country-lodge-restaurant/","detail":true,"title":"Kumbali Country Lodge Restaurant, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/restaurants/the-thyolo-house-restaurant/","detail":true,"title":"The Thyolo House Restaurant, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/restaurants/ryalls-restaurant/","detail":true,"title":"Ryalls Restaurant, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/restaurants/ama-khofi/","detail":true,"title":"Ama Khofi, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/restaurants/kips-mangochi/","detail":true,"title":"Kips Mangochi, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/restaurants/orchid-caf-restaurant/","detail":true,"title":"Orchid Caf\u00e9 & Restaurant, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/destinations/misuku-hills/","detail":true,"title":"Misuku Hills, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/jb-shoreline-villa/","detail":true,"title":"JB Shoreline Villa, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/luwawa-forest-lodge/","detail":true,"title":"Luwawa Forest Lodge, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/lakeshore-romantic-bungalow/","detail":true,"title":"Lakeshore Romantic Bungalow, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/kumbali-country-lodge/","detail":true,"title":"Kumbali Country Lodge, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/latitude-13/","detail":true,"title":"Latitude 13, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/rafiki-safari-camp/","detail":true,"title":"Rafiki Safari Camp, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/kumbali-lake-retreat/","detail":true,"title":"Kumbali Lake Retreat, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/africa-house-malawi/","detail":true,"title":"Africa House Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/kuwona-cottage/","detail":true,"title":"Kuwona Cottage, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/sunbird-nkopola/","detail":true,"title":"Sunbird Nkopola, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/the-cabana/","detail":true,"title":"The Cabana, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/norman-carr-cottage/","detail":true,"title":"Norman Carr Cottage, Malawi | Feel Malawi"},{"url":"https://feelmalawi.com/stays/thangadzi-lodge/","detail":true,"title":"Thangadzi Lodge, Malawi | Feel Malawi"}];
const engine=process.env.QA_ENGINE||'chromium',mobile=engine==='webkit',output='visual-qa',origin='https://feelmalawi.com';
fs.mkdirSync(output,{recursive:true});
const git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const pinned='6d9e836506f5dd6697007f770f296a5197277e10';
const root=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'fm-source-')),'checkout');
execFileSync('git',['fetch','--depth=1','https://github.com/Feel-Malawi/malawiguide.git',pinned],{stdio:'inherit'});
execFileSync('git',['worktree','add','--detach',root,pinned],{stdio:'inherit'});
if(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()!==pinned)throw Error('wrong production revision');
function localFile(u){
 let f=path.resolve(root,'.'+decodeURIComponent(u.pathname));
 if(f!==root&&!f.startsWith(root+path.sep))throw Error('unsafe path');
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 return f;
}
const old=new Map(baselineRows.map(r=>[r.url,r]));
const locs=[...fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]).filter(x=>!new URL(x).pathname.replace(/\/$/,'').endsWith('/guide/gallery'));
const rows=locs.map((url,i)=>{let b=fs.readFileSync(localFile(new URL(url)));return {i,url,sha:git(b),title:old.get(url)?.title||url,detail:old.get(url)?.detail||false}});
if(rows.length!==206||rows.filter(r=>r.detail).length!==21)throw Error('route inventory changed; inspect separately');
console.log('OFFLINE_SOURCE '+pinned+' '+rows.length+' public routes; Gallery excluded');

(async()=>{
 const browser=await (mobile?webkit:chromium).launch({headless:true});
 const context=await browser.newContext(mobile?{...devices['iPhone 13 Pro'],reducedMotion:'reduce'}:{viewport:{width:1440,height:960},deviceScaleFactor:1,reducedMotion:'reduce'});
 await context.route('**/*',async r=>{let u=new URL(r.request().url());if(u.protocol==='data:')return r.continue();if(u.origin!==origin||u.pathname.startsWith('/api/'))return r.abort();let f=localFile(u);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:'Not found in pinned static source'});return r.fulfill({status:200,path:f});});
 let n=0,results=[];
 async function worker(){for(;;){let ix=n++;if(ix>=rows.length)return;const row=rows[ix];let page=await context.newPage(),out={...row,engine,pass:false,errors:[]};page.on('pageerror',e=>out.errors.push(String(e).slice(0,200)));try{
    let response=await page.goto(row.url,{waitUntil:'domcontentloaded',timeout:30000});
    out.status=response?.status();out.source=git(await response.body());out.sourceMatch=out.source===row.sha;
    await page.locator('h1').first().waitFor({state:'attached',timeout:8000});await wait(300);
    out.metrics=await page.evaluate(()=>{let h=[...document.querySelectorAll('h1')].filter(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0);let main=document.querySelector('main')||document.body;return {heading:h[0]?.innerText.trim()||h[0]?.querySelector('img')?.alt||'',h1:h.length,robots:document.querySelector('meta[name=robots]')?.content||'',canonical:document.querySelector('link[rel=canonical]')?.href||'',width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth+3,title:document.title,mainText:main.innerText.length,failedLocalImages:[...main.querySelectorAll('img[src]')].filter(i=>i.complete&&!i.naturalWidth&&i.src.startsWith(location.origin)&&i.getBoundingClientRect().top<innerHeight&&i.getBoundingClientRect().width>20).map(i=>i.src)}});
    const v=out.metrics;out.pass=out.status===200&&out.sourceMatch&&v.heading.length>0&&v.h1===1&&!v.overflow&&v.robots.includes('index')&&!v.robots.includes('noindex')&&v.canonical===row.url&&v.mainText>100;
    if(row.detail){const panel=page.locator('[data-fm-decision],[data-fm-destination-decision]').first();out.decisionPanel=await panel.count();if(row.url.includes('misuku-hills')){out.reference=await page.locator('[data-fm-qw-misuku]').count();out.pass&&=out.decisionPanel===1&&out.reference===1;}else{const plan=page.locator('[data-fm-qw-plan]');out.plan=await plan.count();if(out.plan===1&&out.decisionPanel===1){await plan.click({timeout:5000});await wait(350);out.focus=await panel.evaluate(e=>document.activeElement===e);out.pass&&=out.focus;}else out.pass=false;}await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:output+'/'+String(row.i).padStart(3,'0')+'.jpg',type:'jpeg',quality:65,timeout:8000}).catch(e=>{out.screenshotError=String(e)});}
 }catch(e){out.error=String(e).slice(0,600);}finally{results.push(out);console.log(JSON.stringify({url:row.url,pass:out.pass,sourceMatch:out.sourceMatch,heading:out.metrics?.heading,overflow:out.metrics?.overflow,focus:out.focus,error:out.error,jsErrors:out.errors.length}));await page.close().catch(()=>{});}}}
 await Promise.all(Array.from({length:5},()=>worker()));
 results.sort((a,b)=>a.i-b.i);fs.writeFileSync(output+'/results.json',JSON.stringify(results,null,2));
 const detailed=results.filter(x=>x.detail);console.log('RESULT '+engine+' '+results.filter(x=>x.pass).length+'/'+results.length+' detailed '+detailed.filter(x=>x.pass).length+'/'+detailed.length+' offline pinned source; external-media and live infrastructure not tested; Gallery excluded; iPhone emulation only');
 await context.close();await browser.close();if(results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});

