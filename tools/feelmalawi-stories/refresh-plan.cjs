'use strict';
// Reuse the V12 registry and the official Meta metadata adapter. No media GETs,
// scraping, new sources, automatic publication, video storage, or scheduler.
const {readFileSync,writeFileSync,mkdirSync,renameSync,realpathSync,existsSync}=require('node:fs');
const path=require('node:path');
const {PILOT,feedContract,catalogContract,verifiedOwner,mergeCreatorIndex,mergeGridOwners,resolveCatalog,mediaRef,resolve,makeRequest}=require('./meta-discovery.cjs');
const {applyMakeEvidence}=require('./make-evidence.cjs');
const AHEAD=6*60*60*1000, CADENCE=60*60*1000, DAY=24*60*60*1000;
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
function plan({feed,registry,now=Date.now(),scope='pilot'}){
  const catalog=scope==='catalog'?catalogContract(feed):feedContract(feed), records=registryMap(registry), items=[];
  for(const [id,item] of catalog){const e=records.get(id);
    if(!e){items.push({id,status:'NO_RELEASED_ORIGINAL'});continue;}
    if(!approved(e,item)){items.push({id,status:'RELEASE_OR_RIGHTS_GATE_REQUIRED'});continue;}
    const expires=expiry(e,now);
    if(!expires){items.push({id,status:'EXPIRED_OR_INVALID',due:true});continue;}
    const renewAt=expires-AHEAD;
    items.push({id,status:renewAt<=now?'REFRESH_DUE':'FRESH',due:renewAt<=now,expires_at:iso(expires),renew_at:iso(renewAt)});
  }
  const due=items.filter(x=>x.due).length;
  return {source:'feelmalawi',...(scope==='catalog'?{catalog_count:items.length}:{pilot_count:items.length}),refresh_due:due,poll_interval_minutes:CADENCE/60000,refresh_margin_hours:AHEAD/3600000,items};
}
// Reconciliation is a pure candidate computation. Never creates or releases a
// new original from discovery results, never promotes a share cover as frame 0.
// Until the initial five-Reel release and physical iPhone QA are recorded, it
// cannot produce an eligible update. A revoked/omitted stream is quarantined.
function reconcile({feed,registry,discovery,now=Date.now(),scope='pilot'}){
  const catalog=scope==='catalog'?catalogContract(feed):feedContract(feed),registered=registryMap(registry);
  if(discovery?.source!=='feelmalawi'||discovery?.account_username!=='feelmalawi'||!Array.isArray(discovery.items))throw Error('Unverified discovery source');
  const results=new Map();for(const r of discovery.items){if(!r||!catalog.has(r.id)||results.has(r.id))throw Error('Invalid discovery results');results.set(r.id,r);}
  const draft=[],events=[];
  const transient=new Set(['OFFICIAL_API_ERROR','PAGE_LIMIT','INVALID_CURSOR','REQUEST_BUDGET_EXHAUSTED','INVALID_PROVIDER_RESPONSE']);
  for(const e of registry.items){
    const item=catalog.get(e.id);if(!item){if(scope==='catalog'&&(feed.suppressed_ids||[]).includes(e.id)){events.push({id:e.id,status:'QUARANTINE_SUPPRESSED'});continue;}draft.push(e);continue;}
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
  for(const id of catalog.keys())if(!registered.has(id))events.push({id,status:'NO_AUTOMATIC_INITIAL_RELEASE'});
  return {draft_registry:{...registry,items:draft},events};
}
// Source availability is an independent, redacted negative cache. A definitive
// absent stream is preview-only. Periodically recheck bounded metadata so a
// changed provider policy can be observed without repeating identical daily calls.
const NO_STREAM=new Set(['PROVIDER_NO_STREAM','NOT_REEL_VIDEO','PROVIDER_ACCOUNT_UNSUPPORTED']);
const HISTORICAL_UNAVAILABLE=new Set(['HISTORICAL_NO_STREAM_RETURNED','HISTORICAL_ACCOUNT_UNSUPPORTED']);
// Original Reel metadata attempts from the Make history on 30 Dec 2026.
// A historical no-stream result does not prove that the exact post was found.
// The corresponding canonical HQ event is africa-guide-gallery-stream-scheduled-20261230-b36f8806.
// A seed is only effective if the verified Saved export confirms the same owner.
const initialAvailability=Object.freeze(Object.fromEntries([
  ['De9L58jRu2w','debsandidge','HISTORICAL_NO_STREAM_RETURNED','2026-12-30T17:22:31Z'],
  ['DgyTJvnAJ6I','natgeo','HISTORICAL_NO_STREAM_RETURNED','2026-12-30T17:26:24Z'],
  ['Dhh-SzmtvAx','nana_worldwide','HISTORICAL_NO_STREAM_RETURNED','2026-12-30T17:23:31Z'],
  ['DhiRpzSgpeu','ole_shukur_','HISTORICAL_ACCOUNT_UNSUPPORTED','2026-12-30T17:19:09Z']
].map(([id,handle,status,checked_at])=>[id,Object.freeze({id,url:`https://www.instagram.com/reel/${id}/`,handle,status,checked_at})])));
function cachedUnavailable(item,creatorIndex,previousAvailability,now=Date.now()){
  const past=previousAvailability?.[item.id],owner=creatorIndex[item.id];
  if(!past||!(NO_STREAM.has(past.status)||HISTORICAL_UNAVAILABLE.has(past.status))||past.url!==item.url||!verifiedOwner(owner)||owner.url!==item.url||past.handle!==owner.handle||!validTime(past.checked_at))return false;
  const age=now-Date.parse(past.checked_at),ttl=HISTORICAL_UNAVAILABLE.has(past.status)?DAY:past.status==='PROVIDER_ACCOUNT_UNSUPPORTED'?30*DAY:7*DAY;
  return age>=0&&age<ttl;
}
function cachedFreshMetadata(item,creatorIndex,availability,now=Date.now()){
  const past=availability?.[item.id],owner=creatorIndex[item.id];
  return !!(past&&verifiedOwner(owner)&&owner.url===item.url&&past.url===item.url&&past.handle===owner.handle&&past.status==='RIGHTS_REVIEW_REQUIRED'&&/^[0-9]+$/.test(past.provider_media_id||'')&&validTime(past.checked_at)&&Date.parse(past.checked_at)<=now&&validTime(past.metadata_expires_at)&&Date.parse(past.metadata_expires_at)>now+AHEAD);
}
function updateAvailability({feed,creatorIndex,previousAvailability={},discovery,now=Date.now()}){
  const catalog=catalogContract(feed),index=Object.create(null);
  for(const [id,item] of catalog){
    const old=previousAvailability[id],owner=creatorIndex[id];
    if(old&&old.url===item.url&&verifiedOwner(owner)&&owner.url===item.url&&old.handle===owner.handle&&validTime(old.checked_at)&&typeof old.status==='string'){
      const restored={id,url:item.url,handle:owner.handle,status:old.status,checked_at:old.checked_at};
      // Allowlist redacted fields; a catalog run must not erase the exact Make
      // observation merely because it was not due for another provider query.
      if(/^[0-9]+$/.test(old.provider_media_id||''))restored.provider_media_id=old.provider_media_id;
      if(/^[a-f0-9]{32}$/.test(old.provider_run_id||''))restored.provider_run_id=old.provider_run_id;
      if(restored.provider_media_id&&validTime(old.metadata_expires_at)&&Date.parse(old.metadata_expires_at)>Date.parse(old.checked_at)){
        restored.metadata_expires_at=old.metadata_expires_at;
        if(validTime(old.metadata_renewed_at)&&Date.parse(old.metadata_renewed_at)<=Date.parse(old.checked_at))restored.metadata_renewed_at=old.metadata_renewed_at;
      }
      if(validTime(old.last_attempt_at)&&typeof old.last_attempt_status==='string'){restored.last_attempt_at=old.last_attempt_at;restored.last_attempt_status=old.last_attempt_status;}
      index[id]=restored;
    }
  }
  for(const result of discovery.items||[]){
    const item=catalog.get(result.id),owner=creatorIndex[result.id];
    if(!item||!verifiedOwner(owner)||result.handle!==owner.handle)continue;
    // Track attempted groups for fair rotation. Budget-skipped items have not
    // been checked; never mark them as attempted or unavailable.
    if(NO_STREAM.has(result.status)||result.exact_match||['OFFICIAL_API_ERROR','NOT_FOUND','PAGE_LIMIT','INVALID_CURSOR','INVALID_PROVIDER_RESPONSE','CREATOR_NOT_VERIFIED','AMBIGUOUS_MATCH'].includes(result.status)){
      const old=index[result.id],exact=result.exact_match===true&&/^[0-9]+$/.test(result.provider_media_id||'');
      if(!exact&&old?.provider_media_id&&!NO_STREAM.has(result.status)){
        // A failed lookup is not evidence that an earlier exact observation
        // changed. Record the attempt for fair scheduling without erasing it.
        index[result.id]={...old,last_attempt_at:iso(now),last_attempt_status:result.status};continue;
      }
      const next={id:result.id,url:item.url,handle:owner.handle,status:result.status,checked_at:iso(now)};
      if(exact){
        next.provider_media_id=result.provider_media_id;
        if(result.valid_stream_ref&&validTime(result.metadata_expires_at)&&Date.parse(result.metadata_expires_at)>now&&['RIGHTS_REVIEW_REQUIRED','CANDIDATE_REQUIRES_LIVE_QA'].includes(result.status)){
          next.metadata_expires_at=result.metadata_expires_at;
          if(old?.provider_media_id===next.provider_media_id&&validTime(old.metadata_expires_at)){
            if(Date.parse(next.metadata_expires_at)>Date.parse(old.metadata_expires_at)&&Date.parse(next.checked_at)>Date.parse(old.checked_at))next.metadata_renewed_at=next.checked_at;
            else if(validTime(old.metadata_renewed_at))next.metadata_renewed_at=old.metadata_renewed_at;
          }
        }
      }
      index[result.id]=next;
    }
  }
  return index;
}
// Reuses the existing playback registry, rights gate and feed. This computes a
// private daily discovery/renewal draft; it does not fetch any media bytes.
async function dailyCatalog({feed,registry,report,previousCreatorIndex={},previousAvailability=initialAvailability,rights={},get,maxRequests=200,maxPagesPerCreator=10,now=Date.now(),dailyDiscovery=true}){
  const creatorIndex=mergeCreatorIndex(report,previousCreatorIndex), p=plan({feed,registry,scope:'catalog',now});
  // Renew due existing releases first, then discover new saved records once per day.
  // Grouping by author means the same provider page services many saved Reels.
  const due=p.items.filter(x=>x.due).sort((a,b)=>(a.expires_at||'').localeCompare(b.expires_at||''));
  const catalog=catalogContract(feed);
  const lastManaged=x=>{const old=previousAvailability[x.id],item=catalog.get(x.id),owner=creatorIndex[x.id];return old&&old.url===item.url&&verifiedOwner(owner)&&old.handle===owner.handle&&validTime(old.checked_at)?Math.max(Date.parse(old.checked_at),validTime(old.last_attempt_at)?Date.parse(old.last_attempt_at):0):0;};
  const undiscovered=p.items.filter(x=>dailyDiscovery&&['NO_RELEASED_ORIGINAL','RELEASE_OR_RIGHTS_GATE_REQUIRED'].includes(x.status)).sort((a,b)=>lastManaged(a)-lastManaged(b));
  const skipped=undiscovered.filter(x=>cachedUnavailable(catalog.get(x.id),creatorIndex,previousAvailability,now));
  const fresh=undiscovered.filter(x=>!rights[x.id]&&cachedFreshMetadata(catalog.get(x.id),creatorIndex,previousAvailability,now));
  const skipIds=new Set([...skipped,...fresh].map(x=>x.id));
  const selectedIds=[...due.map(x=>x.id),...undiscovered.filter(x=>!skipIds.has(x.id)).map(x=>x.id)];
  const ranks=new Map(selectedIds.map((id,i)=>[id,i]));
  const orderedFeed={...feed,items:[...feed.items].sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity))};
  const discovery=await resolveCatalog({feed:orderedFeed,creatorIndex,get,rights,selectedIds,maxRequests,maxPagesPerCreator,now});
  const renewal=reconcile({feed,registry,discovery,scope:'catalog',now});
  const availability=updateAvailability({feed,creatorIndex,previousAvailability,discovery,now});
  return {creatorIndex,availability,previewOnlySkipped:skipped.map(x=>x.id),freshMetadataSkipped:fresh.map(x=>x.id),plan:p,discovery,renewal};
}
// Report exact inventory without a credential, provider/media requests or URL
// exposure. Distinguish release record, live provider evidence and physical QA.
function catalogInventory({feed,registry,creatorIndex={},availability={},now=Date.now()}){
  const catalog=catalogContract(feed),records=registryMap(registry),groups=new Set(),items=[];
  for(const [id,item] of catalog){
    const owner=creatorIndex[id],known=verifiedOwner(owner)&&owner.url===item.url;
    if(known)groups.add(owner.handle.toLowerCase());
    const old=availability[id],status=known&&old?.url===item.url&&old.handle===owner.handle&&validTime(old.checked_at)?old.status:'NO_PROVIDER_RESULT';
    const release=records.get(id),valid=approved(release,item)&&!!expiry(release,now);
    const metadataExpiry=known&&old?.url===item.url&&old.handle===owner.handle&&validTime(old.metadata_expires_at)?old.metadata_expires_at:null;
    const metadataCurrent=!!metadataExpiry&&Date.parse(metadataExpiry)>now;
    items.push({id,owner_verified:known,provider_status:status,provider_metadata_state:metadataExpiry?(metadataCurrent?'SIGNED_METADATA_CURRENT':'SIGNED_METADATA_EXPIRED'):'NO_SIGNED_METADATA',...(metadataExpiry?{metadata_expires_at:metadataExpiry}:{}),...(validTime(old?.metadata_renewed_at)&&metadataCurrent?{metadata_renewed_at:old.metadata_renewed_at}:{}),release_status:valid?'VALID_RELEASE_RECORD':release?'INVALID_OR_UNVERIFIED_RELEASE':'NO_RELEASED_ORIGINAL'});
  }
  return {source:'feelmalawi',mode:'INVENTORY_ONLY_NO_NETWORK',catalog_count:items.length,creator_count:groups.size,owners_verified:items.filter(x=>x.owner_verified).length,release_records:items.filter(x=>x.release_status!=='NO_RELEASED_ORIGINAL').length,valid_release_records:items.filter(x=>x.release_status==='VALID_RELEASE_RECORD').length,provider_results:items.filter(x=>x.provider_status!=='NO_PROVIDER_RESULT').length,signed_metadata_current:items.filter(x=>x.provider_metadata_state==='SIGNED_METADATA_CURRENT').length,metadata_renewals_verified:items.filter(x=>x.metadata_renewed_at).length,items};
}
async function main(){
  if(process.argv.includes('--inventory')){
    const read=p=>JSON.parse(readFileSync(p,'utf8'));
    const feed=read(process.env.FM_CATALOG_FEED||'assets/feelmalawi-stories/feed.json'),registry=read(process.env.FM_CATALOG_REGISTRY||'assets/feelmalawi-stories/playback.json');
    const dir=process.env.FM_CATALOG_PRIVATE_DIR;
    const optional=name=>dir&&existsSync(path.join(dir,name))?read(path.join(dir,name)):{};
    let creatorIndex=optional('creator-index.json'),availability=optional('availability-index.json');
    if(process.env.FM_META_GRID_OBSERVATIONS)creatorIndex=mergeGridOwners(feed,creatorIndex,read(process.env.FM_META_GRID_OBSERVATIONS));
    if(process.env.FM_MAKE_EVIDENCE){const r=applyMakeEvidence({feed,creatorIndex,availability,evidence:read(process.env.FM_MAKE_EVIDENCE)});creatorIndex=r.creatorIndex;availability=r.availability;}
    console.log(JSON.stringify(catalogInventory({feed,registry,creatorIndex,availability}),null,2));return;
  }
  if(process.argv.includes('--catalog')){
    const token=process.env.FEEL_MALAWI_META_UNIFIED_TOKEN;
    const reportPath=process.env.FM_META_SAVED_REPORT,privatePath=process.env.FM_CATALOG_PRIVATE_DIR;
    if(!token||!reportPath||!privatePath){console.log(JSON.stringify({source:'feelmalawi',status:'BLOCKED_CATALOG_RUNTIME_CONFIGURATION',requires:['FEEL_MALAWI_META_UNIFIED_TOKEN','FM_META_SAVED_REPORT','FM_CATALOG_PRIVATE_DIR']}));process.exitCode=2;return;}
    // Signed URLs and private export provenance never belong to the site repository.
    const repo=realpathSync(path.resolve(__dirname,'../..')),dir=path.resolve(privatePath);
    const insideRepo=p=>p===repo||p.startsWith(repo+path.sep);
    if(insideRepo(dir))throw Error('Private directory must be outside the repository');
    mkdirSync(dir,{recursive:true,mode:0o700});
    if(insideRepo(realpathSync(dir)))throw Error('Private directory cannot resolve into repository');
    const indexPath=path.join(dir,'creator-index.json'),availabilityPath=path.join(dir,'availability-index.json'),read=p=>JSON.parse(readFileSync(p,'utf8'));
    const feed=read(process.env.FM_CATALOG_FEED||'assets/feelmalawi-stories/feed.json');
    const registry=read(process.env.FM_CATALOG_REGISTRY||'assets/feelmalawi-stories/playback.json');
    const report=read(reportPath);let previousAvailability=existsSync(availabilityPath)?read(availabilityPath):initialAvailability;
    let previousCreatorIndex=existsSync(indexPath)?read(indexPath):{};
    if(process.env.FM_META_GRID_OBSERVATIONS)previousCreatorIndex=mergeGridOwners(feed,previousCreatorIndex,read(process.env.FM_META_GRID_OBSERVATIONS));
    if(process.env.FM_MAKE_EVIDENCE){const r=applyMakeEvidence({feed,creatorIndex:previousCreatorIndex,availability:previousAvailability,evidence:read(process.env.FM_MAKE_EVIDENCE)});previousCreatorIndex=r.creatorIndex;previousAvailability=r.availability;}
    const rights=process.env.FM_META_RIGHTS_MAP?read(process.env.FM_META_RIGHTS_MAP):{};
    const r=await dailyCatalog({feed,registry,report,previousCreatorIndex,previousAvailability,rights,get:makeRequest(token),maxRequests:Number(process.env.FM_META_MAX_REQUESTS||200),maxPagesPerCreator:Number(process.env.FM_META_MAX_PAGES_PER_CREATOR||10),dailyDiscovery:!process.argv.includes('--renew-only')});
    const save=(file,data)=>{const target=path.join(dir,file),tmp=target+'.'+process.pid+'.tmp';writeFileSync(tmp,JSON.stringify(data,null,2)+'\n',{mode:0o600,flag:'wx'});renameSync(tmp,target);};
    save('creator-index.json',r.creatorIndex);save('availability-index.json',r.availability);save('playback-draft.json',r.renewal.draft_registry);
    const redacted={...r.discovery,items:r.discovery.items.map(({candidate,preview_candidate,...item})=>item),events:r.renewal.events,preview_only_skipped:r.previewOnlySkipped.length,fresh_metadata_skipped:r.freshMetadataSkipped.length,status:'PRIVATE_DRAFT_NO_RELEASE'};
    save('last-run.json',redacted);console.log(JSON.stringify({status:redacted.status,catalog_count:redacted.catalog_count,processed:redacted.processed,creators:redacted.creators,requests:redacted.requests,qualified:redacted.qualified,preview_only_skipped:redacted.preview_only_skipped,fresh_metadata_skipped:redacted.fresh_metadata_skipped}));return;
  }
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
module.exports={AHEAD,CADENCE,plan,reconcile,dailyCatalog,cachedUnavailable,updateAvailability,initialAvailability,catalogInventory};

