'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {PILOT,HANDLES,reelId,reelOwner,mediaRef,makeRequest,assignedAccount,feedContract,findReel,entryFor,resolve}=require('../../tools/feelmalawi-stories/meta-discovery.cjs');
const NOW=Date.parse('2026-12-30T12:00:00Z'),exp=Math.floor((NOW+86400000)/1000).toString(16),id=PILOT[4];
const feed={schema_version:1,source:'feelmalawi',items:PILOT.map(id=>({id,url:`https://www.instagram.com/reel/${id}/`}))};const item=feed.items[4];
const url=`https://media.example.cdninstagram.com/example.mp4?oe=${exp}`;const cover=`https://media.example.cdninstagram.com/example.jpg?oe=${exp}`;
const m={id:'123456789',shortcode:id,permalink:item.url,media_type:'VIDEO',media_product_type:'REELS',media_url:url,thumbnail_url:cover};
const rights={id,source_url:item.url,rights_status:'verified',authority:'official_api_authorized',audio_rights:'silent',rights_ref:'https://example.org/clearance',credit:'Test author',license:'Test license'};
const account={id:'99',username:'feelmalawi'};
test('canonical source ids and actual catalog scope',()=>{assert.equal(reelId(item.url+'?x=1'),id);assert.equal(reelId('https://evil.com/reel/'+id),null);assert.equal(feedContract(feed).size,5);assert.throws(()=>feedContract({...feed,items:feed.items.slice(1)}));});
test('reject non-Meta host, token credentials, missing and expired signed expiry',()=>{assert.ok(mediaRef(url,NOW));for(const bad of [`https://evil.com/x?oe=${exp}`,url+'&access_token=secret','https://foo.cdninstagram.com/x',url.replace(exp,'00000000'),url.replace('https','http')])assert.equal(mediaRef(bad,NOW),null);});
test('token scope checks exact assigned brand username',async()=>{assert.deepEqual(await assignedAccount(async()=>({data:[account,{id:'20',username:'thandikaira'}]})),account);await assert.rejects(assignedAccount(async()=>({data:[{id:'20',username:'thandikaira'}]})),/does not expose/);});
test('official metadata request uses fixed Graph host, authorization header and no redirect',async()=>{let calls=0;const get=makeRequest('not-a-real-token',async(u,o)=>{calls++;assert.equal(u.hostname,'graph.facebook.com');assert.ok(!u.toString().includes('not-a-real-token'));assert.equal(o.headers.Authorization,'Bearer not-a-real-token');assert.equal(o.redirect,'error');return {ok:true,json:async()=>({data:[]})};});await get('me/assigned_instagram_accounts','id,username');assert.equal(calls,1);await assert.rejects(get('https://evil.com','x'),/Invalid Graph path/);});
test('exact permalink and creator only, no fuzzy matching',async()=>{const get=async()=>({business_discovery:{username:'ole_shukur_',media:{data:[{...m,permalink:'https://www.instagram.com/reel/wrong/'},m]}}});assert.equal((await findReel(get,account,'ole_shukur_',id)).status,'MATCHED');assert.equal((await findReel(get,account,'different',id)).status,'CREATOR_NOT_VERIFIED');});
test('nothing emitted when Meta omits media_url',()=>{assert.equal(entryFor({...m,media_url:undefined},item,'ole_shukur_',rights,NOW).status,'PROVIDER_NO_STREAM');});
test('official URL alone is not rights clearance',()=>{const r=entryFor(m,item,'ole_shukur_',null,NOW);assert.equal(r.status,'RIGHTS_REVIEW_REQUIRED');assert.equal(r.candidate,undefined);});
test('uncleared audio blocks candidate even if media exists',()=>{assert.equal(entryFor(m,item,'ole_shukur_',{...rights,audio_rights:'unknown'},NOW).status,'RIGHTS_REVIEW_REQUIRED');});
test('qualified source remains a QA candidate; provider cover is never first frame',()=>{const r=entryFor(m,item,'ole_shukur_',rights,NOW);assert.equal(r.status,'CANDIDATE_REQUIRES_LIVE_QA');assert.equal(r.first_frame_verified,false);assert.equal(r.candidate.stream_url,url);assert.equal(r.candidate.poster_kind,undefined);assert.equal(r.preview_candidate.poster_kind,'provider_share_cover');});
test('unknown creator is blocked; API exception stays isolated and sanitized',async()=>{const calls=[];const get=async(p,f)=>{calls.push([p,f]);if(p==='me/assigned_instagram_accounts')return {data:[account]};if(f.includes('ole_shukur_'))return {business_discovery:{username:'ole_shukur_',media:{data:[m]}}};throw Error('possibly secret body');};const r=await resolve({feed,get,handles:{...HANDLES,'DfbT2-FNV6X':null,'Dhh-SzmtvAx':null},rights:{[id]:rights},now:NOW});assert.equal(r.qualified,1);assert.equal(r.items.filter(x=>x.status==='CREATOR_HANDLE_REQUIRED').length,2);assert.equal(r.items.filter(x=>x.status==='OFFICIAL_API_ERROR').length,2);assert.ok(!JSON.stringify(r).includes('possibly secret'));assert.equal(calls.length,4);});
test('metadata pagination uses only validated provider cursor and exact match',async()=>{let n=0;const get=async(p,f)=>{n++;return {business_discovery:{username:'ole_shukur_',media:n===1?{data:[],paging:{cursors:{after:'Abc_123'}}}:{data:[m]}}};};assert.equal((await findReel(get,account,'ole_shukur_',id)).status,'MATCHED');assert.equal(n,2);});

