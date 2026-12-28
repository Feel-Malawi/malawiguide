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
 // Editorial singleton galleries use the same accessible viewer, without
 // introducing a new photo, asset source, or navigation layer.
 const singleton=records.length===1&&gallery.matches('.photo-gallery,.landscape-gallery')&&
   !!records[0].tile.querySelector('figcaption')&&
   !gallery.closest('.hero,.hero-media,.mg7-article-photo,.fm-v3-cinematic,.fm-overview-gallery');
 if(records.length<((gallery.hasAttribute('data-fm-gm-exact')||singleton)?1:2)||records.some(r=>r.images.length!==1))return false;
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
const exactSupplement={"top10-editorial":[{"url":"assets/images/quality-first/macro-v22-fa03a546b382d9.webp","title":"Elephant in Liwonde woodland, 2016","author":"Mickaël T.","source":"https://www.flickr.com/photos/31712587@N04/29886767216","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Encoded WebP; no upscaling or generated content"},{"url":"assets/images/quality-first/gm-v2-flora-mulanje.webp","title":"Mount Mulanje","author":"africankelli","source":"https://commons.wikimedia.org/wiki/File:Mount_Mulanje.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"WebP display copy"},{"url":"assets/images/quality-first/macro-v33-c336232270a48b.jpg","title":"Cooked nsima — Malawi culinary reference","author":"PETER LUNGILE CHIDOTHE","source":"https://commons.wikimedia.org/wiki/File:Cooked_Nsima.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Downloaded JPEG preserved without editing; no generated content"},{"url":"assets/images/quality-first/v20-stay-98ff2aaf7a78d9.webp","title":"Mumbo Island Camp · Accommodation above the granite shoreline (2008 archive)","author":"SarahDepper","source":"https://www.flickr.com/photos/86657422@N00/2892112748","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Encoded WebP from original Flickr display image; no upscaling or generated content"},{"url":"assets/images/optimized-v1/62cf497e5fecebe78c4ef44552fdfc335d4c355ded3f541827e6c63beb625a09-2400.webp","title":"Mumbo Island · Bay from a shaded viewpoint","author":"Akerbeltz","source":"https://commons.wikimedia.org/wiki/File:Mumbo_Island_02.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized to 2400px and encoded as WebP"},{"url":"assets/images/quality-first/area-6-02490574c3dd.webp","title":"Nyika Plateau hills (2014)","author":"Ludger Heide","source":"https://www.flickr.com/photos/ludgerheide/14874700438/","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/deed.en","displayDerivative":"Converted to WebP; licensed source preview, original full resolution unavailable"}],"lake-chilwa":[{"url":"assets/images/optimized-v1/7368166ca0ec94231549ad8f3f440cef664af95f0e653ade480525b7cf30bfaa-2400.webp","originalUrl":"assets/images/commons-originals/7368166ca0ec94231549ad8f3f440cef664af95f0e653ade480525b7cf30bfaa.jpg","displayDerivative":"Resized to 2400px and encoded as WebP","source":"https://commons.wikimedia.org/wiki/File:Lakechilwa.jpg","title":"Western shore of Lake Chilwa (2014)","author":"Felefuchs","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},{"url":"assets/images/quality-first/gm-v2-chilwa-punter.webp","title":"Traditional punting on Lake Chilwa (2013)","author":"Wardtmar","source":"https://commons.wikimedia.org/wiki/File:Punter_on_Lake_Chilwa,_Malawi.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"karonga-cultural-and-museum-centre":[{"url":"assets/images/commons-originals/d7331e499696b4af826c12e96d19f915a9d9565b5616e70a24990832b63413c8.jpg","source":"https://commons.wikimedia.org/wiki/File:Karonga_Museum%2C_Karonga%2C_northern_Malawi.jpg","title":"Karonga Museum (2014)","author":"Michaelphoya","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","width":1536,"height":1152,"checked_date":"2026-12-05"},{"url":"assets/images/quality-first/gm-v2-karonga-malawisaurus.webp","title":"Malawisaurus exhibit, Karonga Museum (2006)","author":"Alexander Leisser","source":"https://commons.wikimedia.org/wiki/File:Malawisaurus_04.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"kasungu-national-park":[{"url":"assets/images/commons-originals/42c9ab98e6c56f1dd0756b5acad778aafe3980aa2b13323f4606ce929dcb5dca.jpg","source":"https://commons.wikimedia.org/wiki/File:Kasungu_lifupa2.jpg","title":"Lifupa Dam, Kasungu National Park (2008)","author":"Dr. Thomas Wagner","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},{"url":"assets/images/quality-first/gm-v2-kasungu-dambo1.webp","title":"Dambo landscape, Kasungu National Park (2008)","author":"Dr. Thomas Wagner","source":"https://commons.wikimedia.org/wiki/File:Kasungu_dambo1.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"elephant-marsh":[{"url":"assets/images/quality-first/gm-v2-elephant-marsh.webp","title":"Elephant Marsh near Chikwawa (1984 archival photograph)","author":"Dr. Ferdinand Groeger","source":"https://commons.wikimedia.org/wiki/File:Elefantmarsh_Chikwawa.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"lilongwe-wildlife-centre":[{"url":"assets/images/commons-originals/0250424562e7e208e7a6abbe45c9c625ef6b7dd820092f224fa96b2cfeb9d7c1.jpg","source":"https://commons.wikimedia.org/wiki/File:Lilongwe_Wildlife_Centre_-_entrance_-_Jan_2018.jpg","title":"Lilongwe Wildlife Centre entrance (2018)","author":"Nesnad","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0/","width":4160,"height":3120,"checked_date":"2026-12-05"},{"url":"assets/images/quality-first/gm-v2-lilongwe-centre-inside.webp","title":"Inside Lilongwe Wildlife Centre (2018)","author":"Nesnad","source":"https://commons.wikimedia.org/wiki/File:Lilongwe_Wildlife_Centre_-_inside_-_Jan_2018.jpg","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0/","displayDerivative":"Resized if needed and encoded as WebP; original source linked"}],"makuzi-beach-lodge":[{"url":"assets/images/quality-first/gm-v3-7993398701.webp","title":"Makuzi Beach Lodge reception gardens · archival photograph","author":"chris_freiburg","source":"https://www.flickr.com/photos/10419171@N02/7993398701","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Resized if needed; WebP conversion"},{"url":"assets/images/quality-first/gm-v3-7997007525.webp","title":"Makuzi Beach Lodge bar · archival photograph","author":"chris_freiburg","source":"https://www.flickr.com/photos/10419171@N02/7997007525","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Resized if needed; WebP conversion"}],"kande-beach":[{"url":"assets/images/quality-first/gm-v3-kande-beach.webp","title":"Kande Beach shoreline, 2011 · local setting, not lodge facilities","author":"Martijn.Munneke","source":"https://commons.wikimedia.org/wiki/File:Kande_Beach_(6645710637).jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Resized if needed; WebP conversion"}],"sunbird-livingstonia-beach":[{"url":"assets/images/quality-first/gm-v3-livingstonia-a.webp","title":"Livingstonia Hotel beach, 2013 · archival photograph","author":"Marvin Khama Gama","source":"https://commons.wikimedia.org/wiki/File:Livingsonia_hotel.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"},{"url":"assets/images/quality-first/gm-v3-livingstonia-b.webp","title":"Livingstonia Hotel shoreline, 2013 · archival photograph","author":"Marvin Khama Gama","source":"https://commons.wikimedia.org/wiki/File:Livingstonia_hotel.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"}],"sunbird-ku-chawe":[{"url":"assets/images/quality-first/gm-v3-ku-chawe-archive.webp","title":"Historic Kuchawe Hotel · National Archives photograph; not current accommodation","author":"National Archives of Malawi","source":"https://commons.wikimedia.org/wiki/File:Kuchawe_Hotel,_Zomba_Hotel.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"},{"url":"assets/images/optimized-v1/3fc9ef8c803fc30f87a48cd510fa8b0027dc17f564693da56c4beb13aff7e16a-2400.webp","title":"Ku Chawe, Zomba Plateau, 2023 · local landscape, not hotel facilities","author":"Nkolokosa","source":"https://commons.wikimedia.org/wiki/File:Zomba_Plateau_1.jpg","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","displayDerivative":"Resized to 2400px and encoded as WebP"}],"protea-hotel-blantyre-ryalls":[{"url":"assets/images/quality-first/gm-v3-ryalls-archive.webp","title":"Ryalls Hotel, c. 1925 · historical photograph; not the modern property","author":"Society of Malawi, Historical and Scientific","source":"https://commons.wikimedia.org/wiki/File:Ryalls_Hotel_c._1925.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"}],"chelinda-camp":[{"url":"assets/images/quality-first/gm-v5-chelinda-campground.webp","title":"Chelinda campground, Nyika National Park, 2007 · archival photograph; not current cabins","author":"paulshaffner","source":"https://www.flickr.com/photos/paulshaffner/1872549780/","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Resized if needed; WebP conversion; same licence","sha256":"851251ba64128f08ea6a8591a8ff64da5c7f6c41c92af11d52749019e3468067"},{"url":"assets/images/quality-first/macro-v24-6f796aa43e44a6.webp","title":"Wild orchid photographed at Chelinda, 2017 · local flora, not camp facilities","author":"Seth Musker","source":"https://www.inaturalist.org/observations/21064777","license":"CC BY","licenseUrl":"https://www.inaturalist.org/photos/32544637","displayDerivative":"Encoded WebP; no generated content or upscaling; source license retained"}],"bua-river-lodge":[{"url":"assets/images/quality-first/gm-v5-bua-river.webp","title":"Bua River, 2008 · river context; not a photograph of Bua River Lodge","author":"Dr. Thomas Wagner","source":"https://commons.wikimedia.org/wiki/File:Bua.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed; WebP conversion; same licence","sha256":"d1ff7ee82869dd7b4d5618146a493c3669d27456fcce2ee1b1bd2d67afb9b1c9"}],"dzalanyama-forest-lodge":[{"url":"assets/images/quality-first/gm-v5-dzalanyama-skipper.webp","title":"Zambezi paradise skipper photographed in Dzalanyama Forest Reserve, 2018 · forest wildlife","author":"Seth","source":"https://commons.wikimedia.org/wiki/File:Abantis_zambesiaca_30431365.jpg","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","displayDerivative":"Resized if needed; WebP conversion; same licence","sha256":"6b712d5dde256d869b12317460ad268a2ef6849b537971866dbd5d15df8dbad5"},{"url":"assets/images/quality-first/gm-v5-dzalanyama-ringlet.webp","title":"Marsh ringlet photographed in Dzalanyama Forest Reserve, 2018 · forest wildlife","author":"Seth","source":"https://commons.wikimedia.org/wiki/File:Ypthimomorpha_itonia_30431245.jpg","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","displayDerivative":"Resized if needed; WebP conversion; same licence","sha256":"ce6c9ed49a3d8f6477adef3b1f2e7e32a8e1e236f198b00e6e77bc9c486dabcf"}],"kara-o-mula-country-lodge":[{"url":"assets/images/quality-first/macro-v23-785ab9e71246ef.webp","source":"https://commons.wikimedia.org/wiki/File:Mulanje_Mountain_-_Kara_O%27Mula_-_107_(3901352204).jpg","title":"Approach near Kara O’Mula, Mulanje, 2009 · local setting, not lodge facilities","author":"fiverlocker","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Resized if necessary; WebP conversion"},{"url":"assets/images/quality-first/macro-v23-2a4e0785abb01b.webp","source":"https://commons.wikimedia.org/wiki/File:Mulanje_Mountain_-_Kara_O%27Mula_-_054_(3901294500).jpg","title":"Walkers near Kara O’Mula, Mulanje, 2009 · local setting, not lodge facilities","author":"fiverlocker","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Resized if necessary; WebP conversion"},{"url":"assets/images/quality-first/macro-v23-b0da59f666d00b.webp","source":"https://commons.wikimedia.org/wiki/File:Mulanje_Mountain_-_Kara_O%27Mula_-_084_(3901338648).jpg","title":"Rock and stream near Kara O’Mula, Mulanje, 2009 · local setting, not lodge facilities","author":"fiverlocker","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Resized if necessary; WebP conversion"}],"sunbird-nkopola":[{"url":"assets/images/quality-first/gm-v3-lake-of-stars-2015.webp","source":"https://commons.wikimedia.org/wiki/File:Ric_Hassani_at_LOS.jpg","title":"Ric Hassani at the Lake of Stars festival, Sunbird Nkopola, 2015 · event archive, not lodge facilities","author":"Casperntilo","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","displayDerivative":"Resized if needed; WebP conversion"},{"url":"assets/images/quality-first/mangochi-obs-60511089.jpg","title":"Hamerkop at Nkopola, Mangochi, 2015 · local wildlife, not hotel facilities","author":"Manuel Schwarz","source":"https://www.inaturalist.org/observations/60511089","license":"CC BY","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","displayDerivative":"Original source JPEG preserved without editing"}],"mvuu-camp":[{"url":"assets/images/quality-first/gm-uix-mvuu-impala.webp","title":"Impala photographed at Mvuu Camp, 2012 · wildlife context, not guest facilities","author":"Malcolm Manners","source":"https://commons.wikimedia.org/wiki/File:Impala_%287174328985%29.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Resized to 1600px and encoded as WebP; no generated content"}],"top10-eat-context":[{"url":"assets/images/quality-first/macro-v33-8675e9416f94d4.jpg","title":"Fried chambo — Malawi culinary reference","author":"PETER LUNGILE CHIDOTHE","source":"https://commons.wikimedia.org/wiki/File:Fried_Chambo.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Downloaded JPEG preserved without editing; no generated content"},{"url":"assets/images/quality-first/macro-v33-c336232270a48b.jpg","title":"Cooked nsima — Malawi culinary reference","author":"PETER LUNGILE CHIDOTHE","source":"https://commons.wikimedia.org/wiki/File:Cooked_Nsima.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Downloaded JPEG preserved without editing; no generated content"},{"url":"assets/images/quality-first/macro-v23-3f7c4af13b0f6f.webp","title":"Lunch of nsima, beans and beef in Matapwata, Thyolo District, 2016","author":"MacDonald Nyirenda","source":"https://commons.wikimedia.org/wiki/File:MacDonald_2.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Resized if necessary and encoded WebP; no generated content or upscaling"}],"butterfly-space":[{"url":"assets/images/quality-first/area-v4-nkhata-bay-6f104e5004.webp","title":"Sunset on Lake Malawi at Nkhata Bay · regional context, not property facilities","author":"Geoff Gallice from Gainesville, FL, USA","source":"https://commons.wikimedia.org/wiki/File:Flickr_-_ggallice_-_Lake_Malawi_sunset_(1).jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/optimized-v1/1085d04660533cd8e2763c4538c9173798b2aba07fe0c7c6810730fedf418791-2400.webp","title":"Nkhata Bay (2014) · regional context, not property facilities","author":"Avi Alpert","source":"https://commons.wikimedia.org/wiki/File:Nkhata_Bay_Lake_Malawi.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","displayDerivative":"Resized to 2400px and encoded as WebP"}],"mayoka-village":[{"url":"assets/images/quality-first/area-v4-nkhata-bay-6f104e5004.webp","title":"Sunset on Lake Malawi at Nkhata Bay · regional context, not property facilities","author":"Geoff Gallice from Gainesville, FL, USA","source":"https://commons.wikimedia.org/wiki/File:Flickr_-_ggallice_-_Lake_Malawi_sunset_(1).jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/optimized-v1/1085d04660533cd8e2763c4538c9173798b2aba07fe0c7c6810730fedf418791-2400.webp","title":"Nkhata Bay (2014) · regional context, not property facilities","author":"Avi Alpert","source":"https://commons.wikimedia.org/wiki/File:Nkhata_Bay_Lake_Malawi.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","displayDerivative":"Resized to 2400px and encoded as WebP"}],"njaya-lodge":[{"url":"assets/images/quality-first/area-v4-nkhata-bay-6f104e5004.webp","title":"Sunset on Lake Malawi at Nkhata Bay · regional context, not property facilities","author":"Geoff Gallice from Gainesville, FL, USA","source":"https://commons.wikimedia.org/wiki/File:Flickr_-_ggallice_-_Lake_Malawi_sunset_(1).jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/optimized-v1/1085d04660533cd8e2763c4538c9173798b2aba07fe0c7c6810730fedf418791-2400.webp","title":"Nkhata Bay (2014) · regional context, not property facilities","author":"Avi Alpert","source":"https://commons.wikimedia.org/wiki/File:Nkhata_Bay_Lake_Malawi.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","displayDerivative":"Resized to 2400px and encoded as WebP"}],"mango-drift":[{"url":"assets/images/likoma-v3/likoma-island-boats.webp","title":"Boats in a bay on Likoma Island · regional context, not property facilities","author":"GJU_Malawi","source":"https://commons.wikimedia.org/wiki/File:Likoma_Island_boats.jpg","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","displayDerivative":"Resized and converted to WebP; display crop only. No generated content."},{"url":"assets/images/quality-first/likoma-fishermen-gju-2400-85ab6ce33a.webp","title":"Fishing boats on Likoma Island (2026) · regional context, not property facilities","author":"GJU_Malawi","source":"https://www.flickr.com/photos/204672354@N07/55482421133/","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/deed.en","displayDerivative":"Resized licensed 3840 px Wikimedia delivery derivative to responsive WebP; no crop or upscaling."}],"ulisa-bay-lodge":[{"url":"assets/images/quality-first/likoma-lake-fffriendly.webp","title":"Lake Malawi seen from Likoma, 20 June 2006 · regional context, not property facilities","author":"fffriendly","source":"https://commons.wikimedia.org/wiki/File:Lake_Malawi_from_Likoma.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Official thumbnail, resized to native dimensions or smaller, WebP"},{"url":"assets/images/quality-first/likoma-chiponde-fffriendly.webp","title":"Chiponde bay, Likoma Island (2006) · regional context, not property facilities","author":"fffriendly","source":"https://commons.wikimedia.org/wiki/File:Chiponde.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Converted from verified Wikimedia source JPEG to WebP; no upscaling; archival image."}],"luwawa-forest-lodge":[{"url":"assets/images/commons-originals/a49ec5ed24cd561444692fa8a2dc54fedc7b845b19de1bf0163ad8dd6f38a700.jpg","title":"Indigenous forest on the Viphya Plateau (2008) · regional context, not property facilities","author":"Dr. Thomas Wagner","source":"https://commons.wikimedia.org/wiki/File:Viphya1.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","displayDerivative":"Original source asset; no new edits"}],"safari-beach-lodge":[{"url":"assets/images/quality-first/area-v4-senga-bay-e07fb0aa5f.webp","title":"The fishing village at Senga Bay · regional context, not property facilities","author":"Corenetic","source":"https://commons.wikimedia.org/wiki/File:Senga_Bay_Fischerdorf.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/quality-first/senga-bay-football-timon-zingg-cd1fa11b.webp","title":"Football at sunset, Senga Bay (2013) · regional context, not property facilities","author":"Timon Zingg","source":"https://commons.wikimedia.org/wiki/File:Boys_playing_Football_in_Senga_bay_-_panoramio.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized to 1440px and WebP conversion"}],"wheelhouse-marina":[{"url":"assets/images/quality-first/area-v4-senga-bay-e07fb0aa5f.webp","title":"The fishing village at Senga Bay · regional context, not property facilities","author":"Corenetic","source":"https://commons.wikimedia.org/wiki/File:Senga_Bay_Fischerdorf.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/quality-first/senga-bay-football-timon-zingg-cd1fa11b.webp","title":"Football at sunset, Senga Bay (2013) · regional context, not property facilities","author":"Timon Zingg","source":"https://commons.wikimedia.org/wiki/File:Boys_playing_Football_in_Senga_bay_-_panoramio.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized to 1440px and WebP conversion"}],"kumbali-lake-retreat":[{"url":"assets/images/quality-first/area-v4-senga-bay-e07fb0aa5f.webp","title":"The fishing village at Senga Bay · regional context, not property facilities","author":"Corenetic","source":"https://commons.wikimedia.org/wiki/File:Senga_Bay_Fischerdorf.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/quality-first/senga-bay-football-timon-zingg-cd1fa11b.webp","title":"Football at sunset, Senga Bay (2013) · regional context, not property facilities","author":"Timon Zingg","source":"https://commons.wikimedia.org/wiki/File:Boys_playing_Football_in_Senga_bay_-_panoramio.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized to 1440px and WebP conversion"}],"kuwona-cottage":[{"url":"assets/images/quality-first/area-v4-senga-bay-e07fb0aa5f.webp","title":"The fishing village at Senga Bay · regional context, not property facilities","author":"Corenetic","source":"https://commons.wikimedia.org/wiki/File:Senga_Bay_Fischerdorf.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/quality-first/senga-bay-football-timon-zingg-cd1fa11b.webp","title":"Football at sunset, Senga Bay (2013) · regional context, not property facilities","author":"Timon Zingg","source":"https://commons.wikimedia.org/wiki/File:Boys_playing_Football_in_Senga_bay_-_panoramio.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized to 1440px and WebP conversion"}],"thawale-lodge":[{"url":"assets/images/quality-first/macro-v14-50f34b80976a09.webp","title":"Majete river and woodland · regional context, not property facilities","author":"David Davies","source":"https://commons.wikimedia.org/wiki/File:Majete_wildlife_reserve.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Resized and encoded WebP; no upscaling"},{"url":"assets/images/quality-first/macro-v21-93f10eed9ecc9e.webp","title":"Elephant herd at Majete Wildlife Reserve, November 2014 · regional context, not property facilities","author":"David Davies","source":"https://www.flickr.com/photos/44124390461@N01/15690923541","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","displayDerivative":"Encoded WebP from original Flickr display image; no upscaling or generated content"}],"zua-safari-lodge":[{"url":"assets/images/quality-first/macro-v14-50f34b80976a09.webp","title":"Majete river and woodland · regional context, not property facilities","author":"David Davies","source":"https://commons.wikimedia.org/wiki/File:Majete_wildlife_reserve.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Resized and encoded WebP; no upscaling"},{"url":"assets/images/quality-first/macro-v21-101d5d0167d702.webp","title":"Hippos in the Shire River at Majete Wildlife Reserve, November 2014 · regional context, not property facilities","author":"David Davies","source":"https://www.flickr.com/photos/44124390461@N01/15507630437","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","displayDerivative":"Encoded WebP from original Flickr display image; no upscaling or generated content"}],"chawani-bungalow":[{"url":"assets/images/quality-first/macro-v16-9ed83510d0090d.webp","title":"Tea-country landscape catalogued under Thyolo, 2014 — exact estate not established · regional context, not property facilities","author":"Ludger Heide","source":"https://commons.wikimedia.org/wiki/File:DSCF1434_(14874758407).jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Resized and encoded WebP; no upscaling or generated content"},{"url":"assets/images/quality-first/macro-v21-4369d7e9136f98.webp","title":"Tea leaves withering in Thyolo, August 2007 — individual estate not identified · regional context, not property facilities","author":"litrate","source":"https://www.flickr.com/photos/71655509@N00/1434083869","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Encoded WebP from original Flickr display image; no upscaling or generated content"}],"the-bay-cottage":[{"url":"assets/images/quality-first/area-v4-cape-maclear-708452f2a0.webp","title":"Blue water and wooded shoreline at Cape Maclear · regional context, not property facilities","author":"Joachim Huber from Switzerland","source":"https://commons.wikimedia.org/wiki/File:Cape_McLear,_Malawi_(2498443819).jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/quality-first/macro-v22-c593192b39d55c.webp","title":"Fishing boat crossing the Ilala wake at dusk near Cape Maclear, 2011 · regional context, not property facilities","author":"Felix Dance","source":"https://www.flickr.com/photos/48539981@N03/6092025095","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Encoded WebP; no upscaling or generated content"}],"escapes":[{"url":"assets/images/quality-first/area-v4-cape-maclear-708452f2a0.webp","title":"Blue water and wooded shoreline at Cape Maclear · regional context, not property facilities","author":"Joachim Huber from Switzerland","source":"https://commons.wikimedia.org/wiki/File:Cape_McLear,_Malawi_(2498443819).jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/quality-first/macro-v22-c593192b39d55c.webp","title":"Fishing boat crossing the Ilala wake at dusk near Cape Maclear, 2011 · regional context, not property facilities","author":"Felix Dance","source":"https://www.flickr.com/photos/48539981@N03/6092025095","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Encoded WebP; no upscaling or generated content"}],"the-cabana":[{"url":"assets/images/quality-first/area-v4-cape-maclear-708452f2a0.webp","title":"Blue water and wooded shoreline at Cape Maclear · regional context, not property facilities","author":"Joachim Huber from Switzerland","source":"https://commons.wikimedia.org/wiki/File:Cape_McLear,_Malawi_(2498443819).jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Standard source derivative; converted to WebP; no generated content"},{"url":"assets/images/quality-first/macro-v22-c593192b39d55c.webp","title":"Fishing boat crossing the Ilala wake at dusk near Cape Maclear, 2011 · regional context, not property facilities","author":"Felix Dance","source":"https://www.flickr.com/photos/48539981@N03/6092025095","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","displayDerivative":"Encoded WebP; no upscaling or generated content"}],"kachenga-bush-camp":[{"url":"assets/images/quality-first/macro-v14-41bd7384db7b2c.webp","title":"View across Nkhotakota Game Reserve · regional context, not property facilities","author":"Geoff Gallice from Gainesville, FL, USA","source":"https://commons.wikimedia.org/wiki/File:Flickr_-_ggallice_-_View_(1).jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","displayDerivative":"Resized and encoded WebP; no upscaling"},{"url":"assets/images/quality-first/gm-v5-bua-river.webp","title":"Bua River, Nkhotakota area (2008) · regional context, not property facilities","author":"Dr. Thomas Wagner","source":"https://commons.wikimedia.org/wiki/File:Bua.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed; WebP conversion; same licence"}],"rafiki-safari-camp":[{"url":"assets/images/quality-first/macro-v14-41bd7384db7b2c.webp","title":"View across Nkhotakota Game Reserve · regional context, not property facilities","author":"Geoff Gallice from Gainesville, FL, USA","source":"https://commons.wikimedia.org/wiki/File:Flickr_-_ggallice_-_View_(1).jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","displayDerivative":"Resized and encoded WebP; no upscaling"},{"url":"assets/images/quality-first/gm-v5-bua-river.webp","title":"Bua River, Nkhotakota area (2008) · regional context, not property facilities","author":"Dr. Thomas Wagner","source":"https://commons.wikimedia.org/wiki/File:Bua.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","displayDerivative":"Resized if needed; WebP conversion; same licence"}],"africawildtruck-camp-lodge":[{"url":"assets/images/quality-first/macro-v23-878abafb6b0cac.webp","title":"Mulanje seen from its green foothills, 2014 · regional context, not property facilities","author":"David Davies from Birmingham, UK","source":"https://commons.wikimedia.org/wiki/File:Mount_Mulanje_(15695182882).jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","displayDerivative":"Resized if necessary and encoded WebP; no generated content or upscaling"},{"url":"assets/images/quality-first/macro-v14-8f6f428dacfca7.webp","title":"Western Mulanje at sunset, seen from Likhubula Falls · regional context, not property facilities","author":"Felefuchs","source":"https://commons.wikimedia.org/wiki/File:Mulanje_Mountain_western_side.JPG","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","displayDerivative":"Resized and encoded WebP; no upscaling"}],"hill-springs-lodge":[{"url":"assets/images/quality-first/macro-v28-14bf4cee9a0a5c.webp","title":"Mulunguzi Dam, Zomba Plateau, January 2023 · regional context, not property facilities","author":"Nkolokosa","source":"https://commons.wikimedia.org/wiki/File:Mulunguzi_Dam.jpg","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","displayDerivative":"Resized to fit 1440px and converted to WebP; license retained"},{"url":"assets/images/quality-first/macro-v23-d064fe4d668b45.webp","title":"View from Zomba Mountain, 2017 · regional context, not property facilities","author":"Allan Nyasulu","source":"https://commons.wikimedia.org/wiki/File:View_from_Zomba_Mountain.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","displayDerivative":"Resized if necessary and encoded WebP; no generated content or upscaling"}]};
function addExactGallery(root,route){
 const [kind,id,geo]=String(route).split('/');
 const foodContext=kind==='top10'&&id==='eat'&&(!geo||geo==='malawi');
 const key=foodContext?'top10-eat-context':id;
 if((kind!=='place'&&!foodContext)||!exactSupplement[key]||isLocked(route,root)||root.querySelector('[data-fm-gm-exact]'))return;
 const section=document.createElement('section');section.className='fm-gm-exact-section';
  const regionalContext={"butterfly-space":"Nkhata Bay","mayoka-village":"Nkhata Bay","njaya-lodge":"Nkhata Bay","mango-drift":"Likoma Island","ulisa-bay-lodge":"Likoma Island","luwawa-forest-lodge":"Viphya Plateau","safari-beach-lodge":"Senga Bay","wheelhouse-marina":"Senga Bay","kumbali-lake-retreat":"Senga Bay","kuwona-cottage":"Senga Bay","thawale-lodge":"Majete Wildlife Reserve","zua-safari-lodge":"Majete area","chawani-bungalow":"Thyolo tea country","the-bay-cottage":"Cape Maclear area","escapes":"Cape Maclear area","the-cabana":"Cape Maclear area","kachenga-bush-camp":"Nkhotakota Wildlife Reserve","rafiki-safari-camp":"Nkhotakota Wildlife Reserve","africawildtruck-camp-lodge":"Mount Mulanje","hill-springs-lodge":"Zomba area"}[key];
 const heading=document.createElement('h2');heading.textContent=regionalContext?regionalContext+' · local setting':({"makuzi-beach-lodge":"Gallery · archival photographs","kande-beach":"Kande Beach · local setting","sunbird-livingstonia-beach":"Gallery · archival photographs","sunbird-ku-chawe":"Ku Chawe · heritage and setting","protea-hotel-blantyre-ryalls":"From the archives","chelinda-camp":"Chelinda · campground and natural setting","bua-river-lodge":"The Bua River · local setting","dzalanyama-forest-lodge":"Wildlife in Dzalanyama Forest Reserve","kara-o-mula-country-lodge":"Around Kara O’Mula · 2009 archive","sunbird-nkopola":"Nkopola · festival archive and natural setting","mvuu-camp":"Wildlife at Mvuu Camp","top10-eat-context":"A taste of Malawi"})[key]||'Gallery';
 const gallery=document.createElement('div');gallery.className='photo-gallery';gallery.dataset.fmGmExact='true';
 for(const item of exactSupplement[key]){
  const figure=document.createElement('figure');figure.className='photo';
  const img=document.createElement('img');img.src=routeUrl(item.url);img.alt=item.title;img.loading='lazy';img.decoding='async';
  const caption=document.createElement('figcaption');caption.textContent=item.title+' · ';
  const author=document.createElement('a');author.textContent=item.author;author.href=item.source;author.target='_blank';author.rel='noopener noreferrer';
  const license=document.createElement('a');license.textContent=item.license;license.href=item.licenseUrl;license.target='_blank';license.rel='noopener noreferrer';
  caption.append(author,document.createTextNode(' · '),license);
  if(item.displayDerivative)caption.append(document.createTextNode(' · '+item.displayDerivative));
  figure.append(img,caption);gallery.append(figure);
 }
 section.append(heading);if(foodContext){const p=document.createElement('p');p.className='muted';p.textContent='Malawian food in context. These documentary photographs do not depict the listed restaurants.';section.append(p);}else if(regionalContext){const p=document.createElement('p');p.className='muted';p.textContent='Documentary photographs of the surrounding destination, not photographs of the accommodation. Follow the property photo link for the original venue gallery.';section.append(p);}section.append(gallery);(root.querySelector('.mg7-article')||root).append(section);
}

// National Top 10: six authentic editorial images, not regional or venue substitutions.
function enhanceTop10(root,route){
 const [kind,key,geo]=String(route).split('/');
 if(kind!=='top10'||(key&&key!=='all')||(geo&&geo!=='malawi'))return;
 const cards=[...root.querySelectorAll('.mg101-category-grid > a.mg101-category')];
 if(cards.length!==6)return;
 cards.forEach((card,i)=>{
  const item=exactSupplement['top10-editorial'][i],article=document.createElement('article');article.className='fm-gm-top10-card';
  const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption');
  img.src=routeUrl(item.url);img.alt=item.title;img.loading='lazy';img.decoding='async';
  caption.append(document.createTextNode(item.title+' · '));
  for(const [text,href] of [[item.author,item.source],[item.license,item.licenseUrl]]){const a=document.createElement('a');a.textContent=text;a.href=href;a.target='_blank';a.rel='noopener noreferrer';if(caption.lastChild?.nodeType===1)caption.append(' · ');caption.append(a);}
  if(item.displayDerivative)caption.append(' · '+item.displayDerivative);
  figure.append(img,caption);card.replaceWith(article);article.append(figure,card);
 });
}

function enhance(root){for(const gallery of root.querySelectorAll(listSelector))enhanceGallery(gallery)}

// Journal article-specific mirror: reuse the already-published static gallery
// rather than maintain another asset register. No effect on article cards, home,
// macroareas, other destinations or the existing editorial refresh scheduler.
const journalGalleryPages=Object.freeze({
 'music-new-voices':'journal/music-new-voices/',
 'music-peter-mawanga':'journal/music-peter-mawanga/'
});
let editionGalleryObserver=null,editionGalleryToken=0;
const journalGalleryCache=new Map();
function stopEditionGallery(){
 if(editionGalleryObserver)editionGalleryObserver.disconnect();
 editionGalleryObserver=null;editionGalleryToken++;
}
function syncEditionGallery(root,route){
 const [kind,id]=String(route).split('/');
 if(kind!=='edition'||!Object.hasOwn(journalGalleryPages,id)||isLocked(route,root))return;
 const slot=root.querySelector('[data-edition="article:'+id+'"]');
 if(!slot)return;
 const token=editionGalleryToken;
 const attach=()=>{
  if(token!==editionGalleryToken||!slot.isConnected||location.hash.replace(/^#\/?/,'')!=='edition/'+id)return;
  const article=slot.querySelector('.edition-full');
  const template=journalGalleryCache.get(id);
  if(!article||!template||article.querySelector('[data-fm-gm-exact]'))return;
  const section=template.cloneNode(true);
  const prose=article.querySelector('.prose');
  if(prose)prose.before(section);else article.append(section);
  enhanceGallery(section.querySelector('[data-fm-gm-exact]'));
 };
 editionGalleryObserver=new MutationObserver(attach);
 editionGalleryObserver.observe(slot,{childList:true});
 if(journalGalleryCache.has(id)){attach();return;}
 fetch(routeUrl(journalGalleryPages[id]),{credentials:'same-origin'}).then(r=>{
  if(!r.ok)throw Error('Journal source unavailable');return r.text();
 }).then(body=>{
  const doc=new DOMParser().parseFromString(body,'text/html');
  const gallery=doc.querySelector('.fm-gm-exact-section [data-fm-gm-exact]');
  if(!gallery||!gallery.children.length)throw Error('Journal photo source unavailable');
  const section=document.createElement('section');section.className='fm-gm-exact-section';
  const heading=document.createElement('h2');heading.textContent=gallery.parentElement.querySelector('h2')?.textContent||'Photographs';
  const grid=document.createElement('div');grid.className='photo-gallery';grid.dataset.fmGmExact='true';
  for(const old of gallery.children){
   const image=old.querySelector('img'),caption=old.querySelector('figcaption');
   if(!image||!caption||old.querySelectorAll('img').length!==1)throw Error('Invalid photo source');
   const url=new URL(image.getAttribute('src'),location.origin);
   if(url.origin!==location.origin||!url.pathname.startsWith('/assets/images/quality-first/'))throw Error('Unexpected image host');
   const figure=document.createElement('figure');figure.className='photo';
   const copy=document.createElement('img');copy.src=url.href;copy.alt=image.alt;copy.loading='lazy';copy.decoding='async';
   const credit=document.createElement('figcaption');
   for(const node of caption.childNodes){
    if(node.nodeType===Node.TEXT_NODE)credit.append(document.createTextNode(node.textContent));
    else if(node.nodeName==='A'){
     const target=new URL(node.getAttribute('href'));
     if(target.protocol!=='https:')throw Error('Unexpected source protocol');
     const link=document.createElement('a');link.href=target.href;link.textContent=node.textContent;link.target='_blank';link.rel='noopener noreferrer';credit.append(link);
    }
   }
   figure.append(copy,credit);grid.append(figure);
  }
  section.append(heading,grid);journalGalleryCache.set(id,section);attach();
 }).catch(()=>{/* Original article and its source links remain available. */});
}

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
 const former=document.body.querySelector(':scope > header');
 if(former){
  former.classList.add('fm-gm-legacy-page-header');
  // A chapter navigation is retained; only a redundant Home identity is hidden.
  const homePaths=new Set(['/',new URL('index.html',scriptBase).pathname,scriptBase.pathname]);
  for(const link of former.querySelectorAll('a')){
   const dest=new URL(link.href,location.href);
   if(dest.origin===location.origin&&homePaths.has(dest.pathname)&&(!dest.hash||/^#\/?home$/.test(dest.hash))&&
      (link.classList.contains('brand')||/feel\s*malawi|explore feel malawi/i.test(link.textContent)||/feel malawi/i.test(link.getAttribute('aria-label')||''))){
    // Do not hide a distinct link to Home if it is part of chapter navigation.
    if(!link.closest('nav'))link.dataset.fmGmDuplicateBrand='true';
   }
  }
  for(const node of former.querySelectorAll(':scope > b')){
   if(/^feel\s*malawi\.?$/i.test(node.textContent.trim()))node.dataset.fmGmDuplicateBrand='true';
  }
  if(!former.querySelector('h1,h2,h3,p,form,button')){
   former.dataset.fmGmSectionNav='true';
   if(!former.querySelector('a:not([data-fm-gm-duplicate-brand])'))former.dataset.fmGmEmptyHeader='true';
  }
 }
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
  delete root.dataset.fmGm;delete root.dataset.fmGmPhoto;closeGallery();stopEditionGallery();
  const result=previous.apply(this,arguments);
  if(isLocked(route,root))return result;
  const [r,id]=String(route).split('/');
  root.dataset.fmGm=r==='place'?((places||[]).some(p=>p.id===id&&p.cat==='Stays')?'accommodation':'destination'):family[r]||'service';
  if(root.querySelector('.mg7-article')&&!root.querySelector('.mg7-article-photo img'))root.dataset.fmGmPhoto='missing';
  for(const label of root.querySelectorAll('.mg7-article-text .eyebrow'))if(/^CHAPTER\s+\d+$/i.test(label.textContent.trim()))label.dataset.fmGmDecorativeChapter='true';
  addExactGallery(root,route);enhanceTop10(root,route);enhance(root);syncEditionGallery(root,route);return result;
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

