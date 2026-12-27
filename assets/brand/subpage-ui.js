/* Integrates with the existing renderer and photo registry. No external dependencies. */
(function(){
'use strict';
const themes={Lake:'lake',Safari:'safari',Mountains:'mountains',Islands:'lake',Culture:'culture','Tea & Coffee':'food',Stays:'stay'};
const routes={stay:'stay',discover:'lake',experiences:'safari',itineraries:'plan',essentials:'plan',attractions:'map',sitemap:'map',journal:'journal',news:'news',edition:'journal',story:'journal',thandi:'journal','thandi-article':'journal',social:'journal',restaurant:'food','food-culture':'food',food:'food','giving-back':'giving',music:'music',history:'history',curiosities:'culture',films:'film',community:'giving',credits:'news',gallery:'lake',saved:'stay',top10:'top10',live:'live',weather:'live',area:'lake'};
const heroKeys={lake:['home/v7/lake','likoma'],safari:['home/v7/wild','elephant'],mountains:['home/v7/high','mulanje-wide'],culture:['home/v7/culture','cathedral'],food:['experiences/theme/tea-coffee','tea-landscape'],plan:['home/v7/reasons/top10','elephant'],journal:['home/v7/lake','likoma'],top10:['home/v7/reasons/experiences','cichlids'],map:['home/v7/high','mulanje-wide'],film:['home/v7/lake','likoma'],giving:['home/v7/wild','elephant'],stay:['home/stay-feature','lake-sunset']};
function themeFor(route,category,places,staySelection){const [r,id]=String(route).split('/');if(r==='discover')return themes[category&&category!=='All'?category:id]||'lake';if(r==='place'){const p=places.find(x=>x.id===id);if(!p)return 'journal';if(p.cat==='Stays'){const c=staySelection?.[p.name]?.collection||'';return c==='Lake & island lodges'?'lake':c==='Safari lodges & camps'?'safari':c==='Highlands & boutique hotels'?'mountains':'stay';}return themes[p.cat]||'journal';}if(r==='stay')return ({lake:'lake',safari:'safari',highlands:'mountains',private:'stay'})[id]||'stay';return routes[r]||'news';}
function safePhoto(slot,source,label,photoSlot){if(!source||typeof photoSlot!=='function')return null;const [sourceSlot,key]=source;const t=document.createElement('template');try{t.innerHTML=photoSlot(sourceSlot,key,label);}catch{return null;}if(!t.content.querySelector('img')||t.content.querySelector('.no-photo,.mg7-provisional,[data-photo-integrity="missing"],.mg-exact-photo-pending'))return null;for(const figure of t.content.querySelectorAll('[data-placement]')){figure.dataset.fmSourcePlacement=figure.dataset.placement;figure.dataset.placement=slot;}return t.content;}
document.addEventListener('error',function(event){const image=event.target;if(!(image instanceof HTMLImageElement))return;const cover=image.closest('.fm-sp-cover');if(cover){cover.remove();return;}const photo=image.closest('.fm-sp-collection > .photo');if(photo)photo.remove();},true);
window.fmApplySubpageUI=function(route,category,places,photoSlot,routePath,staySelection){const root=document.getElementById('app');if(!root)return;const [r,id]=String(route||'home').split('/');if(r==='home'){delete root.dataset.fmSubpage;delete root.dataset.fmUiPalette;return;}root.dataset.fmSubpage=r;const theme=themeFor(route,category,places||[],staySelection);root.dataset.fmUiPalette=theme;
// Preserve all existing content; only use the original registry for editorial category imagery.
const heading=root.querySelector('.subhead');if(heading&&!root.querySelector('.fm-sp-cover')&&!['saved','sitemap','credits','news','live','weather'].includes(r)){const content=safePhoto('home/ui/subpage/'+theme,heroKeys[theme],heading.querySelector('h1')?.textContent||'Malawi',photoSlot);if(content){const cover=document.createElement('div');cover.className='fm-sp-cover';cover.append(content);heading.before(cover);}}
// Existing accommodation route filters; no new listings, categories or prices are invented.
if(r==='stay'&&(!id||id==='all')&&heading&&!root.querySelector('.fm-sp-collections')&&typeof routePath==='function'){
const visuals={private:['place/conforzi-lake-house/article-hero','mangochi'],lake:['place/mumbo-island-camp/article-hero','mumbo-island'],safari:['home/v7/wild','elephant'],highlands:['home/v7/high','mulanje-wide']};const items=typeof mgStayTabsV7!=='undefined'?mgStayTabsV7.map(([k,l])=>[k,l,visuals[k]||null]):[['private','Private homes & villas',visuals.private],['lake','Lake & island lodges',visuals.lake],['safari','Safari lodges & camps',visuals.safari],['highlands','Highlands & boutique hotels',visuals.highlands]];const sec=document.createElement('section');sec.className='fm-sp-collections';const h=document.createElement('h2');h.textContent='Find your kind of escape.';sec.append(h);const grid=document.createElement('div');grid.className='fm-sp-collection-grid';for(const [slug,label,key] of items){const a=document.createElement('a');a.className='fm-sp-collection';a.href=routePath('stay/'+slug);const content=safePhoto('home/ui/stay/'+slug,key,label+' · regional illustration',photoSlot);if(content)a.append(content);const strong=document.createElement('strong');strong.textContent=label;a.append(strong);grid.append(a);}sec.append(grid);heading.after(sec);}
};
})();

