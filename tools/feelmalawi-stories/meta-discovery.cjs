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
  const base={id:item.id,handle,provider_media_id:/^[0-9]+$/.test(media.id)?media.id:null,exact_match:true,media_url_present:typeof media.media_url==='string'&&!!media.media_url,valid_stream_ref:!!stream,provider_cover_present:!!poster,first_frame_verified:false};
  if(media.media_type!=='VIDEO'||media.media_product_type&&media.media_product_type!=='REELS')return {...base,status:'NOT_REEL_VIDEO'};
  if(!base.media_url_present)return {...base,status:'PROVIDER_NO_STREAM'};
  if(!stream)return {...base,status:'UNVERIFIED_OR_EXPIRED_STREAM'};
  // API availability is not permission for off-platform public playback or audio.
  if(!rights||rights.id!==item.id||rights.source_url!==item.url||rights.rights_status!=='verified'||rights.authority!=='official_api_authorized'||!['silent','cleared_audio'].includes(rights.audio_rights)||!safeProof(rights.rights_ref)||typeof rights.credit!=='string'||!rights.credit.trim()||rights.credit.length>150||typeof rights.license!=='string'||!rights.license.trim())return {...base,status:'RIGHTS_REVIEW_REQUIRED'};
  const candidate={id:item.id,source_url:item.url,source_page:item.url,rights_ref:rights.rights_ref,stream_url:stream.url,mime_type:'video/mp4',rights_status:'verified',authority:'official_api_authorized',audio_rights:rights.audio_rights,credit:rights.credit,license:rights.license,verified_at:new Date(now).toISOString(),expires_at:stream.expires_at};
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
module.exports={PILOT,HANDLES,reelId,reelOwner,mediaRef,makeRequest,assignedAccount,feedContract,findReel,entryFor,resolve};
