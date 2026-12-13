(()=>{'use strict';
const base=new URL('./',document.currentScript.src),root=document.querySelector('header.top');if(!root||document.querySelector('#mg-live-bar'))return;
const el=(tag,text,cls)=>{let n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n},append=(p,...children)=>{p.append(...children);return p};
const link=(text,url)=>{let n=el('a',text);try{const u=new URL(url);if(u.protocol==='https:'){n.href=u.href;n.target='_blank';n.rel='noopener noreferrer'}}catch{}return n};
const v=(x,s='')=>x==null?'—':String(x)+s,cat=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Blantyre',dateStyle:'medium',timeStyle:'short'}).format(new Date(t)),clock=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Blantyre',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date());

const bar=el('aside');bar.id='mg-live-bar';bar.setAttribute('aria-label','Malawi LIVE weather');
// Existing forecast points, in header priority order; no new data requests.
const primary=[["likoma","Likoma"],["lilongwe","Lilongwe"],["mangochi","Mangochi"],["cape-maclear","Cape Maclear"],["blantyre","Blantyre"],["liwonde","Liwonde"],["mulanje","Mulanje"],["nkhata-bay","Nkhata Bay"],["zomba","Zomba"],["senga-bay","Senga Bay"],["nyika","Nyika"],["karonga","Karonga"],["chintheche","Chintheche"],["majete","Majete"],["viphya","Viphya"],["nkhotakota","Nkhotakota"]];
const open=el('button',null,'ml-header-toggle');open.type='button';open.setAttribute('aria-expanded','false');open.setAttribute('aria-controls','ml-weather-dropdown');open.setAttribute('aria-label','Malawi LIVE — open all weather forecasts');
const liveLabel=el('span',null,'ml-live-label'),dot=el('span',null,'ml-live-dot');dot.setAttribute('aria-hidden','true');append(liveLabel,dot,el('span','MALAWI LIVE'),el('span','⌄','ml-header-arrow'));
const summary=el('span',null,'ml-header-summary'),summaryCells=new Map();
for(const [id,name] of primary){const c=el('span',null,'ml-header-cell'),n=el('span',name),t=el('b','—');c.dataset.forecastId=id;c.hidden=true;append(c,n,t);summary.append(c);summaryCells.set(id,t)}
append(open,liveLabel,summary);
const dropdown=el('div',null,'ml-weather-dropdown');dropdown.id='ml-weather-dropdown';dropdown.hidden=true;dropdown.setAttribute('aria-label','Weather across Malawi');
const time=el('span','','ml-clock'),ddHead=el('div',null,'ml-dropdown-heading'),ddStatus=el('p','Forecast data loading','ml-dropdown-status'),ddGrid=el('div',null,'ml-dropdown-grid'),ddFull=el('button','Full weather, map & travel outlook','ml-dropdown-full');ddFull.type='button';append(ddHead,el('strong','Weather across Malawi'),time);append(dropdown,ddHead,ddStatus,ddGrid,ddFull);append(bar,open,dropdown);
const tools=root.querySelector('.tools');if(tools)tools.before(bar);else root.append(bar);
/* Responsive header: measure available space, including actual label/temperature widths. */
const headerFitStyle=el('style');headerFitStyle.id='ml-responsive-header-style';headerFitStyle.textContent=`
body[data-header-state] #mg-live-bar{flex:1 1 0%;max-width:none;margin:0;min-width:0}
#mg-live-bar .ml-header-summary{display:flex;align-items:center;justify-content:space-evenly;flex-wrap:nowrap;width:100%;min-width:0;overflow:hidden;gap:5px}
#mg-live-bar .ml-header-summary>.ml-header-cell{flex:0 0 auto;min-width:max-content}
#mg-live-bar .ml-header-summary>.ml-header-cell[hidden]{display:none!important}
`;document.head.append(headerFitStyle);
function fitHeaderWeather(){
 const cells=Array.from(summary.children),available=summary.clientWidth;
 if(!available)return;
 // Temporarily reveal every cell to measure intrinsic widths before hiding overflow.
 for(const c of cells)c.hidden=false;
 const gap=parseFloat(getComputedStyle(summary).columnGap)||0;
 const widths=cells.map(c=>c.getBoundingClientRect().width);
 let used=0,count=0;
 for(let i=0;i<cells.length;i++){const cost=widths[i]+(count?gap:0);if(used+cost>available+0.01)break;used+=cost;count++}
 for(let i=0;i<cells.length;i++)cells[i].hidden=i>=count;
 summary.dataset.visibleCount=String(count);
}
let headerFitFrame=0;
function queueHeaderFit(){if(headerFitFrame)return;headerFitFrame=requestAnimationFrame(()=>{headerFitFrame=0;fitHeaderWeather()})}
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(queueHeaderFit);observer.observe(summary)}
window.addEventListener('resize',queueHeaderFit,{passive:true});
document.fonts?.ready.then(queueHeaderFit);queueHeaderFit();
const setDropdown=(value,focus=false)=>{dropdown.hidden=!value;open.setAttribute('aria-expanded',String(value));if(focus)open.focus()};
open.onclick=()=>setDropdown(dropdown.hidden);ddFull.onclick=()=>{setDropdown(false);openLive(null,'ml-weather')};
document.addEventListener('pointerdown',e=>{if(!dropdown.hidden&&!bar.contains(e.target))setDropdown(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dropdown.hidden){setDropdown(false,true);e.preventDefault()}});
window.addEventListener('hashchange',()=>setDropdown(false));
new MutationObserver(()=>{if(document.body.dataset.headerState==='transparent'||root.hasAttribute('inert'))setDropdown(false)}).observe(document.body,{attributes:true,attributeFilter:['data-header-state']});
const zoneClockFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Blantyre',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const zoneDateFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Blantyre',weekday:'short',day:'numeric',month:'short',year:'numeric'});
function updateClocks(){const now=new Date(),date=zoneDateFmt.format(now),hm=zoneClockFmt.format(now)+' CAT';time.textContent=hm;for(const t of document.querySelectorAll('[data-ml-zone-time]')){t.textContent=hm;t.dateTime=now.toISOString()}for(const d of document.querySelectorAll('[data-ml-zone-date]'))d.textContent=date}
updateClocks();setInterval(updateClocks,1000);