/* Editorial V3: preserve the canonical renderer, editorial refresh and existing sources.
   Home, geographic Area Pages, and destination detail pages are never enhanced. */
(function(){
'use strict';
const previous=window.fmApplySubpageUI;
if(typeof previous!=='function')return;
function isExcluded(route,places,root){
  const [r,id]=String(route||'home').split('/');
  if(r==='home'||r==='area'||root.querySelector('.fm-area-v2,.area-v3'))return true;
  if(r==='place')return !(places||[]).some(p=>p.id===id&&p.cat==='Stays');
  return false;
}
function usable(node){
  return node&&node.querySelector('img')&&!node.querySelector('.no-photo,.mg7-provisional,.mg-exact-photo-pending,[data-photo-integrity="missing"]');
}
function pairHero(root,photo,copy){
  if(!photo||!copy||photo.parentElement!==copy.parentElement||!usable(photo))return;
  if(photo.parentElement.classList.contains('fm-v3-cinematic'))return;
  if(photo.nextElementSibling!==copy&&copy.nextElementSibling!==photo)return;
  const wrap=document.createElement('div');
  wrap.className='fm-v3-cinematic';
  const first=photo.compareDocumentPosition(copy)&Node.DOCUMENT_POSITION_FOLLOWING?photo:copy;
  first.before(wrap);
  wrap.append(photo,copy);
  photo.classList.add('fm-v3-hero-visual');
  copy.classList.add('fm-v3-hero-copy');
  function fail(){if(!photo.querySelector('img:not([style*="display: none"])')||photo.querySelector('.photo-error'))wrap.classList.add('fm-v3-hero-unavailable');}
  photo.addEventListener('error',()=>{wrap.classList.add('fm-v3-hero-unavailable');},true);
  fail();
}
window.fmApplySubpageUI=function(route,category,places,photoSlot,routePath,staySelection){
  const root=document.getElementById('app');
  if(!root)return previous.apply(this,arguments);
  delete root.dataset.fmEditorialV3;
  const excluded=isExcluded(route,places,root);
  const result=previous.apply(this,arguments);
  if(excluded)return result;
  const [r]=String(route).split('/');
  root.dataset.fmEditorialV3=r;
  // Reuse existing photographic elements once, preserving credits, anchors and actions.
  pairHero(root,root.querySelector('.mg7-article-photo'),root.querySelector('.mg7-article-intro'));
  pairHero(root,root.querySelector('.fm-sp-cover'),root.querySelector('.subhead'));
  return result;
};
})();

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
 const records=[...gallery.children].filter(t=>t.classList.contains('fm-gm-tile')).map(t=>({tile:t,img:t.querySelector('.fm-gm-frame img')})).filter(r=>eligibleMedia(r.img)&&(!r.img.complete||r.img.naturalWidth>0));
 if(!records.length)return;
 active=records;returnFocus=button;show(Math.max(0,records.findIndex(r=>r.tile===tile)));const d=makeDialog();if(!d.open)d.showModal();d.querySelector('[data-gm-close]').focus();
}
function enhanceGallery(gallery){
 if(gallery.classList.contains('fm-gm-gallery'))return false;
 // Only genuine photo collections; never reformat listings, cards with several
 // images, interactive maps, or scientific profile grids.
 const tiles=[...gallery.children].filter(t=>t.nodeType===1);
 const records=tiles.map(tile=>({tile,images:[...tile.querySelectorAll('img')].filter(eligibleMedia)}));
 if(records.length<(gallery.hasAttribute('data-fm-gm-exact')?1:2)||records.some(r=>r.images.length!==1))return false;
 gallery.classList.add('fm-gm-gallery');
 for(const {tile,images:[img]} of records){
   tile.classList.add('fm-gm-tile');
   const visual=img.parentElement?.tagName==='PICTURE'?img.parentElement:img;
   const parent=visual.parentElement;if(!parent)continue;
   const legacyParent=img.parentElement,legacyFallback=legacyParent?.nextElementSibling,legacyError=img.getAttribute('onerror')||'';
   // Preserve the original fallback target when wrapping a photo in a new frame.
   if(legacyError.includes('this.parentElement.nextElementSibling.hidden=false')){
    img.removeAttribute('onerror');img.addEventListener('error',()=>{img.hidden=true;if(legacyFallback)legacyFallback.hidden=false;});
   }else if(legacyError.includes("this.parentElement.classList.add('missing')")){
    img.removeAttribute('onerror');img.addEventListener('error',()=>{img.hidden=true;legacyParent?.classList.add('missing');});
   }
   const frame=document.createElement('div');frame.className='fm-gm-frame';
   parent.insertBefore(frame,visual);frame.append(visual);
   const button=document.createElement('button');button.type='button';button.className='fm-gm-open';button.setAttribute('aria-label','Enlarge photograph: '+(img.alt||'gallery image'));button.textContent='↗';
   // An existing link around the image remains independently usable; never
   // introduce a nested button inside an anchor.
   if(frame.closest('a')){frame.closest('a').after(button)}else frame.append(button);
   const setAvailable=ok=>{button.hidden=!ok;button.disabled=!ok;};
   img.addEventListener('error',()=>setAvailable(false));img.addEventListener('load',()=>setAvailable(true));
   if(img.complete&&!img.naturalWidth)setAvailable(false);
   button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openGallery(gallery,tile,button)});
   if(!frame.closest('a'))img.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openGallery(gallery,tile,button)});
   // Existing national View button continues to serve the same purpose, with
   // common gallery navigation; original-source links remain unaltered.
   const old=tile.querySelector('button[data-enlarge]');if(old)old.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openGallery(gallery,tile,old)});
 }
 return true;
}
// Supplemental exact-location galleries. The existing original registry provides
// the first image when available; the additional image has a verified Commons license.
const exactSupplement={"lake-chilwa":[{"url":"assets/images/optimized-v1/7368166ca0ec94231549ad8f3f440cef664af95f0e653ade480525b7cf30bfaa-2400.webp","originalUrl":"assets/images/commons-originals/7368166ca0ec94231549ad8f3f440cef664af95f0e653ade480525b7cf30bfaa.jpg","displayDerivative":"Resized to 2400px and encoded as WebP","source":"https://commons.wikimedia.org/wiki/File:Lakechilwa.jpg","title":"Western shore of Lake Chilwa (2014)","author":"Felefuchs","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},{"url":"assets/images/quality-first/gm-v2-chilwa-punter.webp","title":"Traditional punting on Lake Chilwa (2013)","author":"Wardtmar","source":"https://commons.wikimedia.org/wiki/File:Punter_on_Lake_Chilwa,_Malawi.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"karonga-cultural-and-museum-centre":[{"url":"assets/images/commons-originals/d7331e499696b4af826c12e96d19f915a9d9565b5616e70a24990832b63413c8.jpg","source":"https://commons.wikimedia.org/wiki/File:Karonga_Museum%2C_Karonga%2C_northern_Malawi.jpg","title":"Karonga Museum (2014)","author":"Michaelphoya","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","width":1536,"height":1152,"checked_date":"2026-12-05"},{"url":"assets/images/quality-first/gm-v2-karonga-malawisaurus.webp","title":"Malawisaurus exhibit, Karonga Museum (2006)","author":"Alexander Leisser","source":"https://commons.wikimedia.org/wiki/File:Malawisaurus_04.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"kasungu-national-park":[{"url":"assets/images/commons-originals/42c9ab98e6c56f1dd0756b5acad778aafe3980aa2b13323f4606ce929dcb5dca.jpg","source":"https://commons.wikimedia.org/wiki/File:Kasungu_lifupa2.jpg","title":"Lifupa Dam, Kasungu National Park (2008)","author":"Dr. Thomas Wagner","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},{"url":"assets/images/quality-first/gm-v2-kasungu-dambo1.webp","title":"Dambo landscape, Kasungu National Park (2008)","author":"Dr. Thomas Wagner","source":"https://commons.wikimedia.org/wiki/File:Kasungu_dambo1.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"elephant-marsh":[{"url":"assets/images/quality-first/gm-v2-elephant-marsh.webp","title":"Elephant Marsh near Chikwawa (1984 archival photograph)","author":"Dr. Ferdinand Groeger","source":"https://commons.wikimedia.org/wiki/File:Elefantmarsh_Chikwawa.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"lilongwe-wildlife-centre":[{"url":"assets/images/commons-originals/0250424562e7e208e7a6abbe45c9c625ef6b7dd820092f224fa96b2cfeb9d7c1.jpg","source":"https://commons.wikimedia.org/wiki/File:Lilongwe_Wildlife_Centre_-_entrance_-_Jan_2018.jpg","title":"Lilongwe Wildlife Centre entrance (2018)","author":"Nesnad","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0/","width":4160,"height":3120,"checked_date":"2026-12-05"},{"url":"assets/images/quality-first/gm-v2-lilongwe-centre-inside.webp","title":"Inside Lilongwe Wildlife Centre (2018)","author":"Nesnad","source":"https://commons.wikimedia.org/wiki/File:Lilongwe_Wildlife_Centre_-_inside_-_Jan_2018.jpg","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"makuzi-beach-lodge":[{"url":"assets/images/quality-first/gm-v3-7993398701.webp","title":"Makuzi Beach Lodge reception gardens · archival photograph","author":"chris_freiburg","source":"https://www.flickr.com/photos/10419171@N02/7993398701","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Resized if needed; WebP conversion"},{"url":"assets/images/quality-first/gm-v3-7997007525.webp","title":"Makuzi Beach Lodge bar · archival photograph","author":"chris_freiburg","source":"https://www.flickr.com/photos/10419171@N02/7997007525","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Resized if needed; WebP conversion"}],"kande-beach":[{"url":"assets/images/quality-first/gm-v3-kande-beach.webp","title":"Kande Beach shoreline, 2011 · local setting, not lodge facilities","author":"Martijn.Munneke","source":"https://commons.wikimedia.org/wiki/File:Kande_Beach_(6645710637).jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Resized if needed; WebP conversion"}],"sunbird-livingstonia-beach":[{"url":"assets/images/quality-first/gm-v3-livingstonia-a.webp","title":"Livingstonia Hotel beach, 2013 · archival photograph","author":"Marvin Khama Gama","source":"https://commons.wikimedia.org/wiki/File:Livingsonia_hotel.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"},{"url":"assets/images/quality-first/gm-v3-livingstonia-b.webp","title":"Livingstonia Hotel shoreline, 2013 · archival photograph","author":"Marvin Khama Gama","source":"https://commons.wikimedia.org/wiki/File:Livingstonia_hotel.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"}],"sunbird-ku-chawe":[{"url":"assets/images/quality-first/gm-v3-ku-chawe-archive.webp","title":"Historic Kuchawe Hotel · National Archives photograph; not current accommodation","author":"National Archives of Malawi","source":"https://commons.wikimedia.org/wiki/File:Kuchawe_Hotel,_Zomba_Hotel.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"}],"protea-hotel-blantyre-ryalls":[{"url":"assets/images/quality-first/gm-v3-ryalls-archive.webp","title":"Ryalls Hotel, c. 1925 · historical photograph; not the modern property","author":"Society of Malawi, Historical and Scientific","source":"https://commons.wikimedia.org/wiki/File:Ryalls_Hotel_c._1925.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"}]};
function addExactGallery(root,route){
 const [kind,id]=String(route).split('/');
 if(kind!=='place'||!exactSupplement[id]||isLocked(route,root)||root.querySelector('[data-fm-gm-exact]'))return;
 const section=document.createElement('section');section.className='fm-gm-exact-section';
 const heading=document.createElement('h2');heading.textContent=({"makuzi-beach-lodge":"Gallery · archival photographs","kande-beach":"Kande Beach · local setting","sunbird-livingstonia-beach":"Gallery · archival photographs","sunbird-ku-chawe":"From the archives","protea-hotel-blantyre-ryalls":"From the archives"})[id]||'Gallery';
 const gallery=document.createElement('div');gallery.className='photo-gallery';gallery.dataset.fmGmExact='true';
 for(const item of exactSupplement[id]){
  const figure=document.createElement('figure');figure.className='photo';
  const img=document.createElement('img');img.src=routeUrl(item.url);img.alt=item.title;img.loading='lazy';img.decoding='async';
  const caption=document.createElement('figcaption');caption.textContent=item.title+' · ';
  const author=document.createElement('a');author.textContent=item.author;author.href=item.source;author.target='_blank';author.rel='noopener noreferrer';
  const license=document.createElement('a');license.textContent=item.license;license.href=item.licenseUrl;license.target='_blank';license.rel='noopener noreferrer';
  caption.append(author,document.createTextNode(' · '),license);
  if(item.displayDerivative)caption.append(document.createTextNode(' · '+item.displayDerivative));
  figure.append(img,caption);gallery.append(figure);
 }
 section.append(heading,gallery);(root.querySelector('.mg7-article')||root).append(section);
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
  addExactGallery(root,route);enhance(root);return result;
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
