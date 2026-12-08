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
 const normalized=source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_$][\w$]*(?=\s*:)/g,t=>{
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
  if(stale)r.reviewStatus='OPERATOR_STATUS_REVIEW_REQUIRED';
  r.reviewReasons=['No release or rights approval inferred',...(!specific.length?['Source lacks destination/property-specific detail beyond its description']:[]),...(stale?['Operator status or information correction requires review']:[])];
  if(!r.sources.length||!r.desc||!r.path)throw Error('Missing required data '+r.id);
 }
 return [...rows.values()].sort((a,b)=>a.path.localeCompare(b.path));
}
export function previewPage(r){
 const canonical=new URL(r.path,BASE).href, title=r.name+' | Feel Malawi';
 const schema={'@context':'https://schema.org','@type':'WebPage',name:title,description:r.desc,url:canonical,inLanguage:'en',about:{'@type':r.cat==='Stays'?'LodgingBusiness':'Place',name:r.name,address:{'@type':'PostalAddress',addressCountry:r.country}},isPartOf:{'@type':'WebSite',name:'Feel Malawi',url:BASE},citation:r.sources};
 const related=r.related.map(x=>'<li><a href="'+esc(x.path)+'">'+esc(x.name)+'</a></li>').join('');
 const sources=r.sources.map(u=>'<li><a href="'+esc(u)+'" rel="noopener noreferrer">'+esc(u)+'</a></li>').join('');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(title)+'</title><meta name="description" content="'+esc(r.desc)+'"><link rel="canonical" href="'+esc(canonical)+'"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(r.desc)+'"><meta property="og:url" content="'+esc(canonical)+'"><meta property="og:type" content="website"><meta property="og:site_name" content="Feel Malawi"><script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script><style>body{margin:0;background:#f8f5ed;color:#202f29;font:17px/1.75 system-ui,sans-serif}main,header,footer{max-width:820px;margin:auto;padding:28px 24px}h1,h2{font-family:Georgia,serif;font-weight:400;line-height:1.15}h1{font-size:clamp(38px,6vw,66px)}a{color:#183b32;overflow-wrap:anywhere}header,footer{border-block-end:1px solid #dcd8cd}</style></head><body><header><a href="/">Feel Malawi</a> · Offline catalogue preview — not a released page</header><main><p>'+esc(r.cat)+' · '+esc(r.location||r.region)+' · '+esc(r.country)+'</p><h1>'+esc(r.name)+'</h1><p>'+esc(r.desc)+'</p>'+(r.affiliate?'<p>Publisher-affiliated property.</p>':'')+r.sections.map(([h,b])=>'<section><h2>'+esc(h)+'</h2><p>'+esc(b)+'</p></section>').join('')+'<h2>Sources</h2><ul>'+sources+'</ul>'+(related?'<h2>Related places</h2><ul>'+related+'</ul>':'')+'<p><a href="/#/place/'+esc(r.id)+'">Open the existing interactive guide</a></p></main><footer><a href="/editorial-policy/">Editorial standards</a> · Confirm current travel and accommodation details directly. Preview requires content, rights and release review.</footer></body></html>\n';
}
export function buildCataloguePreview(sourceFile,outputDir,repoRoot){
 const root=fs.realpathSync(repoRoot),src=fs.realpathSync(sourceFile);
 const out=path.resolve(outputDir);
 if(out===root||out.startsWith(root+path.sep)||root.startsWith(out+path.sep)||fs.existsSync(out))throw Error('Preview output must be a NEW directory outside repository');
 // Require real parent outside repository, prevent symlink escape.
 const parent=fs.realpathSync(path.dirname(out));if(parent===root||parent.startsWith(root+path.sep))throw Error('Unsafe preview output parent');
 const html=fs.readFileSync(src,'utf8'),rows=catalogueCandidates(html);
 if(new Set(rows.map(r=>r.path)).size!==rows.length)throw Error('Duplicate candidate path');
 const pages=rows.map(r=>({r,html:previewPage(r)}));
 const summary={status:'OFFLINE_PREVIEW_NOT_APPROVED_FOR_PUBLICATION',source_sha256:createHash('sha256').update(html).digest('hex'),count:rows.length,destinations:rows.filter(r=>r.cat!=='Stays').length,stays:rows.filter(r=>r.cat==='Stays').length,malawi:rows.filter(r=>r.country==='Malawi').length,cross_border:rows.filter(r=>r.country!=='Malawi').length,without_research_sections:rows.filter(r=>!r.sections.length).length,review_status_counts:Object.fromEntries([...new Set(rows.map(r=>r.reviewStatus))].map(k=>[k,rows.filter(r=>r.reviewStatus===k).length])),paths:rows.map(r=>({path:r.path,id:r.id,category:r.cat,country:r.country,sources:r.sources.length,sections:r.sections.length,reviewStatus:r.reviewStatus,reviewReasons:r.reviewReasons}))};
 fs.mkdirSync(out);for(const p of pages){const dest=path.join(out,p.r.path.slice(1),'index.html');fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,p.html);}
 fs.writeFileSync(path.join(out,'preview-manifest.json'),JSON.stringify(summary,null,2)+'\n');
 return summary;
}
