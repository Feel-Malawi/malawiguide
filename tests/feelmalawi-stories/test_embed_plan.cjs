'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {check,observation,officialGet}=require('../../tools/feelmalawi-stories/embed-plan.cjs');
const now=Date.parse('2026-12-31T12:00:00Z'),items=Array.from({length:600},(_,i)=>({id:`Reel_${i}`,url:`https://www.instagram.com/reel/Reel_${i}/`})),feed={schema_version:1,source:'feelmalawi',items};
const reg=items=>({schema_version:1,source:'feelmalawi',items});
const response=item=>({provider_name:'Instagram',type:'rich',html:`<blockquote data-instgrm-permalink="${item.url}?utm_source=ig_embed&amp;utm_campaign=loading"></blockquote>`});
test('only exact official embed metadata is published in the candidate; no raw HTML or stream',()=>{
 const item=items[0],ok=observation(item,response(item),now);assert.equal(ok.provider_permalink,item.url);assert.equal(ok.status,'requires_player_qa');assert.equal(ok.html,undefined);
 assert.equal(observation(item,response(items[1]),now),null);assert.equal(observation(item,{...response(item),html:`<video src="https://example.test/clip.mp4"></video>${response(item).html}`},now),null);
 assert.equal(observation(item,{error:{code:200}},now).status,'permission_denied');assert.equal(observation(item,{error:{code:100}},now),null);
});
test('600 exact records are incrementally examined within a bounded free metadata budget; denied outcomes retain their own cache',async()=>{
 const a=await check({feed,registry:reg([]),now,get:async item=>item===items[0]?{error:{code:200}}:response(item)});assert.equal(a.requests,128);assert.equal(a.draft.items.length,128);assert.equal(a.remaining_due,472);
 const b=await check({feed,registry:a.draft,now:now+86400000,get:async item=>response(item)});assert.equal(b.requests,128);assert.equal(b.draft.items.length,256);assert.equal(b.draft.items[0].status,'permission_denied');
 const c=await check({feed:{...feed,items:items.slice(0,2)},registry:a.draft,now:now+8*86400000,get:async item=>response(item)});assert.equal(c.requests,1);assert.equal(c.draft.items[0].status,'requires_player_qa');
});
test('network failure stops the batch without publishing false availability; suppressed IDs are never probed',async()=>{
 const old=observation(items[0],response(items[0]),now-31*86400000),calls=[];
 const a=await check({feed:{...feed,suppressed_ids:[items[1].id]},registry:reg([old]),now,get:async item=>{calls.push(item.id);throw Error('temporary');}});
 assert.equal(a.requests,1);assert.equal(a.transient,1);assert.equal(a.draft.items.length,1);assert.ok(!calls.includes(items[1].id));assert.equal(a.draft.items[0].checked_at,old.checked_at);
});
test('requests use fixed tokenless metadata endpoint, never a media URL or redirects',async()=>{
 let called;await officialGet(items[0],async (url,options)=>{called={url,options};return {status:200,json:async()=>response(items[0])};});
 assert.equal(called.url.origin,'https://graph.facebook.com');assert.equal(called.url.pathname,'/v27.0/instagram_oembed');assert.equal(called.url.searchParams.get('url'),items[0].url);assert.equal(called.url.searchParams.get('omitscript'),'true');assert.equal(called.options.redirect,'error');assert.equal(called.options.headers.Authorization,undefined);
});

test('metadata cannot promote untested, external-only or audio-review records',async()=>{
 const older=now-31*86400000;
 const records=['official_embed_available','provider_link_only','audio_review_required','official_embed_available'].map((status,i)=>({...observation(items[i],response(items[i]),older),status,...(i===3?{}:{qa_checked_at:new Date(older).toISOString(),player_qa:i===1?'external_link_only':'in_site_play_control_observed',audio_observation:i===2?'named_audio_unverified':'original_audio_label'})}));
 const a=await check({feed:{...feed,items:items.slice(0,4)},registry:reg(records),now,get:async item=>response(item)});
 assert.deepEqual(a.draft.items.map(i=>i.status),['official_embed_available','provider_link_only','audio_review_required','requires_player_qa']);
 const b=await check({feed:{...feed,items:items.slice(0,4)},registry:reg(records),now,get:async item=>({error:{code:200}})});
 assert.ok(b.draft.items.every(i=>i.status==='permission_denied'));
});
