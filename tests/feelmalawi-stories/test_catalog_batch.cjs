'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {catalogContract,mergeCreatorIndex,resolveCatalog}=require('../../tools/feelmalawi-stories/meta-discovery.cjs');
const {dailyCatalog}=require('../../tools/feelmalawi-stories/refresh-plan.cjs');
const now=Date.parse('2026-12-30T12:00:00Z'),account={id:'123',username:'feelmalawi'};
const feed={schema_version:1,source:'feelmalawi',items:Array.from({length:600},(_,i)=>({id:'Synthetic_'+i,url:'https://www.instagram.com/reel/Synthetic_'+i+'/',categories:['birds']}))};
const report={verified_drive_account:'feelmalawi@gmail.com',drive_source_state:'REVIEW_REQUIRED',candidates:feed.items.map((x,i)=>({...x,creator_handle:'creator_'+Math.floor(i/60),creator_state:'VERIFIED_SAVED_EXPORT_OWNER',sources:['saved_posts.json','saved_collections.json']}))};
const registry={schema_version:1,source:'feelmalawi',items:[],demo_items:[{id:'sample'}]};
const mkGet=(calls=[])=>async(p,f)=>{
    calls.push(f);
    if(p==='me/assigned_instagram_accounts')return {data:[account]};
    const owner=f.match(/username\((creator_\d+)\)/)[1];
    const c=Number(owner.split('_')[1]), offset=f.includes('.after(')?50:0;
    const data=feed.items.slice(c*60+offset,c*60+Math.min(offset+50,60)).map((x,i)=>({id:String(c*60+offset+i+123000),permalink:x.url,shortcode:x.id,media_type:'VIDEO',media_product_type:'REELS'}));
    return {business_discovery:{username:owner,media:{data,paging:offset===0?{cursors:{after:'page2'}}:{}}}};
};
test('600 originals / ten authors / 21 metadata requests, not 600 scans',async()=>{
    const calls=[],r=await resolveCatalog({feed,creatorIndex:mergeCreatorIndex(report),get:mkGet(calls),now});
    assert.equal(r.catalog_count,600);assert.equal(r.processed,600);assert.equal(r.creators,10);
    assert.equal(r.requests,21);assert.equal(calls.length,21);assert.ok(r.items.every(x=>x.exact_match&&x.status==='PROVIDER_NO_STREAM'));assert.equal(r.qualified,0);
});
test('bounded credits / no fake successes when quota is exhausted',async()=>{
    const r=await resolveCatalog({feed,creatorIndex:mergeCreatorIndex(report),get:mkGet(),maxRequests:3,now});
    assert.equal(r.requests,3);assert.equal(r.items.filter(x=>x.exact_match).length,60);
    assert.equal(r.items.filter(x=>x.status==='REQUEST_BUDGET_EXHAUSTED').length,540);
});
test('incremental export retains existing owners; disagreement quarantines a prior mapping',()=>{
    const before=mergeCreatorIndex(report),single={...report,candidates:[{...report.candidates[0],creator_handle:'different'}]};
    const after=mergeCreatorIndex(single,before);assert.equal(Object.keys(after).length,600);
    assert.equal(after.Synthetic_0.state,'CONFLICTING_OWNER');assert.equal(after.Synthetic_599.handle,'creator_9');
});
test('real catalog pipeline discovers all, refuses initial native release, preserves demo',async()=>{
    const r=await dailyCatalog({feed,registry,report,get:mkGet(),now,maxRequests:50});
    assert.equal(r.discovery.processed,600);assert.equal(r.renewal.draft_registry.items.length,0);
    assert.deepEqual(r.renewal.draft_registry.demo_items,registry.demo_items);
});
test('suppressed item never queried; unverified source is rejected',async()=>{
    const suppressed={...feed,suppressed_ids:['Synthetic_0']};
    const r=await resolveCatalog({feed:suppressed,creatorIndex:mergeCreatorIndex(report),get:mkGet(),now});
    assert.equal(r.processed,599);assert.ok(r.items.every(x=>x.id!=='Synthetic_0'));
    assert.throws(()=>mergeCreatorIndex({...report,verified_drive_account:'other'}));assert.throws(()=>catalogContract({...feed,items:[feed.items[0],feed.items[0]]}));
});
test('missing owner does not trigger an API lookup',async()=>{
    const r=await resolveCatalog({feed:{...feed,items:[feed.items[0]]},creatorIndex:{},get:()=>{throw Error('must not call')},now});
    assert.equal(r.requests,0);assert.equal(r.items[0].status,'CREATOR_HANDLE_REQUIRED');
});
test('terminal no-stream results are preview-only on later daily runs; no repeated queries',async()=>{
    const first=await dailyCatalog({feed,registry,report,get:mkGet(),now,maxRequests:50});
    assert.equal(Object.keys(first.availability).length,600);
    const second=await dailyCatalog({feed,registry,report,previousAvailability:first.availability,previousCreatorIndex:first.creatorIndex,get:()=>{throw Error('must not query known absent streams')},now:now+86400000});
    assert.equal(second.discovery.requests,0);assert.equal(second.previewOnlySkipped.length,600);assert.equal(second.renewal.draft_registry.items.length,0);
    assert.deepEqual(second.renewal.draft_registry.demo_items,registry.demo_items);
});
test('cache ignores changed identity, transient errors, invalid timestamp and never persists URLs from provider',async()=>{
    const {cachedUnavailable,updateAvailability}=require('../../tools/feelmalawi-stories/refresh-plan.cjs');
    const index=mergeCreatorIndex(report),item=feed.items[0],owner=index[item.id];
    const base={id:item.id,url:item.url,handle:owner.handle,status:'PROVIDER_NO_STREAM',checked_at:new Date(now).toISOString(),stream_url:'not retained'};
    assert.equal(cachedUnavailable(item,index,{[item.id]:base},now),true);
    for(const bad of [{...base,handle:'other'},{...base,status:'OFFICIAL_API_ERROR'},{...base,checked_at:'no'}])assert.equal(cachedUnavailable(item,index,{[item.id]:bad},now),false);
    const cleaned=updateAvailability({feed,creatorIndex:index,previousAvailability:{[item.id]:base},discovery:{items:[]},now});
    assert.equal(cleaned[item.id].stream_url,undefined);
});
test('new Reel is checked without reopening old absent streams; preserve source metadata and identities',async()=>{
    const first=await dailyCatalog({feed,registry,report,get:mkGet(),now,maxRequests:50});
    const cache={...first.availability};delete cache.Synthetic_599;
    const r=await dailyCatalog({feed,registry,report,previousAvailability:cache,previousCreatorIndex:first.creatorIndex,get:mkGet(),now:now+86400000});
    assert.equal(r.previewOnlySkipped.length,599);assert.equal(r.discovery.processed,1);assert.equal(r.discovery.requests,3);
    assert.equal(r.discovery.items[0].id,'Synthetic_599');
});
test('four original failed sources are seeded from exact historical evidence and skipped only for matching owners',()=>{
    const {initialAvailability,cachedUnavailable}=require('../../tools/feelmalawi-stories/refresh-plan.cjs');
    const {HANDLES}=require('../../tools/feelmalawi-stories/meta-discovery.cjs');
    assert.equal(Object.keys(initialAvailability).length,4);assert.equal(initialAvailability['DfbT2-FNV6X'],undefined);
    for(const [id,p] of Object.entries(initialAvailability)){
       assert.equal(p.handle,HANDLES[id]);assert.equal(cachedUnavailable({id,url:p.url},{[id]:{state:'VERIFIED_SAVED_EXPORT_OWNER',handle:p.handle,url:p.url}},initialAvailability,Date.parse(p.checked_at)+1000),true);
       assert.equal(cachedUnavailable({id,url:p.url},{[id]:{state:'CONFLICTING_OWNER',handle:p.handle,url:p.url}},initialAvailability,Date.parse(p.checked_at)+1000),false);
    }
});
test('bounded recheck of previously unavailable sources, no indefinite cache',async()=>{
    const first=await dailyCatalog({feed,registry,report,get:mkGet(),now,maxRequests:50});
    const later=await dailyCatalog({feed,registry,report,previousCreatorIndex:first.creatorIndex,previousAvailability:first.availability,get:mkGet(),now:now+8*86400000,maxRequests:3});
    assert.equal(later.previewOnlySkipped.length,0);assert.equal(later.discovery.requests,3);assert.equal(later.discovery.items.filter(x=>x.exact_match).length,60);
    assert.equal(later.renewal.draft_registry.items.length,0);
});
test('quota-exhausted independent creators rotate ahead of previously attempted ones',async()=>{
    const first=await dailyCatalog({feed,registry,report,get:mkGet(),now,maxRequests:3});
    const second=await dailyCatalog({feed,registry,report,previousCreatorIndex:first.creatorIndex,previousAvailability:first.availability,get:mkGet(),now:now+1000,maxRequests:3});
    assert.equal(second.previewOnlySkipped.length,60);assert.equal(second.discovery.items.filter(x=>x.exact_match).length,60);assert.equal(second.discovery.items.find(x=>x.exact_match).handle,'creator_1');
});
test('independent verified grid owner hints are separate from export provenance; conflicts quarantine',()=>{
    const {mergeGridOwners}=require('../../tools/feelmalawi-stories/meta-discovery.cjs');
    const item=feed.items[0],obs={source:'feelmalawi',provenance:'AUTHORIZED_SAVED_GRID',items:[{...item,handle:'creator_0'}]};
    const grid=mergeGridOwners(feed,{},obs);assert.equal(grid[item.id].state,'VERIFIED_SAVED_GRID_OWNER');
    const combined=mergeCreatorIndex({...report,candidates:[report.candidates[0]]},grid);assert.equal(combined[item.id].state,'VERIFIED_SAVED_EXPORT_OWNER');
    const conflict=mergeGridOwners(feed,grid,{...obs,items:[{...item,handle:'other'}]});assert.equal(conflict[item.id].state,'CONFLICTING_OWNER');
    assert.throws(()=>mergeGridOwners(feed,grid,{...obs,items:[{...item,url:'https://www.instagram.com/reel/other/',handle:'creator_0'}]}));
});
test('inventory differentiates owner and provider result from valid native release; no network',()=>{
    const {catalogInventory}=require('../../tools/feelmalawi-stories/refresh-plan.cjs');
    const owner=mergeCreatorIndex(report),item=feed.items[0];
    const r=catalogInventory({feed,registry,creatorIndex:owner,availability:{[item.id]:{id:item.id,url:item.url,handle:owner[item.id].handle,status:'RIGHTS_REVIEW_REQUIRED',checked_at:new Date(now).toISOString(),stream_url:'secret'}},now});
    assert.equal(r.catalog_count,600);assert.equal(r.owners_verified,600);assert.equal(r.creator_count,10);assert.equal(r.provider_results,1);assert.equal(r.valid_release_records,0);assert.ok(!JSON.stringify(r).includes('secret'));
});