const modal=el('dialog');modal.id='mg-live-panel';modal.setAttribute('aria-labelledby','ml-title');const header=el('div',null,'ml-head'),heading=el('h2','Malawi LIVE');heading.id='ml-title';const close=el('button','Close');append(header,heading,close);const body=el('div',null,'ml-body');append(modal,header,body);document.body.append(modal);close.onclick=()=>modal.close();



/* Malawi LIVE / V7 simultaneous cinematic streams and optional additional cameras. */
const mlCameras=[["Majete · Camera 1","6qaePuLvLQU","https://www.youtube.com/watch?v=6qaePuLvLQU"],["Majete · Camera 2","s4HYejcrzm4","https://www.youtube.com/watch?v=s4HYejcrzm4"],["Thawale Lodge · Waterhole","l4BNvBiSWWM","https://www.youtube.com/watch?v=l4BNvBiSWWM"]];
const mlCameraExtras=[["Majete · Camera 3","0haKdA9WqWk","https://www.youtube.com/watch?v=0haKdA9WqWk"],["Majete · Camera 4","k8wjEq3SPwI","https://www.youtube.com/watch?v=k8wjEq3SPwI"],["Majete · Camera 5","05YGfCCZQ6A","https://www.youtube.com/watch?v=05YGfCCZQ6A"],["Majete · Camera 6","BF_avKDJd-k","https://www.youtube.com/watch?v=BF_avKDJd-k"],["Majete Watch · AI Auto-Switch","mNxI6aPshXk","https://www.youtube.com/watch?v=mNxI6aPshXk"]];
let mlCameraQueued=false;
const mlCameraViews=new Set();
const mlCameraStyle=el('style');mlCameraStyle.textContent=`
#app .mg7-watch{background:#fff;color:#173e32}
#app .mg7-watch .mg7-overline,#app .mg7-watch .mg7-textlink,#app .mg7-watch figcaption{color:#173e32}
#app .mg7-live-camera-section{box-sizing:border-box;max-width:none;width:100%;margin:0;padding:clamp(45px,7vw,100px) 5vw 36px;background:#173e32;color:#fff}
#app .mg7-live-camera-section h2{font-size:clamp(48px,7vw,100px);line-height:1.04}
#app .mg7-live-camera-section .mg7-overline{color:#e0bb82}
.ml-camera-live-title{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.ml-camera-live-indicator{display:inline-flex;align-items:center;gap:7px;white-space:nowrap;color:#c82336;font:750 13px/1 system-ui;letter-spacing:.1em;vertical-align:middle}
.ml-camera-live-indicator:before{content:'';display:block;width:10px;height:10px;border-radius:50%;background:#ff3347;box-shadow:0 0 0 3px #ff334726}
#app .mg7-live-camera-section .ml-camera-live-indicator{color:#ffabb2}
.ml-camera-feed{display:block;min-width:0;margin:20px 0;color:inherit}
#app .ml-camera-feed{position:relative;left:50%;transform:translateX(-50%);width:var(--ml-camera-viewport,100vw);max-width:none;margin-inline:0}
#mg-live-panel .ml-camera-feed{width:calc(100% + clamp(32px,8vw,72px));margin-inline:calc(-1 * clamp(16px,4vw,36px))}
.ml-camera-item{margin:0 0 22px;min-width:0}
.ml-camera-feed .ml-camera-screen{position:relative;width:100%;aspect-ratio:16/9;min-height:200px;max-height:max(200px,78svh);background:#101510;color:white;display:grid;place-items:center;overflow:hidden;text-align:center}
.ml-camera-feed iframe{position:absolute;inset:0;width:100%;height:100%;display:block;border:0}
.ml-camera-feed .ml-camera-placeholder{padding:18px;max-width:100%;font-size:14px}
.ml-camera-placeholder a{color:white;text-decoration:underline}.ml-camera-consent-button{display:inline-block;background:#fff;color:#173e32;border:0;border-radius:4px;padding:12px 18px;font:inherit;cursor:pointer;min-height:44px}
.ml-camera-meta{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px max(16px,5vw);min-width:0}
.ml-camera-meta h3{margin:0;font:700 clamp(18px,2.4vw,28px)/1.2 system-ui}
.ml-camera-meta a{flex-shrink:0;font-size:12px;color:inherit;text-decoration:underline}
.ml-camera-options{padding:0;border-top:1px solid currentColor;border-bottom:1px solid currentColor;margin-bottom:16px}
.ml-camera-options>summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:20px max(16px,5vw);font:700 clamp(20px,3vw,30px)/1.2 system-ui;cursor:pointer;list-style:none}
.ml-camera-options>summary::-webkit-details-marker{display:none}.ml-camera-options>summary::after{content:'⌄';font-size:28px;line-height:1;transition:transform .2s}.ml-camera-options[open]>summary::after{transform:rotate(180deg)}.ml-camera-options>summary:focus-visible{outline:2px solid currentColor;outline-offset:-4px}
.ml-camera-options:not([open])>.ml-camera-extra-list{display:none}.ml-camera-extra-list{padding-top:8px}

.ml-camera-feed .ml-camera-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:0 max(16px,5vw) 12px;font-size:12px}
.ml-camera-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:0 max(16px,5vw) 12px}.ml-camera-controls button{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:4px;padding:8px 12px;cursor:pointer;min-height:44px;touch-action:manipulation}.ml-camera-controls a{font-size:12px;color:inherit;text-decoration:underline}
.ml-camera-controls[hidden],.ml-camera-screen[data-state=disabled]{display:none!important}.ml-camera-feed .ml-camera-item:has(.ml-camera-screen[data-state=disabled]){margin-bottom:0}.ml-camera-social{max-width:1420px;margin:20px auto;padding:0 5vw}
@media(max-width:600px){#app .mg7-live-camera-section{padding:48px 20px 24px}#app .mg7-live-camera-section h2{font-size:51px}.ml-camera-item{margin-bottom:16px}.ml-camera-meta{padding:10px 16px}.ml-camera-feed .ml-camera-screen{min-height:200px}.ml-camera-meta a{font-size:11px}}
`;document.head.append(mlCameraStyle);
const mlCameraConsent=()=>{try{return typeof window.fmExternalMediaPreference==='boolean'?window.fmExternalMediaPreference:localStorage.getItem('mg4-external-media-consent')==='true'}catch{return window.fmExternalMediaPreference===true}};
const mlCameraMotion=()=>!document.hidden&&mlCameraConsent();
function mlCameraChoose(on){try{localStorage.setItem('mg4-external-media-consent',on?'true':'false');delete window.fmExternalMediaPreference}catch{window.fmExternalMediaPreference=Boolean(on)};window.dispatchEvent(new Event('fm-external-media-change'));mlCameraRefresh();mlCameraQueue()}
function mlCameraPlaceholder(view){view.screen.dataset.state=mlCameraConsent()?'paused':'disabled';view.screen.replaceChildren();}
function mlCameraTitle(h){if(!h||h.querySelector('.ml-camera-live-indicator'))return;h.classList.add('ml-camera-live-title');const badge=el('span','LIVE CAMS','ml-camera-live-indicator');badge.title='Live camera feeds; availability depends on the provider';h.append(badge);}
function mlCameraStop(view){if(!view)return;mlCameraPlaceholder(view);}
function mlCameraStart(view,autoplay=true){
 if(!mlCameraMotion())return;
 const mode=autoplay?'player':'preview';
 if(view.screen.dataset.state===mode&&view.screen.querySelector('iframe'))return;
 const frame=el('iframe');frame.title=view.cam[0]+' — official Pix African Cams live stream';frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.loading='eager';frame.referrerPolicy='strict-origin-when-cross-origin';
 view.screen.dataset.state=mode;frame.src='https://www.youtube-nocookie.com/embed/'+view.cam[1]+'?autoplay='+(autoplay?'1':'0')+'&mute=1&playsinline=1&controls=1&fs=1&rel=0';view.screen.replaceChildren(frame);
}
const mlCameraRatios=new WeakMap();
const mlCameraObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries)mlCameraRatios.set(entry.target,entry.intersectionRatio);mlCameraQueue()},{threshold:[0,.001,.25,.5,.501,.75,1]}):null;
const mlCameraResize=typeof ResizeObserver==='function'?new ResizeObserver(mlCameraQueue):null;
function mlCameraVisible(screen){
 const r=screen.getBoundingClientRect(),area=r.width*r.height;if(!area)return 0;
 const vp=window.visualViewport,left=Math.max(r.left,vp?.offsetLeft||0),top=Math.max(r.top,vp?.offsetTop||0),right=Math.min(r.right,(vp?.offsetLeft||0)+(vp?.width||document.documentElement.clientWidth)),bottom=Math.min(r.bottom,(vp?.offsetTop||0)+(vp?.height||document.documentElement.clientHeight));
 const geometric=Math.max(0,right-left)*Math.max(0,bottom-top)/area;
 return Math.min(geometric,mlCameraRatios.get(screen)??geometric);
}
function mlCameraRefresh(){
 mlCameraQueued=false;document.documentElement.style.setProperty('--ml-camera-viewport',document.documentElement.clientWidth+'px');
 const allowed=mlCameraConsent(),motion=mlCameraMotion(),all=[];let chosen=null,bestDistance=Infinity,fullscreen=null;
 const vp=window.visualViewport,center=(vp?.offsetTop||0)+(vp?.height||document.documentElement.clientHeight)/2;
 for(const group of [...mlCameraViews]){
  if(!group.host.isConnected){for(const view of group.views){mlCameraObserver?.unobserve(view.screen);mlCameraResize?.unobserve(view.screen)}mlCameraViews.delete(group);continue}
  if(group.controls){group.controls.hidden=true;group.host.dataset.mediaEnabled=String(allowed)}
  const dialog=group.host.closest('dialog'),active=dialog?dialog.open:!modal.open;
  for(const view of group.views){
   if(allowed&&view.screen.dataset.state==='disabled')mlCameraPlaceholder(view);
   const frame=view.screen.querySelector('iframe'),full=!!(frame&&document.fullscreenElement&&(document.fullscreenElement===frame||document.fullscreenElement.contains(frame)));
   const ratio=active&&motion?(full?1:mlCameraVisible(view.screen)):0;
   all.push({view,ratio});
   if(full&&active&&motion)fullscreen=view;
   const rect=view.screen.getBoundingClientRect(),distance=Math.abs((rect.top+rect.bottom)/2-center);
   if(ratio>.5&&distance<bestDistance){bestDistance=distance;chosen=view}
  }
 }
 chosen=fullscreen||chosen;
 // Every visible camera has a real native player, not a blocking text panel.
 // Demote other automatic players before starting the selected one.
 for(const {view,ratio} of all){if(view===chosen)continue;if(ratio>0)mlCameraStart(view,false);else if(view.screen.querySelector('iframe')||view.screen.dataset.state!==(allowed?'paused':'disabled'))mlCameraStop(view)}
 if(chosen)mlCameraStart(chosen,true);
}
function mlCameraQueue(){if(!mlCameraQueued){mlCameraQueued=true;requestAnimationFrame(mlCameraRefresh)}}
function mlCameraAdd(group,cam,extra=false){if(group.views.some(v=>v.cam[1]===cam[1]))return;const item=el('article',null,'ml-camera-item'),screen=el('div',null,'ml-camera-screen'),meta=el('div',null,'ml-camera-meta');const view={screen,cam,extra};append(meta,el('h3',cam[0]),link('Original live stream ↗',cam[2]));append(item,screen,meta);(extra?group.extraList:group.list).append(item);group.views.push(view);mlCameraObserver?.observe(screen);mlCameraResize?.observe(screen);}

