import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const [source,output]=process.argv.slice(2);
if(!source||!output||path.resolve(source)===path.resolve(output))throw Error('Usage: node apply-golden-master.mjs source-root candidate-root');
const shas=JSON.parse(fs.readFileSync(path.join(here,'baseline-shas.json'),'utf8'));
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const rows=[];
for(const [file,sha] of Object.entries(shas)){
 const buf=fs.readFileSync(path.join(source,file));if(blob(buf)!==sha)throw Error('Baseline changed, no files written: '+file);
}
for(const [file,sha] of Object.entries(shas)){
 const buf=fs.readFileSync(path.join(source,file));let out=buf;
 if(file.endsWith('subpage-ui.css'))out=Buffer.concat([buf,fs.readFileSync(path.join(here,'golden-master.css'))]);
 else if(file.endsWith('subpage-ui.js'))out=Buffer.concat([buf,fs.readFileSync(path.join(here,'golden-master.js'))]);
 else if(file!=='index.html'){
  let s=buf.toString('utf8');
  if(!/<body\b[^>]*\bdata-fm-static=/i.test(s)||!/noindex\s*,\s*nofollow/i.test(s))throw Error('Missing static eligibility/noindex: '+file);
  if(s.includes('data-fm-gm-static')||s.includes('20261227-gm'))throw Error('Already patched: '+file);
  const css=s.match(/<link\b[^>]*href=["']([^"']*assets\/brand\/subpage-ui\.css)(?:\?[^"']*)?["'][^>]*>/i);if(!css)throw Error('Shared CSS not found: '+file);
  const js=css[1].replace(/\.css$/,'.js');
  s=s.replace(/<body\b/i,'<body data-fm-gm-static="true"')
   .replace(css[0],css[0].replace(/subpage-ui\.css(?:\?[^"']*)?/,'subpage-ui.css?v=20261227-gm')+'<script defer src="'+js+'?v=20261227-gm"></script>');
  if(file==='history.html')s=s.replaceAll('this.parentElement.nextElementSibling.hidden=false','if(this.parentElement.nextElementSibling)this.parentElement.nextElementSibling.hidden=false');
  if(file==='flora.html'){
   s=s.replace('src="https://upload.wikimedia.org/wikipedia/commons/6/60/Mount_Mulanje.jpg"','data-original-src="https://upload.wikimedia.org/wikipedia/commons/6/60/Mount_Mulanje.jpg" src="assets/images/quality-first/gm-v2-flora-mulanje.webp"');
   s=s.replace('src="https://upload.wikimedia.org/wikipedia/commons/d/d4/Nyika_grassland.jpg"','data-original-src="https://upload.wikimedia.org/wikipedia/commons/d/d4/Nyika_grassland.jpg" src="assets/images/optimized-v1/de8205cd8c644aed3839b7134a2f9eedfa36df4fd2614ba07e4c6ce52348b371-1600.webp"');
   s=s.replace('Mulanje massif · Malawi · africankelli','Mulanje massif · Malawi · WebP display copy · africankelli').replace('Nyika grasslands · Malawi · Dr. Thomas Wagner','Nyika grasslands · Malawi · resized WebP display copy · Dr. Thomas Wagner');
  }
  out=Buffer.from(s);
 }
 const dest=path.join(output,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,out);
 rows.push({file,before:sha,after:blob(out),changed:blob(out)!==sha});
}
fs.writeFileSync(path.join(output,'golden-master-source-check.json'),JSON.stringify({baselineMain:'b888ec9a0eeb93ff9ff57a0a7cd87059929295d3',homeAndMacroSourceUnchanged:rows.find(r=>r.file==='index.html').changed===false,rows},null,2));
console.log(JSON.stringify({checked:rows.length,changed:rows.filter(r=>r.changed).length,protectedIndexUnchanged:rows.find(r=>r.file==='index.html').changed===false},null,2));
