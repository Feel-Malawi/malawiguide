'use strict';
// Metadata-only pilot adapter for the existing V12 playback registry.
// This does not fetch any video/thumbnail bytes, edit the registry or deploy.
const {readFileSync} = require('node:fs');
const GRAPH = 'https://graph.facebook.com/v27.0/';
const EXPECTED = 'feelmalawi';
const PILOT = Object.freeze(['De9L58jRu2w','DfbT2-FNV6X','DgyTJvnAJ6I','Dhh-SzmtvAx','DhiRpzSgpeu']);
// All five handles verified from public source page canonical og:url (2026-12-30).
// Still require exact permalink returned by official field expansion.
const HANDLES = Object.freeze({De9L58jRu2w:'debsandidge','DfbT2-FNV6X':'zandergalli',DgyTJvnAJ6I:'natgeo','Dhh-SzmtvAx':'nana_worldwide',DhiRpzSgpeu:'ole_shukur_'});
const validHandle = s => typeof s === 'string' && /^[a-z0-9._]{1,30}$/i.test(s);
const verifiedOwner = rec => !!rec && ['VERIFIED_SAVED_EXPORT_OWNER','VERIFIED_SAVED_GRID_OWNER','VERIFIED_OFFICIAL_PROVIDER_OWNER'].includes(rec.state) && validHandle(rec.handle);
function reelId(url) {
  try {const u = new URL(url); if(u.protocol!=='https:'||u.port||u.username||u.password||!['www.instagram.com','instagram.com'].includes(u.hostname))return null;
    return /^\/(?:(?:[A-Za-z0-9._]{1,30})\/)?(?:reel|p)\/([A-Za-z0-9_-]+)\/?$/.exec(u.pathname)?.[1]||null;
  } catch {return null;}
}
function reelOwner(url){
  try {const u=new URL(url);if(!reelId(url))return null;return /^\/([A-Za-z0-9._]{1,30})\/(?:reel|p)\//.exec(u.pathname)?.[1]||null;}catch{return null;}
}
function mediaRef(value, now=Date.now()) {
  try {const u=new URL(value); if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash||!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/i.test(u.hostname))return null;
    if([...u.searchParams.keys()].some(k=>/^(?:access[_-]?token|api[_-]?key|authorization|password|credential|secret)$/i.test(k)))return null;
    const expiryKeys=[...u.searchParams.keys()].filter(k=>k.toLowerCase()==='oe');
    if(expiryKeys.length!==1||expiryKeys[0]!=='oe')return null;
    const oe=u.searchParams.get('oe'); if(!oe||!/^[a-f0-9]{8}$/i.test(oe))return null;
    const expiry=parseInt(oe,16)*1000; if(expiry<=now+60_000)return null;
    return {url:u.href,expires_at:new Date(expiry).toISOString()};
  } catch {return null;}
}
function safeProof(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&!([...u.searchParams.keys()].some(k=>/token|secret|password|credential|key/i.test(k)));}catch{return false;}}
function makeRequest(token,fetcher=globalThis.fetch){
  if(typeof token!=='string'||!token.trim()) throw Error('BLOCKED: missing brand-scoped Meta Unified Login token');
  return async (path, fields, after) => {
    if(!/^(?:me\/assigned_instagram_accounts|[0-9]+)$/.test(path))throw Error('Invalid Graph path');
    const u=new URL(path,GRAPH);u.searchParams.set('fields',fields);if(after)u.searchParams.set('after',after);
    // Never log tokens or Graph error response bodies (can contain private data).
    const r=await fetcher(u,{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(15_000)});
    if(!r.ok)throw Error('Graph HTTP '+r.status);
    const j=await r.json();if(j?.error)throw Error('Graph error '+(Number.isInteger(j.error.code)?j.error.code:'unknown'));
    return j;
  };
}
async function assignedAccount(get){
  let after;for(let page=0;page<10;page++){
    const response=await get('me/assigned_instagram_accounts','id,username',after);
    const matches=(response.data||[]).filter(a=>a.username?.toLowerCase()===EXPECTED&&/^[0-9]+$/.test(a.id));
    if(matches.length>1)throw Error('BLOCKED: ambiguous assigned Feel Malawi account');
    if(matches.length===1)return matches[0];
    after=response.paging?.next&&response.paging?.cursors?.after;
    if(!after)break;
  }throw Error('BLOCKED: token does not expose assigned @feelmalawi');
}
function feedContract(feed){
  if(feed?.schema_version!==1||feed?.source!==EXPECTED||!Array.isArray(feed.items))throw Error('Invalid site feed');
  const out=new Map();for(const item of feed.items){if(!PILOT.includes(item.id))continue;if(out.has(item.id)||reelId(item.url)!==item.id)throw Error('Invalid/duplicate pilot permalink');out.set(item.id,item);}
  if(out.size!==PILOT.length)throw Error('Pilot feed mismatch');return out;
}
// Whole-catalog mode uses the identical official metadata and rights gates as
// the five-item pilot. The daily Saved export identifies owners, not a crawler.
function catalogContract(feed){
  if(feed?.schema_version!==1||feed?.source!==EXPECTED||!Array.isArray(feed.items))throw Error('Invalid site feed');
  const suppressed=new Set(feed.suppressed_ids||[]),out=new Map(),seen=new Set();
  for(const item of feed.items){
    if(!item||typeof item.id!=='string'||seen.has(item.id)||reelId(item.url)!==item.id)throw Error('Invalid/duplicate catalog permalink');
    seen.add(item.id);if(!suppressed.has(item.id))out.set(item.id,item);
  }return out;
}
function mergeCreatorIndex(report,previous={}){
  if(report?.verified_drive_account!=='feelmalawi@gmail.com'||report?.drive_source_state!=='REVIEW_REQUIRED'||!Array.isArray(report.candidates))throw Error('Unverified Saved export');
  const out=Object.create(null),seen=new Set();
  for(const [id,rec] of Object.entries(previous)){
    if(!rec||reelId(rec.url)!==id||!(verifiedOwner(rec)||rec.state==='CONFLICTING_OWNER'))throw Error('Invalid saved creator index');
    out[id]={...rec};
  }
  for(const rec of report.candidates){
    if(!rec||reelId(rec.url)!==rec.id||seen.has(rec.id))throw Error('Invalid Saved candidate');seen.add(rec.id);
    if(rec.creator_state==='CONFLICTING_OWNER'){out[rec.id]={url:rec.url,state:'CONFLICTING_OWNER'};continue;}
    if(rec.creator_state!=='VERIFIED_SAVED_EXPORT_OWNER'||!validHandle(rec.creator_handle)||!Array.isArray(rec.sources)||!rec.sources.includes('saved_posts.json')||!rec.sources.includes('saved_collections.json'))continue;
    const handle=rec.creator_handle.toLowerCase(),old=out[rec.id];
    if(old&&(old.state==='CONFLICTING_OWNER'||old.handle!==handle||old.url!==rec.url))out[rec.id]={url:rec.url,state:'CONFLICTING_OWNER'};
    else out[rec.id]={url:rec.url,state:'VERIFIED_SAVED_EXPORT_OWNER',handle};
  }return out;
}
// An independently observed owner in the authorized Saved grid is an owner
// hint, not proof of content rights or an API match. Keep provenance separate
// from a two-file export. Exact official permalink matching remains mandatory.
function mergeGridOwners(feed,previous,observations){
  const catalog=catalogContract(feed),out=Object.assign(Object.create(null),previous||{}),seen=new Set();
  if(observations?.source!=='feelmalawi' || observations?.provenance!=='AUTHORIZED_SAVED_GRID' || !Array.isArray(observations.items))throw Error('Invalid grid observations');
  for(const obs of observations.items){
    const item=catalog.get(obs?.id);if(!item||seen.has(obs.id)||obs.url!==item.url||!validHandle(obs.handle))throw Error('Invalid or duplicate grid observation');
    seen.add(obs.id);const handle=obs.handle.toLowerCase(),old=out[obs.id];
    if(old&&(old.state==='CONFLICTING_OWNER'||old.handle!==handle||old.url!==item.url))out[obs.id]={url:item.url,state:'CONFLICTING_OWNER'};
    else if(!old)out[obs.id]={url:item.url,state:'VERIFIED_SAVED_GRID_OWNER',handle};
  }return out;
}
async function findCreatorReels(get,account,handle,targets,maxPages){
  const matches=new Map(),ambiguous=new Set(),cursors=new Set();let cursor,terminal='PAGE_LIMIT',scanned=0;
  for(let page=0;page<maxPages;page++){
    if(cursor&&(!/^[A-Za-z0-9_+=/.-]{1,512}$/.test(cursor)||cursors.has(cursor))){terminal='INVALID_CURSOR';break;}
    if(cursor)cursors.add(cursor);
    const projection=`business_discovery.username(${handle}){id,username,media.limit(50)${cursor?`.after(${cursor})`:''}{id,media_type,media_product_type,permalink,shortcode,media_url,thumbnail_url}}`;
    let response;try{response=await get(account.id,projection);}catch(e){terminal=e?.message==='REQUEST_BUDGET_EXHAUSTED'?'REQUEST_BUDGET_EXHAUSTED':'OFFICIAL_API_ERROR';break;}
    const p=response?.business_discovery;
    if(p?.username?.toLowerCase()!==handle){terminal='CREATOR_NOT_VERIFIED';break;}
    if(!Array.isArray(p.media?.data)){terminal='INVALID_PROVIDER_RESPONSE';break;}
    for(const m of p.media.data){
      const id=reelId(m?.permalink);if(!targets.has(id)||m.shortcode&&m.shortcode!==id||reelOwner(m.permalink)&&reelOwner(m.permalink).toLowerCase()!==handle)continue;
      if(matches.has(id)&&matches.get(id).id!==m.id)ambiguous.add(id);else matches.set(id,m);
    }
    scanned+=p.media.data.length;
    if(matches.size===targets.size){terminal='ALL_MATCHED';break;}
    cursor=p.media.paging?.cursors?.after;
    if(!cursor){terminal='NOT_FOUND';break;}
  }
  return {matches,ambiguous,terminal,scanned};
}
async function resolveCatalog({feed,creatorIndex,get,rights={},selectedIds=null,maxRequests=200,maxPagesPerCreator=10,now=Date.now()}){
  if(!Number.isInteger(maxRequests)||maxRequests<1||maxRequests>1000||!Number.isInteger(maxPagesPerCreator)||maxPagesPerCreator<1||maxPagesPerCreator>50)throw Error('Invalid request budget');
  const catalog=catalogContract(feed),selected=selectedIds===null?null:new Set(selectedIds),items=[],groups=new Map();let calls=0,scanned=0;
  const bounded=async(...args)=>{if(calls>=maxRequests)throw Error('REQUEST_BUDGET_EXHAUSTED');calls++;return get(...args);};
  for(const [id,item] of catalog){
    if(selected&&!selected.has(id))continue;
    const rec=creatorIndex?.[id];
    if(!verifiedOwner(rec)||rec.url!==item.url){items.push({id,status:rec?.state==='CONFLICTING_OWNER'?'CONFLICTING_OWNER':'CREATOR_HANDLE_REQUIRED'});continue;}
    const handle=rec.handle.toLowerCase();if(!groups.has(handle))groups.set(handle,new Map());groups.get(handle).set(id,item);
  }
  if(groups.size){
    const account=await assignedAccount(bounded);
    for(const [handle,targets] of groups){
      const r=await findCreatorReels(bounded,account,handle,targets,maxPagesPerCreator);scanned+=r.scanned;
      for(const [id,item] of targets){
        if(r.ambiguous.has(id))items.push({id,handle,status:'AMBIGUOUS_MATCH'});
        else if(r.matches.has(id))items.push(entryFor(r.matches.get(id),item,handle,rights[id],now));
        else items.push({id,handle,status:r.terminal==='ALL_MATCHED'?'NOT_FOUND':r.terminal});
      }
    }
  }
  return {schema_version:1,source:EXPECTED,account_username:EXPECTED,catalog_count:catalog.size,processed:items.length,creators:groups.size,requests:calls,request_budget:maxRequests,provider_records_scanned:scanned,qualified:items.filter(i=>i.status==='CANDIDATE_REQUIRES_LIVE_QA').length,items};
}
async function findReel(get,account,handle,id){
  let cursor;const fields='id,username,media'+'.limit(50)';
  for(let page=0;page<10;page++){
    if(cursor&&!/^[A-Za-z0-9_+=/.-]{1,512}$/.test(cursor))return {status:'INVALID_CURSOR'};
    const projection=`business_discovery.username(${handle}){${fields}${cursor?`.after(${cursor})`:''}{id,media_type,media_product_type,permalink,shortcode,media_url,thumbnail_url}}`;
    const response=await get(account.id,projection);
    const profile=response.business_discovery;if(profile?.username?.toLowerCase()!==handle.toLowerCase())return {status:'CREATOR_NOT_VERIFIED'};
    const matches=(profile.media?.data||[]).filter(m=>reelId(m.permalink)===id&&(!m.shortcode||m.shortcode===id)&&(!reelOwner(m.permalink)||reelOwner(m.permalink).toLowerCase()===handle.toLowerCase()));
    if(matches.length>1)return {status:'AMBIGUOUS_MATCH'};
    if(matches.length===1)return {status:'MATCHED',media:matches[0]};
    cursor=profile.media?.paging?.cursors?.after;if(!cursor)return {status:'NOT_FOUND'};
  }return {status:'PAGE_LIMIT'};
}
function entryFor(media,item,handle,rights,now){
  const stream=mediaRef(media.media_url,now), poster=mediaRef(media.thumbnail_url,now);
  const base={id:item.id,handle,provider_media_id:typeof media.id==='string'&&/^[0-9]+$/.test(media.id)?media.id:null,exact_match:true,media_url_present:typeof media.media_url==='string'&&!!media.media_url,valid_stream_ref:!!stream,provider_cover_present:!!poster,first_frame_verified:false};
  // Saved /p/ entries can be verified feed videos as well as Reels. A Story
  // or non-video must not be admitted. Exact permalink/identity still applies.
  const product=media.media_product_type,feedVideo=product==='FEED'&&new URL(item.url).pathname.includes('/p/');
  if(media.media_type!=='VIDEO'||product&&product!=='REELS'&&!feedVideo)return {...base,status:'NOT_REEL_VIDEO'};
  if(!base.media_url_present)return {...base,status:'PROVIDER_NO_STREAM'};
  if(!stream)return {...base,status:'UNVERIFIED_OR_EXPIRED_STREAM'};
  if(!base.provider_media_id)return {...base,status:'INVALID_PROVIDER_MEDIA_ID'};
  // Keep the expiry separately from the URL even when rights prevent playback.
  // This is availability evidence only, not a released stream.
  base.metadata_expires_at=stream.expires_at;
  // API availability is not permission for off-platform public playback or audio.
  if(!rights||rights.id!==item.id||rights.source_url!==item.url||rights.rights_status!=='verified'||rights.authority!=='official_api_authorized'||!['silent','cleared_audio'].includes(rights.audio_rights)||!safeProof(rights.rights_ref)||typeof rights.credit!=='string'||!rights.credit.trim()||rights.credit.length>150||typeof rights.license!=='string'||!rights.license.trim())return {...base,status:'RIGHTS_REVIEW_REQUIRED'};
  const candidate={id:item.id,provider_media_id:base.provider_media_id,source_url:item.url,source_page:item.url,rights_ref:rights.rights_ref,stream_url:stream.url,mime_type:'video/mp4',rights_status:'verified',authority:'official_api_authorized',audio_rights:rights.audio_rights,credit:rights.credit,license:rights.license,verified_at:new Date(now).toISOString(),expires_at:stream.expires_at};
  // Provider thumbnail is never represented as exact first frame. No frame
  // extraction is attempted by this script and no capture rights are inferred.
  return {...base,status:'CANDIDATE_REQUIRES_LIVE_QA',candidate,preview_candidate:poster?{id:item.id,source_url:item.url,poster_url:poster.url,poster_kind:'provider_share_cover',credit:rights.credit,expires_at:poster.expires_at}:null};
}
async function resolve({feed,get,handles=HANDLES,rights={},now=Date.now()}){
  const catalog=feedContract(feed), account=await assignedAccount(get), items=[];
  for(const [id,item] of catalog){
    const handle=handles[id];if(!validHandle(handle)){items.push({id,status:'CREATOR_HANDLE_REQUIRED'});continue;}
    try{const result=await findReel(get,account,handle,id);
      items.push(result.status==='MATCHED'?entryFor(result.media,item,handle,rights[id],now):{id,handle,status:result.status});
    }catch(error){items.push({id,handle,status:'OFFICIAL_API_ERROR',error:/^Graph (?:HTTP|error) [0-9]+$/.test(error.message)?error.message:'Metadata request failed'});}
  }
  return {schema_version:1,source:EXPECTED,account_username:account.username,pilot_count:items.length,qualified:items.filter(i=>i.status==='CANDIDATE_REQUIRES_LIVE_QA').length,items};
}
async function main(){
  const token=process.env.FEEL_MALAWI_META_UNIFIED_TOKEN;
  if(!token)throw Error('BLOCKED: no Meta Unified Login test token configured');
  const feed=JSON.parse(readFileSync('assets/feelmalawi-stories/feed.json','utf8'));
  const handles=process.env.FM_META_CREATOR_MAP?JSON.parse(readFileSync(process.env.FM_META_CREATOR_MAP,'utf8')):HANDLES;
  const rights=process.env.FM_META_RIGHTS_MAP?JSON.parse(readFileSync(process.env.FM_META_RIGHTS_MAP,'utf8')):{};
  const result=await resolve({feed,handles,rights,get:makeRequest(token)});
  // CLI reports statuses only. Candidate URLs may be extracted programmatically
  // in the authorized source-registry pipeline, never automatically published.
  console.log(JSON.stringify({...result,items:result.items.map(({candidate,preview_candidate,...item})=>item)},null,2));
}
if(require.main===module)main().catch(e=>{console.error(/^(?:BLOCKED:|Graph HTTP|Graph error)/.test(e.message)?e.message:'Meta discovery failed');process.exitCode=1;});
module.exports={PILOT,HANDLES,reelId,reelOwner,mediaRef,makeRequest,assignedAccount,feedContract,findReel,entryFor,resolve,catalogContract,verifiedOwner,mergeCreatorIndex,mergeGridOwners,resolveCatalog};


