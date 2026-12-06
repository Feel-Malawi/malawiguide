/* Feel Malawi section identity. No external dependencies. */
function fmThemeV1(v){v=String(v||'').toLowerCase();if(/lake|beach|island|likoma|chizumulu|mangochi|cape-maclear|nkhata|senga|monkey-bay|mumbo|domwe|nkhotakota-bay|salima|kande/.test(v))return 'lake';if(/safari|wild|liwonde|majete|lengwe|kasungu|vwaza|nkhotakota/.test(v))return 'wild';if(/mountain|highland|mulanje|thyolo|tea|coffee|zomba|nyika|plateau|forest/.test(v))return 'high';if(/culture|heritage|history|chongoni|cathedral|museum/.test(v))return 'culture';if(/restaurant|food|eat|taste/.test(v))return 'taste';if(/stay|lodge|hotel|accommodation|escape/.test(v))return 'escape';if(/community|giving|people|thandi|social/.test(v))return 'people';if(/live|news|weather|film/.test(v))return 'live';if(/adventure|experience|itinerar|things-to-do|\/do\//.test(v))return 'adventure';return 'master'}
function fmApplyThemeV1(route,cat,seed){
 const root=document.getElementById('app');if(!root)return;
 const [r,id,area]=String(route||'home').split('/');
 let theme=r==='discover'?fmThemeV1(cat&&cat!=='All'?cat:id):r==='place'?fmThemeV1((seed.find(p=>p.id===id)?.cat||'')+' '+id):r==='area'?fmThemeV1(id):r==='top10'?fmThemeV1(area&&area!=='malawi'?area:({beaches:'lake',eat:'taste',stay:'escape',do:'adventure'}[id]||id)):fmThemeV1(r);
 root.dataset.fmTheme=theme;
 const groups=[['.mg7-lake','lake'],['.mg7-wild','wild'],['.mg7-high','high'],['.mg7-culture','culture'],['.mg7-luxury,.mg-stays','escape'],['.mg7-plan','adventure'],['.mg7-watch,.mg7-live-camera-section','live'],['.mg6-local,.mg7-people','people'],['.mg7-intro,.mg7-top-home','green'],['.mg7-places','lake'],['.mg7-home-map','master']];
 for(const [selector,t] of groups)root.querySelectorAll(selector).forEach(n=>n.dataset.fmTheme=t);
 // Headings retain their original CSS. Wrap just one meaningful word in the pattern.
 const titles='.mg7-hero h1,.mg7-scene-copy h2,.mg7-section-head h2,.mg7-intro h2,.mg7-luxury-intro h2,.mg7-plan h2,.subhead h1,.mg7-article-intro h1,.chapter-head h2,.mg-south-feature-heading h2';
 for(const heading of root.querySelectorAll(titles)){
   if(heading.closest('.photo,.mg7-destination,.mg7-reason,.mg7-article-photo'))continue;
   if(heading.classList.contains('fm-solid-title')||heading.querySelector('.fm-accent-word'))continue;
   const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT,{
     acceptNode(node){return node.parentElement?.closest('a,button,svg,time,[role="button"],[data-ml-widget],[class*="weather"],[class*="Weather"],[aria-hidden="true"]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}
   });
   const words=[];let node;
   while((node=walker.nextNode())){
     for(const m of node.data.matchAll(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu))words.push({node,start:m.index,word:m[0]});
   }
   if(words.length<2)continue;
   const preferred=heading.classList.contains('fm-manifesto')?'colours':heading.closest('.mg7-hero')?'malawi':null;
   const chosen=(preferred&&words.find(w=>w.word.toLowerCase()===preferred))||[...words].reverse().find(w=>w.word.length>2&&!/^(the|and|for|you|our|your|from|with|into|about|that|this)$/i.test(w.word))||words[words.length-1];
   // A photograph/video hero always uses the light-on-dark accent palette.
   let onDark=Boolean(heading.closest('.mg7-hero'));
   if(!onDark)for(let p=heading;p;p=p.parentElement){
     const m=getComputedStyle(p).backgroundColor.match(/[\d.]+/g);
     if(!m||(m.length===4&&Number(m[3])<.5))continue;
     const [red,green,blue]=m.map(Number);onDark=(.2126*red+.7152*green+.0722*blue)<140;break;
   }
   const span=document.createElement('span');span.className='fm-accent-word';
   if(onDark)span.dataset.fmOnDark='true';
   span.textContent=chosen.word;
   const range=document.createRange();range.setStart(chosen.node,chosen.start);range.setEnd(chosen.node,chosen.start+chosen.word.length);range.deleteContents();range.insertNode(span);
 }
}
