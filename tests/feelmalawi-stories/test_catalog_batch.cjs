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
