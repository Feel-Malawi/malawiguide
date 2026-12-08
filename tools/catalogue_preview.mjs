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
export function catalogueCandidates(html){
 const raw=html.match(/\bconst raw=`([^\x60]*?)`;/s);
 if(!raw||raw[1].includes('${'))throw Error('Invalid raw catalogue');
 const originalEditorial=editorialLiteral(html),research=jsonDeclaration(html,'mgResearch'),selection=jsonDeclaration(html,'mgStaySelection'),added=jsonDeclaration(html,'mgStayNewV7'),corrections=jsonDeclaration(html,'mgContactCorrectionsV7');
 const rows=new Map();
 function add(name,cat,region,desc,url,location=null,collection=null){
  const id=slug(name);if(!name||!id||!desc||!validUrl(url)||rows.has(id))throw Error('Invalid/duplicate catalogue row '+id);
  rows.set(id,{id,name,cat,region,desc,url,location,collection,country:region==='Cross-border'?'Mozambique':'Malawi',affiliate:name==='Conforzi Lake House'||name==='Conforzi Beach House'});
 }
 for(const line of raw[1].split('\n').filter(Boolean)){const a=line.split('|');if(a.length!==5)throw Error('Invalid base row');add(...a);}
 for(const a of added){const [name,location,region,collection,desc,url]=a;add(name,'Stays',region,desc,url,location,collection);}
 for(const r of rows.values()){
  const source=research[r.name],p=selection[r.name];
  if(p){r.location=p.location;r.collection=p.collection;r.desc=p.description;r.url=p.url;}
  r.sections=(source?.sections||[]).filter(s=>Array.isArray(s)&&s.length===2&&s.every(v=>typeof v==='string'&&v.trim()));
  if(p?.note)r.sections.push(['Before choosing',p.note]);
  else if(Array.isArray(originalEditorial[r.name])){const labels=r.cat==='Stays'?['The setting','The experience','Plan your visit']:['The story','What to see & do','Plan your visit'];for(const [i,t] of originalEditorial[r.name].entries())if(typeof t==='string'&&t.trim()&&labels[i])r.sections.push([labels[i],t]);}
  r.sources=unique([r.url,...(source?.sources||[]),...(p?.sources||[])]).filter(validUrl);
  r.relatedNames=source?.related||[];
 }
 for(const c of corrections){
  const r=rows.get(c.id);if(!r||!validUrl(c.website)||!validUrl(c.source))throw Error('Unresolved contact correction '+c.id);
  const old=r.url;r.url=c.website;r.sources=unique([c.website,c.source,...r.sources.filter(u=>u!==old)]);
  if(c.description){r.desc=c.description;r.sections=r.sections.filter(([h])=>h!=='The setting'&&h!=='The story');}
  if(c.note)r.sections.unshift(['Current operator information',c.note]);
 }
 for(const r of rows.values()){
  r.path=(r.cat==='Stays'?'/stays/':'/destinations/')+r.id+'/';
  r.related=r.relatedNames.map(n=>rows.get(slug(n))).filter(x=>x&&x.id!==r.id).map(x=>({name:x.name,path:(x.cat==='Stays'?'/stays/':'/destinations/')+x.id+'/'}));
  delete r.relatedNames;
  r.sections=r.sections.filter((v,i,a)=>a.findIndex(x=>x[0]===v[0]&&x[1]===v[1])===i);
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
 const summary={status:'OFFLINE_PREVIEW_NOT_APPROVED_FOR_PUBLICATION',source_sha256:createHash('sha256').update(html).digest('hex'),count:rows.length,destinations:rows.filter(r=>r.cat!=='Stays').length,stays:rows.filter(r=>r.cat==='Stays').length,malawi:rows.filter(r=>r.country==='Malawi').length,cross_border:rows.filter(r=>r.country!=='Malawi').length,without_research_sections:rows.filter(r=>!r.sections.length).length,paths:rows.map(r=>({path:r.path,id:r.id,category:r.cat,country:r.country,sources:r.sources.length,sections:r.sections.length}))};
 fs.mkdirSync(out);for(const p of pages){const dest=path.join(out,p.r.path.slice(1),'index.html');fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,p.html);}
 fs.writeFileSync(path.join(out,'preview-manifest.json'),JSON.stringify(summary,null,2)+'\n');
 return summary;
}