function mlCameraMount(host){if(host.dataset.mlCameraMounted)return;host.dataset.mlCameraMounted='1';const wrapper=el('div',null,'ml-camera-feed'),list=el('div'),footer=el('div',null,'ml-camera-footer'),controls=el('div',null,'ml-camera-controls');const group={host,list,extraList:list,controls,views:[]};mlCameraViews.add(group);for(const cam of [...mlCameras,...mlCameraExtras])mlCameraAdd(group,cam);controls.hidden=true;append(footer,el('span','Live streams by Pix African Cams / PixCams · Availability may vary.'),link('Media preferences ↗','https://feelmalawi.com/editorial-policy/#external-media'));append(wrapper,controls,list,footer);host.replaceChildren(wrapper);mlCameraRefresh();mlCameraQueue();}
function mlCameraMountFeed(){for(const section of document.querySelectorAll('#app .mg6-live-watch')){const watch=section.closest('.mg7-watch');if(watch){section.classList.add('mg7-live-camera-section');watch.after(section)}if(!section.querySelector('[data-ml-camera-feed]')){const host=el('div');host.dataset.mlCameraFeed='';const heading=el('h2','Malawi, as it happens.');mlCameraTitle(heading);section.replaceChildren(el('span','MALAWI LIVE · Wildlife','mg7-overline'),heading,host);mlCameraMount(host)}}const nav=document.querySelector('#app .editor-nav');if(location.hash.startsWith('#/social')&&nav&&!document.querySelector('#app .ml-camera-social')){const section=el('section',null,'ml-camera-social'),host=el('div'),heading=el('h2','Malawi LIVE');host.dataset.mlCameraFeed='';mlCameraTitle(heading);append(section,heading,host);nav.after(section);mlCameraMount(host)}for(const host of document.querySelectorAll('[data-ml-camera-feed]'))mlCameraMount(host);mlCameraQueue();}
document.addEventListener('visibilitychange',mlCameraQueue);document.addEventListener('scroll',mlCameraQueue,{capture:true,passive:true});document.addEventListener('fullscreenchange',mlCameraQueue);window.visualViewport?.addEventListener('resize',mlCameraQueue);window.visualViewport?.addEventListener('scroll',mlCameraQueue);window.addEventListener('storage',e=>{if(e.key==='mg4-external-media-consent'||e.key===null){delete window.fmExternalMediaPreference;mlCameraRefresh();mlCameraQueue()}});window.addEventListener('fm-external-media-change',mlCameraRefresh);window.addEventListener('resize',mlCameraQueue);modal.addEventListener('close',()=>{render();mlCameraQueue()});window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',mlCameraQueue);
const mlCameraMountObserver=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.('[data-ml-camera-feed],.mg6-live-watch,.editor-nav')||n.querySelector?.('[data-ml-camera-feed],.mg6-live-watch,.editor-nav')))))mlCameraMountFeed()});mlCameraMountObserver.observe(document.querySelector('#app'),{childList:true,subtree:true});mlCameraMountFeed();

