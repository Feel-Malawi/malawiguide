import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalogueCandidates,previewPage,buildCataloguePreview} from './catalogue_preview.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const src=path.join(root,'index.html');
const html=fs.readFileSync(src,'utf8');
test('canonical catalogue: coverage, uniqueness and geographic distinction',()=>{
 const rows=catalogueCandidates(html);
 assert.ok(rows.length>=100);
 assert.ok(rows.filter(r=>r.cat==='Stays').length>=60);
 assert.ok(rows.filter(r=>r.cat!=='Stays').length>=40);
 assert.equal(rows.find(r=>r.id==='nkwichi-lodge').country,'Mozambique');
 assert.equal(new Set(rows.map(r=>r.path)).size,rows.length);
 assert.equal(rows.filter(r=>r.affiliate).length,2);
});
test('all candidate pages are static, linked, noindex and syntactically valid',()=>{
 const rows=catalogueCandidates(html), keys=new Set(rows.map(r=>r.path));
 for(const r of rows){
  const page=previewPage(r);
  assert.match(page,/<meta name="robots" content="noindex,nofollow">/);
  assert.equal((page.match(/<h1>/g)||[]).length,1);
  assert.ok(page.includes('https://feelmalawi.com'+r.path));
  const schema=JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(schema.about.name,r.name);
  assert.equal(schema.about.address.addressCountry,r.country);
  assert.ok(r.sources.length);
  assert.ok(r.related.every(x=>keys.has(x.path)));
  assert.ok(!/<iframe|<img|<script(?! type="application\/ld\+json")/.test(page));
 }
});
test('missing source declaration and output path inside repo fail closed',()=>{
 assert.throws(()=>catalogueCandidates(html.replace(/const mgResearch\s*=/,'const unknownResearch=')),/Missing canonical declaration/);
 assert.throws(()=>catalogueCandidates(html.replace('const raw=`Cape Maclear|','const raw=`|')),/Invalid/);
 assert.throws(()=>buildCataloguePreview(src,path.join(root,'forbidden'),root),/outside repository/);
});
test('offline output includes every record; existing output cannot be overwritten',()=>{
 const parent=fs.mkdtempSync(path.join(os.tmpdir(),'fm-catalogue-test-')),out=path.join(parent,'preview');
 try{
  const result=buildCataloguePreview(src,out,root);
  assert.equal(result.count,result.paths.length);
  for(const p of result.paths) assert.ok(fs.existsSync(path.join(out,p.path.slice(1),'index.html')));
  assert.equal(JSON.parse(fs.readFileSync(path.join(out,'preview-manifest.json'),'utf8')).count,result.count);
  assert.throws(()=>buildCataloguePreview(src,out,root),/NEW directory/);
 }finally{fs.rmSync(parent,{recursive:true,force:true});}
});
test('late V7 research, stay promotions and operator corrections are reconciled',()=>{
 const rows=catalogueCandidates(html), by=id=>rows.find(r=>r.id===id);
 assert.equal(by('conforzi-lake-house').location,'Mdala Chikowa, Mangochi, Malawi');
 assert.ok(by('mvuu-camp').sources.includes('https://cawsmw.com/places/liwonde-national-park/mvuu-camp/'));
 assert.ok(by('mvuu-lodge').related.some(x=>x.path==='/stays/mvuu-camp/'));
 assert.ok(by('liwonde-national-park').sections.some(([h])=>h==='Visitor information'));
 assert.ok(by('viphya-highlands').sections.some(([h])=>h==='Landscape and access'));
 assert.ok(by('monkey-bay').sections.some(([h])=>h==='Port and transfers'));
 assert.ok(by('sunbird-ku-chawe').sections.some(([h])=>h==='Direct hotel information'));
 assert.ok(by('ulisa-bay-lodge').desc.includes('Ulisa Bay Resort'));
 assert.equal(by('ulisa-bay-lodge').reviewStatus,'OPERATOR_STATUS_REVIEW_REQUIRED');
 assert.equal(by('mango-drift').reviewStatus,'OPERATOR_STATUS_REVIEW_REQUIRED');
 assert.equal(by('bua-river-lodge').reviewStatus,'DETAIL_RECOVERED_REVIEW_REQUIRED');
 assert.equal(by('bua-river-lodge').operationStatus,'OPERATOR_REOPENING_SOURCE_CONFIRMED');
 assert.equal(by('bua-river-lodge').operationEvidence,'https://buariverlodge.com/');
 assert.ok(by('bua-river-lodge').sources.includes('https://buariverlodge.com/contact/'));
 assert.equal(by('mango-drift').operationStatus,'THIRD_PARTY_OPERATION_REPORTED_CONTACT_UNCONFIRMED');
 assert.equal(by('ulisa-bay-lodge').operationStatus,'NEW_OPERATOR_CONTACT_UNCONFIRMED');
 assert.equal(by('nkwichi-lodge').reviewStatus,'DETAIL_RECOVERED_REVIEW_REQUIRED');
 assert.ok(by('mzuzu').sections.some(([h])=>h==='A useful northern stop'));
 assert.ok(by('bua-river-lodge').sections.some(([h])=>h==='Operator status evidence'));
 assert.equal(rows.filter(r=>r.reviewStatus==='THIN_SOURCE_REVIEW_REQUIRED').length,0);
 assert.equal(rows.filter(r=>!r.sections.length).length,0);
 assert.ok(rows.every(r=>r.reviewReasons.includes('No release or rights approval inferred')));
});
test('missing late research block fails closed rather than silently dropping content',()=>{
 assert.throws(()=>catalogueCandidates(html.replace('for(const [name,title,body,url] of ','for(const [name,title,body,other] of ')),/Missing\/ambiguous source block/);
});
test('offline release candidate has static directory, graph, sitemap, navigation and asset safety',()=>{
 const parent=fs.mkdtempSync(path.join(os.tmpdir(),'fm-discovery-release-test-')),out=path.join(parent,'preview');
 try{
  const result=buildCataloguePreview(src,out,root);
  assert.equal(result.directory_pages,2);assert.equal(result.candidate_sitemap_urls,result.existing_sitemap_urls+result.count+2+result.pillar_pages);
  assert.equal(result.knowledge_graph_entities,result.count);assert.equal(result.media_rights_verified,0);
  const graph=JSON.parse(fs.readFileSync(path.join(out,'knowledge-graph.preview.json'),'utf8'))['@graph'];
  assert.equal(new Set(graph.map(x=>x['@id'])).size,result.count+3);
  assert.equal(graph.filter(x=>['Place','LodgingBusiness'].includes(x['@type'])).length,result.count);
  assert.equal(result.pillar_pages,4);assert.equal(result.geo_questions,100);assert.equal(result.geo_questions_mapped,100);
  const geo=JSON.parse(fs.readFileSync(path.join(out,'geo-query-map.preview.json'),'utf8'));assert.equal(geo.unmapped_clusters.length,0);
  assert.equal(geo.mappings.find(m=>m.cluster==='mangochi').target_path,'/destinations/mangochi-boadzulu-island/');
  const allowed=new Set(['/','/destinations/','/stays/',...result.paths.map(x=>x.path),...result.pillar_paths]);
  for(const route of allowed){
   const html=fs.readFileSync(path.join(out,route.slice(1),'index.html'),'utf8');
   assert.match(html,/<meta name="robots" content="noindex,nofollow">/);
   assert.equal((html.match(/<h1>/g)||[]).length,1);assert.ok(html.includes('/assets/discovery-preview-v7.css'));
   for(const [,url] of html.matchAll(/href="(\/[^"#]*\/|\/)"/g))assert.ok(allowed.has(url),'orphan route '+url);
   for(const [,url] of html.matchAll(/(?:src|srcset)="\/(assets\/[^" ]+)"/g))assert.ok(fs.existsSync(path.join(out,url)),'missing asset '+url);
  }
  const xml=fs.readFileSync(path.join(out,'sitemap.candidate.xml'),'utf8');assert.equal((xml.match(/<loc>/g)||[]).length,result.candidate_sitemap_urls);
  assert.ok(!fs.existsSync(path.join(out,'sitemap.xml')));assert.match(fs.readFileSync(path.join(out,'robots.txt'),'utf8'),/Disallow: \//);
  assert.ok(result.paths.filter(p=>p.media.candidate).length>=30);assert.ok(result.paths.filter(p=>p.reviewStatus==='OPERATOR_STATUS_REVIEW_REQUIRED').every(p=>!p.media.candidate));
 }finally{fs.rmSync(parent,{recursive:true,force:true});}
});
