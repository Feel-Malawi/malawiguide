// Generated public journal projection; editorial.json remains the sole source. No network or new scheduler.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildCataloguePreview} from './catalogue_preview.mjs';
function buildPages(feed,sitemap,approvedAllocation={}){
const base="https://feelmalawi.com/",esc=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),validUrl=x=>typeof x==="string"&&/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#][^\s<>"']*)?$/i.test(x),iso=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(x)&&Number.isFinite(Date.parse(x));
if(feed?.schemaVersion!==1||!iso(feed.updatedAt)||!Array.isArray(feed.articles))throw Error("Invalid editorial feed");
const articles=feed.articles.filter(x=>x.publicationStatus==="published"&&x.editorialScope==="neutral_tourism");const ids=new Set();
for(const x of articles){if(!/^[a-z0-9-]{3,140}$/.test(x.id)||ids.has(x.id)||x.author!=="Thandiwe Kaira"||!Array.isArray(x.owners)||x.owners.length!==2||!x.owners.includes("Thandiwe Kaira")||!x.owners.includes("Feel Malawi")||!iso(x.publishedAt)||typeof x.title!=="string"||!x.title.trim()||typeof x.summary!=="string"||!x.summary.trim()||typeof x.category!=="string"||!Array.isArray(x.sections)||x.sections.length<3||x.sections.some(s=>typeof s.heading!=="string"||!s.heading.trim()||typeof s.body!=="string"||!s.body.trim())||!Array.isArray(x.sources)||!x.sources.length||x.sources.some(s=>typeof s.name!=="string"||!validUrl(s.url)))throw Error("Invalid published article: "+x.id);ids.add(x.id)}
const css="body{margin:0;background:#f8f5ed;color:#202f29;font:17px/1.75 system-ui,sans-serif}header,main,footer{max-width:820px;margin:auto;padding:28px 24px}header{border-bottom:1px solid #dcd8cd}h1,h2,h3{font-family:Georgia,serif;font-weight:400;line-height:1.15}h1{font-size:clamp(38px,6vw,66px);letter-spacing:-.035em;margin:28px 0 16px}h2{font-size:30px;margin:40px 0 14px}h3{font-size:26px;margin:0 0 12px}a{color:#183b32;text-underline-offset:3px}a:focus-visible{outline:3px solid #ad8150;outline-offset:3px}.eyebrow{font-size:12px;letter-spacing:.13em;text-transform:uppercase;color:#6a7468}.lead{font-size:22px;line-height:1.5}.byline,footer{font-size:14px;color:#6a7468}article.card{padding:24px 0;border-bottom:1px solid #dcd8cd}ul{padding-left:22px}footer{border-top:1px solid #dcd8cd}";
const journalPalette=(url)=>{const slug=url.replace(base+"journal/","").split("/")[0];return /^music-/.test(slug)?"music":/^lake-/.test(slug)?"lake":/^(mulanje|nyika)-/.test(slug)?"mountains":"journal"};
const enrichSchema=s=>({...s,"@id":s.url+"#webpage",...(s["@type"]==="Article"?{publisher:{...s.publisher,"@id":base+"#publisher"},isPartOf:{"@id":base+"#website"}}:{isPartOf:{...s.isPartOf,"@id":base+"#website"},publisher:{"@id":base+"#publisher"}}),about:{"@type":"Country",name:"Malawi"}});
const shell=(title,desc,url,body,schema)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="referrer" content="strict-origin-when-cross-origin"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index,follow,noimageindex"><title>${esc(title)} | Feel Malawi</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="${schema["@type"]==="Article"?"article":"website"}"><meta property="og:site_name" content="Feel Malawi"><meta property="og:image" content="https://feelmalawi.com/assets/brand/feel-malawi-social-card.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Feel Malawi brand logo"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://feelmalawi.com/assets/brand/feel-malawi-social-card.jpg"><script type="application/ld+json">${JSON.stringify(enrichSchema(schema)).replace(/</g,"\\u003c")}</script><style>${css}</style><link id="fm-subpage-ui-css" rel="stylesheet" href="${url===base+"journal/"?"../":"../../"}assets/brand/subpage-ui.css?v=1"></head><body data-fm-static="journal" data-fm-ui-palette="${journalPalette(url)}"><header><a href="/"><strong>FEEL MALAWI</strong></a> · <a href="/journal/">The Malawi Journal</a></header><main>${body}</main><footer><p>Feel Malawi · Independent editorial travel guide · <a href="/editorial-policy/">Editorial standards &amp; external media</a></p><p>Editorial source updated: ${esc(feed.updatedAt)}. <a href="/">Explore the guide</a></p></footer></body></html>\n`;

/* Journal projection uses the same canonical approved placement as the interactive edition.
   Research candidates are never read here. Local variants only, with complete attribution. */
