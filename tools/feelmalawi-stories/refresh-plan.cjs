'use strict';
// Reuse the V12 registry and the official Meta metadata adapter. No media GETs,
// scraping, new sources, automatic publication, video storage, or scheduler.
const {readFileSync}=require('node:fs');
const {PILOT,feedContract,mediaRef,resolve,makeRequest}=require('./meta-discovery.cjs');
const AHEAD=6*60*60*1000, CADENCE=60*60*1000;
const iso=t=>new Date(t).toISOString();
const validTime=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
function registryMap(registry){
  if(registry?.schema_version!==1||registry?.source!=='feelmalawi'||!Array.isArray(registry.items))throw Error('Invalid playback registry');
  const map=new Map();for(const e of registry.items){if(!e||typeof e.id!=='string'||map.has(e.id))throw Error('Duplicate or malformed registry record');map.set(e.id,e);}return map;
}
function approved(e,item){
  return !!e&&e.id===item.id&&e.source_url===item.url&&e.source_page===item.url&&e.authority==='official_api_authorized'&&e.rights_status==='verified'&&['silent','cleared_audio'].includes(e.audio_rights)&&typeof e.rights_ref==='string'&&!!e.rights_ref&&/^[0-9]+$/.test(e.provider_media_id||'')&&e.mime_type==='video/mp4'&&e.release_qa?.id===item.id&&validTime(e.release_qa.iphone_verified_at);
}
function expiry(e,now){
  const stream=mediaRef(e.stream_url,now);if(!stream||!validTime(e.expires_at)||Date.parse(stream.expires_at)!==Date.parse(e.expires_at))return null;
  return Date.parse(e.expires_at);
}
function plan({feed,registry,now=Date.now()}){
  const catalog=feedContract(feed), records=registryMap(registry), items=[];
  for(const [id,item] of catalog){const e=records.get(id);
    if(!e){items.push({id,status:'NO_RELEASED_ORIGINAL'});continue;}
    if(!approved(e,item)){items.push({id,status:'RELEASE_OR_RIGHTS_GATE_REQUIRED'});continue;}
    const expires=expiry(e,now);
    if(!expires){items.push({id,status:'EXPIRED_OR_INVALID',due:true});continue;}
    const renewAt=expires-AHEAD;
    items.push({id,status:renewAt<=now?'REFRESH_DUE':'FRESH',due:renewAt<=now,expires_at:iso(expires),renew_at:iso(renewAt)});
  }
  const due=items.filter(x=>x.due).length;
  return {source:'feelmalawi',pilot_count:items.length,refresh_due:due,poll_interval_minutes:CADENCE/60000,refresh_margin_hours:AHEAD/3600000,items};
}
// Reconciliation is a pure candidate computation. Never creates or releases a
// new original from discovery results, never promotes a share cover as frame 0.
// Until the initial five-Reel release and physical iPhone QA are recorded, it
// cannot produce an eligible update. A revoked/omitted stream is quarantined.
function reconcile({feed,registry,discovery,now=Date.now()}){
  const catalog=feedContract(feed);registryMap(registry);
  if(discovery?.source!=='feelmalawi'||discovery?.account_username!=='feelmalawi'||!Array.isArray(discovery.items))throw Error('Unverified discovery source');
  const results=new Map();for(const r of discovery.items){if(!r||!PILOT.includes(r.id)||results.has(r.id))throw Error('Invalid discovery results');results.set(r.id,r);}
  const draft=[],events=[];
  const transient=new Set(['OFFICIAL_API_ERROR','PAGE_LIMIT','INVALID_CURSOR']);
  for(const e of registry.items){
    const item=catalog.get(e.id);if(!item){draft.push(e);continue;}
    const oldExpiry=expiry(e,now),r=results.get(e.id);
    if(!approved(e,item)){events.push({id:e.id,status:'QUARANTINE_UNAPPROVED'});continue;}
    if(!r||transient.has(r.status)){
      if(oldExpiry){draft.push(e);events.push({id:e.id,status:'KEEP_VALID_UNTIL_EXPIRY'});}else events.push({id:e.id,status:'QUARANTINE_EXPIRED'});
      continue;
    }
    if(r.status!=='CANDIDATE_REQUIRES_LIVE_QA'){events.push({id:e.id,status:'QUARANTINE_PROVIDER_OR_RIGHTS'});continue;}
    const c=r.candidate;
    if(!c||!r.exact_match||r.provider_media_id!==e.provider_media_id||c.id!==e.id||c.source_url!==e.source_url||c.source_page!==e.source_page||c.authority!==e.authority||c.rights_status!==e.rights_status||c.audio_rights!==e.audio_rights||c.rights_ref!==e.rights_ref||c.credit!==e.credit||c.license!==e.license||c.mime_type!==e.mime_type){events.push({id:e.id,status:'QUARANTINE_IDENTITY_OR_RIGHTS_CHANGE'});continue;}
    const nextExpiry=expiry(c,now);
    if(!nextExpiry||nextExpiry<=now+AHEAD){if(oldExpiry&&oldExpiry>=nextExpiry){draft.push(e);events.push({id:e.id,status:'KEEP_CURRENT_VALID'});}else events.push({id:e.id,status:'QUARANTINE_SHORT_OR_INVALID_REFRESH'});continue;}
    if(oldExpiry&&nextExpiry<=oldExpiry){draft.push(e);events.push({id:e.id,status:'KEEP_CURRENT_NEW_URL_NOT_LONGER'});continue;}
    const replacement={...e,stream_url:c.stream_url,expires_at:c.expires_at,verified_at:iso(now)};
    // Keep an independently verified initial frame only while its own URL is
    // valid. Never use a provider thumbnail as a verified first frame.
    if(replacement.poster_url&&!replacement.poster_expires_at)replacement.poster_expires_at=e.expires_at;
    if(replacement.poster_url&&(!validTime(replacement.poster_expires_at)||Date.parse(replacement.poster_expires_at)<=now)){
      for(const field of ['poster_url','poster_kind','poster_rights_status','poster_expires_at'])delete replacement[field];
    }
    draft.push(replacement);events.push({id:e.id,status:'DRAFT_REFRESHED_REQUIRES_RELEASE_GATE',expires_at:c.expires_at});
  }
  for(const id of catalog.keys())if(!registry.items.some(e=>e.id===id))events.push({id,status:'NO_AUTOMATIC_INITIAL_RELEASE'});
  return {draft_registry:{...registry,items:draft},events};
}
async function main(){
  const feed=JSON.parse(readFileSync('assets/feelmalawi-stories/feed.json','utf8')),registry=JSON.parse(readFileSync('assets/feelmalawi-stories/playback.json','utf8'));
  const p=plan({feed,registry});
  if(!process.argv.includes('--probe')){console.log(JSON.stringify(p,null,2));return;}
  const token=process.env.FEEL_MALAWI_META_UNIFIED_TOKEN;
  if(!token){console.log(JSON.stringify({...p,probe_status:'BLOCKED_NO_BRAND_UNIFIED_TOKEN'},null,2));process.exitCode=2;return;}
  const rights=process.env.FM_META_RIGHTS_MAP?JSON.parse(readFileSync(process.env.FM_META_RIGHTS_MAP,'utf8')):{};
  const d=await resolve({feed,rights,get:makeRequest(token)});
  const candidate=reconcile({feed,registry,discovery:d});
  // Redacted report only: no URL, secret, media or new registry writes.
  console.log(JSON.stringify({...p,probe_status:'METADATA_PROBE_ONLY',qualified:d.qualified,discovery:d.items.map(({candidate,preview_candidate,...v})=>v),events:candidate.events},null,2));
}
if(require.main===module)main().catch(()=>{console.error('BLOCKED: renewal metadata probe failed');process.exitCode=1;});
module.exports={AHEAD,CADENCE,plan,reconcile};
