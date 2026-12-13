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