test('all five canonical creator handles and username-qualified permalinks',()=>{assert.equal(Object.values(HANDLES).filter(Boolean).length,5);const canonical='https://www.instagram.com/ole_shukur_/reel/'+id+'/';assert.equal(reelId(canonical),id);assert.equal(reelOwner(canonical),'ole_shukur_');assert.equal(reelOwner(item.url),null);assert.equal(reelId('https://www.instagram.com/junk/extra/reel/'+id+'/'),null);});
test('qualified canonical URL with different owner is rejected',async()=>{const get=async()=>({business_discovery:{username:'ole_shukur_',media:{data:[{...m,permalink:'https://www.instagram.com/other/reel/'+id+'/'}]}}});assert.equal((await findReel(get,account,'ole_shukur_',id)).status,'NOT_FOUND');});
test('exact verified Saved /p/ video is eligible for candidate checks, never a Story or image',()=>{
  const post={...item,url:'https://www.instagram.com/p/'+id+'/'};
  const matching={...m,permalink:post.url,media_product_type:'FEED'},proof={...rights,source_url:post.url};
  assert.equal(entryFor(matching,post,'ole_shukur_',proof,NOW).status,'CANDIDATE_REQUIRES_LIVE_QA');
  assert.equal(entryFor({...matching,media_product_type:'STORY'},post,'ole_shukur_',proof,NOW).status,'NOT_REEL_VIDEO');
  assert.equal(entryFor({...matching,media_type:'IMAGE'},post,'ole_shukur_',proof,NOW).status,'NOT_REEL_VIDEO');
});

test('a stream candidate must have an unambiguous numeric provider identity',()=>{
  for(const providerId of [undefined,null,'','abc','123x',123456789]){
    const r=entryFor({...m,id:providerId},item,'ole_shukur_',rights,NOW);
    assert.equal(r.status,'INVALID_PROVIDER_MEDIA_ID');
    assert.equal(r.candidate,undefined);
  }
  const r=entryFor(m,item,'ole_shukur_',rights,NOW);
  assert.equal(r.candidate.provider_media_id,m.id);
});
test('reject ambiguous expiry parameters, including mixed-case aliases',()=>{
  for(const suffix of ['&oe='+exp,'&oe=00000000','&OE=00000000','&%6fe=00000000'])
    assert.equal(mediaRef(url+suffix,NOW),null);
});
