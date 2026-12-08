import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

// Offline extension of the existing article publisher. Public catalogue is
// the only input. No network, publication, scheduler, or new content store.
const BASE='https://feelmalawi.com/';
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const validUrl=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const unique=a=>[...new Set(a)];
function jsonDeclaration(html,name){
 const m=new RegExp('\\bconst '+name+'\\s*=\\s*').exec(html);
 if(!m)throw Error('Missing canonical declaration '+name);
 const start=m.index+m[0].length;let stack=[],quote=false,escaped=false,end=-1;
 for(let i=start;i<html.length;i++){
  const c=html[i];
  if(quote){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quote=false;continue;}
  if(c==='"'){quote=true;continue;}
  if(c==='{'||c==='[')stack.push(c);
  else if(c==='}'||c===']'){const a=stack.pop();if(a!==(c==='}'?'{':'['))throw Error('Invalid declaration '+name);if(!stack.length){end=i+1;break;}}
 }
 if(end<0||!/^\s*;/.test(html.slice(end)))throw Error('Unterminated declaration '+name);
 return JSON.parse(html.slice(start,end));
}
// The legacy editorial object is a data literal with mixed quote styles.
// Parse a restricted literal grammar (no evaluation or executing site scripts).
function editorialLiteral(html){
 const m=/\bconst editorial\s*=\s*(\{[\s\S]*?\n\});/.exec(html);
 if(!m)throw Error('Missing canonical editorial literal');
 const source=m[1];
 const tokens=source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,t=>{
  if(t[0]==='"')return t;
  if(t.includes('\\'))throw Error('Unsupported escape in editorial literal');
  return JSON.stringify(t.slice(1,-1));
 });
 return JSON.parse(tokens);
}
function parseDataLiteral(source){
 // Deliberately restricted data grammar: strings and JSON-like object keys.
 // Never eval HTML or run the public app.
 const normalized=source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:[A-Za-z_$][\w$]*|[0-9]+)(?=\s*:)/g,t=>{
  if(t[0]==='"')return t;
  if(t[0]==="'"){if(t.includes('\\'))throw Error('Unsupported literal escape');return JSON.stringify(t.slice(1,-1));}
  return JSON.stringify(t);
 });
 return JSON.parse(normalized);
}
function exactBlock(html,start,end){
 const i=html.indexOf(start);if(i<0||html.indexOf(start,i+start.length)>=0)throw Error('Missing/ambiguous source block '+start);
 const j=html.indexOf(end,i+start.length);if(j<0)throw Error('Unterminated block '+start);
 return html.slice(i+start.length,j);
}
export function catalogueCandidates(html){
 const raw=html.match(/\bconst raw=`([^\x60]*?)`;/s);
 if(!raw||raw[1].includes('${'))throw Error('Invalid raw catalogue');
 const originalEditorial=editorialLiteral(html),research=jsonDeclaration(html,'mgResearch'),selection=jsonDeclaration(html,'mgStaySelection'),added=jsonDeclaration(html,'mgStayNewV7'),promoted=jsonDeclaration(html,'mgStayPromotedV7'),groups=jsonDeclaration(html,'mgStayRegionsV7'),corrections=jsonDeclaration(html,'mgContactCorrectionsV7');
 const extraEditorial=parseDataLiteral(exactBlock(html,'Object.assign(editorial,',');'));
 Object.assign(originalEditorial,extraEditorial);
 const extras=parseDataLiteral('{'+exactBlock(html,'const mgStayExtras={','\n};')+'}');
 const rows=new Map(), byName=new Map(), addedNames=new Set();
 const genericNote='Confirm current operation, room types, rates and transport directly with the operator.';
 const genericPromoted='Confirm current operation, rooms, rates and transfers with the operator.';
 const stayPlanning='Review the original property gallery and confirm rates, cancellation terms, room or unit details, safety and accessibility before travel. Follow travel-health guidance on freshwater exposure.';
 function add(name,cat,region,desc,url,location=null,collection=null){
  const id=slug(name);if(!name||!id||!desc||!validUrl(url)||rows.has(id))throw Error('Invalid/duplicate catalogue row '+id);
  const r={id,name,cat,region,desc,url,location,collection,country:region==='Cross-border'?'Mozambique':'Malawi',affiliate:name==='Conforzi Lake House'||name==='Conforzi Beach House'};
  rows.set(id,r);byName.set(name,r);
 }
 for(const line of raw[1].split('\n').filter(Boolean)){const a=line.split('|');if(a.length!==5)throw Error('Invalid base row');add(...a);}
 // Reconcile the original selection and extra records in their V7 order.
 for(const [name,p] of Object.entries(selection)){
  const r=byName.get(name);if(!r)throw Error('Missing selected stay '+name);
  originalEditorial[name]=[p.description,'Location: '+p.location+'. '+p.note,stayPlanning];
  research[name]={sources:[p.url,...p.sources],sections:[['Why consider this stay',p.description],['Before choosing',p.note]],related:[...rows.values()].filter(x=>x.name!==name&&x.cat==='Stays'&&x.region===r.region).slice(0,3).map(x=>x.name)};
 }
 for(const [name,p] of Object.entries(extras)){
  if(!byName.has(name))throw Error('Missing extra stay '+name);
  originalEditorial[name]=[p.description,'Location: '+p.location+'. '+p.note,'Contact the operator or host through the original listing. Confirm all details before arranging transport. Follow current travel-health guidance.'];
  research[name]={sources:[p.url,...p.sources],sections:[['Accommodation details',p.description],['Planning notes',p.note]],related:p.related};
 }
 // Named assignments and append-only research deltas are parsed from the
 // actual public source, not copied into a competing catalogue.
 for(const m of html.matchAll(/^mgResearch\['([^']+)'\]\.related=(\[[^\n]*\]);$/gm)){
  if(!research[m[1]])throw Error('Missing related source '+m[1]);research[m[1]].related=parseDataLiteral(m[2]);
 }
 const specificEditorial=html.match(/^editorial\['Sunbird Ku Chawe'\]=(\[[^\n]*\]);$/m);
 const specificResearch=html.match(/^mgResearch\['Sunbird Ku Chawe'\]=(\{[^\n]*\});$/m);
 if(!specificEditorial||!specificResearch)throw Error('Missing existing Ku Chawe override');
 originalEditorial['Sunbird Ku Chawe']=parseDataLiteral(specificEditorial[1]);research['Sunbird Ku Chawe']=parseDataLiteral(specificResearch[1]);
 for(const a of added){
  const [name,location,region,collection,desc,url]=a;add(name,'Stays',region,desc,url,location,collection);addedNames.add(name);
  const note=genericNote+(region==='Cross-border'?' Check entry requirements, customs and boat transfers before travel.':'');
  originalEditorial[name]=[desc,'Compare the published accommodation and activities to your itinerary.',note];
  research[name]={sources:[url],sections:[],related:[]};selection[name]={location,collection,description:desc,note,url,sources:[url]};
 }
 for(const [name,location,collection] of promoted){
  const r=byName.get(name);if(!r)throw Error('Missing promoted stay '+name);
  if(!selection[name])selection[name]={...(extras[name]||{}),location,collection,description:extras[name]?.description||r.desc,note:extras[name]?.note||genericPromoted,url:extras[name]?.url||r.url,sources:extras[name]?.sources||[r.url]};
 }
 for(const name of ['Conforzi Lake House','Conforzi Beach House'])selection[name].location='Mdala Chikowa, Mangochi, Malawi';
 let directDeltaCount=0;
 for(const m of html.matchAll(/^mgResearch\['([^']+)'\]\.(sources|sections)\.push\(([^\n]*)\);$/gm)){
  const r=research[m[1]];if(!r)throw Error('Missing research delta target '+m[1]);
  r[m[2]].push(...parseDataLiteral('['+m[3]+']'));directDeltaCount++;
 }
 if(!directDeltaCount)throw Error('Expected research deltas not found');
 const contextRows=parseDataLiteral(exactBlock(html,'for(const [name,title,body,url] of ','){const r=mgResearch[name]'));
 for(const [name,title,body,url] of contextRows){const r=research[name];if(!r||!validUrl(url))throw Error('Invalid context delta '+name);r.sections.push([title,body]);if(!r.sources.includes(url))r.sources.push(url);}
 for(const c of corrections){
  const r=rows.get(c.id);if(!r||!validUrl(c.website)||!validUrl(c.source))throw Error('Unresolved contact correction '+c.id);
  const old=r.url;r.url=c.website;
  const p=selection[r.name];if(p){p.url=c.website;p.sources=unique([c.website,c.source,...(p.sources||[]).filter(u=>u!==old)]);if(c.description)p.description=c.description;if(c.note)p.note=c.note;}
  const q=research[r.name];if(q){q.sources=unique([c.website,c.source,...(q.sources||[]).filter(u=>u!==old)]);if(c.note||c.description)q.sections.unshift(['Current operator information',c.note||c.description]);}
  if(c.description){r.desc=c.description;if(Array.isArray(originalEditorial[r.name]))originalEditorial[r.name][0]=c.description;}
 }
 for(const r of rows.values()){
  const source=research[r.name],p=selection[r.name],t=originalEditorial[r.name];
  if(p){r.location=p.location;r.collection=p.collection;r.desc=p.description;r.url=p.url;}
  const labels=r.cat==='Stays'?['The setting','The experience','Plan your visit']:['The story','What to see & do','Plan your visit'];
  const sections=[];
  const correction=corrections.find(c=>c.id===r.id);
  // Don't reintroduce a superseded operator description/conditions.
  const stale=!!correction?.description||!!correction?.note;
  const operationConfirmed=correction?.operation_status==='OPERATOR_REOPENING_SOURCE_CONFIRMED'&&validUrl(correction.operation_evidence)&&validUrl(correction.source)&&!!correction.email;
  r.operationStatus=correction?.operation_status||null;
  if(operationConfirmed)r.operationEvidence=correction.operation_evidence;
  if(Array.isArray(t))for(const [i,b] of t.entries())if(labels[i]&&typeof b==='string'&&b.trim()&&(!stale||i===0))sections.push([labels[i],b]);
  for(const s of source?.sections||[])if(Array.isArray(s)&&s.length===2&&s.every(v=>typeof v==='string'&&v.trim())&&(!stale||s[0]==='Current operator information'||s[0]==='Operator status evidence'))sections.push(s);
  if(p?.note)sections.push(['Before choosing',p.note]);
  r.sections=sections.filter((v,i,a)=>v[1]!==r.desc&&a.findIndex(x=>x[1]===v[1])===i);
  r.sources=unique([r.url,...(source?.sources||[]),...(p?.sources||[])]).filter(validUrl);
  const group=groups.find(g=>g[1].includes(r.name));
  const relatedNames=unique([...(source?.related||[]),...(group?.[1]||[])]);
  r.path=(r.cat==='Stays'?'/stays/':'/destinations/')+r.id+'/';
  r.related=relatedNames.map(n=>byName.get(n)).filter(x=>x&&x.id!==r.id).slice(0,8).map(x=>({name:x.name,path:(x.cat==='Stays'?'/stays/':'/destinations/')+x.id+'/'}));
  // Generic booking cautions must not be mistaken for real editorial depth.
  const specific=r.sections.filter(([h,b])=>h==='Current operator information'||contextRows.some(([name,title,body])=>name===r.name&&title===h&&body===b)||(!addedNames.has(r.name)&&b!==genericPromoted&&b!==genericNote&&b!==stayPlanning&&!b.startsWith('Confirm current operation,')&&!b.startsWith('Compare the published accommodation')));
  r.reviewStatus=specific.length?'DETAIL_RECOVERED_REVIEW_REQUIRED':'THIN_SOURCE_REVIEW_REQUIRED';
  if(stale&&!operationConfirmed)r.reviewStatus='OPERATOR_STATUS_REVIEW_REQUIRED';
  r.reviewReasons=['No release or rights approval inferred',...(!specific.length?['Source lacks destination/property-specific detail beyond its description']:[]),...(stale&&!operationConfirmed?['Operator status or information correction requires review']:[]),...(operationConfirmed?['Operator reopening and contact source confirmed; availability not verified']:[])];
  if(!r.sources.length||!r.desc||!r.path)throw Error('Missing required data '+r.id);
 }
 return [...rows.values()].sort((a,b)=>a.path.localeCompare(b.path));
}
// V7 source-linked visual projection. No new media is acquired here.
// Rights labels are inventory evidence, never release authorization.
function localAsset(s){return typeof s==='string'&&/^assets\/[A-Za-z0-9._/-]+$/.test(s)&&!s.split('/').includes('..');}
function mediaCandidate(raw,kind,alt){
 if(!raw)return null;const p=raw.url||raw.path;
 if(!localAsset(p))return null;
 const license=typeof raw.license==='string'?raw.license:null;
 const source=raw.source||raw.sourceUrl||p;
 return {path:p,alt:raw.title||alt,credit:raw.author||raw.credit||(kind==='owner'?'Conforzi · property archive':'Editor-supplied image'),source,license,licenseUrl:raw.licenseUrl||null,kind,rightsReview:'REQUIRED'};
}
export function catalogueMediaCandidates(html,rows){
 const photos=jsonDeclaration(html,'photos'),extra=jsonDeclaration(html,'mgPhotoIntegrityExtraV7'),coverage=jsonDeclaration(html,'mgCoverageExactV7'),owner=jsonDeclaration(html,'mgOwnerCoverV7'),mobileOwner=jsonDeclaration(html,'mgOwnerMobileV7'),ownerPhotos=jsonDeclaration(html,'mgOwnerPhotoV7'),heroes=jsonDeclaration(html,'mgDestinationHeroV7'),mobile=jsonDeclaration(html,'mgMobileDestinationImagesV7');
 const keys=parseDataLiteral('{'+exactBlock(html,'const mgPhotoIntegrityKeysV7={','\n};')+'}');
 const result=new Map();
 for(const r of rows){
  let raw=null,kind='source',mobilePath=null;
  if(r.reviewStatus==='OPERATOR_STATUS_REVIEW_REQUIRED'){result.set(r.id,{status:'OPERATOR_REVIEW_HOLD',image:null});continue;}
  if(r.affiliate){const k=r.id==='conforzi-lake-house'?'lake':'beach';raw={...owner[k],title:r.name+' — '+owner[k].caption,credit:'Conforzi · property archive'};kind='owner';mobilePath=mobileOwner[k]?.url;}
  else if(r.id==='mangochi-boadzulu-island'){const q=ownerPhotos.beach.find(p=>p.name==='beach-house-lakefront');if(q)raw={...q,title:'Mangochi lakeshore · Conforzi Beach House',credit:'Conforzi · property archive'};kind='owner';}
  else if(r.id==='mount-mulanje'){const m=/function mgMulanjeHeroV7\([^)]*\)\{const src='([^']+)',title='([^']+)'/.exec(html);if(!m)throw Error('Missing Mulanje hero source');raw={url:m[1],title:m[2],credit:'Owner-supplied image'};kind='editor-supplied';}
  else if(r.id==='likoma-island'){raw=heroes.likoma;kind='editor-supplied';}
  else if(r.id==='satemwa-thyolo-tea-estates'&&!extra[r.id]&&!coverage[r.id]&&!photos[keys[r.id]]){raw=heroes.tea;kind='editor-supplied';}
  else raw=extra[r.id]||((r.id==='chizumulu-island'||r.id==='chongoni-rock-art-area')?null:coverage[r.id]||photos[keys[r.id]]);
  const image=mediaCandidate(raw,kind,r.name);
  if(image){const variant=mobilePath||mobile[image.path];if(localAsset(variant))image.mobilePath=variant;result.set(r.id,{status:'SOURCE_MATCHED_LOCAL_ASSET_REVIEW_REQUIRED',image});}
  else result.set(r.id,{status:'EXACT_LOCAL_ASSET_MISSING_OR_EXTERNAL',image:null});
 }
 return result;
}
const BASE_GRAPH_ID=BASE+'#website',PUBLISHER_ID=BASE+'#organization',AUTHOR_ID=BASE+'#thandiwe-kaira';
const publisher={'@type':'Organization','@id':PUBLISHER_ID,name:'Feel Malawi',url:BASE};
const author={'@type':'Person','@id':AUTHOR_ID,name:'Thandiwe Kaira',description:'Fictional, AI-assisted editorial author; content co-owned with Feel Malawi.'};
const website={'@type':'WebSite','@id':BASE_GRAPH_ID,name:'Feel Malawi',url:BASE,inLanguage:'en',publisher:{'@id':PUBLISHER_ID}};
const entityFor=r=>({'@type':r.cat==='Stays'?'LodgingBusiness':'Place','@id':new URL(r.path,BASE).href+'#entity',name:r.name,description:r.desc,url:new URL(r.path,BASE).href,address:{'@type':'PostalAddress',addressCountry:r.country,...(r.location?{addressLocality:r.location}:{})}});
const directoryFor=r=>r.cat==='Stays'?{path:'/stays/',name:'Where to stay'}:{path:'/destinations/',name:'Destinations'};
const breadcrumbs=(entries)=>({'@type':'BreadcrumbList',itemListElement:entries.map((x,i)=>({'@type':'ListItem',position:i+1,name:x.name,item:new URL(x.path,BASE).href}))});
const jsonld=x=>JSON.stringify(x).replace(/</g,'\\u003c');
const nav=()=>'<header class="fm-preview-header"><a class="brand" href="/">Feel Malawi</a><nav aria-label="Main navigation"><a href="/destinations/">Destinations</a><a href="/stays/">Where to stay</a><a href="/travel-guide/">Travel planning</a><a href="https://feelmalawi.com/journal/">Journal</a></nav></header>';
const footer=()=>'<footer class="fm-preview-footer"><a href="https://feelmalawi.com/editorial-policy/">Editorial standards</a> · Confirm current travel and accommodation details directly. Offline review only; not approved for publication.</footer>';
function head(title,desc,canonical,schema,styleHref){
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(title)+'</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+esc(canonical)+'"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+esc(canonical)+'"><meta property="og:type" content="website"><meta property="og:site_name" content="Feel Malawi"><script type="application/ld+json">'+jsonld(schema)+'</script>'+(styleHref?'<link rel="stylesheet" href="'+esc(styleHref)+'">':'<style>body{margin:0;background:#f8f5ed;color:#202f29;font:17px/1.75 system-ui,sans-serif}main,header,footer{max-width:1000px;margin:auto;padding:28px 24px}h1,h2{font-family:Georgia,serif;font-weight:400;line-height:1.15}h1{font-size:clamp(38px,6vw,66px)}a{color:#183b32;overflow-wrap:anywhere}</style>')+'</head>';
}
function imageMarkup(m){
 if(!m)return '';
 const src='/'+m.path,source=localAsset(m.source)?'/'+m.source:validUrl(m.source)?m.source:src;
 const lic=validUrl(m.licenseUrl)?m.licenseUrl:null;
 const credit='<a href="'+esc(source)+'">'+esc(m.credit)+'</a>'+(lic?' · <a href="'+esc(lic)+'">'+esc(m.license)+'</a>':m.license?' · '+esc(m.license):'')+' · rights review pending';
 return '<div class="mg7-article-photo"><figure class="photo fm-preview-figure"><picture>'+(m.mobilePath?'<source media="(max-width: 600px)" srcset="/'+esc(m.mobilePath)+'">':'')+'<img src="'+esc(src)+'" alt="'+esc(m.alt)+'" fetchpriority="high" decoding="async"></picture><figcaption class="fm-preview-credit">'+credit+'</figcaption></figure></div>';
}
export function previewPage(r,options={}){
 const canonical=new URL(r.path,BASE).href,title=r.name+' | Feel Malawi',dir=directoryFor(r);
 const schema={'@context':'https://schema.org','@type':'WebPage','@id':canonical+'#webpage',name:title,description:r.desc,url:canonical,inLanguage:'en',about:entityFor(r),isPartOf:website,author,publisher,breadcrumb:breadcrumbs([{path:'/',name:'Home'},dir,{path:r.path,name:r.name}]),citation:r.sources};
 const related=r.related.map(x=>'<li><a href="'+esc(x.path)+'">'+esc(x.name)+'</a></li>').join('');
 const sources=r.sources.map(u=>'<li><a href="'+esc(u)+'" rel="noopener noreferrer">'+esc(u)+'</a></li>').join('');
 const chapters=r.sections.map(([h],i)=>'<a href="#part-'+i+'">'+esc(h)+'</a>').join('');
 const content=r.sections.map(([h,b],i)=>'<section id="part-'+i+'"><span class="mg7-overline">CHAPTER '+String(i+1).padStart(2,'0')+'</span><h2>'+esc(h)+'</h2><p>'+esc(b)+'</p></section>').join('');
 return head(title,r.desc,canonical,schema,options.styleHref)+'<body>'+nav()+'<main class="mg7-article">'+imageMarkup(options.image)+'<header class="mg7-article-intro"><a class="back" href="'+dir.path+'">← '+esc(dir.name)+'</a><span class="mg7-overline">'+esc(r.cat+' · '+(r.location||r.region)+' · '+r.country)+'</span><h1>'+esc(r.name)+'</h1><p>'+esc(r.desc)+'</p><p class="editor-byline">By Thandiwe Kaira · Co-owned with Feel Malawi · Fictional, AI-assisted author</p>'+(r.affiliate?'<p>Publisher-affiliated property.</p>':'')+'</header><nav class="mg7-article-nav fm-preview-nav" aria-label="In this guide">'+chapters+'</nav><div class="mg7-article-text">'+content+'<section><h2>Sources</h2><ul class="fm-preview-sources">'+sources+'</ul></section>'+(related?'<section><h2>Continue exploring</h2><ul class="fm-preview-sources">'+related+'</ul></section>':'')+'<a class="btn solid" href="'+BASE+'#/place/'+esc(r.id)+'">Open the existing interactive guide</a></div></main>'+footer()+'</body></html>\n';
}
function directoryPage(rows,kind,styleHref){
 const isStay=kind==='stays',group=rows.filter(r=>(r.cat==='Stays')===isStay),route='/'+kind+'/',label=isStay?'Where to stay':'Destinations',title=label+' | Feel Malawi',canonical=new URL(route,BASE).href,desc=isStay?'Explore the accommodation catalogue by region and property.':'Explore the destination catalogue by region and landscape.';
 const schema={'@context':'https://schema.org','@type':'CollectionPage','@id':canonical+'#webpage',name:title,description:desc,url:canonical,isPartOf:website,breadcrumb:breadcrumbs([{path:'/',name:'Home'},{path:route,name:label}]),mainEntity:{'@type':'ItemList',numberOfItems:group.length,itemListElement:group.map((r,i)=>({'@type':'ListItem',position:i+1,item:{'@id':entityFor(r)['@id'],name:r.name,url:new URL(r.path,BASE).href}}))}};
 const regions=[...new Set(group.map(r=>r.region))];
 return head(title,desc,canonical,schema,styleHref)+'<body>'+nav()+'<main class="wrap"><span class="eyebrow">Feel Malawi catalogue</span><h1>'+esc(label)+'</h1><p>'+esc(desc)+'</p>'+regions.map(region=>'<section class="fm-preview-directory"><h2>'+esc(region)+'</h2><div class="fm-preview-grid">'+group.filter(r=>r.region===region).map(r=>'<article><span class="eyebrow">'+esc(r.cat+' · '+r.country)+'</span><h3><a href="'+esc(r.path)+'">'+esc(r.name)+'</a></h3><p>'+esc(r.desc)+'</p><a class="link" href="'+esc(r.path)+'">Explore the guide →</a></article>').join('')+'</div></section>').join('')+'</main>'+footer()+'</body></html>\n';
}
function pillarPages(html,rows,styleHref){
 // Reuse the live travel-guide and itinerary data; no second content store.
 const guideData=parseDataLiteral('{'+exactBlock(html,'const guides={','\n};')+'}');
 Object.assign(guideData,parseDataLiteral(exactBlock(html,'Object.assign(guides,',');')));
 const featureData=parseDataLiteral('['+exactBlock(html,'const features=[','\n];')+']');
 const planData=parseDataLiteral('{'+exactBlock(html,'const plans={','};')+'}');
 const journeys=jsonDeclaration(html,'mgJourneys'),journeySources=parseDataLiteral('['+exactBlock(html,'const mgSources=[','];')+']');
 const byName=new Map(rows.map(r=>[r.name,r]));
 const linkPlace=n=>{const r=byName.get(n);return r?'<a class="link" href="'+esc(r.path)+'">'+esc(n)+'</a>':esc(n);};
 const sectionsFor=keys=>keys.flatMap(k=>{const g=guideData[k];if(!g||!Array.isArray(g.sections))throw Error('Missing source guide '+k);return g.sections;});
 const sourcesFor=keys=>unique(keys.flatMap(k=>guideData[k]?.sources||[])).filter(validUrl);
 const paragraphSections=sections=>sections.map(([h,b])=>'<section><h2>'+esc(h)+'</h2><p>'+esc(b)+'</p></section>').join('');
 const relatedLinks=names=>'<section><h2>Explore the destinations</h2><ul class="fm-preview-sources">'+unique(names).filter(n=>byName.has(n)).map(n=>'<li>'+linkPlace(n)+'</li>').join('')+'</ul></section>';
 const sourceLinks=sources=>'<section><h2>Sources</h2><ul class="fm-preview-sources">'+unique(sources).filter(validUrl).map(u=>'<li><a href="'+esc(u)+'">'+esc(u)+'</a></li>').join('')+'</ul></section>';
 const make=(route,name,desc,body,sources,extraLinks='')=>{
  const canonical=new URL(route,BASE).href,title=name+' | Feel Malawi';
  const schema={'@context':'https://schema.org','@type':'WebPage','@id':canonical+'#webpage',name:title,description:desc,url:canonical,inLanguage:'en',publisher,author,isPartOf:website,breadcrumb:breadcrumbs([{path:'/',name:'Home'},{path:route,name}]),citation:unique(sources).filter(validUrl)};
  return {path:route,title,name,sources:unique(sources).filter(validUrl),html:head(title,desc,canonical,schema,styleHref)+'<body>'+nav()+'<main class="mg7-article"><header class="mg7-article-intro"><span class="mg7-overline">Travel guide</span><h1>'+esc(name)+'</h1><p>'+esc(desc)+'</p><p class="editor-byline">By Thandiwe Kaira · Co-owned with Feel Malawi · Fictional, AI-assisted author</p></header><div class="mg7-article-text">'+extraLinks+body+sourceLinks(sources)+'</div></main>'+footer()+'</body></html>\n'};
 };
 const planning=['when-to-go','getting-around','operators'],practical=['essentials','visas','health','etiquette'];
 const lake=featureData.find(f=>f.id==='lake');if(!lake||!Array.isArray(lake.sections))throw Error('Missing lake feature');
 const itinerary=[];
 for(const n of [7,10,14,21]){
  const steps=journeys[n]||planData[n];if(!Array.isArray(steps)||!steps.length)throw Error('Missing route '+n);
  itinerary.push('<section><h2>'+n+' days in Malawi</h2><ol class="fm-preview-sources">'+steps.map((step,i)=>journeys[n]?'<li><strong>Day '+(i+1)+' · '+linkPlace(step[0])+'</strong><p>'+esc(step[1])+'</p><p>Overnight: '+esc(step[2])+'</p></li>':'<li><strong>Day '+esc(step[0])+' · '+linkPlace(step[1])+'</strong><p>'+esc(step[2])+'</p></li>').join('')+'</ol></section>');
 }
 const warning='<p class="notice">These are suggested routes, not booked packages. Confirm road access, fuel, park gates, weather and all ferry or flight schedules. Conforzi properties are publisher-affiliated options, not paid rankings. Retain transfer buffers and follow current travel-health advice.</p>';
 const pLinks='<section><h2>Plan the details</h2><ul class="fm-preview-sources"><li><a href="/travel-guide/itineraries/">Suggested itineraries</a></li><li><a href="/travel-guide/practical-information/">Practical information</a></li><li><a href="/destinations/lake-malawi/">Lake Malawi</a></li><li><a href="/stays/">Where to stay</a></li></ul></section>';
 return [
  make('/travel-guide/','Malawi travel guide',guideData['when-to-go'].intro,paragraphSections(sectionsFor(planning)),sourcesFor(planning),pLinks),
  make('/travel-guide/itineraries/','Malawi itineraries','Suggested seven, ten, fourteen and twenty-one day journeys through Malawi.',warning+itinerary.join(''),journeySources,pLinks),
  make('/travel-guide/practical-information/','Malawi practical information','Plan transport, entry requirements, travel health and local etiquette using current authoritative advice.', '<p class="notice">Review all medical, entry and safety guidance with current official sources and qualified professionals before departure. This offline projection reproduces existing guidance for review; it is not a new verification of travel requirements.</p>'+paragraphSections(sectionsFor(practical)),sourcesFor(practical),pLinks),
  make('/destinations/lake-malawi/','Lake Malawi',lake.intro,paragraphSections(lake.sections)+relatedLinks(lake.related||['Cape Maclear','Likoma Island','Nkhata Bay','Mangochi & Boadzulu Island']),lake.sources||[],pLinks)
 ];
}
function queryMapping(root,routeSet,oldUrls){
 const file=path.join(root,'operations','2026-12-08-discovery-audit.json');
 const source=JSON.parse(fs.readFileSync(file,'utf8')),clusters=source?.detail?.query_seed?.clusters;
 if(!Array.isArray(clusters)||!clusters.length)throw Error('Missing canonical GEO seed');
 const oldPaths=new Set(oldUrls.map(u=>new URL(u).pathname));
 const maps=clusters.map(c=>{
  const target=c.target_path==='/destinations/mangochi/'?'/destinations/mangochi-boadzulu-island/':c.target_path;
  return {cluster:c.cluster,questions:c.questions,original_target:c.target_path,target_path:target,status:routeSet.has(target)?'OFFLINE_CANDIDATE':oldPaths.has(target)?'EXISTING_PUBLIC_NOINDEX':'CONTENT_GAP'};
 });
 const questions=maps.flatMap(m=>m.questions);if(new Set(questions).size!==questions.length)throw Error('Duplicate GEO questions');
 return {source_event:source.event_id,status:'QUERY_MAPPING_ONLY_NOT_SEARCH_VOLUME_OR_AI_CITATION_MEASUREMENT',questions:questions.length,clusters:maps.length,mapped_questions:maps.filter(m=>m.status!=='CONTENT_GAP').reduce((n,m)=>n+m.questions.length,0),unmapped_clusters:maps.filter(m=>m.status==='CONTENT_GAP').map(m=>m.cluster),mappings:maps};
}
function sourceStyles(html){
 const tags=[...html.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gi)].map(m=>m[1]);if(!tags.length)throw Error('Missing V7 styles');
 const css=tags.join('\n').replace(/url\(\s*(['"]?)(assets\/[^)'"]+)\1\s*\)/g,(_,q,p)=>'url("/'+p+'")');
 if(/@import\b/i.test(css)||/url\(\s*['"]?https?:/i.test(css))throw Error('External CSS resources require review');
 return css+'\n/* Static preview adapters: inherited V7 colours, article classes and typography. */\n.fm-preview-header{padding:18px 5vw;display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;border-bottom:1px solid var(--line);background:var(--cream)}.fm-preview-header nav{display:flex;gap:18px;flex-wrap:wrap;font-size:14px}.fm-preview-footer{padding:28px 5vw;border-top:1px solid var(--line);font-size:13px}.fm-preview-nav{position:static!important;flex-wrap:wrap;gap:12px!important}.fm-preview-nav a{padding:8px 10px;font-size:13px}.fm-preview-figure{height:auto!important;max-height:none!important;aspect-ratio:auto!important;overflow:visible!important}.fm-preview-figure img{position:static!important;display:block;width:100%;height:auto!important;max-height:68vh;object-fit:cover}.fm-preview-figure picture{position:static!important;display:block}.fm-preview-credit{font-size:11px;text-align:right;padding:5px 16px;background:var(--paper);color:var(--ink)}.fm-preview-sources{overflow-wrap:anywhere}.fm-preview-sources a{text-decoration:underline}.fm-preview-directory{margin-top:42px}.fm-preview-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:20px;margin-top:24px}.fm-preview-grid article{padding:24px;background:var(--paper);border:1px solid var(--line)}.fm-preview-grid article p{margin:16px 0}.mg7-article-photo:has(.fm-preview-figure){max-height:none;overflow:visible}.fm-preview-header .brand{font-family:var(--serif);font-size:30px}\n';
}
function safeLocalCopy(root,out,relative){
 if(!localAsset(relative))return false;
 const source=path.join(root,relative);if(!fs.existsSync(source))return false;
 const actual=fs.realpathSync(source);if(!actual.startsWith(root+path.sep)||!fs.statSync(actual).isFile())throw Error('Unsafe source asset '+relative);
 const dest=path.join(out,relative);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(actual,dest);return true;
}
export function buildCataloguePreview(sourceFile,outputDir,repoRoot){
 const root=fs.realpathSync(repoRoot),src=fs.realpathSync(sourceFile),out=path.resolve(outputDir);
 if(out===root||out.startsWith(root+path.sep)||root.startsWith(out+path.sep)||fs.existsSync(out))throw Error('Preview output must be a NEW directory outside repository');
 const parent=fs.realpathSync(path.dirname(out));if(parent===root||parent.startsWith(root+path.sep))throw Error('Unsafe preview output parent');
 const html=fs.readFileSync(src,'utf8'),rows=catalogueCandidates(html),media=catalogueMediaCandidates(html,rows),style=sourceStyles(html),styleHref='/assets/discovery-preview-v7.css';
 if(new Set(rows.map(r=>r.path)).size!==rows.length)throw Error('Duplicate candidate path');
 const oldSitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8'),oldUrls=[...oldSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 if(!oldUrls.length||oldUrls.some(u=>!u.startsWith(BASE)))throw Error('Invalid canonical sitemap input');
 const pillars=pillarPages(html,rows,styleHref);
 const routes=['/destinations/','/stays/',...rows.map(r=>r.path),...pillars.map(r=>r.path)];
 const mapped=queryMapping(root,new Set(routes),oldUrls);
 const candidateUrls=unique([...oldUrls,...routes.map(p=>new URL(p,BASE).href)]);
 fs.mkdirSync(out);fs.mkdirSync(path.join(out,'assets'));
 const localCss=style.replace(/url\("\/(assets\/[^"\)]+)"\)/g,(m,p)=>safeLocalCopy(root,out,p)?m:'none');
 fs.writeFileSync(path.join(out,styleHref.slice(1)),localCss);
 const mediaStatus={};let copied=0;
 for(const r of rows){
  const m=media.get(r.id);let image=m.image?{...m.image}:null;
  if(image){if(safeLocalCopy(root,out,image.path)){copied++;if(image.mobilePath&&!safeLocalCopy(root,out,image.mobilePath))delete image.mobilePath;}else{m.status='LOCAL_ASSET_NOT_IN_CHECKOUT';image=null;}}
  mediaStatus[r.id]={status:m.status,candidate:m.image,rendered:!!image};
  const dest=path.join(out,r.path.slice(1),'index.html');fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,previewPage(r,{styleHref,image}));
 }
 for(const kind of ['destinations','stays']){fs.mkdirSync(path.join(out,kind),{recursive:true});fs.writeFileSync(path.join(out,kind,'index.html'),directoryPage(rows,kind,styleHref));}
 for(const p of pillars){const dest=path.join(out,p.path.slice(1),'index.html');fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,p.html);}
 fs.writeFileSync(path.join(out,'geo-query-map.preview.json'),JSON.stringify(mapped,null,2)+'\n');
 const previewRoot=head('Feel Malawi catalogue preview','Offline review of source-derived catalogue pages.',BASE,{'@context':'https://schema.org','@type':'WebPage',name:'Offline catalogue preview',url:BASE},styleHref)+'<body>'+nav()+'<main class="wrap"><span class="eyebrow">Offline review only</span><h1>Feel Malawi</h1><p>Review the source-derived catalogue before the release gate.</p><div class="fm-preview-grid"><article><h2><a href="/destinations/">Destinations</a></h2></article><article><h2><a href="/stays/">Where to stay</a></h2></article><article><h2><a href="/travel-guide/">Travel guide</a></h2></article><article><h2><a href="/destinations/lake-malawi/">Lake Malawi</a></h2></article></div></main>'+footer()+'</body></html>\n';
 fs.writeFileSync(path.join(out,'index.html'),previewRoot);
 // Candidate only: never replace the production sitemap, never submit noindex URLs.
 fs.writeFileSync(path.join(out,'sitemap.candidate.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+candidateUrls.map(u=>'  <url><loc>'+esc(u)+'</loc></url>').join('\n')+'\n</urlset>\n');
 fs.writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
 fs.writeFileSync(path.join(out,'knowledge-graph.preview.json'),JSON.stringify({'@context':'https://schema.org','@graph':[publisher,website,author,...rows.map(entityFor)]},null,2)+'\n');
 const summary={status:'OFFLINE_PREVIEW_NOT_APPROVED_FOR_PUBLICATION',source_sha256:createHash('sha256').update(html).digest('hex'),count:rows.length,destinations:rows.filter(r=>r.cat!=='Stays').length,stays:rows.filter(r=>r.cat==='Stays').length,malawi:rows.filter(r=>r.country==='Malawi').length,cross_border:rows.filter(r=>r.country!=='Malawi').length,without_research_sections:rows.filter(r=>!r.sections.length).length,review_status_counts:Object.fromEntries([...new Set(rows.map(r=>r.reviewStatus))].map(k=>[k,rows.filter(r=>r.reviewStatus===k).length])),directory_pages:2,pillar_pages:pillars.length,pillar_paths:pillars.map(p=>p.path),geo_questions:mapped.questions,geo_questions_mapped:mapped.mapped_questions,candidate_sitemap_urls:candidateUrls.length,existing_sitemap_urls:oldUrls.length,knowledge_graph_entities:rows.length,source_matched_local_image_candidates:[...media.values()].filter(m=>m.image).length,rendered_hero_images:copied,media_rights_verified:0,paths:rows.map(r=>({path:r.path,id:r.id,category:r.cat,country:r.country,sources:r.sources.length,sections:r.sections.length,reviewStatus:r.reviewStatus,reviewReasons:r.reviewReasons,media:mediaStatus[r.id]}))};
 fs.writeFileSync(path.join(out,'preview-manifest.json'),JSON.stringify(summary,null,2)+'\n');
 return summary;
}
