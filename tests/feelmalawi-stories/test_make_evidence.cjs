'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {applyMakeEvidence}=require('../../tools/feelmalawi-stories/make-evidence.cjs');
const {catalogInventory,cachedUnavailable}=require('../../tools/feelmalawi-stories/refresh-plan.cjs');
const id='abcde12345',other='abcdef56789',url='https://www.instagram.com/p/'+id+'/',p=(id)=>'https://www.instagram.com/reel/'+id+'/';
const feed={schema_version:1,source:'feelmalawi',items:[{id,url},{id:other,url:p(other)}]},registry={schema_version:1,source:'feelmalawi',items:[]};
const now=Date.parse('2026-12-31T06:00:00Z');
const a={id,permalink:p(id),handle:'creator_one',provider_media_id:'12345',exact_match:true,post_type:'VIDEO',post_product_type:'REELS',media_url_present:true,run_id:'a'.repeat(32),checked_at:'2026-12-30T21:00:00Z',expires_at:'2027-01-01T06:12:52Z'};
const b={...a,run_id:'b'.repeat(32),checked_at:'2026-12-31T04:24:54Z',expires_at:'2027-01-01T14:12:52Z'};
const c={...a,id:other,permalink:p(other),handle:'creator_two',provider_media_id:'12346',run_id:'c'.repeat(32),checked_at:'2026-12-31T05:47:52Z',media_url_present:false,expires_at:null};
const evidence=(observations)=>({source:'feelmalawi',scenario_id:'9514527',mode:'MAKE_OFFICIAL_METADATA_REDACTED',observations});
test('real-shaped metadata reports distinguish confirmed renewal from exact no-stream without releasing originals',()=>{
  const r=applyMakeEvidence({feed,evidence:evidence([c,b,a]),now});
  assert.equal(r.availability[id].status,'RIGHTS_REVIEW_REQUIRED');assert.equal(r.availability[id].metadata_renewed_at,b.checked_at);
  assert.equal(r.availability[other].status,'PROVIDER_NO_STREAM');assert.equal(r.creatorIndex[id].state,'VERIFIED_OFFICIAL_PROVIDER_OWNER');
  assert.equal(cachedUnavailable(feed.items[1],r.creatorIndex,r.availability,now),true);
  const inventory=catalogInventory({feed,registry,creatorIndex:r.creatorIndex,availability:r.availability,now});
  assert.equal(inventory.metadata_renewals_verified,1);assert.equal(inventory.signed_metadata_current,1);assert.equal(inventory.valid_release_records,0);
  assert.deepEqual(registry.items,[]);assert.ok(!JSON.stringify(r).includes('stream_url'));
  const stale=catalogInventory({feed,registry,creatorIndex:r.creatorIndex,availability:r.availability,now:Date.parse('2027-01-02T00:00:00Z')});
  assert.equal(stale.signed_metadata_current,0);
});
test('does not reclassify same expiry as renewal; rejects future, duplicate, wrong-account and ambiguous exact records',()=>{
  const r=applyMakeEvidence({feed,evidence:evidence([a,{...b,expires_at:a.expires_at}]),now});
  assert.equal(r.availability[id].metadata_renewed_at,null);
  for(const obs of [{...a,permalink:p(other)},{...a,checked_at:'2027-01-02T00:00:00Z'},{...a,exact_match:false}])assert.throws(()=>applyMakeEvidence({feed,evidence:evidence([obs]),now}));
  assert.throws(()=>applyMakeEvidence({feed,evidence:evidence([a,a]),now}));
  assert.throws(()=>applyMakeEvidence({feed,evidence:{...evidence([a]),scenario_id:'other'},now}));
});
test('conflicting saved grid owner is quarantined; old reports cannot regress latest expiry',()=>{
  const r=applyMakeEvidence({feed,creatorIndex:{[id]:{url,handle:'different',state:'VERIFIED_SAVED_GRID_OWNER'}},evidence:evidence([a]),now});
  assert.equal(r.creatorIndex[id].state,'CONFLICTING_OWNER');assert.equal(r.availability[id],undefined);
  const fresh=applyMakeEvidence({feed,evidence:evidence([a,b]),now});
  const older=applyMakeEvidence({feed,...fresh,evidence:evidence([a]),now});
  assert.equal(older.availability[id].metadata_expires_at,b.expires_at);
});
