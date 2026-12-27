
/* Golden Master internal layout adapter. Appends to the existing renderer.
   Never add a visual marker to Home or any of the fourteen macroareas. */
(function(){
'use strict';
const macroIds=new Set(['likoma-island','nkhata-bay','nyika-national-park','livingstonia','senga-bay','nkhotakota-wildlife-reserve','dedza-mountain','cape-maclear','mangochi-boadzulu-island','liwonde-national-park','majete-wildlife-reserve','mount-mulanje','zomba-plateau','satemwa-thyolo-tea-estates']);
const family={stay:'collection',discover:'collection',top10:'collection',experiences:'collection',gallery:'media',films:'media',social:'media',music:'media',journal:'editorial',story:'editorial',edition:'editorial',thandi:'editorial','thandi-article':'editorial',news:'editorial',restaurant:'restaurant',itineraries:'planner',attractions:'planner',operators:'planner',essentials:'service',credits:'service',sitemap:'service',saved:'service',community:'service','giving-back':'editorial'};
const scriptBase=document.currentScript?.src?new URL('../../',document.currentScript.src):new URL('/',location.href);
const routeUrl=(path)=>new URL(path,scriptBase).href;
const isLocked=(route,root)=>{const [r,id]=String(route||'home').split('/');return r==='home'||r==='area'||(r==='place'&&macroIds.has(id))||!!root?.querySelector('.area-golden-macro,.mg7-home');};
const eligibleMedia=img=>img&&img.getAttribute('src')&&!img.closest('[hidden],.no-photo,.mg7-provisional,.mg-exact-photo-pending,[data-photo-integrity="missing"]');
const listSelector='.mg-clh-gallery-grid,.gallery-wall,.photo-gallery,.landscape-gallery,.gallery,.area-gallery:not(.fm-overview-gallery)';
let active=null,dialog=null,index=0,returnFocus=null,touchX=null;
function closeGallery(){
 if(dialog?.open)dialog.close();
 active=null;
}
function makeDialog(){
 if(dialog?.isConnected)return dialog;
 dialog=document.createElement('dialog');dialog.className='fm-gm-dialog';dialog.setAttribute('aria-label','Photograph gallery');
 dialog.innerHTML='<header><span data-gm-count aria-live="polite"></span><button type="button" data-gm-close aria-label="Close gallery">Close</button></header><img data-gm-image alt=""><p data-gm-status role="status" hidden></p><footer><button type="button" data-gm-prev aria-label="Previous photograph">←</button><div class="fm-gm-dialog-credit"></div><button type="button" data-gm-next aria-label="Next photograph">→</button></footer>';
 document.body.append(dialog);
 dialog.querySelector('[data-gm-close]').addEventListener('click',closeGallery);
 dialog.querySelector('[data-gm-prev]').addEventListener('click',()=>show(index-1));
 dialog.querySelector('[data-gm-next]').addEventListener('click',()=>show(index+1));
 dialog.addEventListener('close',()=>{active=null;if(returnFocus?.isConnected)returnFocus.focus();returnFocus=null;});
 dialog.addEventListener('click',e=>{if(e.target===dialog)closeGallery()});
 dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();show(index+1)}else if(e.key==='ArrowLeft'){e.preventDefault();show(index-1)}});
 const image=dialog.querySelector('[data-gm-image]'),status=dialog.querySelector('[data-gm-status]');
 image.addEventListener('error',()=>{status.hidden=false;status.textContent='Photograph temporarily unavailable. See the original source below.';image.hidden=true;});
 image.addEventListener('load',()=>{status.hidden=true;image.hidden=false;});
 image.addEventListener('touchstart',e=>{touchX=e.changedTouches[0]?.clientX??null;},{passive:true});
 image.addEventListener('touchend',e=>{const x=e.changedTouches[0]?.clientX;if(touchX!==null&&Number.isFinite(x)&&Math.abs(x-touchX)>50)show(index+(x<touchX?1:-1));touchX=null;},{passive:true});
 return dialog;
}
function show(next){
 if(!active?.length)return;
 index=(next+active.length)%active.length;
 const record=active[index],img=record.img,d=makeDialog(),view=d.querySelector('[data-gm-image]'),credit=d.querySelector('.fm-gm-dialog-credit');
 d.querySelector('[data-gm-count]').textContent=(index+1)+' / '+active.length;
 d.querySelector('[data-gm-status]').hidden=true;
 view.hidden=false;view.alt=img.alt||'Photograph';view.src=img.currentSrc||img.src;
 credit.replaceChildren();
 const caption=record.tile.querySelector('figcaption,.credit,.gallery-meta p');
 if(caption){const c=caption.cloneNode(true);for(const node of c.querySelectorAll('button,input,script,style,svg'))node.remove();credit.append(c);}
 if(!credit.textContent.trim())credit.textContent=img.alt||'Photograph';
 d.querySelector('[data-gm-prev]').disabled=active.length===1;
 d.querySelector('[data-gm-next]').disabled=active.length===1;
}
function openGallery(gallery,tile,button){
 const records=[...gallery.children].filter(t=>t.classList.contains('fm-gm-tile')).map(t=>({tile:t,img:t.querySelector('.fm-gm-frame img')})).filter(r=>eligibleMedia(r.img));
 if(!records.length)return;
 active=records;returnFocus=button;show(Math.max(0,records.findIndex(r=>r.tile===tile)));const d=makeDialog();if(!d.open)d.showModal();d.querySelector('[data-gm-close]').focus();
}
function enhanceGallery(gallery){
 if(gallery.classList.contains('fm-gm-gallery'))return false;
 // Only genuine photo collections; never reformat listings, cards with several
 // images, interactive maps, or scientific profile grids.
 const tiles=[...gallery.children].filter(t=>t.nodeType===1);
 const records=tiles.map(tile=>({tile,images:[...tile.querySelectorAll('img')].filter(eligibleMedia)}));
 if(records.length<2||records.some(r=>r.images.length!==1))return false;
 gallery.classList.add('fm-gm-gallery');
 for(const {tile,images:[img]} of records){
   tile.classList.add('fm-gm-tile');
   const visual=img.parentElement?.tagName==='PICTURE'?img.parentElement:img;
   const parent=visual.parentElement;if(!parent)continue;
   const frame=document.createElement('div');frame.className='fm-gm-frame';
   parent.insertBefore(frame,visual);frame.append(visual);
   const button=document.createElement('button');button.type='button';button.className='fm-gm-open';button.setAttribute('aria-label','Enlarge photograph: '+(img.alt||'gallery image'));button.textContent='↗';
   // An existing link around the image remains independently usable; never
   // introduce a nested button inside an anchor.
   if(frame.closest('a')){frame.closest('a').after(button)}else frame.append(button);
   button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openGallery(gallery,tile,button)});
   if(!frame.closest('a'))img.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openGallery(gallery,tile,button)});
   // Existing national View button continues to serve the same purpose, with
   // common gallery navigation; original-source links remain unaltered.
   const old=tile.querySelector('button[data-enlarge]');if(old)old.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openGallery(gallery,tile,old)});
 }
 return true;
}
function enhance(root){for(const gallery of root.querySelectorAll(listSelector))enhanceGallery(gallery)}
// Read-only view of the existing Malawi LIVE snapshot. No new provider or scheduler.
function mountStaticWeather(host){
 const box=document.createElement('details');box.className='fm-gm-weather';
 const label=document.createElement('summary');label.textContent='Malawi LIVE';
 const panel=document.createElement('div');panel.className='fm-gm-weather-panel';
 const status=document.createElement('p');status.textContent='Loading forecast…';status.setAttribute('role','status');
 const list=document.createElement('ul');
 const source=document.createElement('a');source.textContent='Forecast source · NOAA GFS';source.href='https://dynamical.org/catalog/noaa-gfs-forecast/';source.target='_blank';source.rel='noopener noreferrer';
 const full=document.createElement('a');full.textContent='Explore weather on the main guide';full.href=routeUrl('#/home');
 panel.append(status,list,source,full);box.append(label,panel);host.prepend(box);
 async function refresh(){
  try{
   const response=await fetch(routeUrl('live/snapshot.json'),{cache:'no-store'});if(!response.ok)throw Error('Forecast unavailable');
   const data=await response.json(),generated=Date.parse(data.generated_at);
   if(!Number.isFinite(generated)||!Array.isArray(data.locations))throw Error('Invalid forecast');
   const age=Date.now()-generated;
   if(age>24*3600000||age< -300000)throw Error('Outdated forecast');
   const rows=data.locations.filter(x=>x.status==='available'&&Number.isFinite(x.current?.temp_c)&&Number.isFinite(Date.parse(x.current?.valid_at||x.valid_at)));
   if(!rows.length)throw Error('No forecast');
   list.replaceChildren();
   const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Blantyre',dateStyle:'short',timeStyle:'short'});
   status.textContent='Model forecast snapshot · updated '+fmt.format(new Date(generated))+' CAT. Forecast times shown below.';
   for(const r of rows){
    const li=document.createElement('li'),strong=document.createElement('strong'),when=document.createElement('small');
    strong.textContent=r.name+' '+Math.round(r.current.temp_c)+'°C';
    when.textContent=fmt.format(new Date(r.current.valid_at||r.valid_at))+' CAT';
    li.append(strong,when);list.append(li);
   }
   label.textContent='Malawi LIVE · '+Math.round((rows.find(x=>x.id==='likoma')||rows[0]).current.temp_c)+'°C';
   label.title=(rows.find(x=>x.id==='likoma')||rows[0]).name+' · model forecast snapshot';
  }catch{label.textContent='Malawi LIVE';status.textContent='Current forecast snapshot unavailable. Check the main guide.';list.replaceChildren();}
 }
 refresh();box.addEventListener('toggle',()=>{if(box.open)refresh()});
}

