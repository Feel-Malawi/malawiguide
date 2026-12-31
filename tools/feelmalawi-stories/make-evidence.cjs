'use strict';
// Redacted evidence bridge for the existing Make Facebook-login monitor.
// Input contains only observed official metadata, never a URL to media, token,
// cookie, raw bundle, or rights claim. It cannot change the playback registry.
const {catalogContract,reelId,verifiedOwner}=require('./meta-discovery.cjs');
const validTime=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const canonicalId=v=>typeof v==='string'&&/^[0-9]+$/.test(v);
const ownerName=v=>typeof v==='string'&&/^[a-z0-9._]{1,30}$/i.test(v);
function applyMakeEvidence({feed,creatorIndex={},availability={},evidence,now=Date.now()}){
  if(evidence?.source!=='feelmalawi'||evidence?.scenario_id!=='9514527'||evidence?.mode!=='MAKE_OFFICIAL_METADATA_REDACTED'||!Array.isArray(evidence.observations))throw Error('Unverified Make report');
  const catalog=catalogContract(feed),owners={...creatorIndex},states={...availability},checks=[],seen=new Set();
  const records=[...evidence.observations].sort((a,b)=>Date.parse(a?.checked_at)-Date.parse(b?.checked_at));
  for(const obs of records){
    const item=catalog.get(obs?.id);
    if(!item||reelId(obs.permalink)!==item.id||!ownerName(obs.handle)||!canonicalId(obs.provider_media_id)||!validTime(obs.checked_at)||Date.parse(obs.checked_at)>now||typeof obs.run_id!=='string'||!/^[a-f0-9]{32}$/.test(obs.run_id)||obs.exact_match!==true||obs.post_type!=='VIDEO'||obs.post_product_type!=='REELS'||typeof obs.media_url_present!=='boolean')throw Error('Invalid exact Make observation');
    const key=obs.run_id+':'+item.id;
    if(seen.has(key))throw Error('Duplicate Make observation');seen.add(key);
    const handle=obs.handle.toLowerCase(),oldOwner=owners[item.id],past=states[item.id];
    if(oldOwner&&(oldOwner.state==='CONFLICTING_OWNER'||oldOwner.handle!==handle||oldOwner.url!==item.url)){
      owners[item.id]={state:'CONFLICTING_OWNER',url:item.url};delete states[item.id];checks.push({id:item.id,status:'CONFLICTING_OWNER'});continue;
    }
    if(past&&past.url===item.url&&past.handle===handle&&validTime(past.checked_at)&&Date.parse(past.checked_at)>Date.parse(obs.checked_at))continue;
    if(past?.provider_run_id===obs.run_id&&past.checked_at===obs.checked_at)continue;
    if(past?.provider_media_id&&past.provider_media_id!==obs.provider_media_id){delete states[item.id];checks.push({id:item.id,status:'CONFLICTING_PROVIDER_MEDIA_ID'});continue;}
    if(!verifiedOwner(oldOwner))owners[item.id]={url:item.url,handle,state:'VERIFIED_OFFICIAL_PROVIDER_OWNER'};
    let status='PROVIDER_NO_STREAM',expires=null;
    if(obs.media_url_present){
      if(!validTime(obs.expires_at)||Date.parse(obs.expires_at)<=Date.parse(obs.checked_at))status='UNVERIFIED_OR_EXPIRED_STREAM';
      else {expires=obs.expires_at;status='RIGHTS_REVIEW_REQUIRED';}
    }
    const renewed=!!(expires&&past?.provider_media_id===obs.provider_media_id&&validTime(past.metadata_expires_at)&&Date.parse(expires)>Date.parse(past.metadata_expires_at)&&Date.parse(obs.checked_at)>Date.parse(past.checked_at));
    const lastRenewal=renewed?obs.checked_at:(past?.provider_media_id===obs.provider_media_id&&validTime(past.metadata_renewed_at)?past.metadata_renewed_at:null);
    states[item.id]={id:item.id,url:item.url,handle,status,checked_at:obs.checked_at,provider_media_id:obs.provider_media_id,metadata_expires_at:expires,metadata_renewed_at:lastRenewal,provider_run_id:obs.run_id};
    checks.push({id:item.id,status,metadata_renewed:renewed,metadata_expires_at:expires});
  }
  return {creatorIndex:owners,availability:states,checks};
}
module.exports={applyMakeEvidence};
