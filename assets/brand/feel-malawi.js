/* Feel Malawi section identity. No external dependencies. */
function fmThemeV1(v){v=String(v||'').toLowerCase();if(/lake|beach|island|likoma|chizumulu|mangochi|cape-maclear|nkhata|senga|monkey-bay|mumbo|domwe|nkhotakota-bay|salima|kande/.test(v))return 'lake';if(/safari|wild|liwonde|majete|lengwe|kasungu|vwaza|nkhotakota/.test(v))return 'wild';if(/mountain|highland|mulanje|thyolo|tea|coffee|zomba|nyika|plateau|forest/.test(v))return 'high';if(/culture|heritage|history|chongoni|cathedral|museum/.test(v))return 'culture';if(/restaurant|food|eat|taste/.test(v))return 'taste';if(/stay|lodge|hotel|accommodation|escape/.test(v))return 'escape';if(/community|giving|people|thandi|social/.test(v))return 'people';if(/live|news|weather|film/.test(v))return 'live';if(/adventure|experience|itinerar|things-to-do|\/do\//.test(v))return 'adventure';return 'master'}
function fmApplyThemeV1(route,cat,seed){
 const root=document.getElementById('app');if(!root)return;
 const [r,id,area]=String(route||'home').split('/');
 let theme=r==='discover'?fmThemeV1(cat&&cat!=='All'?cat:id):r==='place'?fmThemeV1((seed.find(p=>p.id===id)?.cat||'')+' '+id):r==='area'?fmThemeV1(id):r==='top10'?fmThemeV1(area&&area!=='malawi'?area:({beaches:'lake',eat:'taste',stay:'escape',do:'adventure'}[id]||id)):fmThemeV1(r);
 root.dataset.fmTheme=theme;
 const groups=[['.mg7-lake','lake'],['.mg7-wild','wild'],['.mg7-high','high'],['.mg7-culture','culture'],['.mg7-luxury,.mg-stays','escape'],['.mg7-plan','adventure'],['.mg7-watch,.mg7-live-camera-section','live'],['.mg6-local,.mg7-people','people'],['.mg7-intro,.mg7-places,.mg7-top-home,.mg7-home-map','master']];
 for(const [selector,t] of groups)root.querySelectorAll(selector).forEach(n=>n.dataset.fmTheme=t);
 root.querySelectorAll('.mg7-scene-copy h2,.mg7-section-head h2,.mg7-intro h2,.mg7-luxury-intro h2,.mg7-plan h2,.subhead h1,.mg7-article-intro h1,.chapter-head h2,.mg-south-feature-heading h2').forEach(n=>{
 if(n.closest('.mg7-hero,.photo,.mg7-destination,.mg7-reason,.mg7-article-photo'))return;
 n.classList.add('fm-title');
 delete n.dataset.fmOnDark;
 for(let p=n.parentElement;p;p=p.parentElement){let b=getComputedStyle(p).backgroundColor;let m=b.match(/[\d.]+/g);if(!m||m.length===4&&Number(m[3])<.5)continue;let [r,g,bl]=m.map(Number);if((.2126*r+.7152*g+.0722*bl)<115)n.dataset.fmOnDark='true';break}
 });
}