function buildStaticHeader(){
 if(!document.body.hasAttribute('data-fm-gm-static')||document.getElementById('fm-gm-static-header'))return;
 const header=document.createElement('header');header.id='fm-gm-static-header';header.className='fm-gm-static-header';
 const links=[['Discover','#/discover'],['Where to stay','#/stay'],['Experiences','#/experiences'],['Journal','#/journal'],['Travel essentials','#/essentials']];
 const a=(text,path)=>{let x=document.createElement('a');x.textContent=text;x.href=routeUrl(path);return x;};
 const nav=()=>{const n=document.createElement('nav');n.setAttribute('aria-label','Explore Feel Malawi');for(const [label,path] of links)n.append(a(label,path));return n;};
 const brand=a('','#/home');brand.className='fm-gm-brand';brand.setAttribute('aria-label','Feel Malawi home');const logo=document.createElement('img');logo.src=routeUrl('assets/brand/feel-malawi.svg?v=1.2');logo.alt='Feel Malawi';logo.width=112;logo.height=66;brand.append(logo);header.append(brand,nav());
 const tools=document.createElement('div');tools.className='fm-gm-header-actions';tools.append(a('Search','#/discover'),a('Saved','#/saved'));mountStaticWeather(tools);
 const menu=document.createElement('details'),summary=document.createElement('summary');summary.textContent='MENU';menu.append(summary,nav());tools.append(menu);header.append(tools);
 const former=document.body.querySelector(':scope > header');if(former){former.classList.add('fm-gm-legacy-page-header');for(const link of former.querySelectorAll('a.brand')){if(!link.getAttribute('href')?.startsWith('#'))link.dataset.fmGmDuplicateBrand='true';}}
 document.body.prepend(header);
 if(!document.querySelector('.fm-gm-static-footer')){
  const footer=document.createElement('footer');footer.className='fm-gm-static-footer';
  const notice=document.createElement('span');notice.textContent='Feel Malawi · Independent editorial travel guide';
  footer.append(notice,a('Explore Malawi','#/discover'),a('Photography & sources','#/credits'),a('Legal & editorial policy','editorial-policy/'));document.body.append(footer);
 }
}
const previous=window.fmApplySubpageUI;
if(typeof previous==='function'){
 window.fmApplySubpageUI=function(route,category,places,photoSlot,routePath,staySelection){
  const root=document.getElementById('app');if(!root)return previous.apply(this,arguments);
  delete root.dataset.fmGm;delete root.dataset.fmGmPhoto;closeGallery();
  const result=previous.apply(this,arguments);
  if(isLocked(route,root))return result;
  const [r,id]=String(route).split('/');
  root.dataset.fmGm=r==='place'?((places||[]).some(p=>p.id===id&&p.cat==='Stays')?'accommodation':'destination'):family[r]||'service';
  if(root.querySelector('.mg7-article')&&!root.querySelector('.mg7-article-photo img'))root.dataset.fmGmPhoto='missing';
  for(const label of root.querySelectorAll('.mg7-article-text .eyebrow'))if(/^CHAPTER\s+\d+$/i.test(label.textContent.trim()))label.dataset.fmGmDecorativeChapter='true';
  enhance(root);return result;
 };
 // Gallery topic filters rebuild app.innerHTML without the main route renderer.
 // The existing filter listener is kept; only enhance the freshly rendered grid.
 document.addEventListener('click',e=>{
  if(!e.target.closest?.('[data-topic]'))return;
  queueMicrotask(()=>{const root=document.getElementById('app');if(root?.dataset.fmGm==='media'&&!isLocked(location.hash.replace(/^#\/?/,''),root))enhance(root)});
 });
}
if(document.body?.hasAttribute('data-fm-gm-static')){buildStaticHeader();enhance(document.body);}
else document.addEventListener('DOMContentLoaded',()=>{if(document.body.hasAttribute('data-fm-gm-static')){buildStaticHeader();enhance(document.body)}},{once:true});
})();