const localMedia=v=>typeof v==="string"&&/^assets\/images\/[A-Za-z0-9_./-]+\.(?:webp|jpe?g|png)$/i.test(v)&&!v.split("/").includes("..");
const validMedia=m=>m&&typeof m.assetId==="string"&&m.assetId&&localMedia(m.path)&&(!m.mobilePath||localMedia(m.mobilePath))&&validUrl(m.sourceUrl)&&validUrl(m.licenseUrl)&&typeof m.author==="string"&&m.author.trim()&&typeof m.license==="string"&&m.license.trim()&&typeof m.title==="string"&&m.title.trim()&&Number.isInteger(m.width)&&m.width>0&&Number.isInteger(m.height)&&m.height>0&&/^[a-f0-9]{64}$/i.test(m.sha256||"")&&(!m.approval||m.approval==="APPROVED")&&(!m.publication_state||m.publication_state==="APPROVED_FOR_RELEASE");
const usedMedia=new Set();
function articleMedia(a){
 const root="edition/"+a.id+"/editorial/"+a.id;
 const selected=[];
 for(const slot of [root,...Array.from({length:9},(_,i)=>root+"/support-"+String(i+1).padStart(2,"0"))]){
  const m=approvedAllocation[slot];if(!validMedia(m)||usedMedia.has(m.assetId)||usedMedia.has(m.sha256))continue;
  usedMedia.add(m.assetId);usedMedia.add(m.sha256);selected.push({slot,m,hero:slot===root});
 }
 return selected;
}
function figure(x){if(!x)return "";const m=x.m,p="/"+m.path,alt=esc(m.title),credit='<a href="'+esc(m.sourceUrl)+'" rel="noopener noreferrer">'+esc(m.author)+'</a> · <a href="'+esc(m.licenseUrl)+'" rel="noopener noreferrer">'+esc(m.license)+'</a>'+(m.modification?' · '+esc(m.modification):'');
 const img='<img src="'+esc(p)+'" alt="'+alt+'" width="'+m.width+'" height="'+m.height+'" '+(x.hero?'fetchpriority="high"':'loading="lazy"')+' decoding="async">';
 return '<figure class="fm-journal-photo '+(x.hero?'fm-journal-photo-hero':m.width<m.height?'fm-journal-photo-portrait':'fm-journal-photo-wide')+'" data-placement="'+esc(x.slot)+'">'+(m.mobilePath?'<picture><source media="(max-width: 680px)" srcset="/'+esc(m.mobilePath)+'">'+img+'</picture>':img)+'<figcaption class="credit">'+esc(m.title)+' · '+credit+'</figcaption></figure>';
}
const originalVideoLinks=a=>a.sources.filter(s=>/^https:\/\/(?:www\.)?youtube\.com\/watch\?v=[A-Za-z0-9_-]+(?:&|$)|^https:\/\/youtu\.be\/[A-Za-z0-9_-]+(?:[?&]|$)/.test(s.url)).map(s=>'<a href="'+esc(s.url)+'" rel="noopener noreferrer">'+esc(s.name)+' ↗</a>').join("");

