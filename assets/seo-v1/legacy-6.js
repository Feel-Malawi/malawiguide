(function(){
const selector='figcaption.credit,.photo .credit,.mg-opening-credit,.mg7-hero-credit,.mg74-credit,.mg76-source,.mg73-still-credit,.fm-m-credit';
function shorten(t){if(window.fmSeoHash().includes('/place/mangochi-boadzulu-island'))t=t.replace(/photographer unverified\s*·\s*photographer (?:not specified|unknown)/gi,'photographer unverified').replace(/Resized and encoded WebP; no upscaling or generated content/gi,'resized WebP').replace(/Original source JPEG displayed without editing/gi,'original JPEG');return t
 .replace(/\bPhotography\s*·\s*/gi,'')
 .replace(/^\s*Archive\s*·\s*/i,'')
 .replace(/Conforzi\s*·?\s*property archive/gi,'Conforzi archive')
 .replace(/photographer not specified/gi,'photographer unknown')
 .replace(/\s*·\s*Original source(?=\s*(?:·|$))/gi,'')
 .replace(/\s*·\s*Archive image(?=\s*(?:·|$))/gi,'')
 .replace(/display crop where applicable/gi,'crop if applicable')
 .replace(/display crop only/gi,'cropped')
 .replace(/display crop/gi,'cropped')
 .replace(/reuse rights not independently verified/gi,'rights unverified')
 .replace(/\s*·\s*(?:Original (?:source|owner-supplied|owner-site)|Downloaded|Uploaded) JPEG preserved without editing(?:; no generated content)?\.?/gi,'')
 .replace(/Resized if necessary and encoded WebP; no generated content or upscaling(?:; source license retained)?/gi,'WebP; resized if needed')
 .replace(/Resized if necessary and encoded WebP; no upscaling or generated content(?:; source license retained)?/gi,'WebP; resized if needed')
 .replace(/Resized and encoded WebP; no upscaling/gi,'resized WebP')
 .replace(/Resized and re-encoded WebP/gi,'resized WebP')
 .replace(/Standard source derivative; converted to WebP; no generated content/gi,'WebP derivative')
 .replace(/Published Commons version, cropped/gi,'Commons crop')
 .replace(/\s*·\s*cropped\s*·\s*Commons crop/gi,' · Commons crop')
 .replace(/; exact location not verified/gi,' · location unverified');
}
function compact(el){
 if(el.hasAttribute('data-fm-full-credit'))return;
 const full=el.textContent.trim();if(!full)return;
 el.setAttribute('data-fm-full-credit',full);
 if(!el.hasAttribute('title'))el.title=full;
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let nodes=[],n;
 while(n=walker.nextNode())nodes.push(n);
 for(const node of nodes)node.nodeValue=shorten(node.nodeValue);
}
function visit(el){if(el.nodeType!==1)return;if(el.matches(selector))compact(el);el.querySelectorAll(selector).forEach(compact);}
function start(){visit(document.body);new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)visit(n)}).observe(document.body,{childList:true,subtree:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();