let locations=[],snapshot=null,editorial=null,active='mangochi',selectedGroup='All';const fresh=t=>{const age=Date.now()-Date.parse(t);return Number.isFinite(age)&&age>=-300000&&age<=8*3600000};const modelOK=r=>{const age=Date.now()-Date.parse(r?.model_init_at),fetchAge=Date.now()-Date.parse(r?.fetched_at);return r?.kind==='model_forecast'&&Number.isFinite(fetchAge)&&fetchAge>=-300000&&fetchAge<=14*3600000&&Number.isFinite(age)&&age>=-300000&&age<=86400000};const ok=r=>r?.status==='available'&&!!r.current&&(r.kind==='model_forecast'&&r.model_init_at?modelOK(r)&&Math.abs(Date.now()-Date.parse(r.valid_at))<=90*60000:fresh(snapshot?.generated_at)&&fresh(r.observed_at));const rows=()=>locations.map(([id,name,group,lat,lon])=>{const r={id,name,group,lat,lon,...(snapshot?.locations||[]).find(x=>x.id===id)};if(r.kind==='model_forecast'&&r.model_init_at){const series=(r.forecast||[]).flatMap(d=>d.hour||[]).filter(h=>Number.isFinite(Date.parse(h.valid_at)));const h=series.reduce((best,x)=>!best||Math.abs(Date.now()-Date.parse(x.valid_at))<Math.abs(Date.now()-Date.parse(best.valid_at))?x:best,null);r.current=h&&Math.abs(Date.now()-Date.parse(h.valid_at))<=90*60000?h:null;r.valid_at=r.current?.valid_at||null}return r});
let homeMount=null;function openLive(id,target){if(id&&locations.some(x=>x[0]===id)){active=id;selectedGroup='All'}if(!modal.open)modal.showModal();render();const dest=target||(id?'ml-detail':'');if(dest)(document.getElementById(dest)||document.getElementById('ml-weather'))?.scrollIntoView({block:'start'})}
function weatherCondition(c){
 if(!c)return 'Conditions unavailable';
 const provider=typeof c.condition?.text==='string'?c.condition.text.trim():'';
 if(provider&&!/^(model forecast|provider forecast|forecast|unknown|unavailable|—)$/i.test(provider))return provider;
 const rain=c.rain_mm_h,cloud=c.cloud_cover_pct??c.total_cloud_cover_atmosphere;
 if(Number.isFinite(rain)&&rain>=4)return 'Heavy rain';
 if(Number.isFinite(rain)&&rain>=0.1)return 'Rain';
 if(Number.isFinite(rain)&&rain>0)return 'Light rain';
 if(Number.isFinite(cloud)&&cloud>=0&&cloud<=100){
  if(cloud>=90)return 'Overcast';
  if(cloud>=65)return 'Mostly cloudy';
  if(cloud>=25)return 'Partly cloudy';
  if(cloud>=10)return 'Mostly clear';
  return 'Clear skies';
 }
 return Number.isFinite(rain)&&rain===0?'Dry · sky unknown':'Conditions unavailable';
}
function weatherIcon(condition){
 const s=String(condition||'').toLowerCase(),k=/thunder|storm/.test(s)?'storm':/snow|sleet/.test(s)?'snow':/rain|drizzle|shower/.test(s)?'rain':/fog|mist/.test(s)?'fog':/partly|mostly clear/.test(s)?'partly':/cloud|overcast/.test(s)?'cloud':/sunny|clear skies|^clear$/.test(s)?'clear':'unknown';
 const sun='<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2m0-16-2 2M6 18l-2 2"/>';
 const cloud='<path d="M7 17h11a4.5 4.5 0 0 0 .4-9A6 6 0 0 0 7 9a4 4 0 0 0 0 8Z"/>';
 const art={clear:sun,cloud,partly:'<path d="M9 2v2M3 5l1.5 1.5M1 10h2M6 9a4 4 0 0 1 7-3"/>'+cloud,rain:cloud+'<path d="m8 19-1 3m6-3-1 3m6-3-1 3"/>',storm:cloud+'<path d="m13 16-3 5h4l-2 3"/>',snow:cloud+'<path d="M8 19v4m-2-2h4m6-2v4m-2-2h4"/>',fog:cloud+'<path d="M4 20h16M8 23h8"/>',unknown:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-1 .5-1 1.2-1 2.2m0 3.5h.01"/>'};
 const n=el('span',null,'ml-condition-icon ml-icon-'+k);n.setAttribute('aria-hidden','true');n.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+art[k]+'</svg>';return n
}
function weatherLabel(condition,cls=''){const n=el('span',null,'ml-condition-label '+cls);append(n,weatherIcon(condition),el('span',condition||'Conditions unavailable'));return n}
function setWeatherLabel(n,t,condition,showText=true){n.replaceChildren(weatherIcon(condition),el('span',t+(showText&&condition?' · '+condition:'')));n.classList.add('ml-condition-label')}
const wxStyle=el('style');wxStyle.textContent='.ml-condition-label{display:inline-flex!important;align-items:center;gap:5px;max-width:100%;vertical-align:middle}.ml-condition-icon{display:inline-flex;flex:0 0 auto;width:1.35em;height:1.35em;vertical-align:middle;color:inherit}.ml-condition-icon svg{display:block;width:100%;height:100%}.ml-icon-clear{color:#bc7b09}.ml-icon-partly{color:#9e813c}.ml-icon-rain,.ml-icon-storm{color:#237c9d}.ml-icon-cloud,.ml-icon-fog{color:#78888c}.ml-header-cell b.ml-condition-label{justify-content:center;white-space:nowrap;gap:3px}.ml-header-cell .ml-condition-icon{width:1.2em;height:1.2em}';document.head.append(wxStyle);
function inlineText(n,t){if(n.textContent!==t)n.textContent=t}
function renderInline(all=rows()){
 const warnings=(snapshot?.alerts?.items||[]).filter(x=>x.title&&x.url&&(!x.expires_at||Date.parse(x.expires_at)>Date.now()));
 for(const n of document.querySelectorAll('#app [data-ml-inline]')){
  const kind=n.dataset.mlInline,id=n.dataset.mlLocation,r=all.find(x=>x.id===id),button=n.tagName==='BUTTON',arrow=button?' ↗':'';
  if(kind==='local'){
   const f=exactOfficial(id);const actual=ok(r)&&Number.isFinite(r.current.temp_c);
   const name=button&&r?r.name+' · ':'';
   let text=actual?'Model '+v(r.current.temp_c,'°C')+' · '+weatherCondition(r.current):f?'Official daily '+f.min_c+'–'+f.max_c+'°C':'Local forecast unavailable';
   if(actual){setWeatherLabel(n,name+v(r.current.temp_c,'°C'),weatherCondition(r.current));if(arrow)n.append(arrow)}else inlineText(n,name+text+arrow);n.title=actual?'Nearest model hour: '+cat(r.valid_at||r.observed_at)+' CAT. Not an observed reading.':f?'Official daily forecast; not a current reading.':'No verified point forecast available.';
  }else if(kind==='lake'){inlineText(n,(warnings.length?'Lake Watch · Official weather warning':'Lake Watch · Wind & warnings')+arrow);n.title='Land-point forecasts, not observed lake conditions.';n.classList.toggle('ml-inline-warning',warnings.length>0)}
  else if(kind==='regional')inlineText(n,'Regional outlook'+arrow);
  else if(kind==='news')inlineText(n,'Malawi LIVE · News & events'+arrow);
  else if(kind==='wild')inlineText(n,'Wildlife LIVE · Majete cameras'+arrow);
  else if(kind==='plan')inlineText(n,(warnings.length?'Travel outlook · Official weather warning':'Live travel outlook & forecasts')+arrow);
  else if(kind==='map')inlineText(n,'Live weather map'+arrow);
  else if(kind==='weather')inlineText(n,'All 16 forecasts'+arrow);
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-ml-inline]');if(!b)return;const kind=b.dataset.mlInline;const target={local:'ml-detail',regional:'ml-national',lake:'ml-lake',wild:'ml-wild',news:'ml-news',plan:'ml-weather',map:'ml-map-section',weather:'ml-weather'}[kind];openLive(b.dataset.mlLocation,target);});


function weatherValue(r){const f=r&&exactOfficial(r.id);if(r&&ok(r)&&Number.isFinite(r.current.temp_c))return {text:Math.round(r.current.temp_c)+'°',description:'Forecast · '+cat(r.valid_at||r.observed_at)+' CAT',kind:'forecast',condition:weatherCondition(r.current),wind:Number.isFinite(r.current.wind_kph)?Math.round(r.current.wind_kph)+' km/h '+(r.current.wind_dir||''):''};if(f&&Number.isFinite(f.min_c)&&Number.isFinite(f.max_c))return {text:f.min_c+'–'+f.max_c+'°',description:'Official daily min/max · '+bulletin().forecast_date,kind:'daily',wind:''};return {text:'—',description:'Forecast unavailable',kind:'unavailable',wind:''}}
function renderHeaderWeather(all){
 for(const [id,t] of summaryCells){const r=all.find(x=>x.id===id),v=weatherValue(r);const label=v.text+(v.kind==='forecast'?' · '+v.condition:'');setWeatherLabel(t,v.text,v.condition,false);t.title=v.text+(v.condition?' · '+v.condition:'')+(v.kind==='forecast'?' · Forecast':'')}
 fitHeaderWeather();
 const warning=(snapshot?.alerts?.items||[]).filter(x=>x.title&&x.url&&(!x.expires_at||Date.parse(x.expires_at)>Date.now()));
 ddStatus.textContent=(warning.length?'Weather warning · see full outlook. ':'')+(all.some(ok)?'Select a location for its forecast.':'Local forecasts unavailable. See the official daily outlook.');
 // Preserve keyboard focus while the feed updates.
 const focusId=ddGrid.contains(document.activeElement)?document.activeElement.dataset.forecastId:null;
 ddGrid.replaceChildren();
 for(const r of all){const v=weatherValue(r),b=el('button',null,'ml-dropdown-tile');b.type='button';b.dataset.forecastId=r.id;append(b,el('span',r.name),el('b',v.text),weatherLabel(v.condition||(v.kind==='daily'?'Daily outlook':'Conditions unavailable')),el('small',v.description+(v.wind?' · Wind '+v.wind:'')));b.onclick=()=>{setDropdown(false);openLive(r.id,'ml-detail')};ddGrid.append(b)}
 if(!all.length)ddGrid.append(el('p','No forecast locations loaded.'));
 if(focusId&&!dropdown.hidden)ddGrid.querySelector('[data-forecast-id="'+focusId+'"]')?.focus();
}
function renderZoneWeather(all){
 const rad=n=>n*Math.PI/180;
 const distance=(a,b,c,d)=>{const x=Math.sin(rad(c-a)/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(rad(d-b)/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,x)))};
 for(const n of document.querySelectorAll('[data-ml-zone]')){
  let r=all.find(x=>x.id===n.dataset.forecastId),nearby=false;
  const lat=Number(n.dataset.lat),lon=Number(n.dataset.lon);
  if(!r&&n.dataset.lat&&n.dataset.lon&&Number.isFinite(lat)&&Number.isFinite(lon)){const p=all.map(x=>({r:x,km:distance(lat,lon,x.lat,x.lon)})).sort((a,b)=>a.km-b.km)[0];if(p&&p.km<=85){r=p.r;nearby=true}}
  let v=weatherValue(r),ref=r?((nearby?'Nearby · ':n.dataset.zoneName!==r.name?'Reference · ':'')+r.name):'Local forecast unavailable';
  if(!r){const b=bulletin(),key={North:'north',Central:'central',South:'southern'}[n.dataset.region],f=b?.regions?.find(x=>x.id===key);if(f&&Number.isFinite(f.min_c)&&Number.isFinite(f.max_c)){v={text:f.min_c+'–'+f.max_c+'°',description:'Official regional daily range · '+b.forecast_date,kind:'daily'};ref='Regional · '+f.name}}
  let b=n.querySelector('button'),dt=n.querySelector('.ml-zone-datetime');
  if(!b){b=el('button');b.type='button';b.append(el('strong','—'),el('span','','ml-zone-ref'));dt=el('span',null,'ml-zone-datetime');const t=el('time');t.dataset.mlZoneTime='';const d=el('span');d.dataset.mlZoneDate='';append(dt,t,el('span','·'),d);append(n,b,dt)}
  setWeatherLabel(b.querySelector('strong'),v.text,v.condition);b.querySelector('.ml-zone-ref').textContent=ref+' · '+(v.kind==='forecast'?'Forecast':v.kind==='daily'?'Daily range':'No data');b.title=v.description+(v.condition?' · '+v.condition:'');b.setAttribute('aria-label','Open weather: '+ref+'; '+b.title);b.onclick=()=>openLive(r?.id,r?'ml-detail':'ml-weather');n.dataset.weatherStatus=v.kind;n.dataset.weatherReference=r?.id||'';
 }
 updateClocks();
}

function renderV7Home(all=rows()){renderInline(all);renderHeaderWeather(all);renderZoneWeather(all);const home=document.getElementById('mg7-live-home');homeMount=home;if(!home)return;const grid=home.querySelector('[data-ml-cards]'),status=home.querySelector('[data-ml-status]'),source=home.querySelector('[data-ml-source]');if(!grid||!status||!source)return;home.querySelectorAll('[data-ml-open]').forEach(b=>b.onclick=()=>openLive());const activeAlerts=(snapshot?.alerts?.items||[]).filter(x=>x.title&&x.url&&(!x.expires_at||Date.parse(x.expires_at)>Date.now()));status.replaceChildren();if(activeAlerts.length){status.append(el('strong','Official weather warning · '),link('Check DCCMS warning',activeAlerts[0].url));status.classList.add('has-warning')}else{status.textContent=all.some(ok)?'Local weather forecasts':'See the latest official outlook.';status.classList.remove('has-warning')}const ids=['mangochi','cape-maclear','likoma','liwonde','mulanje','lilongwe'];grid.replaceChildren();for(const id of ids){const r=all.find(x=>x.id===id);if(!r)continue;const b=el('button',null,'mg7-live-home-card');b.type='button';b.setAttribute('aria-label','Open forecast for '+r.name);b.onclick=()=>openLive(id);const actual=ok(r),fallback=exactOfficial(id);append(b,el('span',r.group,'mg7-live-home-region'),el('strong',r.name),el('span',actual?v(r.current.temp_c,'°C'):fallback?fallback.min_c+'–'+fallback.max_c+'°C':'—','mg7-live-home-temp'),weatherLabel(actual?weatherCondition(r.current):'Conditions unavailable','mg7-live-home-condition'),el('span',actual?'Wind '+v(r.current.wind_kph,' km/h')+' '+v(r.current.wind_dir):fallback?'Official daily min/max':'Forecast unavailable','mg7-live-home-wind'),el('span',actual?cat(r.valid_at||r.observed_at)+' CAT':'View local outlook','mg7-live-home-time'));grid.append(b)}source.replaceChildren();if(all.some(ok)&&snapshot?.weather_acquisition?.model_init_at){append(source,link('NOAA GFS / dynamical.org','https://dynamical.org/catalog/noaa-gfs-forecast/'),el('span',' · '),link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'),el('span',' · Forecast data'))}else{source.append(link('Official DCCMS forecast','https://www.metmalawi.gov.mw/products/daily-forecast/'))}source.setAttribute('aria-label','Weather sources')}
const appRoot=document.getElementById('app');if(appRoot&&typeof MutationObserver==='function'){const homeObserver=new MutationObserver(()=>{renderV7Home()});homeObserver.observe(appRoot,{childList:true})}
function section(title){let s=el('section');append(s,el('h3',title));body.append(s);return s}function note(p,t){p.append(el('p',t,'ml-note'))}function list(p,items){if(!items?.length){note(p,'No entries extracted. Check the original source.');return}const ul=el('ul',null,'ml-list');for(const item of items)append(ul,append(el('li'),link(item.title,item.url)));p.append(ul)}
const bulletin=()=>{const b=snapshot?.official_forecast;return b&&Number.isFinite(Date.parse(b.valid_until))&&Date.parse(b.valid_until)>Date.now()?b:null};const exactOfficial=id=>bulletin()?.regions?.find(x=>x.location_id===id);const regionalOfficial=id=>bulletin()?.regions?.find(x=>x.id===bulletin()?.regional_context?.[id]);function choose(id){active=id;render();document.querySelector('#ml-detail')?.scrollIntoView({block:'nearest'})}
function render(){const all=rows();body.replaceChildren();note(body,'Weather forecasts. Check official warnings before travelling or boating.');
const weather=section('Weather across Malawi');weather.id='ml-weather';const groups=el('div',null,'ml-hours');for(const g of ['All','Lake','Mountains','Safari','Cities']){let b=el('button',g,'ml-tile ml-chip');b.setAttribute('aria-pressed',String(g===selectedGroup));b.onclick=()=>{selectedGroup=g;render()};groups.append(b)}weather.append(groups);const grid=el('div',null,'ml-grid');for(const r of all.filter(x=>selectedGroup==='All'||x.group===selectedGroup)){const b=el('button',null,'ml-tile');b.setAttribute('aria-pressed',String(active===r.id));append(b,el('strong',r.name),el('span',ok(r)?v(r.current.temp_c,'°C'):exactOfficial(r.id)?exactOfficial(r.id).min_c+'–'+exactOfficial(r.id).max_c+'°C':'—','ml-temp'),weatherLabel(ok(r)?weatherCondition(r.current):'Conditions unavailable'),el('span',ok(r)?'Wind '+v(r.current.wind_kph,' km/h')+' '+v(r.current.wind_dir):exactOfficial(r.id)?'Official daily min/max · '+bulletin().forecast_date:regionalOfficial(r.id)?'Regional outlook available':'Point forecast unavailable'));b.onclick=()=>choose(r.id);grid.append(b)}weather.append(grid);if(snapshot?.weather_source==='https://api.met.no/'&&all.some(ok))append(weather,append(el('p'),link('Forecast data: MET Norway','https://api.met.no/'),el('span',' · adapted, '),link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')));else if(snapshot?.weather_source==='https://www.weatherapi.com/'&&all.some(ok))weather.append(link('Weather data: WeatherAPI.com','https://www.weatherapi.com/'));else if(snapshot?.weather_source==='https://www.visualcrossing.com/'&&all.some(ok))weather.append(link('Weather data provided by Visual Crossing Weather','https://www.visualcrossing.com/'));else if(snapshot?.weather_source==='https://dynamical.org/catalog/noaa-gfs-forecast/'&&all.some(ok)){append(weather,append(el('p'),link('NOAA NWS NCEP GFS data processed by dynamical.org','https://dynamical.org/catalog/noaa-gfs-forecast/'),el('span',' · adapted, '),link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')));note(weather,'Local conditions may differ from forecasts, especially in the mountains and on the lake.');}else note(weather,'Local forecast unavailable or out of date. '+(snapshot?.generated_at&&Number.isFinite(Date.parse(snapshot.generated_at))?'Last update: '+cat(snapshot.generated_at)+' CAT. ':'')+'See the official outlook.');weather.append(link('Official Malawi daily forecasts','https://www.metmalawi.gov.mw/products/daily-forecast/'));
const off=bulletin();if(off){const national=section('Official Malawi outlook · DCCMS');national.id='ml-national';note(national,'Forecast for '+off.forecast_date+'. Regional conditions may vary.');national.append(el('p',off.summary));const g=el('div',null,'ml-grid');for(const z of off.regions||[]){const tile=el('div',null,'ml-tile');append(tile,el('strong',z.name),el('span',z.min_c+'–'+z.max_c+'°C','ml-temp'),el('p',z.reference+' · forecast min/max'),el('p',z.summary));if(z.sunrise&&z.sunset)tile.append(el('p','Sunrise '+z.sunrise+' · Sunset '+z.sunset+' CAT'));g.append(tile)}national.append(g,link('Read original DCCMS daily bulletin',off.url));if(off.five_day?.url){national.append(el('p',off.five_day.summary),link('Five-day official outlook · issued '+off.five_day.issued_date,off.five_day.url))}}const map=section('Weather map');map.id='ml-map-section';note(map,'Geographic map of selected forecast points. Select a location for its forecast; not a navigation map.');const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 490 770');svg.setAttribute('class','ml-map');svg.setAttribute('data-fm-map','weather');svg.setAttribute('aria-label','Malawi geographic weather map');const bg=document.createElementNS(ns,'image');bg.setAttribute('data-fm-basemap','natural-earth');bg.setAttribute('href',new URL('../assets/maps/malawi-basemap.svg',base).href);bg.setAttribute('width','490');bg.setAttribute('height','770');bg.setAttribute('aria-hidden','true');svg.append(bg);const xy=(lat,lon)=>[245+(lon-34.4)*91,30+(-9.5-lat)*93];for(const r of all){const [x,y]=xy(r.lat,r.lon),g=document.createElementNS(ns,'g'),c=document.createElementNS(ns,'circle'),t=document.createElementNS(ns,'text'),title=document.createElementNS(ns,'title');g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',r.name);g.setAttribute('data-fm-map-point',r.id);c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',active===r.id?10:7);c.setAttribute('fill',ok(r)?'#ad8150':exactOfficial(r.id)?'#557866':'#8c9a90');t.setAttribute('x',x>280?x-13:x+13);t.setAttribute('text-anchor',x>280?'end':'start');t.setAttribute('y',y+4);t.setAttribute('font-size','12');t.setAttribute('paint-order','stroke');t.setAttribute('stroke','#f4f1e8');t.setAttribute('stroke-width','2.5');t.setAttribute('stroke-linejoin','round');t.textContent=r.name.split(' (')[0]+(ok(r)?' '+r.current.temp_c+'°':'');title.textContent=r.name;g.append(title,c,t);g.onclick=()=>choose(r.id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(r.id)}};svg.append(g)}map.append(svg);const mapCredit=el('p','Cartography: ');mapCredit.append(link('Natural Earth (public domain)','https://www.naturalearthdata.com/about/terms-of-use/'));map.append(mapCredit);
const r=all.find(x=>x.id===active);const detail=section(r?.name||'Local forecast');detail.id='ml-detail';if(ok(r)){let c=r.current;note(detail,'Forecast for '+cat(r.valid_at||r.observed_at)+' CAT');detail.append(weatherLabel(weatherCondition(c)),el('p',v(c.temp_c,'°C')+' · Wind '+v(c.wind_kph,' km/h')+' '+v(c.wind_dir)+' · Humidity '+v(c.humidity,'%')+(r.model_init_at?' · Rain rate '+v(c.rain_mm_h,' mm/h'):' · Gusts '+v(c.gust_kph,' km/h')+' · UV '+v(c.uv))));if(r.model_init_at)note(detail,'Three-day outlook. Mountain and lake conditions may differ.');for(const day of r.forecast||[]){append(detail,el('h4',day.date),el('p','Min '+v(day.day?.mintemp_c,'°C')+' / Max '+v(day.day?.maxtemp_c,'°C')+(r.model_init_at?' · '+day.day.coverage_hours+' forecast hours'+(day.day.is_partial?' (partial day)':''):' · Rain '+v(day.day?.daily_chance_of_rain,'%')+' · Sunrise '+v(day.astro?.sunrise)+' · Sunset '+v(day.astro?.sunset))));const hours=el('div',null,'ml-hours');for(const h of day.hour||[])append(hours,append(el('div',null,'ml-hour'),el('strong',String(h.time).slice(-5)),el('p',v(h.temp_c,'°C')),weatherLabel(weatherCondition(h)),el('p','Wind '+v(h.wind_kph,' km/h')),el('p',r.model_init_at?'Humidity '+v(h.humidity,'%'):'Gust '+v(h.gust_kph,' km/h')),el('p',r.model_init_at?'Rain '+v(h.rain_mm_h,' mm/h'):'Rain '+v(h.chance_of_rain,'%'))));detail.append(hours)}}else{const exact=exactOfficial(r?.id),regional=regionalOfficial(r?.id);if(exact){note(detail,'Official daily prediction for '+bulletin().forecast_date+', not current conditions.');detail.append(el('p','Min '+exact.min_c+'°C / Max '+exact.max_c+'°C'));if(exact.sunrise&&exact.sunset)detail.append(el('p','Sunrise '+exact.sunrise+' · Sunset '+exact.sunset+' CAT'))}if(regional){note(detail,'Broad regional outlook: '+regional.name+'. Not a location-specific wind or mountain forecast.');detail.append(el('p',regional.summary));detail.append(link('Official bulletin',bulletin().url))}note(detail,'Hourly point forecast unavailable.')}
const lake=section('Lake Watch · Mwera warnings');lake.id='ml-lake';note(lake,'Land-point winds and gusts are not on-water conditions. Lake level, waves and water temperature are not verified. Do not use this page for boating safety.');for(const x of all.filter(x=>x.group==='Lake'))lake.append(el('p',x.name+': '+(ok(x)?v(x.current.wind_kph,' km/h')+' '+v(x.current.wind_dir)+' · gust '+v(x.current.gust_kph,' km/h'):'Unavailable')));const a=snapshot?.alerts;const listed=Array.isArray(a?.items)?a.items.filter(x=>x.title&&x.url&&(!x.expires_at||Date.parse(x.expires_at)>Date.now())):[];if(listed.length){note(lake,'Official warning reported'+(a.checked_at&&Number.isFinite(Date.parse(a.checked_at))?' · last checked '+cat(a.checked_at)+' CAT':'')+'. '+(fresh(a.checked_at)?'':'Source may have changed; recheck directly.'));list(lake,listed)}else if(a?.status==='checked'&&fresh(a.checked_at)){note(lake,'Official source checked '+cat(a.checked_at)+' CAT; no current warnings listed. This is not an all-clear.')}else note(lake,'Official warning status unavailable or outdated.');lake.append(link('Check latest official DCCMS warnings','https://www.metmalawi.gov.mw/weather-warnings/'));
const wild=section('Wildlife LIVE');wild.id='ml-wild';mlCameraTitle(wild.querySelector('h3')||wild.querySelector('h2'));const cameraHost=el('div');cameraHost.dataset.mlCameraFeed='';wild.append(cameraHost);mlCameraMount(cameraHost);
const n=section('News & events');n.id='ml-news';if(editorial?.updatedAt&&Number.isFinite(Date.parse(editorial.updatedAt)))note(n,'Editorial source last updated '+cat(editorial.updatedAt)+' CAT. Dates shown are publication dates.');let entries=(editorial?.news||[]).filter(x=>x.title&&Number.isFinite(Date.parse(x.publishedAt))&&Date.parse(x.publishedAt)<=Date.now()).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));for(const item of entries.slice(0,8)){const a=el('article',null,'ml-news');append(a,el('small',item.publishedAt+' · '+(item.category||'News')),el('h4',item.title),el('p',item.summary||''));if(item.sources?.[0]?.url)a.append(link('Original source',item.sources[0].url));n.append(a)}if(!entries.length)note(n,'No dated editorial records available.');for(const s of snapshot?.news||[]){if(['checked','verified'].includes(s.status)&&Array.isArray(s.items)&&s.items.length){note(n,'Source update'+(Number.isFinite(Date.parse(s.checked_at))?' · checked '+cat(s.checked_at)+' CAT':''));list(n,s.items)}}const events=section('Coming up & seasonal offers');for(const e of snapshot?.events||[]){if(!e.title||!e.url||!e.end_date||e.end_date<new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Blantyre',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))continue;const a=el('article',null,'ml-news');append(a,el('small',e.start_date+' – '+e.end_date+' · '+(e.category||'Event')),el('h4',e.title),el('p',e.summary||''),link('Details and conditions',e.url));events.append(a)}if(!events.querySelector('article'))note(events,'No verified upcoming entries; check with organisers.');append(n,el('p'),link('Tourism news','https://www.malawitourism.com/news-blogs/'),el('p'),link('Local culture news','https://www.nyasatimes.com/category/entertainment/'),el('p'),link('Events calendar — verify dates with organisers','https://www.malawitourism.com/experiences/events/'));
const exp=section('What to do today');if(all.some(ok)&&fresh(snapshot?.generated_at)&&snapshot?.alerts?.status==='checked'&&fresh(snapshot.alerts.checked_at)&&!snapshot.alerts.items.length){for(const x of snapshot.experiences||[])append(exp,el('p',x.name+' · '+x.idea+' · '+x.hour+' CAT · Rain '+v(x.rain_chance,'%')));if(!snapshot.experiences?.length)note(exp,'No suitable verified recommendations.')}else note(exp,'Weather-based recommendations are withheld when data is missing or warnings are reported.');note(exp,'Planning ideas only; confirm conditions with local authorities and operators.');
renderV7Home(all);}
async function json(url){let r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
let mlRefreshInFlight=false;
async function refresh(){if(mlRefreshInFlight)return;mlRefreshInFlight=true;try{const results=await Promise.allSettled([json(new URL('snapshot.json',base)),json(new URL('../editorial.json',base)),locations.length?Promise.resolve(locations):json(new URL('locations.json',base))]);if(results[0].status==='fulfilled'&&results[0].value?.schema===1)snapshot=results[0].value;if(results[1].status==='fulfilled'&&results[1].value?.schemaVersion===1)editorial=results[1].value;if(results[2].status==='fulfilled'&&Array.isArray(results[2].value)&&results[2].value.length)locations=results[2].value;render()}finally{mlRefreshInFlight=false}}
refresh();setInterval(refresh,300000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
})();