const pages={},urlFor=x=>base+"journal/"+x.id+"/",sorted=[...articles].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.id.localeCompare(b.id));
for(const a of sorted){
 const url=urlFor(a),schema={"@context":"https://schema.org","@type":"Article",headline:a.title,description:a.summary,datePublished:a.publishedAt,inLanguage:"en",url,mainEntityOfPage:url,author:{"@type":"Person",name:"Thandiwe Kaira",description:"Fictional, AI-assisted editorial persona"},publisher:{"@type":"Organization",name:"Feel Malawi",url:base},citation:a.sources.map(s=>s.url)};
 const media=articleMedia(a),hero=media.find(x=>x.hero),support=media.filter(x=>!x.hero),videos=originalVideoLinks(a);
 const sections=a.sections.map((s,i)=>'<section class="fm-journal-chapter" id="chapter-'+(i+1)+'"><span class="fm-journal-chapter-number" aria-hidden="true">'+String(i+1).padStart(2,"0")+'</span><h2>'+esc(s.heading)+'</h2>'+s.body.split(/\n\s*\n|\n/).filter(Boolean).map(p=>'<p>'+esc(p)+'</p>').join("")+'</section>'+support.filter((_,k)=>k%a.sections.length===i).map(figure).join("")).join("");
 const sources=a.sources.map(s=>'<li><a href="'+esc(s.url)+'" rel="noopener noreferrer">'+esc(s.name)+'</a></li>').join("");
 const contents=a.sections.map((s,i)=>'<li><a href="#chapter-'+(i+1)+'">'+esc(s.heading)+'</a></li>').join("");
 const body='<article class="fm-journal-article"><div class="fm-journal-opening"><p class="eyebrow">'+esc(a.category)+' · <time datetime="'+esc(a.publishedAt)+'">'+esc(a.publishedAt.slice(0,10))+'</time></p><h1>'+esc(a.title)+'</h1><p class="lead">'+esc(a.summary)+'</p><p class="byline">By Thandiwe Kaira · fictional, AI-assisted editorial persona · Feel Malawi editorial persona. Source-based article, not a first-person travel account.</p></div>'+figure(hero)+'<nav class="fm-journal-contents" aria-label="Article chapters"><p class="eyebrow">In this story</p><ol>'+contents+'</ol></nav><div class="fm-journal-body">'+sections+(videos?'<aside class="fm-journal-film"><p class="eyebrow">Original video sources</p>'+videos+'</aside>':'')+'<section class="fm-journal-sources"><h2>Sources</h2><ul>'+sources+'</ul></section><p class="fm-journal-more"><a href="/#/edition/'+esc(a.id)+'">Read in the interactive guide</a> · <a href="/journal/">All journal articles</a></p></div></article>';
 pages["journal/"+a.id+"/index.html"]=shell(a.title,a.summary,url,body,schema);
}
pages["journal/index.html"]=shell("The Malawi Journal","Source-based stories about Malawi, its landscapes, culture and wildlife.",base+"journal/",`<div class="fm-journal-opening"><p class="eyebrow">FEEL MALAWI · EDITORIAL</p><h1>The Malawi Journal</h1><p class="lead">Source-based stories by Thandiwe Kaira, our fictional AI-assisted editorial persona, produced under the Feel Malawi editorial identity.</p></div><div class="fm-journal-list">${sorted.map(a=>`<article class="card"><p class="eyebrow">${esc(a.category)} · ${esc(a.publishedAt.slice(0,10))}</p><h3><a href="${esc(urlFor(a))}">${esc(a.title)}</a></h3><p>${esc(a.summary)}</p></article>`).join("")}</div>`,{"@context":"https://schema.org","@type":"CollectionPage",name:"The Malawi Journal",url:base+"journal/",inLanguage:"en",isPartOf:{"@type":"WebSite",name:"Feel Malawi",url:base}});
const stripped=sitemap.replace(/\s*<url><loc>https:\/\/feelmalawi\.com\/journal\/[^<]*<\/loc><\/url>/g,"");if(!stripped.includes("</urlset>"))throw Error("Invalid sitemap");
const urls=[base+"journal/",...sorted.map(urlFor)];pages["sitemap.xml"]=stripped.replace("</urlset>",urls.map(u=>`  <url><loc>${esc(u)}</loc></url>`).join("\n")+"\n</urlset>");const locs=[...pages["sitemap.xml"].matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);if(new Set(locs).size!==locs.length||locs.some(x=>!x.startsWith(base)))throw Error("Invalid sitemap URLs");
return pages}
export {buildPages};
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv[2]==='--catalogue-preview'){
  if(process.argv.length!==4)throw Error('Provide exactly one new output directory outside the repository');
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const result=buildCataloguePreview(path.join(root,'index.html'),process.argv[3],root);
  console.log(JSON.stringify({...result,paths:undefined},null,2));
 }else{
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),check=process.argv.includes('--check'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const html=read('index.html'),match=html.match(/const mgAllocation\s*=\s*\/\*MG_APPROVED_ALLOCATION\*\/(\{.*?\});/s);
 if(!match)throw Error('Missing canonical approved media allocation');
 const approved=JSON.parse(match[1]);
 for(const [slot,m] of Object.entries(approved)){
  if(!/^edition\/[^/]+\/editorial\//.test(slot))continue;
  const local=p=>typeof p==='string'&&/^assets\/images\/[A-Za-z0-9_./-]+\.(?:webp|jpe?g|png)$/i.test(p)&&!p.split('/').includes('..');
  if(!m||!local(m.path)||!m.sha256||!fs.existsSync(path.join(root,m.path))||createHash('sha256').update(fs.readFileSync(path.join(root,m.path))).digest('hex')!==m.sha256){delete approved[slot];continue;}
  if(m.mobilePath&&(!local(m.mobilePath)||!m.mobile_sha256||!fs.existsSync(path.join(root,m.mobilePath))||createHash('sha256').update(fs.readFileSync(path.join(root,m.mobilePath))).digest('hex')!==m.mobile_sha256))delete approved[slot];
 }
 const pages=buildPages(JSON.parse(read('editorial.json')),read('sitemap.xml'),approved);
 const journal=path.join(root,'journal');
 if(fs.existsSync(journal))for(const d of fs.readdirSync(journal,{withFileTypes:true})){if(d.isDirectory()&&!Object.hasOwn(pages,'journal/'+d.name+'/index.html'))throw Error('Stale journal projection; reconcile removed article before release: '+d.name)}
 for(const [p,s] of Object.entries(pages)){const dest=path.join(root,p);if(check){if(!fs.existsSync(dest)||fs.readFileSync(dest,'utf8')!==s)throw Error('Stale generated page: '+p)}else{fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,s,'utf8')}}
 console.log('Verified public journal projection:',Object.keys(pages).length,'files');
 }
}
