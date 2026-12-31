'use strict';
// Tokenless official Instagram oEmbed metadata only. Never fetch the returned
// HTML's assets, execute its markup, request a media URL, or write a release.
const {readFileSync}=require('node:fs');
const {catalogContract}=require('./meta-discovery.cjs');
const GRAPH='https://graph.facebook.com/v27.0/instagram_oembed';
const DAY=86400000,RECHECK=30*DAY,DENIED_RECHECK=7*DAY,MAX=128;
const canonical=/^https:\/\/www\.instagram\.com\/(?:reel|p)\/([A-Za-z0-9_-]{3,64})\/$/;
const exact=(url,id)=>typeof url==='string'&&canonical.exec(url)?.[1]===id;
function catalog(feed){const rows=catalogContract(feed);for(const [id,item] of rows)if(!exact(item.url,id))throw Error('Non-canonical catalog source');return rows;}
function validated(feed,registry,now){
  if(registry?.schema_version!==1||registry?.source!=='feelmalawi'||!Array.isArray(registry.items))throw Error('Invalid embed registry');
  const source=catalog(feed),out=new Map(),seen=new Set();
  for(const entry of registry.items){
    if(!entry||typeof entry.id!=='string'||seen.has(entry.id))throw Error('Duplicate or malformed embed entry');seen.add(entry.id);
    const item=source.get(entry.id),t=Date.parse(entry.checked_at);
    if(!item||item.url!==entry.source_url||!Number.isFinite(t)||t>now)continue;
    if(['official_embed_available','requires_player_qa','provider_link_only','audio_review_required'].includes(entry.status)&&exact(entry.provider_permalink,entry.id)){
      const qa=Date.parse(entry.qa_checked_at),qvalid=Number.isFinite(qa)&&qa<=now;
      const eligible=qvalid&&entry.player_qa==='in_site_play_control_observed'&&['original_audio_label','no_named_music_shown'].includes(entry.audio_observation);
      const status=entry.status==='official_embed_available'&&!eligible?'requires_player_qa':entry.status;
      out.set(entry.id,{id:entry.id,source_url:item.url,status,provider_permalink:entry.provider_permalink,checked_at:entry.checked_at,...(qvalid&&['in_site_play_control_observed','external_link_only'].includes(entry.player_qa)&&['original_audio_label','no_named_music_shown','named_audio_unverified'].includes(entry.audio_observation)?{player_qa:entry.player_qa,qa_checked_at:entry.qa_checked_at,audio_observation:entry.audio_observation}:{})});
    }
    else if(entry.status==='permission_denied')out.set(entry.id,{id:entry.id,source_url:item.url,status:entry.status,checked_at:entry.checked_at});
  }return out;
}
function observation(item,response,now){
  const rec={id:item.id,source_url:item.url,checked_at:new Date(now).toISOString()};
  if(response?.error?.code===200)return {...rec,status:'permission_denied'};
  if(response?.error||response?.provider_name!=='Instagram'||response?.type!=='rich'||typeof response.html!=='string'||/<(?:video|source|iframe|script)\b/i.test(response.html))return null;
  const matches=[...response.html.matchAll(/<blockquote\b[^>]*\bdata-instgrm-permalink="([^"]+)"/gi)];
  if(matches.length!==1)return null;
  try{
    const u=new URL(matches[0][1].replace(/&amp;/g,'&')),clean=u.origin+u.pathname;
    if(u.username||u.password||u.port||u.hash||!exact(clean,item.id)||[...u.searchParams.keys()].some(k=>!['utm_source','utm_campaign'].includes(k)))return null;
    return {...rec,status:'requires_player_qa',provider_permalink:clean};
  }catch{return null;}
}
async function officialGet(item,fetcher=globalThis.fetch){
  if(!exact(item.url,item.id))throw Error('Invalid source');
  const endpoint=new URL(GRAPH);endpoint.searchParams.set('url',item.url);endpoint.searchParams.set('omitscript','true');endpoint.searchParams.set('hidecaption','true');
  const response=await fetcher(endpoint,{method:'GET',redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
  if(response.status===429||response.status>=500)throw Error('Provider limit or temporary error');
  return response.json();
}
async function check({feed,registry,get=officialGet,now=Date.now(),limit=MAX}){
  if(!Number.isInteger(limit)||limit<0||limit>MAX)throw Error('Invalid metadata request budget');
  const rows=catalog(feed),out=validated(feed,registry,now);
  const due=[...rows.values()].filter(item=>{const old=out.get(item.id);return !old||now-Date.parse(old.checked_at)>=(old.status==='permission_denied'?DENIED_RECHECK:RECHECK);});
  due.sort((a,b)=>(Date.parse(out.get(a.id)?.checked_at)||0)-(Date.parse(out.get(b.id)?.checked_at)||0));
  let requests=0,transient=0;
  for(const item of due.slice(0,limit)){
    requests++;try{const next=observation(item,await get(item),now);if(next){const old=out.get(item.id);out.set(item.id,next.status==='requires_player_qa'&&old?.provider_permalink===next.provider_permalink?{...old,checked_at:next.checked_at}:next);}else transient++;}catch{transient++;break;}
  }
  return {catalog_count:rows.size,requests,transient,remaining_due:due.length-requests,draft:{schema_version:1,source:'feelmalawi',provider:'instagram_oembed',items:[...rows.keys()].map(id=>out.get(id)).filter(Boolean)}};
}
async function main(){
  const read=p=>JSON.parse(readFileSync(p,'utf8')),feed=read('assets/feelmalawi-stories/feed.json'),registry=read('assets/feelmalawi-stories/embeds.json');
  const result=await check({feed,registry,limit:process.argv.includes('--check')?MAX:0});
  console.log(JSON.stringify(result,null,2));
}
if(require.main===module)main().catch(()=>{console.error('BLOCKED: Instagram embed metadata check');process.exitCode=1;});
module.exports={check,observation,officialGet};
