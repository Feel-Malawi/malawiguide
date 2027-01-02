/* Feel Malawi Stories candidate. No remote requests before site consent.
   Uses existing fmWallMountInstagram only; never fetches or copies media. */
(function (global) {
  "use strict";
  const urlPattern = /^https:\/\/www\.instagram\.com\/(p|reel)\/([A-Za-z0-9_-]{3,64})\/$/;
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  function normalizeFeed(feed, taxonomy) {
    if (!feed || feed.schema_version !== 1 || feed.source !== "feelmalawi" ||
      !Array.isArray(feed.items) || !Array.isArray(taxonomy?.categories)) throw Error("Invalid feed");
    const cats = new Map(taxonomy.categories.map(c => [c.id,c]));
    const routes=new Set(taxonomy.reviewable_context_routes||[]);
    const held=new Set(taxonomy.held_routes||[]);
    const seen = new Set();
    return feed.items.map(item => {
      const match = urlPattern.exec(item.url);
      if (!match || match[2] !== item.id || seen.has(item.id) || !Array.isArray(item.categories)
        || !item.categories.length || item.categories.some(c => !cats.has(c) || !slugPattern.test(c))) throw Error("Invalid item");
      seen.add(item.id);
      const assigned=item.routes||[];
      if(!Array.isArray(assigned)||assigned.some(r=>!routes.has(r)||held.has(r)))throw Error("Invalid contextual route");
      const mode=item.embed_mode||"native";
      if(!["native","link_only"].includes(mode))throw Error("Invalid embed mode");
      const normalized={id:item.id,url:item.url,categories:[...new Set(item.categories)],routes:[...new Set(assigned)]};
      if(mode==="link_only")normalized.embed_mode=mode;
      if(typeof item.title==="string"&&item.title.trim()&&item.title.length<=140)normalized.title=item.title.trim();
      if(item.gallery_only===true)normalized.gallery_only=true;
      // Optional source-provided thumbnail only; never derive, scrape or copy a thumbnail.
      if(typeof item.thumbnail_url==="string"){
        try{const u=new URL(item.thumbnail_url);if(u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&/(^|\.)(cdninstagram\.com|fbcdn\.net)$/i.test(u.hostname))normalized.thumbnail_url=u.href;}catch(e){}
      }
      return normalized;
    });
  }
  // Only public, source-matched, expiring share cover URLs; no direct video discovery.
  function normalizePreviews(sidecar,items,now=Date.now()){
    const out=new Map();
    if(sidecar?.schema_version!==1||sidecar?.source!=="feelmalawi"||!Array.isArray(sidecar.items))return out;
    const canonical=new Map(items.map(i=>[i.id,i.url]));
    const seen=new Set();
    for(const p of sidecar.items){
      if(!p||seen.has(p.id)){if(p)out.delete(p.id);continue;}
      seen.add(p.id);
      if(canonical.get(p.id)!==p.source_url||p.poster_kind!=="provider_share_cover"||typeof p.credit!=="string"||!p.credit.trim()||p.credit.length>150)continue;
      try{
        const u=new URL(p.poster_url),expiry=Date.parse(p.expires_at),signed=u.searchParams.get("oe")||"";
        if(u.protocol!=="https:"||u.port||u.username||u.password||!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/i.test(u.hostname)||!/^[a-f0-9]{8}$/i.test(signed)||expiry!==parseInt(signed,16)*1000||expiry<=now)continue;
        out.set(p.id,{thumbnail_url:u.href,preview_credit:p.credit,preview_expires:expiry});
      }catch(e){}
    }
    return out;
  }
  // An official oEmbed acceptance is separate from permission to play a native
  // stream. Only exact, positively observed public Instagram embeds may be
  // offered by the catalog; the provider still controls playback and access.
  function normalizeEmbeds(sidecar,items,now=Date.now()){
    const out=new Map(),seen=new Set(),canonical=new Map(items.map(i=>[i.id,i.url]));
    if(sidecar?.schema_version!==1||sidecar?.source!=="feelmalawi"||!Array.isArray(sidecar.items))return out;
    for(const entry of sidecar.items){
      if(!entry||typeof entry.id!=="string")continue;
      if(seen.has(entry.id)){out.delete(entry.id);continue;}seen.add(entry.id);
      const source=urlPattern.exec(entry.source_url),provider=urlPattern.exec(entry.provider_permalink);
      const checked=Date.parse(entry.checked_at),qa=Date.parse(entry.qa_checked_at);
      if(entry.status!=="official_embed_available"||canonical.get(entry.id)!==entry.source_url||source?.[2]!==entry.id||provider?.[2]!==entry.id||!Number.isFinite(checked)||checked>now||entry.player_qa!=="in_site_play_control_observed"||!Number.isFinite(qa)||qa>now||!["original_audio_label","no_named_music_shown"].includes(entry.audio_observation))continue;
      out.set(entry.id,entry.provider_permalink);
    }
    return out;
  }
  // Measured presentation metadata (never a media URL). Only exact, currently
  // accepted public embeds can get the reversible zoom; unknown formats stay intact.
  function normalizeCinemaLayouts(sidecar,accepted){
    const out=new Map(),seen=new Set();
    if(!Array.isArray(sidecar?.items))return out;
    for(const entry of sidecar.items){
      if(!entry||seen.has(entry.id)){if(entry)out.delete(entry.id);continue;}seen.add(entry.id);
      const c=entry.cinema_layout;
      if(!accepted.has(entry.id)||c?.evidence!=="visible_embed_geometry"||
        !/^@[A-Za-z0-9._]{1,30}$/.test(c.author||"")||
        !Number.isFinite(c.cover_ratio)||c.cover_ratio<1.6||c.cover_ratio>2.05||
        c.media_box_ratio!==1.25||c.header_px!==54)continue;
      out.set(entry.id,{author:c.author,ratio:c.cover_ratio,box:c.media_box_ratio,header:c.header_px});
    }
    return out;
  }
  function normalizeWallLayouts(sidecar,accepted){
    const out=new Map(),seen=new Set();
    if(!Array.isArray(sidecar?.items))return out;
    for(const entry of sidecar.items){
      if(!entry||seen.has(entry.id)){if(entry)out.delete(entry.id);continue;}seen.add(entry.id);
      const c=entry.wall_layout;
      if(!accepted.has(entry.id)||c?.evidence!=="visible_embed_geometry"||
          c.logical_width!==320||c.content_width!==305||
          ![1,1.25].includes(c.media_box_ratio)||c.header_px!==54)continue;
      out.set(entry.id,{width:c.logical_width,contentWidth:c.content_width,box:c.media_box_ratio,header:c.header_px});
    }
    return out;
  }
  function wallCrop(w,h,layout){
    if(!(w>0&&h>0)||!layout)return null;
    const mw=layout.contentWidth,mh=mw*layout.box,scale=Math.max(w/mw,h/mh);
    return {scale,x:(w-mw*scale)/2,y:(h-mh*scale)/2-layout.header*scale};
  }
  function cinemaZoom(w,h,layout){
    if(!(w>0&&h>0)||!layout)return null;
    const logicalWidth=658,logicalHeight=1200;
    const imageHeight=logicalWidth*layout.box,imageWidth=imageHeight/layout.ratio;
    const scale=Math.min(w/imageWidth,h/imageHeight,1.3);
    if(!(scale>0))return null;
    return {logicalWidth,logicalHeight,scale,x:(w-logicalWidth*scale)/2,y:(h-imageHeight*scale)/2-layout.header*scale};
  }
  // A measured video may fill its host without stretching: crop only the
  // excess dimensions, retain the provider document, and offer a full view.
  // The slight overscan prevents a fractional-pixel seam at the crop edge.
  function cinemaCover(w,h,layout,wall){
    if(!(w>0&&h>0)||(!layout&&!wall))return null;
    const logicalWidth=layout?658:wall.width,logicalHeight=layout?1200:700;
    const imageHeight=layout?logicalWidth*layout.box:wall.contentWidth*wall.box;
    const imageWidth=layout?imageHeight/layout.ratio:wall.contentWidth;
    const header=layout?layout.header:wall.header,scale=Math.max(w/imageWidth,h/imageHeight)*1.015;
    if(!(scale>0&&Number.isFinite(scale)))return null;
    return {logicalWidth,logicalHeight,scale,x:(w-logicalWidth*scale)/2,y:(h-imageHeight*scale)/2-header*scale};
  }
  // Explicit opt-in single-tap feasibility experiment. The visible original
  // Play control receives the real user gesture. A focus signal is not proof
  // of playback; never access the frame DOM, dispatch clicks or simulate Play.
  function createDirectTapPanel(doc,win,node,item,permalink,layout,allowed){
    const panel=node("section");panel.className="fm-directtap-panel";panel.setAttribute("aria-label","Direct Play experiment");
    const detail=node("div");detail.className="fm-directtap-detail";
    const title=node("strong","Direct Play test");
    const instruction=node("p","Tap Instagram’s visible Play. If iframe focus is detected, the same player enlarges. No autoplay claim.");
    const credit=node("span",layout.author+" · Instagram");credit.className="fm-directtap-credit";
    const actions=node("div");actions.className="fm-directtap-actions";
    const expand=node("button","Maximise");expand.type="button";expand.className="fm-directtap-expand";expand.setAttribute("aria-label","Maximise direct Play player");
    const full=node("button","Full player");full.type="button";full.hidden=true;full.className="fm-directtap-full";
    const close=node("button","Back");close.type="button";close.hidden=true;close.className="fm-directtap-back";close.setAttribute("aria-label","Close direct Play cinema");
    const state=node("p","");state.className="fm-directtap-status";state.setAttribute("role","status");
    actions.append(expand,full,close);detail.append(title,instruction,credit,actions,state);
    const host=node("div");host.className="fm-directtap-host";panel.append(host,detail);
    let frame=null,expanded=false,whole=false,poll=0,focusTimer=0,resize=null,armed=true,keyboard=false,visible=false,enabled=false,suspended=false;
    const url=containedEmbedUrl(permalink);
    function size(){
      if(!frame)return;
      const w=host.clientWidth,h=host.clientHeight;
      if(!(w>0&&h>0))return;
      const z=whole?null:cinemaZoom(w,h,layout);
      if(z){
        frame.style.width=z.logicalWidth+"px";frame.style.height=z.logicalHeight+"px";
        frame.style.transform="translate("+z.x+"px,"+z.y+"px) scale("+z.scale+")";
      }else{
        const scale=Math.min(w/658,h/1200);
        frame.style.width="658px";frame.style.height="1200px";
        frame.style.transform="translate("+((w-658*scale)/2)+"px,"+((h-1200*scale)/2)+"px) scale("+scale+")";
      }
    }
    function cancelFocus(){if(focusTimer)win.clearTimeout(focusTimer);focusTimer=0;}
    function setExpanded(next,reason){
      if(!frame)return;
      expanded=next;whole=false;cancelFocus();armed=false;
      if(next){panel.setAttribute("data-fm-directtap-expanded","true");panel.setAttribute("data-fm-directtap-signal",reason);}
      else{panel.removeAttribute("data-fm-directtap-expanded");panel.removeAttribute("data-fm-directtap-signal");}
      expand.hidden=next;full.hidden=!next;close.hidden=!next;
      full.textContent="Full player";state.textContent=next?(reason==="frame-focus"?"Frame focus detected · playback unverified":"Manual enlargement · playback unverified"):"";
      size();
    }
    function checkFocus(){
      if(!frame||expanded||!enabled||!allowed()||doc.hidden)return;
      if(doc.activeElement!==frame){armed=true;keyboard=false;cancelFocus();return;}
      if(!armed||keyboard||focusTimer)return;
      // Focus often arrives on touch-down. Delay any geometry change until
      // well after an ordinary tap has completed; keep frame and src unchanged.
      focusTimer=win.setTimeout(()=>{
        focusTimer=0;
        if(frame&&enabled&&allowed()&&!doc.hidden&&armed&&!keyboard&&doc.activeElement===frame&&!expanded)setExpanded(true,"frame-focus");
      },700);
    }
    function tick(){
      if(!frame||!enabled)return;
      checkFocus();poll=win.setTimeout(tick,180);
    }
    function stop(){
      enabled=false;cancelFocus();if(poll)win.clearTimeout(poll);poll=0;
      resize?.disconnect();resize=null;win.removeEventListener("resize",size);
      if(frame){setExpanded(false,"");host.replaceChildren();frame=null;}
      expand.hidden=false;expand.disabled=true;state.textContent="";
    }
    function mount(){
      if(frame||!url||!allowed())return;
      frame=node("iframe");frame.setAttribute("title","Original Instagram Play · "+layout.author);
      frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-presentation");
      frame.setAttribute("allow","fullscreen");frame.setAttribute("allowfullscreen","");
      frame.setAttribute("loading","eager");frame.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
      frame.setAttribute("src",url);host.append(frame);expand.disabled=false;armed=true;keyboard=false;
      size();if(typeof win.ResizeObserver==="function"){resize=new win.ResizeObserver(size);resize.observe(host);}
      else win.addEventListener("resize",size);
      tick();
    }
    function refresh(permit){
      panel.hidden=!permit;
      if(!permit){stop();return;}
      enabled=true;if(visible&&!suspended)mount();
    }
    // A real visible tile only: never load hidden or background frames.
    const observer=typeof win.IntersectionObserver==="function"?new win.IntersectionObserver(entries=>{
      visible=entries.some(e=>e.isIntersecting&&e.intersectionRatio>=0.25);
      if(visible&&enabled&&!suspended)mount();else if(!visible&&!expanded&&frame){const was=enabled;stop();enabled=was;}
    },{threshold:[0,0.25]}):null;
    if(observer)observer.observe(panel);else visible=true;
    const onKey=e=>{if(e.key==="Tab"){keyboard=true;cancelFocus();}if(e.key==="Escape"&&expanded)closePanel();};
    function closePanel(){
      // Back ends this experimental playback. A new explicit visit/reload
      // can re-arm; do not silently keep a playing Reel in the wall.
      suspended=true;stop();panel.hidden=true;panel.setAttribute("data-fm-directtap-closed","true");
    }
    win.addEventListener("blur",checkFocus);doc.addEventListener("focusin",checkFocus);doc.addEventListener("keydown",onKey);
    expand.addEventListener("click",()=>setExpanded(true,"manual"));
    full.addEventListener("click",()=>{if(!expanded)return;whole=!whole;full.textContent=whole?"Maximise":"Full player";size();});
    close.addEventListener("click",closePanel);
    return {panel,refresh:permit=>{if(suspended){panel.hidden=true;stop();return;}refresh(permit);},stop:()=>{stop();panel.hidden=true;},destroy:()=>{stop();observer?.disconnect();win.removeEventListener("blur",checkFocus);doc.removeEventListener("focusin",checkFocus);doc.removeEventListener("keydown",onKey);}};
  }
  // One visible, genuine provider surface per eligible nearby card. No
  // synthetic input; the retained iframe never changes parent or src.
  function createDirectTapWall(doc,win,node,section,eligible,open,swipeTrial=false,cinemaPolish=false,stableFilm=false,flushWall=false,steadyWall=false){
    const cards=new Map(),visible=new Map(),live=new Map(),failed=new Set();
    let enabled=false,retained=null,poll=0,focusTimer=0,focusRecord=null,keyboard=false,dead=false;
    let wallMoving=false,wallTimer=0,wallPaintTimer=0,wallTouch=null;
    const maxLive=6;
    function cancelFocus(){if(focusTimer)win.clearTimeout(focusTimer);focusTimer=0;focusRecord=null;}
    function fit(r,w,h,cinema=false,whole=false){
      if(!(w>0&&h>0))return;
      const geometry=[w,h,cinema,whole].join("/");
      if(stableFilm&&r.fitGeometry===geometry)return;
      if(stableFilm)r.fitGeometry=geometry;
      const layout=r.layout,logicalWidth=layout?658:320,logicalHeight=layout?1200:700;
      const cover=cinema&&cinemaPolish&&!whole?cinemaCover(w,h,layout,r.wallLayout):null;
      if(cover){r.frame.style.width=cover.logicalWidth+"px";r.frame.style.height=cover.logicalHeight+"px";r.frame.style.transform="translate("+cover.x+"px,"+cover.y+"px) scale("+cover.scale+")";return;}
      let scale,x,y;
      if(!cinema&&swipeTrial&&!layout&&r.wallLayout){
        const z=wallCrop(w,h,r.wallLayout);scale=z.scale;x=z.x;y=z.y;
      }else if(layout&&!whole){
        const mh=logicalWidth*layout.box,mw=mh/layout.ratio;
        // Inline tile matches the existing cover crop; enlarged view is contain.
        scale=cinema?Math.min(w/mw,h/mh,1.3):Math.max(w/mw,h/mh);
        x=(w-logicalWidth*scale)/2;y=(h-mh*scale)/2-layout.header*scale;
      }else{scale=Math.min(w/logicalWidth,h/logicalHeight);x=(w-logicalWidth*scale)/2;y=(h-logicalHeight*scale)/2;}
      r.frame.style.width=logicalWidth+"px";r.frame.style.height=logicalHeight+"px";
      r.frame.style.transform="translate("+x+"px,"+y+"px) scale("+scale+")";
      if(steadyWall&&!cinema&&scale>0){
        // In the loading state expose only the real, correctly centered Play
        // region; the original poster remains visible everywhere else.
        const radius=Math.min(Math.min(w,h)*.43,Math.max(28,Math.min(w,h)*.24));
        const clip=`circle(${radius/scale}px at ${(w/2-x)/scale}px ${(h/2-y)/scale}px)`;
        r.frame.style.setProperty?.("--fm-wall-play-clip",clip);
      }
    }
    function position(r){
      if(r===retained)return;
      const a=r.card.article.getBoundingClientRect(),b=section.getBoundingClientRect();
      const w=a.width||r.card.article.clientWidth||0,h=a.height||r.card.article.clientHeight||0;
      if(!(w>0&&h>0))return;
      // V6 fills the entire card; preserve the old 5px touch gutters as
      // clear host-owned edge surfaces rather than exposing mismatched covers.
      const gutter=flushWall?0:5;
      const rect={left:((a.left||0)-(b.left||0)+gutter)+"px",top:((a.top||0)-(b.top||0))+"px",width:Math.max(1,w-2*gutter)+"px",height:h+"px"};
      if(!stableFilm||r.wallRect!==JSON.stringify(rect)){Object.assign(r.host.style,rect);if(stableFilm)r.wallRect=JSON.stringify(rect);}
      fit(r,Math.max(1,w-2*gutter),h);
    }
    function release(r){
      if(!r)return;
      if(focusRecord===r)cancelFocus();
      if(r.readyTimer)win.clearTimeout(r.readyTimer);
      r.host.remove();r.card.tile.hidden=false;r.card.article.removeAttribute("data-fm-direct-live");
      if(swipeTrial){r.card.tile.removeAttribute("aria-hidden");r.card.tile.removeAttribute("tabindex");}
      live.delete(r.card);if(retained===r)retained=null;
    }
    function select(r,signal){
      if(dead||!enabled||retained||!live.has(r.card)||!eligible(r.card))return;
      cancelFocus();retained=r;enabled=false;
      for(const q of [...live.values()])if(q!==r)release(q);
      open(r,signal);
    }
    function mount(card){
      const e=eligible(card);if(!e||live.has(card)||failed.has(card.item.id))return;
      const url=containedEmbedUrl(e.permalink);if(!url)return;
      const host=node("div");host.className="fm-direct-live-host";host.setAttribute("data-fm-direct-live","wall");
      const frame=node("iframe");frame.setAttribute("title","Original Instagram Play · "+e.credit);
      frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-presentation");
      frame.setAttribute("allow","fullscreen");frame.setAttribute("allowfullscreen","");
      frame.setAttribute("loading","eager");frame.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
      const credit=node("span",e.credit+" · Instagram");credit.className="fm-direct-live-credit";
      const enlarge=node("button","↗");enlarge.type="button";enlarge.className="fm-direct-live-enlarge";enlarge.setAttribute("aria-label","Open full player: "+e.label);
      const r={card,host,frame,layout:e.layout,wallLayout:e.wallLayout,credit:e.credit};
      if(steadyWall){
        host.setAttribute("data-fm-wall-pending","true");
        frame.addEventListener("load",()=>{
          if(!live.has(card)||live.get(card)!==r||retained===r)return;
          if(r.readyTimer)win.clearTimeout(r.readyTimer);
          // Give the embed document a paint opportunity; no timeout promotes
          // an unconfirmed document over the entire approved thumbnail.
          r.readyTimer=win.setTimeout(()=>{r.readyTimer=0;if(live.get(card)===r)host.removeAttribute("data-fm-wall-pending");},120);
        });
      }
      enlarge.addEventListener("click",()=>select(r,"manual"));
      const fail=()=>{if(retained===r||!live.has(card))return;failed.add(card.item.id);release(r);};
      // Provider load may remain pending even after its actual Play is visible.
      // Do not discard a visible surface merely because an arbitrary timer expires.
      frame.addEventListener("error",fail,{once:true});
      host.append(frame);
      if(flushWall)for(const edge of ["left","right"]){
        const rail=node("span");rail.className="fm-direct-wall-scroll-edge fm-direct-wall-scroll-"+edge;
        rail.setAttribute("aria-hidden","true");rail.addEventListener("click",()=>select(r,"manual"));host.append(rail);
      }
      host.append(credit,enlarge);section.append(host);live.set(card,r);
      position(r);
      // Original thumbnail stays behind the live surface, including its
      // narrow touch gutters; the real provider Play remains on top.
      if(swipeTrial){card.tile.setAttribute("aria-hidden","true");card.tile.setAttribute("tabindex","-1");}
      else card.tile.hidden=true;
      card.article.setAttribute("data-fm-direct-live","true");
      frame.setAttribute("src",url);
    }
    function reconcile(){
      if(dead||!enabled||retained||(steadyWall&&wallMoving))return;
      const candidates=[...visible].filter(([card,ratio])=>ratio>=.55&&eligible(card)&&!failed.has(card.item.id))
        .sort((a,b)=>Math.max(0,a[0].article.getBoundingClientRect().top||0)-Math.max(0,b[0].article.getBoundingClientRect().top||0)||b[1]-a[1])
        .slice(0,maxLive).map(([card])=>card);
      // Do not discard the just-tapped frame during the deferred focus check.
      const keep=new Set(candidates);
      for(const r of [...live.values()])if(!keep.has(r.card)&&!(focusRecord===r&&(visible.get(r.card)||0)>=.55))release(r);
      for(const card of candidates)if(live.size<maxLive)mount(card);
      for(const r of live.values())position(r);
    }
    function checkFocus(){
      if(!enabled||retained||dead||doc.hidden||(steadyWall&&wallMoving))return;
      const r=[...live.values()].find(q=>doc.activeElement===q.frame);
      if(!r){cancelFocus();return;}
      if(keyboard||focusRecord===r)return;
      cancelFocus();focusRecord=r;
      focusTimer=win.setTimeout(()=>{focusTimer=0;focusRecord=null;if(enabled&&!doc.hidden&&doc.activeElement===r.frame&&!keyboard)select(r,"frame-focus");},700);
    }
    function tick(){if(dead||!enabled)return;checkFocus();poll=win.setTimeout(tick,180);}
    const observer=typeof win.IntersectionObserver==="function"?new win.IntersectionObserver(entries=>{
      for(const e of entries){const card=cards.get(e.target);if(card)visible.set(card,e.isIntersecting?e.intersectionRatio:0);}
      reconcile();
    },{threshold:[0,.55,.8,1]}):null;
    const onKey=e=>{if(e.key==="Tab"){keyboard=true;cancelFocus();}};
    const onPointer=()=>{keyboard=false;};
    win.addEventListener("blur",checkFocus);doc.addEventListener("focusin",checkFocus);doc.addEventListener("keydown",onKey);doc.addEventListener("pointerdown",onPointer);
    function clearWallMotion(){
      if(wallTimer)win.clearTimeout(wallTimer);if(wallPaintTimer)win.clearTimeout(wallPaintTimer);
      wallTimer=wallPaintTimer=0;wallMoving=false;wallTouch=null;
      if(steadyWall){section.removeAttribute("data-fm-wall-moving");section.removeAttribute("data-fm-wall-settling");}
    }
    function finishWall(){
      if(wallTimer)win.clearTimeout(wallTimer);wallTimer=0;
      if(!wallMoving||wallTouch?.moved||!enabled||dead||retained)return;
      wallMoving=false;section.setAttribute("data-fm-wall-settling","true");
      // Update the six-frame window behind the still-visible posters. Any
      // new frame remains clipped to Play until its own document loads.
      reconcile();section.removeAttribute("data-fm-wall-moving");
      wallPaintTimer=win.setTimeout(()=>{wallPaintTimer=0;section.removeAttribute("data-fm-wall-settling");},150);
    }
    function deferWall(){
      if(!steadyWall||dead||!enabled||retained||focusRecord)return;
      if(!wallMoving){wallMoving=true;section.setAttribute("data-fm-wall-moving","true");cancelFocus();}
      if(wallPaintTimer){win.clearTimeout(wallPaintTimer);wallPaintTimer=0;section.removeAttribute("data-fm-wall-settling");}
      if(wallTimer)win.clearTimeout(wallTimer);
      wallTimer=win.setTimeout(finishWall,200);
    }
    const verticalWallEvent=e=>{const target=e.target;return !target||target===win||target===doc||target.scrollHeight>target.clientHeight+1;};
    const wallScroll=e=>{if(verticalWallEvent(e))deferWall();};
    // Native scrollend restores the real Play immediately after inertia; a
    // debounce covers older webviews without this event.
    const wallScrollEnd=e=>{if(verticalWallEvent(e)&&!wallTouch?.moved)finishWall();};
    const wallTouchStart=e=>{if(enabled&&!retained&&e.touches?.length===1){const t=e.touches[0];wallTouch={id:t.identifier,x:t.clientX,y:t.clientY};}};
    const wallTouchMove=e=>{const d=wallTouch,t=Array.from(e.touches||[]).find(q=>q.identifier===d?.id);if(t&&Math.abs(t.clientY-d.y)>8&&Math.abs(t.clientY-d.y)>Math.abs(t.clientX-d.x)){d.moved=true;deferWall();}};
    const wallTouchEnd=()=>{const moved=wallTouch?.moved;wallTouch=null;if(moved)deferWall();};
    if(steadyWall){win.addEventListener("scroll",wallScroll,{capture:true,passive:true});win.addEventListener("scrollend",wallScrollEnd,{capture:true,passive:true});section.addEventListener("touchstart",wallTouchStart,{passive:true});section.addEventListener("touchmove",wallTouchMove,{passive:true});section.addEventListener("touchend",wallTouchEnd,{passive:true});section.addEventListener("touchcancel",wallTouchEnd,{passive:true});}
    const resize=()=>reconcile();win.addEventListener("resize",resize);
    const resizer=typeof win.ResizeObserver==="function"?new win.ResizeObserver(resize):null;resizer?.observe(section);
    function stop(keep=null){enabled=false;clearWallMotion();cancelFocus();if(poll)win.clearTimeout(poll);poll=0;for(const r of [...live.values()])if(r!==keep)release(r);}
    function reset(){stop();for(const a of cards.keys())observer?.unobserve?.(a);cards.clear();visible.clear();}
    return {
      add(card){cards.set(card.article,card);observer?.observe(card.article);},
      refresh(permit){if(!permit){stop(retained);return;}if(retained)return;const start=!enabled;enabled=true;reconcile();if(start)tick();},
      stop,reset,release,
      expand(r,anchor,whole=false){if(retained!==r)return;const b=anchor.getBoundingClientRect(),w=b.width||anchor.clientWidth||0,h=b.height||anchor.clientHeight||0;if(!(w>0&&h>0))return;
        const rect={left:(b.left||0)+"px",top:(b.top||0)+"px",width:w+"px",height:h+"px"};
        if(!stableFilm||r.cinemaRect!==JSON.stringify(rect)){r.host.setAttribute("data-fm-direct-live","cinema");Object.assign(r.host.style,rect);if(stableFilm)r.cinemaRect=JSON.stringify(rect);}
        fit(r,w,h,true,whole);},
      destroy(){dead=true;reset();observer?.disconnect();resizer?.disconnect();win.removeEventListener("resize",resize);win.removeEventListener("blur",checkFocus);doc.removeEventListener("focusin",checkFocus);doc.removeEventListener("keydown",onKey);doc.removeEventListener("pointerdown",onPointer);if(steadyWall){win.removeEventListener("scroll",wallScroll,true);win.removeEventListener("scrollend",wallScrollEnd,true);section.removeEventListener("touchstart",wallTouchStart);section.removeEventListener("touchmove",wallTouchMove);section.removeEventListener("touchend",wallTouchEnd);section.removeEventListener("touchcancel",wallTouchEnd);}}
    };
  }
  // Same public embed route emitted by Instagram's own embed script. This is
  // used only for the already QA-approved oEmbed permalink; not a media URL.
  function containedEmbedUrl(permalink){
    if(!urlPattern.test(permalink))return null;
    return permalink+"embed/?cr=1&v=14&wp=658";
  }
  // Native URLs are accepted only from a separately vetted, repository-owned registry.
  // Feed imports never discover or infer a stream. Empty registry = original-link fallback.
  function normalizePlayback(registry,items,now=Date.now()){
    const out=new Map(), seen=new Set(), canonical=new Map(items.map(i=>[i.id,i.url]));
    if(registry?.schema_version!==1||registry?.source!=="feelmalawi"||!Array.isArray(registry.items))return out;
    function publicHttps(value){
      try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||!u.hostname.includes(".")||/^(?:localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/i.test(u.hostname))return null;
        if([...u.searchParams.keys()].some(k=>/^(?:access[_-]?token|api[_-]?key|authorization|password|credential|secret)$/i.test(k)))return null;return u.href;
      }catch(e){return null;}
    }
    for(const entry of registry.items){
      if(!entry||seen.has(entry.id)){if(entry)out.delete(entry.id);continue;}seen.add(entry.id);
      if(canonical.get(entry.id)!==entry.source_url||entry.rights_status!=="verified"||!(["owner_provided","open_license","official_api_authorized"].includes(entry.authority))||!(["silent","cleared_audio"].includes(entry.audio_rights))||!(["video/mp4","video/webm","application/vnd.apple.mpegurl"].includes(entry.mime_type)))continue;
      const stream=publicHttps(entry.stream_url),source=publicHttps(entry.source_page),proof=publicHttps(entry.rights_ref);
      if(!stream||!source||!proof||typeof entry.credit!=="string"||!entry.credit.trim()||entry.credit.length>150||typeof entry.license!=="string"||!entry.license.trim())continue;
      const verified=Date.parse(entry.verified_at),expiry=entry.expires_at?Date.parse(entry.expires_at):Infinity;
      if(!Number.isFinite(verified)||verified>now||!(expiry>now))continue;
      // Do not infer native playback from social-provider media URLs. Those must
      // be official API results explicitly authorized for the exact use.
      const streamUrl=new URL(stream);
      if(/(^|\.)(instagram\.com|cdninstagram\.com|facebook\.com|fbcdn\.net)$/i.test(streamUrl.hostname)){
        if(entry.authority!=="official_api_authorized")continue;
        // Signed provider URLs must have their actual signed expiration, never
        // an infinite or independently guessed timestamp.
        const signed=streamUrl.searchParams.get("oe")||"";
        if(!/^[a-f0-9]{8}$/i.test(signed)||!Number.isFinite(expiry)||expiry!==parseInt(signed,16)*1000)continue;
      }
      const poster=entry.poster_kind==="first_frame"&&entry.poster_rights_status==="verified"?publicHttps(entry.poster_url):null;
      const posterExpiry=entry.poster_expires_at?Date.parse(entry.poster_expires_at):expiry;
      out.set(entry.id,{url:stream,mime:entry.mime_type,credit:entry.credit,license:entry.license,source,proof,expires:expiry,
        ...(poster&&posterExpiry>now?{firstFrame:poster,firstFrameExpires:Math.min(posterExpiry,expiry)}:{}),
        ...(entry.first_frame_capture==="authorized_cors"?{captureFirstFrame:true}:{})});
    }
    return out;
  }
  // Direct-source pilot is a separately labelled technical sample, never an
  // Instagram replacement. Keep the existing five originals and feed unchanged.
  function normalizeDirectDemo(registry,taxonomy,now=Date.now()){
    if(registry?.schema_version!==1||registry?.source!=="feelmalawi"||!Array.isArray(registry.demo_items))return {items:[],playback:new Map()};
    const items=[],entries=[],seen=new Set(),allowedCats=new Set(taxonomy.categories.map(c=>c.id));
    const host=(value,expected)=>{try{return new URL(value).hostname===expected&&new URL(value).protocol==="https:";}catch(e){return false;}};
    for(const entry of registry.demo_items){
      if(!entry||!["demo-giraffe","demo-chameleon"].includes(entry.id)||seen.has(entry.id))continue;
      seen.add(entry.id);
      if(entry.authority!=="open_license"||entry.audio_rights!=="silent"||entry.rights_status!=="verified"||
         !host(entry.source_url,"commons.wikimedia.org")||entry.source_url!==entry.source_page||entry.source_url!==entry.rights_ref||
         !host(entry.stream_url,"upload.wikimedia.org")||!host(entry.poster_url,"thumb.wikimedia.org")||
         entry.poster_kind!=="first_frame"||entry.poster_rights_status!=="verified"||
         typeof entry.title!=="string"||!entry.title.trim()||!Array.isArray(entry.categories)||!entry.categories.length||
         entry.categories.some(c=>!allowedCats.has(c)))continue;
      items.push({id:entry.id,url:entry.source_url,title:entry.title,categories:entry.categories,embed_mode:"link_only"});
      entries.push(entry);
    }
    const playback=normalizePlayback({schema_version:1,source:"feelmalawi",items:entries},items,now);
    return {items:items.filter(i=>playback.has(i.id)&&playback.get(i.id).firstFrame),playback};
  }
  function scope(route, taxonomy) {
    const categories=taxonomy.categories;
    if((taxonomy.held_routes||[]).includes(route))return [];
    if (route==="#/gallery") return categories.map(c=>c.id);
    if (route.startsWith("#/gallery/")) {
      const id=route.slice("#/gallery/".length);
      return categories.some(c=>c.id===id)?[id]:[];
    }
    return categories.filter(c=>c.routes.includes(route)).map(c=>c.id);
  }
  const select=(items,ids,route="",taxonomy={})=>{
    if((taxonomy.held_routes||[]).includes(route))return [];
    const trusted=(taxonomy.reviewable_context_routes||[]).includes(route);
    return items.filter(i=>(!i.gallery_only||!route||route==="#/gallery"||route.startsWith("#/gallery/"))&&(i.categories.some(c=>ids.includes(c))||(trusted&&i.routes?.includes(route))));
  };

  // Contextual walls are views of the same catalog, not separate feeds.
  // Category-only gallery items remain in a gallery surface, never inserted into editorial copy.
  function contextScope(route,taxonomy){
    const categories=taxonomy.categories;
    if(route==="#/home")return categories.map(c=>c.id);
    const extra={
      "#/area/cape-maclear-mangochi":["cape-maclear","mangochi"],
      "#/discover/Lake":["likoma","mangochi","cape-maclear","senga-bay","nkhata-bay"],
      "#/discover/Islands":["likoma","cape-maclear"],
      "#/discover/Safari":["big-five","wildlife","birds","liwonde","nyika","majete","nkhotakota"],
      "#/discover/Mountains":["mulanje","zomba","dedza"],
      "#/discover/Tea & Coffee":["thyolo"],
      "#/discover/Culture":["culture","tribal","history"],
      "#/place/conforzi-lake-house":["clh"],
      "#/place/conforzi-beach-house":["clh"]
    };
    return [...new Set([...categories.filter(c=>c.routes.includes(route)).map(c=>c.id),...(extra[route]||[])])];
  }
  function contextItems(items,route,taxonomy){
    const ids=contextScope(route,taxonomy);
    const trusted=(taxonomy.reviewable_context_routes||[]).includes(route)&&!(taxonomy.held_routes||[]).includes(route);
    return items.filter(i=>i.categories.some(c=>ids.includes(c))||(trusted&&i.routes?.includes(route)));
  }
  // Presentation only. Keep the existing gallery/player instance and all
  // provider interactions; move only the contextual section at initial mount.
  function mountContextFeed(root,section,route){
    const home=route==="#/home"?root.querySelector(".mg7-home"):null;
    if(home){
      const scene=home.querySelector(".mg7-culture");
      if(scene?.parentElement===home){home.insertBefore(section,scene.nextSibling);return;}
    }
    const area=root.querySelector(".area-golden-macro");
    const overview=area?.querySelector("#area-overview");
    const group=overview?.closest?.(".area-v3-group");
    if(group?.parentElement===area){area.insertBefore(section,group.nextSibling);return;}
    // Standalone guides and SPA thematic pages: introduction/hero first.
    const intro=Array.from(root.children).find(el=>el.matches?.(".intro")||el.matches?.(".hero")||el.matches?.(".fm-v3-cinematic"));
    const anchor=intro||root.firstElementChild;
    if(anchor?.parentElement===root){root.insertBefore(section,anchor.nextSibling);return;}
    root.append(section);
  }
  function contextualWallLimit(rects){
    const rows=[];
    for(const r of rects){
      if(!Number.isFinite(r.top)||!(r.height>0))continue;
      if(!rows.length||Math.abs(r.top-rows.at(-1).top)>1)rows.push(r);
    }
    return rows.length>3?rows[3].top-rows[0].top+rows[3].height/2:null;
  }
  function start(document, win, hooks) {
    const script=document.currentScript;
    if (!script) return;
    const base=new URL("./",script.src), rootUrl=new URL("../../",base);
    const version=new URL(script.src).searchParams.get("v");
    const resource=name=>{const url=new URL(name,base);if(version)url.searchParams.set("v",version);return url;};
    if(base.origin!==win.location.origin) return;
    const standalone=script.dataset.route||"";
    const mountRoot=()=>standalone?document.querySelector(script.dataset.mount||"main"):document.getElementById("app");
    const getRoute=()=>{try{return standalone||decodeURIComponent(win.location.hash)||"#/home";}catch{return "";}};
    const pilotVersion=new URL(win.location.href).searchParams.get("fm-gallery");
    const directPilot=!standalone&&pilotVersion==="native-demo";
    const params=new URL(win.location.href).searchParams;
    // Explicit diagnostic modes are unchanged; the approved V6 bundle is the normal default.
    const goldDefaults=!Array.from(params.keys()).some(k=>k==="fm-gallery"||k.startsWith("fm-gallery-"));
    const goldFlags={"fm-gallery-max":"1","fm-gallery-one-tap":"1","fm-gallery-swipe":"3","fm-gallery-next-tap":"1","fm-gallery-thumb-tap":"1","fm-gallery-polish":"1","fm-gallery-editorial":"1","fm-gallery-filmstrip":"6","fm-gallery-steady":"1","fm-gallery-wall-steady":"1"};
    const flag=k=>params.get(k)??(goldDefaults?goldFlags[k]??null:null);
    const scopedGold=goldDefaults||(!pilotVersion||pilotVersion==="v12-embed")&&Object.entries(goldFlags).every(([k,v])=>flag(k)===v);
    const fullCatalog=!standalone||scopedGold;
    // Public catalog: native, rights-vetted streams first; official Instagram
    // embeds only where exact oEmbed eligibility is recorded. Keep the prior
    // native-only diagnostic accessible without changing any other gallery.
    const hybridCatalog=fullCatalog&&(!pilotVersion||pilotVersion==="v12-embed");
    // Opt-in comparison only: delegate browser autoplay permission, not playback.
    // Without a documented provider command the parent cannot assert that Play occurred.
    // Legacy direct-feed links now enter the normal wall. Never auto-open.
    const legacyFeedLink=new URL(win.location.href).searchParams.get("fm-gallery-feed")==="1";
    const providerPermissionTrial=hybridCatalog&&!legacyFeedLink&&new URL(win.location.href).searchParams.get("fm-gallery-autoplay")==="1";
    // Isolated sizing trial: enlarge the logical provider viewport, then scale
    // the complete iframe. Never crop, inspect or dispatch events into Instagram.
    const compactMode=hybridCatalog?new URL(win.location.href).searchParams.get("fm-gallery-compact"):null;
    const maxMode=hybridCatalog?flag("fm-gallery-max"):null;
    const maxTrial=maxMode==="1"||maxMode==="qa";
    const compactTrial=compactMode==="1"||compactMode==="qa"||maxTrial;
    const directTapTrial=maxTrial&&new URL(win.location.href).searchParams.get("fm-gallery-direct-tap")==="1";
    const directTapWall=maxTrial&&!directTapTrial&&flag("fm-gallery-one-tap")==="1";
    const swipeMode=flag("fm-gallery-swipe");
    const smoothSwipe=directTapWall&&swipeMode==="3";
    const nextTapTrial=smoothSwipe&&flag("fm-gallery-next-tap")==="1";
    // Separate thumb-zone experiment: the real provider buttons still receive
    // the finger tap; only their visible positions and labels change.
    const thumbTapTrial=nextTapTrial&&flag("fm-gallery-thumb-tap")==="1";
    const cinemaPolishTrial=thumbTapTrial&&flag("fm-gallery-polish")==="1";
    // Editorial skin only: do not change provider, focus, sizing or gesture logic.
    const editorialCinemaTrial=cinemaPolishTrial&&flag("fm-gallery-editorial")==="1";
    // Opt-in filmstrip: no change to the previously approved Cinema modes.
    const filmstripMode=flag("fm-gallery-filmstrip");
    const filmstripTrial=editorialCinemaTrial&&["1","2","3","4","5","6"].includes(filmstripMode);
    const filmstripNativeTrial=filmstripTrial&&filmstripMode==="6";
    // Isolated V6 motion polish; the approved URL remains the Golden Master.
    const steadyTrial=filmstripNativeTrial&&flag("fm-gallery-steady")==="1";
    const steadyWallTrial=steadyTrial&&flag("fm-gallery-wall-steady")==="1";
    const filmstripRoundTrial=filmstripTrial&&(filmstripMode==="5"||filmstripNativeTrial);
    const filmstripMiniTrial=filmstripTrial&&(filmstripMode==="4"||filmstripRoundTrial);
    const filmstripStableTrial=filmstripTrial&&(filmstripMode==="3"||filmstripMiniTrial);
    const filmstripScrollTrial=filmstripTrial&&(filmstripMode==="2"||filmstripStableTrial);
    const touchSwipe=directTapWall&&(swipeMode==="2"||smoothSwipe);
    const swipeTrial=directTapWall&&(swipeMode==="1"||touchSwipe);
    const compactQA=compactMode==="qa"||compactMode==="control"||maxMode==="qa";
    const catalogPilot=fullCatalog&&(hybridCatalog||pilotVersion==="v12"||pilotVersion==="v12-catalog");
    const v12Pilot=fullCatalog&&(pilotVersion==="v12-legacy"||directPilot||catalogPilot);
    const scrollPilot=fullCatalog&&(pilotVersion==="v11"||v12Pilot);
    const nativePilot=fullCatalog&&(pilotVersion==="v10"||scrollPilot);
    let items=[],previews=new Map(),playback=new Map(),embeds=new Map(),cinemaLayouts=new Map(),wallLayouts=new Map(),directItems=[],taxonomy, section, active=null, io, observer, signature="", enabled=true, lastRoute="";
    let manual=false, visible=new Map(), gallery=null, galleryMode="videos", contextCategory="";
    let catalogRequest=null;
    function reloadCatalogPlayback(){
      if(!catalogPilot||!taxonomy)return Promise.resolve(false);
      if(catalogRequest)return catalogRequest;
      // Fetch only the same-origin, vetted metadata manifest. Do not fetch
      // media, extract URLs from embed markup or change the preview sidecar.
      catalogRequest=Promise.resolve().then(()=>win.fetch(resource("playback.json"),{cache:"no-store",credentials:"same-origin"}))
        .then(r=>r.ok?r.json():null).then(registry=>{
          if(registry?.schema_version!==1||registry?.source!=="feelmalawi"||!Array.isArray(registry.items))return false;
          playback=normalizePlayback(registry,items);
          return true;
        }).catch(()=>false).finally(()=>{catalogRequest=null;});
      return catalogRequest;
    }
    const mediaAllowed=()=>fullCatalog && (hooks.allowed()===true || Boolean(standalone&&scopedGold&&(()=>{
      try{return typeof win.fmExternalMediaPreference==="boolean"?win.fmExternalMediaPreference:win.localStorage.getItem("mg4-external-media-consent")==="true";}catch(e){return false;}
    })())) && !document.hidden;
    const autoAllowed=()=>mediaAllowed() && !win.matchMedia?.("(prefers-reduced-motion: reduce)").matches && !win.navigator?.connection?.saveData;
    function cleanupPlayer(){
      if(active){
        active.slot.replaceChildren();
        active.slot.classList.remove("fm5-ig-active");
        active.button.hidden=false;
        active=null;
      }
    }
    function activate(card, explicit=false){
      if(card.item.embed_mode==="link_only" || !mediaAllowed() || (!explicit && (!autoAllowed()||!enabled))) return;
      if(active===card) return;
      cleanupPlayer();
      if(hooks.mount(card.slot,card.item.url)){
        card.button.hidden=true;active=card;
      }
    }
    function refresh(){
      if(gallery){gallery.refresh();return;}
      if(!mediaAllowed()){cleanupPlayer();manual=false;return;}
      if(manual && active && !visible.has(active)) {cleanupPlayer();manual=false;}
      if(manual && active)return;
      if(!enabled || !autoAllowed()){if(!manual)cleanupPlayer();return;}
      const best=[...visible].filter(([card,ratio])=>card.item.embed_mode!=="link_only"&&ratio>=0.5).sort((a,b)=>b[1]-a[1])[0];
      if(best) {manual=false;activate(best[0]);}
      else if(!manual && (!active || (visible.get(active)||0)<0.15))cleanupPlayer();
    }
    function node(tag,text){const el=document.createElement(tag);if(text)el.textContent=text;return el;}
    function clear(){
      if(gallery){gallery.destroy();gallery=null;}
      cleanupPlayer();io?.disconnect();visible.clear();section?.remove();section=null;manual=false;
    }
    /* Main gallery only: a compact wall, with a single native player on demand.
       A preview is used only when the feed provides the original provider thumbnail. */
    function drawGallery(root,route,result,contextual=false,contextIds=[]){
      section=node("section");section.className="fm-story-section fm-video-gallery"+(scrollPilot?" fm-gallery-v10 fm-gallery-v11":nativePilot?" fm-gallery-v10":"")+(v12Pilot?" fm-gallery-v12":"");
      section.setAttribute("aria-label","Feel Malawi media gallery");
      if(contextual){
        section.setAttribute("data-fm-context-feed",route);section.classList.add("fm-context-gallery");
        if(goldDefaults){
          section.setAttribute("data-fm-context-categories",contextIds.join(","));
          section.setAttribute("data-fm-context-filter",contextCategory||"all");
        }
      }
      if(catalogPilot)section.setAttribute("data-fm-gallery-release",hybridCatalog?"v12-embed":"v12-catalog");
      if(providerPermissionTrial)section.setAttribute("data-fm-gallery-autoplay-trial","permission-only");
      if(compactTrial)section.setAttribute("data-fm-gallery-compact","trial");
      if(compactQA)section.setAttribute("data-fm-gallery-compact-qa","mobile-box");
      if(maxTrial)section.setAttribute("data-fm-gallery-max","trial");
      if(swipeTrial)section.setAttribute("data-fm-gallery-swipe","trial");
      if(touchSwipe)section.setAttribute("data-fm-gallery-touch","explicit");
      if(smoothSwipe)section.setAttribute("data-fm-gallery-motion","inertial");
      if(nextTapTrial)section.setAttribute("data-fm-gallery-next-tap","trial");
      if(thumbTapTrial)section.setAttribute("data-fm-gallery-thumb-tap","trial");
      if(cinemaPolishTrial)section.setAttribute("data-fm-gallery-polish","trial");
      if(editorialCinemaTrial)section.setAttribute("data-fm-gallery-editorial","trial");
      if(filmstripTrial)section.setAttribute("data-fm-gallery-filmstrip","trial");
      if(filmstripScrollTrial)section.setAttribute("data-fm-filmstrip-scroll","all");
      if(filmstripStableTrial)section.setAttribute("data-fm-filmstrip-stable","true");
      if(filmstripMiniTrial)section.setAttribute("data-fm-filmstrip-mini","true");
      if(filmstripRoundTrial)section.setAttribute("data-fm-filmstrip-round","true");
      if(filmstripNativeTrial)section.setAttribute("data-fm-filmstrip-native","true");
      if(steadyTrial)section.setAttribute("data-fm-gallery-steady","true");
      if(steadyWallTrial)section.setAttribute("data-fm-gallery-wall-steady","true");
      const toolbar=node("div");toolbar.className="fm-gallery-toolbar";
      const modes=node("div");modes.className="fm-gallery-modes";modes.setAttribute("role","group");modes.setAttribute("aria-label","Media type");
      const videos=node("button","Videos"),photos=node("button","Photos");
      for(const b of [videos,photos]){b.type="button";modes.append(b);}
      if(contextual){
        const only=goldDefaults&&contextIds.length===1?taxonomy.categories.find(c=>c.id===contextIds[0]):null;
        const intro=node("div");intro.className="fm-context-intro";
        const kicker=node("span","MALAWI / FILMS & STORIES");kicker.className="mg7-overline fm-context-kicker";
        const heading=node("h2");heading.className="fm-context-title fm-solid-title";
        const accent=node("span","motion");accent.className="fm-accent-word fm-context-accent";accent.setAttribute("data-fm-theme","films-pink");
        heading.append(document.createTextNode("Malawi in "),node("br"),accent,document.createTextNode("."));
        const subtitle=node("p",only?"Explore this part of Malawi through films and original stories.":"Discover the landscapes, people and extraordinary moments that bring Malawi to life.");subtitle.className="fm-context-subtitle";
        intro.append(kicker,heading,subtitle);toolbar.append(intro);
      }
      else toolbar.append(modes);section.append(toolbar);
      if(directPilot&&route==="#/gallery"){
        const note=node("p","Native streaming pilot · 2 independent, licensed Malawi clips");note.className="fm-gallery-direct-demo-note";section.append(note);
      }
      const nav=node("nav");nav.className="fm-gallery-categories";nav.setAttribute("aria-label","Video categories");
      if(contextual&&goldDefaults){
        // A category change is deliberately a closed-wall operation. No player
        // engine, iframe gesture, thumbnail or media behavior is modified.
        if(contextIds.length>1){
          const filterButton=(id,label)=>{
            const b=node("button",label);b.type="button";
            b.setAttribute("data-fm-category-filter",id||"all");
            b.setAttribute("aria-pressed",String(contextCategory===id));
            b.addEventListener("click",()=>{
              if(contextCategory===id||current>=0)return;
              const horizontal=nav.scrollLeft||0,vertical=win.scrollY||0;
              contextCategory=id;requestDraw();
              const replacement=section?.querySelector(".fm-gallery-categories");
              if(replacement){replacement.scrollLeft=horizontal;
                const target=Array.from(replacement.querySelectorAll("button")).find(el=>el.getAttribute("data-fm-category-filter")===(id||"all"));
                target?.focus({preventScroll:true});}
              win.scrollTo?.(0,vertical);
            });
            nav.append(b);
          };
          filterButton("","All");
          for(const c of taxonomy.categories)if(contextIds.includes(c.id))filterButton(c.id,c.label);
          section.append(nav);
        }
      }else if(!contextual){
        const all=node("a","All");all.href="#/gallery";if(route==="#/gallery")all.setAttribute("aria-current","page");nav.append(all);
        for(const c of taxonomy.categories){
          if(!goldDefaults&&!select(items,[c.id]).length && route!=="#/gallery/"+c.id)continue;
          const a=node("a",c.label);a.href="#/gallery/"+c.id;if(route===a.getAttribute("href"))a.setAttribute("aria-current","page");nav.append(a);
        }
        if(directPilot&&route==="#/gallery")nav.style.display="none";
        section.append(nav);
      }
      function grantConsent(){
        try{win.localStorage.setItem("mg4-external-media-consent","true");}catch(e){}
        win.fmExternalMediaPreference=true;
        win.dispatchEvent(new Event("fm-external-media-change"));
      }
      const gate=node("div");gate.className="fm-gallery-consent";gate.setAttribute("role","status");
      const gateText=node("p","Enable external media to watch the original videos.");
      const consent=node("button","Enable external media");consent.type="button";gate.append(gateText,consent);section.append(gate);
      consent.addEventListener("click",grantConsent);
      const stream=node("div");stream.className="fm-story-stream fm-gallery-wall";
      const contextClip=contextual?node("div"):null;
      if(contextClip){contextClip.className="fm-context-clip";contextClip.append(stream);section.append(contextClip);}
      else section.append(stream);
      let tapPilot=null,wallTap=null,pendingDirect=null,activeDirect=null,directAnchor=null,directWhole=false;
      let warmEmbed=null,activeWarm=null,warmDirection=1;const warmFailures=new Set();
      const navPreviews=new Map();let navTimer=0,navPoll=0,navFocus=null,navKeyboard=false;
      const more=node("button","More videos");more.type="button";more.className="fm-gallery-more";section.append(more);
      const empty=node("p","No videos in this category yet.");empty.className="fm-gallery-empty";empty.hidden=result.length>0;section.append(empty);
      const cards=[];let mode=contextual?"videos":galleryMode,shown=0,dead=false,current=-1,origin=null,entry=null,scroll=0,generation=0,mounted=false,attempted=false,backPending=false,playerVideo=null,suppressClickUntil=0;
      let contextExpanded=false,contextResize=null;
      if(contextual){
        stream.id="fm-context-video-wall";
        more.setAttribute("aria-controls",stream.id);
        more.setAttribute("aria-expanded","false");
        more.classList.add("fm-context-toggle");
      }
      function updateContextLimit(){
        if(!contextual||dead||stream.hidden)return;
        const rects=Array.from(stream.children).map(el=>el.getBoundingClientRect());
        const limit=contextualWallLimit(rects);
        const clipped=limit!==null&&!contextExpanded;
        contextClip.style.maxHeight=clipped?limit+"px":"";
        contextClip.style.overflow=clipped?"hidden":"";
        // A completely clipped row must not receive keyboard focus or a tap.
        const start=rects[0]?.top;
        Array.from(stream.children).forEach((el,i)=>{el.inert=Boolean(clipped&&rects[i].top-start>=limit);});
        more.hidden=limit===null&&shown>=result.length;
        more.setAttribute("aria-expanded",String(contextExpanded));
        more.textContent=contextExpanded?"Show less videos ↑":"See all "+result.length+" videos ↓";
      }
      const originalOrder=[...result],native=result;
      // Wall and actual scroll positions share one stable sequence. Ranking is
      // based on usable native source, then an in-place manual player, then cover.
      const playbackRank=item=>authorized(item)?0:officialEmbed(item)?1:2;
      const priorityOrder=()=>originalOrder.map((item,idx)=>({item,idx,rank:playbackRank(item)}))
        .sort((a,b)=>a.rank-b.rank||a.idx-b.idx).map(r=>r.item);
      const capturedFrames=new Map(), failedPosters=new Set();
      let sourceTimer=0,catalogTimer=0,lastCatalogCheck=0,attemptedKey=null,reusableVideo=null,videoCleanup=[],embedTimer=0,compactCleanup=null;
      const posterWindow=new Set();
      const authorized=item=>{const p=playback.get(item.id);return p&&p.expires>Date.now()?p:null;};
      const officialEmbed=item=>hybridCatalog?embeds.get(item.id):null;
      if(hybridCatalog){native.splice(0,native.length,...priorityOrder());section.setAttribute("data-fm-gallery-order","native-manual-preview");}
      function rankWhenClosed(){
        if(!hybridCatalog||current>=0)return;
        const sorted=priorityOrder();
        if(sorted.every((item,i)=>native[i]===item))return;
        const byItem=new Map(slides.map(s=>[s.item,s]));
        native.splice(0,native.length,...sorted);
        slides.splice(0,slides.length,...sorted.map(item=>byItem.get(item)));
        stage.replaceChildren(...slides.map(s=>s.slide));posterWindow.clear();
        // Keep the pagination budget but surface newly eligible items at the top.
        wallTap?.reset();stream.replaceChildren();cards.length=0;appendBatch(result.slice(0,shown));
      }
      function stopCatalogChecks(){if(catalogTimer)win.clearTimeout(catalogTimer);catalogTimer=0;}
      function checkCatalog(force=false){
        if(!catalogPilot||dead||current<0||document.hidden)return;
        if(!force&&Date.now()-lastCatalogCheck<60_000)return;
        lastCatalogCheck=Date.now();
        reloadCatalogPlayback().then(updated=>{if(updated&&!dead)refreshWall();});
      }
      function scheduleCatalogCheck(){
        if(!catalogPilot||dead||current<0)return;
        stopCatalogChecks();
        catalogTimer=win.setTimeout(()=>{catalogTimer=0;checkCatalog();scheduleCatalogCheck();},60_000);
      }
      const catalogOnline=()=>checkCatalog(true);
      if(catalogPilot)win.addEventListener("online",catalogOnline);
      function preview(item){
        const now=Date.now(), permission=playback.get(item.id);
        const url=item.thumbnail_url;
        // Keep the existing cover source whenever it is still valid. A
        // renewed playback manifest must not replace the approved thumbnail.
        if(catalogPilot)return url&&(!item.preview_expires||item.preview_expires>now)&&!failedPosters.has(url)
          ?{url,kind:"provider_share_cover"}:null;
        const first=permission?.expires>now&&(capturedFrames.get(item.id)|| (permission.firstFrameExpires>now&&permission.firstFrame));
        if(v12Pilot&&first&&!failedPosters.has(first))return {url:first,kind:"first_frame"};
        if(url&&(!item.preview_expires||item.preview_expires>now)&&(!v12Pilot||!failedPosters.has(url)))
          return {url,kind:"provider_share_cover"};
        return null;
      }
      function paintPreview(img,item){
        const p=mediaAllowed()?preview(item):null;
        const old=img.getAttribute("src");
        if(v12Pilot&&(!filmstripStableTrial||img.getAttribute("data-fm-poster-kind")!==(p?.kind||"unavailable")))img.setAttribute("data-fm-poster-kind",p?.kind||"unavailable");
        if(!p){if(!filmstripStableTrial||old)img.removeAttribute("src");if(!filmstripStableTrial||!img.hidden)img.hidden=true;return;}
        if(old!==p.url){img.hidden=true;img.setAttribute("src",p.url);}
        if((!v12Pilot||img.complete&&img.naturalWidth>0)&&(!filmstripStableTrial||img.hidden))img.hidden=false;
      }
      function scheduleExpiry(){
        if(!v12Pilot)return;
        if(sourceTimer)win.clearTimeout(sourceTimer);
        const now=Date.now(), upcoming=[];
        for(const item of native){
          const permission=playback.get(item.id);
          for(const until of [item.preview_expires,permission?.expires,permission?.firstFrameExpires])
            if(Number.isFinite(until)&&until>now)upcoming.push(until);
        }
        sourceTimer=upcoming.length?win.setTimeout(()=>{sourceTimer=0;refreshWall();},Math.min(2147483647,Math.max(1,Math.min(...upcoming)-now+25))):0;
      }
      function originalLink(item,text){const a=node("a",text);a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.setAttribute("aria-label","Open original video on Instagram");return a;}
      function label(item){return item.title||item.categories.map(id=>taxonomy.categories.find(c=>c.id===id)?.label||id).join(" · ");}
      const dialog=node("dialog");dialog.className="fm-gallery-dialog";dialog.setAttribute("aria-label","Video player");dialog.setAttribute("aria-modal","true");dialog.hidden=true;
      const top=node("div");top.className="fm-gallery-dialog-top";
      const back=node("button","←");back.type="button";back.setAttribute("aria-label","Back to video wall");back.className="fm-gallery-back";
      const count=node("span");count.className="fm-gallery-count"+(editorialCinemaTrial?"":" fm-gallery-sr-only");count.setAttribute("aria-live","polite");
      const original=originalLink(native[0]||result[0]||{url:"https://www.instagram.com/"},"↗");original.className="fm-gallery-dialog-original";
      top.append(back,count);if(!hybridCatalog)top.append(original);
      // The author/Instagram remain visible while the user is in enlarged view.
      // Toggle changes only visual geometry of the same official frame.
      const cinemaCredit=node("span");cinemaCredit.className="fm-gallery-cinema-credit";cinemaCredit.hidden=true;
      const cinemaToggle=node("button","Full player");cinemaToggle.type="button";cinemaToggle.className="fm-gallery-cinema-toggle";cinemaToggle.hidden=true;
      if(maxTrial)top.append(cinemaCredit,cinemaToggle);
      const swipeButton=node("button","Swipe ↕");swipeButton.type="button";swipeButton.className="fm-gallery-swipe-toggle";swipeButton.hidden=true;
      if(swipeTrial)top.append(swipeButton);
      const swipeHint=node("div","Swipe ↑ ↓");swipeHint.className="fm-gallery-swipe-hint";swipeHint.setAttribute("aria-hidden","true");swipeHint.hidden=true;
      const stage=node("div");stage.className="fm-gallery-stage";
      const railLeft=node("div"),railRight=node("div");for(const rail of [railLeft,railRight]){rail.className="fm-gallery-swipe-rail";rail.setAttribute("aria-hidden","true");}
      const content=node("div");content.className="fm-gallery-dialog-content";
      const status=node("p");status.className="fm-gallery-dialog-status";status.setAttribute("role","status");
      const allow=node("button","Enable external media");allow.type="button";allow.className="fm-gallery-dialog-allow";allow.addEventListener("click",grantConsent);
      const slot=node("div");slot.className="fm-gallery-dialog-player";
      content.append(status,allow,slot);stage.append(railLeft,content,railRight);
      const slides=[];let scrollActive=-1,scrollFrame=0,touchDrag=null;
      if(scrollPilot){
        stage.replaceChildren();stage.setAttribute("aria-label","Scroll through videos");
        for(const item of native){
          const slide=node("article");slide.className="fm-gallery-v11-slide";slide.setAttribute("aria-label",label(item));
          const poster=node("img");poster.className="fm-gallery-v11-poster";poster.alt="";poster.referrerPolicy="no-referrer";poster.decoding="async";poster.hidden=true;
          if(v12Pilot){
            poster.addEventListener("load",()=>{if(mediaAllowed()&&poster.naturalWidth>0)poster.hidden=false;});
            poster.addEventListener("error",()=>{const src=poster.getAttribute("src");if(src)failedPosters.add(src);paintPreview(poster,item);});
          }
          slide.append(poster);stage.append(slide);slides.push({slide,poster,item});
        }
      }
      const controls=node("div");controls.className="fm-gallery-dialog-controls";
      const prev=node("button","↑");prev.type="button";prev.setAttribute("aria-label","Previous video");
      const next=node("button","↓");next.type="button";next.setAttribute("aria-label","Next video");
      controls.append(prev,next);dialog.append(top,stage,controls);section.append(dialog);if(swipeTrial)section.append(swipeHint);
      if(scrollPilot){original.hidden=true;controls.hidden=true;}
      // The strip has only provider covers and ordinary navigation buttons.
      // Genuine Play surfaces remain separate siblings (never reparented),
      // aligned over fully visible covers and bounded to five at most.
      const filmstrip=filmstripTrial?node("div"):null, filmTrack=filmstripTrial?node("div"):null;
      const filmPrev=filmstripTrial?node("button","‹"):null, filmNext=filmstripTrial?node("button","›"):null;
      const filmRange=filmstripScrollTrial&&!filmstripStableTrial?node("input"):null,filmRangeCount=filmRange?node("span"):null;
      const filmProgress=filmstripStableTrial?node("div"):null,filmProgressFill=filmProgress?node("span"):null;
      // Independent, real DOM gesture rails above the provider compositor.
      // No invisible Play overlays: the actual Instagram button remains visible
      // and the rails only cover the clear areas above and below it.
      const filmGestureLayer=filmstripRoundTrial&&!filmstripNativeTrial?node("div"):null;
      let filmCells=[],filmIndex=-1,filmScrollTimer=0,filmMoving=false;
      let filmDrag=null,filmFling=0,filmClickGuard=0,filmNativeTouch=null,filmSyncedLeft=null;
      const filmPainted=new Set();
      if(filmstrip){
        filmstrip.className="fm-gallery-filmstrip";filmstrip.hidden=true;filmstrip.setAttribute("role","group");filmstrip.setAttribute("aria-label","Reels in this category");
        filmTrack.className="fm-gallery-film-track";filmTrack.setAttribute("aria-label","Browse video thumbnails horizontally");filmTrack.setAttribute("tabindex","0");
        for(const [b,name,step] of [[filmPrev,"Previous video",-1],[filmNext,"Next video",1]]){b.type="button";b.className="fm-gallery-film-arrow";b.setAttribute("aria-label",name);b.addEventListener("click",()=>jumpFilm(current+step));}
        filmstrip.append(filmPrev,filmTrack,filmNext);
        if(filmRange){
          const scrub=node("div");scrub.className="fm-gallery-film-scrub";
          filmRange.type="range";filmRange.min="0";filmRange.max="0";filmRange.step="1";filmRange.value="0";
          filmRange.className="fm-gallery-film-range";filmRange.setAttribute("aria-label","Browse all video thumbnails");
          filmRangeCount.className="fm-gallery-film-range-count";filmRangeCount.setAttribute("aria-hidden","true");
          scrub.append(filmRange,filmRangeCount);filmstrip.append(scrub);
          // This thumb is a scroll control, not a Play button. It spans the
          // whole catalog independently of which Reel is currently active.
          filmRange.addEventListener("input",()=>{stopFilmFling();filmDrag=null;scrollFilmTo(Number(filmRange.value));});
        }
        if(filmProgress){
          filmProgress.className="fm-gallery-film-progress";filmProgress.setAttribute("role","progressbar");filmProgress.setAttribute("aria-label","Position in video gallery");
          filmProgress.setAttribute("aria-valuemin","0");filmProgress.setAttribute("aria-valuemax","100");
          filmProgressFill.className="fm-gallery-film-progress-fill";filmProgress.append(filmProgressFill);filmstrip.append(filmProgress);
        }
        if(filmstripScrollTrial)installFilmDrag();
        if(filmstripNativeTrial)installNativeFilmTouch();
        if(filmGestureLayer){
          filmGestureLayer.className="fm-gallery-film-gesture";filmGestureLayer.setAttribute("aria-hidden","true");filmGestureLayer.hidden=true;
          for(const edge of ["top","bottom"]){
            const rail=node("div");rail.className="fm-gallery-film-gesture-rail fm-gallery-film-gesture-"+edge;
            filmGestureLayer.append(rail);installFilmDrag(rail);
            rail.addEventListener("click",e=>{
              if(Date.now()<filmClickGuard||filmMoving)return;
              const hit=filmWindow().find(({rect})=>e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom);
              if(hit)jumpFilm(hit.index);
            });
          }
        }
        filmTrack.addEventListener("scroll",()=>{
          if(current<0||dead)return;
          if(filmstripScrollTrial){
            // A selected Reel is centered synchronously by syncFilmstrip. Its
            // queued scroll notification must not hide the freshly fitted Plays.
            if(steadyTrial&&filmSyncedLeft!==null){const synced=filmSyncedLeft;filmSyncedLeft=null;
              if(!filmMoving&&!filmDrag&&!filmNativeTouch&&Math.abs((filmTrack.scrollLeft||0)-synced)<1)return;}
            markFilmMoving();paintFilmWindow();syncFilmRange();settleFilm();return;
          }
          filmMoving=true;section.setAttribute("data-fm-film-moving","true");cancelNavFocus();
          paintFilmWindow();
          if(filmScrollTimer)win.clearTimeout(filmScrollTimer);
          filmScrollTimer=win.setTimeout(()=>{filmScrollTimer=0;filmMoving=false;section.removeAttribute("data-fm-film-moving");syncNavPreviews();},150);
        },{passive:true});
        filmTrack.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();e.stopPropagation?.();jumpFilm(current+(e.key==="ArrowRight"?1:-1));}});
      }
      function filmMaxScroll(){return Math.max(0,(filmTrack?.scrollWidth||0)-(filmTrack?.clientWidth||0));}
      function syncFilmRange(){
        if((!filmRange&&!filmProgress)||current<0)return;
        const max=filmMaxScroll(),left=Math.max(0,Math.min(max,Math.round(filmTrack.scrollLeft||0)));
        if(filmProgress){
          // A passive 2px brand-pattern indicator, no thumb, text or extra bar.
          const visible=Math.min(1,filmTrack.clientWidth/Math.max(1,filmTrack.scrollWidth));
          const fraction=max?left/max:0;
          const width=(visible*100).toFixed(3)+"%",offset=((1-visible)*fraction*100).toFixed(3)+"%";
          if(filmProgressFill.style.width!==width)filmProgressFill.style.width=width;
          if(filmProgressFill.style.left!==offset)filmProgressFill.style.left=offset;
          const value=String(Math.round(fraction*100));
          if(filmProgress.getAttribute("aria-valuenow")!==value)filmProgress.setAttribute("aria-valuenow",value);
          return;
        }
        filmRange.max=String(Math.ceil(max));filmRange.value=String(left);filmRange.disabled=max<=0;
        const visible=filmVisible();const first=visible[0]?.index??0,last=visible[visible.length-1]?.index??Math.max(0,filmCells.length-1);
        filmRangeCount.textContent=(first+1)+"–"+(last+1)+" / "+filmCells.length;
        filmRange.setAttribute("aria-valuetext","Videos "+(first+1)+" to "+(last+1)+" of "+filmCells.length);
      }
      function markFilmMoving(){
        if(steadyTrial)filmSyncedLeft=null;
        if(!filmstripStableTrial||!filmMoving){filmMoving=true;section.setAttribute("data-fm-film-moving","true");cancelNavFocus();}
        if(filmScrollTimer)win.clearTimeout(filmScrollTimer);filmScrollTimer=0;
      }
      function settleFilm(){
        if(filmScrollTimer)win.clearTimeout(filmScrollTimer);filmScrollTimer=0;
        if(filmDrag?.moved||filmFling||filmNativeTouch?.moved)return;
        filmScrollTimer=win.setTimeout(()=>{filmScrollTimer=0;filmMoving=false;if(filmstripStableTrial){syncNavPreviews();section.removeAttribute("data-fm-film-moving");}else{section.removeAttribute("data-fm-film-moving");syncNavPreviews();}},filmstripStableTrial?190:150);
      }
      function scrollFilmTo(value){
        if(current<0||dead||!Number.isFinite(value))return;
        markFilmMoving();filmTrack.scrollLeft=Math.max(0,Math.min(filmMaxScroll(),value));
        paintFilmWindow();syncFilmRange();settleFilm();
      }
      function stopFilmFling(){if(filmFling)win.cancelAnimationFrame(filmFling);filmFling=0;}
      function installFilmDrag(surface=filmTrack){
        // iOS embeds receive their own genuine Play tap; they cannot forward
        // touch events to the host. The full-width upper part of each cover
        // and the independent scrubber always belong to this document.
        const start=(x,y,id,kind)=>{if(current<0||dead||!filmMaxScroll())return;stopFilmFling();filmDrag={x,y,id,kind,left:filmTrack.scrollLeft||0,lastX:x,lastTime:Date.now(),velocity:0,moved:false};};
        const move=(x,y,event)=>{
          const d=filmDrag;if(!d)return;const dx=x-d.x,dy=y-d.y;
          if(!d.moved){if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy))return;d.moved=true;if(d.kind==="mouse")try{surface.setPointerCapture?.(d.id);}catch{}}
          if(event.cancelable!==false)event.preventDefault();event.stopPropagation?.();
          const now=Date.now(),dt=Math.max(8,now-d.lastTime);d.velocity=.65*d.velocity+.35*(d.lastX-x)/dt;d.lastX=x;d.lastTime=now;
          scrollFilmTo(d.left-dx);
        };
        const finish=(cancelled=false)=>{
          const d=filmDrag;filmDrag=null;if(!d?.moved){settleFilm();return;}
          filmClickGuard=Date.now()+320;
          if(d.kind==="mouse")try{surface.releasePointerCapture?.(d.id);}catch{}
          // Small bounded momentum; no player switches or synthetic taps.
          const velocity=cancelled||Date.now()-d.lastTime>90||win.matchMedia?.("(prefers-reduced-motion: reduce)").matches?0:Math.max(-2,Math.min(2,d.velocity));
          if(Math.abs(velocity)<.15){settleFilm();return;}
          const from=filmTrack.scrollLeft||0,to=Math.max(0,Math.min(filmMaxScroll(),from+velocity*170)),startTime=Date.now();
          const tick=()=>{if(current<0||dead){filmFling=0;return;}const t=Math.min(1,(Date.now()-startTime)/260);scrollFilmTo(from+(to-from)*(1-Math.pow(1-t,3)));if(t<1)filmFling=win.requestAnimationFrame(tick);else{filmFling=0;settleFilm();}};
          filmFling=win.requestAnimationFrame(tick);
        };
        if(!filmstripNativeTrial){
        surface.addEventListener("touchstart",e=>{if(e.touches?.length===1){const t=e.touches[0];start(t.clientX,t.clientY,t.identifier,"touch");}},{passive:true});
        surface.addEventListener("touchmove",e=>{if(filmDrag?.kind!=="touch")return;const t=Array.from(e.touches||[]).find(t=>t.identifier===filmDrag.id);if(t)move(t.clientX,t.clientY,e);},{passive:false});
        surface.addEventListener("touchend",e=>{if(filmDrag?.kind==="touch"&&Array.from(e.changedTouches||[]).some(t=>t.identifier===filmDrag.id)){if(filmDrag.moved&&e.cancelable!==false)e.preventDefault();finish();}},{passive:false});
        surface.addEventListener("touchcancel",()=>{if(filmDrag?.kind==="touch")finish(true);});
        }
        surface.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button===0)start(e.clientX,e.clientY,e.pointerId,"mouse");});
        surface.addEventListener("pointermove",e=>{if(filmDrag?.kind==="mouse"&&e.pointerId===filmDrag.id)move(e.clientX,e.clientY,e);});
        surface.addEventListener("pointerup",e=>{if(filmDrag?.kind==="mouse"&&e.pointerId===filmDrag.id)finish();});
        surface.addEventListener("pointercancel",()=>{if(filmDrag?.kind==="mouse")finish(true);});
        surface.addEventListener("pointerleave",()=>{if(filmDrag?.kind==="mouse"&&!filmDrag.moved)finish(true);});
        surface.addEventListener("wheel",e=>{const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:(e.shiftKey?e.deltaY:0);if(!delta)return;e.preventDefault();e.stopPropagation?.();stopFilmFling();scrollFilmTo((filmTrack.scrollLeft||0)+delta*(e.deltaMode===1?16:e.deltaMode===2?filmTrack.clientWidth:1));},{passive:false});
      }
      function installNativeFilmTouch(){
        // Let WebKit's actual horizontal scroll view own the pan and inertia.
        // No fixed gesture overlays and no preventDefault during native motion.
        // A release-only fallback covers webviews which deliver a drag without
        // moving the native scroll view; never switch an active Reel on a pan.
        const begin=e=>{
          if(current<0||dead||!filmMaxScroll()||e.touches?.length!==1)return;
          const t=e.touches[0];stopFilmFling();
          filmNativeTouch={id:t.identifier,x:t.clientX,y:t.clientY,left:filmTrack.scrollLeft||0,dx:0,moved:false};
        };
        const observe=e=>{
          const d=filmNativeTouch,t=Array.from(e.touches||[]).find(t=>t.identifier===d?.id);
          if(!d||!t)return;
          const dx=t.clientX-d.x,dy=t.clientY-d.y;
          if(!d.moved&&Math.abs(dx)>=9&&Math.abs(dx)>Math.abs(dy)){d.moved=true;markFilmMoving();}
          if(d.moved)d.dx=dx;
        };
        const finish=(e,cancelled=false)=>{
          const d=filmNativeTouch;if(!d)return;
          const t=Array.from(e.changedTouches||[]).find(t=>t.identifier===d.id);
          if(!cancelled&&!t)return;
          filmNativeTouch=null;
          if(t){const dx=t.clientX-d.x,dy=t.clientY-d.y;if(Math.abs(dx)>=9&&Math.abs(dx)>Math.abs(dy)){d.moved=true;d.dx=dx;}}
          if(d.moved){
            filmClickGuard=Date.now()+350;
            // Do not interfere with a genuine native scroll or its momentum.
            // If no scroll happened at all, translate the completed gesture.
            if(!cancelled&&Math.abs(d.dx)>=12&&Math.abs((filmTrack.scrollLeft||0)-d.left)<2)scrollFilmTo(d.left-d.dx);
          }
          settleFilm();
        };
        filmTrack.addEventListener("touchstart",begin,{passive:true});
        filmTrack.addEventListener("touchmove",observe,{passive:true});
        filmTrack.addEventListener("touchend",e=>finish(e),{passive:true});
        filmTrack.addEventListener("touchcancel",e=>finish(e,true),{passive:true});
        filmTrack.addEventListener("click",e=>{if(Date.now()<filmClickGuard){e.preventDefault();e.stopPropagation?.();}},{capture:true});
      }
      function jumpFilm(index){
        if(current<0||index<0||index>=native.length||index===current||touchDrag)return;
        if(filmstripScrollTrial){stopFilmFling();filmDrag=null;}
        cancelNavFocus();warmDirection=index>current?1:-1;
        // A nonadjacent selection is a direct jump, not a series of intermediate
        // scroll activations. It does not claim playback from a poster click.
        stage.scrollTop=index*stage.clientHeight;scrollUpdate();
      }
      function buildFilmstrip(){
        if(!filmstrip)return;
        filmTrack.replaceChildren();filmCells=[];filmPainted.clear();filmIndex=-1;
        for(const [index,item] of native.entries()){
          const b=node("button");b.type="button";b.className="fm-gallery-film-cell";b.setAttribute("data-fm-film-index",String(index));b.setAttribute("aria-label","Select "+label(item));
          const img=node("img");img.alt="";img.loading="eager";img.decoding="async";img.referrerPolicy="no-referrer";img.hidden=true;
          img.addEventListener("load",()=>{if(current>=0&&mediaAllowed()&&img.naturalWidth>0)img.hidden=false;});
          img.addEventListener("error",()=>{const src=img.getAttribute("src");if(src)failedPosters.add(src);paintPreview(img,item);});
          const mark=node("span");mark.className="fm-gallery-film-mark";mark.setAttribute("aria-hidden","true");
          b.append(img,mark);b.addEventListener("click",()=>{if(!filmstripScrollTrial||Date.now()>=filmClickGuard)jumpFilm(index);});filmTrack.append(b);filmCells.push({b,img,mark,item});
        }
        filmstrip.remove();navParent().append(filmstrip);filmstrip.hidden=false;
        if(filmGestureLayer){filmGestureLayer.remove();navParent().append(filmGestureLayer);filmGestureLayer.hidden=false;positionFilmGesture();}
      }
      function positionFilmGesture(){
        if(!filmGestureLayer||filmGestureLayer.hidden)return;
        const r=filmTrack.getBoundingClientRect();
        for(const [key,value] of Object.entries({left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"}))
          if(filmGestureLayer.style[key]!==value)filmGestureLayer.style[key]=value;
      }
      function filmWindow(extra=0){
        if(!filmTrack||filmstrip.hidden||!filmCells.length)return [];
        const box=filmTrack.getBoundingClientRect(),first=filmCells[0].b.getBoundingClientRect();
        if(!(box.width>0&&first.width>0))return [];
        const stride=filmCells.length>1?filmCells[1].b.getBoundingClientRect().left-first.left:first.width;
        if(!(stride>0))return [];
        const start=Math.max(0,Math.floor((box.left-first.left)/stride)-extra);
        const end=Math.min(filmCells.length-1,Math.ceil((box.right-first.left)/stride)+extra);
        const out=[];for(let index=start;index<=end;index++)out.push({index,rect:filmCells[index].b.getBoundingClientRect()});return out;
      }
      function filmVisible(){
        if(!filmTrack||filmstrip.hidden)return [];
        const box=filmTrack.getBoundingClientRect();
        // Only fully visible real Play targets may be exposed. A tile partly
        // visible at the edge remains a normal poster button until scrolled in.
        return filmWindow().filter(({rect})=>rect.width>0&&rect.left>=box.left-1&&rect.right<=box.right+1).slice(0,5);
      }
      function paintFilmWindow(){
        if(!filmstrip||current<0)return;
        const box=filmTrack.getBoundingClientRect(), visible=new Set();
        if(mediaAllowed())for(const {index,rect:r} of filmWindow(1)){
          if(r.width>0&&r.right>=box.left-r.width&&r.left<=box.right+r.width)visible.add(index);
        }
        if(filmstripStableTrial){
          // Preserve already loaded covers across motion. Revisit and refresh
          // only the source that actually changed or expired; never reset the
          // src of a visible image just because it crossed a viewport edge.
          for(const index of [...filmPainted]){
            const c=filmCells[index];if(!mediaAllowed()||!preview(c.item)){paintPreview(c.img,c.item);filmPainted.delete(index);}
          }
          for(const index of visible){const c=filmCells[index];paintPreview(c.img,c.item);filmPainted.delete(index);filmPainted.add(index);}
          const limit=40;
          if(filmPainted.size>limit)for(const index of [...filmPainted]){
            if(filmPainted.size<=limit)break;if(visible.has(index))continue;
            const img=filmCells[index].img;img.removeAttribute("src");img.hidden=true;filmPainted.delete(index);
          }
          return;
        }
        for(const index of filmPainted)if(!visible.has(index)){const img=filmCells[index].img;img.removeAttribute("src");img.hidden=true;filmPainted.delete(index);}
        for(const index of visible){const c=filmCells[index];paintPreview(c.img,c.item);filmPainted.add(index);}
      }
      function syncFilmstrip(){
        if(!filmstrip||current<0)return;
        const changed=filmIndex!==current;
        if(changed){
          if(filmIndex>=0)filmCells[filmIndex]?.b.removeAttribute("aria-current");
          const c=filmCells[current];if(c){c.b.setAttribute("aria-current","true");const r=c.b.getBoundingClientRect(),t=filmTrack.getBoundingClientRect();
            if(r.width>0&&t.width>0){const oldLeft=filmTrack.scrollLeft||0;
              filmTrack.scrollLeft=Math.max(0,Math.min(filmTrack.scrollWidth-filmTrack.clientWidth,oldLeft+r.left-t.left+(r.width-t.width)/2));
              if(steadyTrial&&!filmMoving&&Math.abs((filmTrack.scrollLeft||0)-oldLeft)>=1)filmSyncedLeft=filmTrack.scrollLeft;
            }}
          filmIndex=current;
        }
        filmPrev.disabled=current===0;filmNext.disabled=current===native.length-1;
        for(const [index,c] of filmCells.entries()){
          const playable=!!authorized(c.item)||!!officialEmbed(c.item),kind=playable?"playable":"preview";
          if(steadyTrial){
            // A purely visual motion cue, never a proxy for a provider click.
            const direct=String(Boolean(autoAllowed()&&!authorized(c.item)&&containedEmbedUrl(officialEmbed(c.item))&&(cinemaLayouts.has(c.item.id)||wallLayouts.has(c.item.id))&&!warmFailures.has(c.item.id)));
            if(c.b.getAttribute("data-fm-film-direct")!==direct)c.b.setAttribute("data-fm-film-direct",direct);
          }
          if(!changed&&c.b.getAttribute("data-fm-film-kind")===kind)continue;
          const marker=index===current?"●":playable?"":"Preview";
          if(!filmstripStableTrial||c.mark.textContent!==marker)c.mark.textContent=marker;
          if(!filmstripStableTrial||c.b.getAttribute("data-fm-film-kind")!==kind)c.b.setAttribute("data-fm-film-kind",kind);
        }
        paintFilmWindow();if(filmstripScrollTrial)syncFilmRange();if(filmGestureLayer)positionFilmGesture();
      }
      function closeFilmstrip(){
        if(!filmstrip)return;
        if(filmstripScrollTrial){stopFilmFling();filmDrag=null;filmClickGuard=0;filmNativeTouch=null;}
        if(filmScrollTimer)win.clearTimeout(filmScrollTimer);filmScrollTimer=0;filmMoving=false;section.removeAttribute("data-fm-film-moving");
        filmstrip.hidden=true;filmstrip.remove();if(filmGestureLayer){filmGestureLayer.hidden=true;filmGestureLayer.remove();}filmTrack.replaceChildren();filmCells=[];filmPainted.clear();filmIndex=-1;filmSyncedLeft=null;
      }
      function syncPosters(){
        if(!scrollPilot)return;
        if(catalogPilot){
          // All slides retain their real snap positions; only the active
          // viewport and two neighboring covers on either side get a src.
          const nextWindow=new Set();
          if(current>=0&&mediaAllowed())for(let n=Math.max(0,current-2);n<=Math.min(slides.length-1,current+2);n++)nextWindow.add(n);
          for(const n of posterWindow)if(!nextWindow.has(n)){slides[n].poster.removeAttribute("src");slides[n].poster.hidden=true;posterWindow.delete(n);}
          for(const n of nextWindow){paintPreview(slides[n].poster,slides[n].item);posterWindow.add(n);}
          return;
        }
        for(const {poster,item} of slides){
          if(v12Pilot){paintPreview(poster,item);continue;}
          if(mediaAllowed()&&item.thumbnail_url&&(!item.preview_expires||item.preview_expires>Date.now())){
            if(!poster.getAttribute("src"))poster.setAttribute("src",item.thumbnail_url);
            poster.hidden=false;
          }else{poster.removeAttribute("src");poster.hidden=true;}
        }
      }
      function scrollUpdate(){
        if(!scrollPilot||current<0||dead)return;
        // Keep the active provider and gesture surface alive throughout the actual
        // finger-driven scroll. The source is changed only once the finger lifts.
        if(touchDrag){
          if(!mediaAllowed()){clearSwipe();clearWarm();}
          else{if(!smoothSwipe&&activeDirect&&directAnchor)wallTap?.expand(activeDirect,directAnchor,directWhole);return;}
        }
        const height=stage.clientHeight;if(!height)return;
        const pos=stage.scrollTop/height;
        const nearest=Math.max(0,Math.min(slides.length-1,Math.round(pos)));
        const sufficientlyVisible=1-Math.abs(pos-nearest)>=0.60;
        if(filmstripStableTrial&&mediaAllowed()&&!sufficientlyVisible&&scrollActive>=0)return;
        current=nearest;const counter=(nearest+1)+" / "+native.length;if(!filmstripStableTrial||count.textContent!==counter)count.textContent=counter;
        if(catalogPilot)syncPosters();
        if(!sufficientlyVisible||!mediaAllowed()){
          if(!mediaAllowed()){clearWarm();if(filmstripTrial)syncFilmstrip();}
          if(scrollActive!==-1){unload();content.remove();scrollActive=-1;}
          if(!mediaAllowed()&&sufficientlyVisible){slides[nearest].slide.append(content);scrollActive=nearest;updatePlayer();}
          return;
        }
        if(scrollActive!==nearest){unload();content.remove();slides[nearest].slide.append(content);scrollActive=nearest;}
        updatePlayer();
        if(activeDirect&&directAnchor)wallTap?.expand(activeDirect,directAnchor,directWhole);
        if(smoothSwipe)warmAdjacent(current+warmDirection);
      }
      function requestScrollUpdate(){if(!scrollFrame)scrollFrame=win.requestAnimationFrame(()=>{scrollFrame=0;scrollUpdate();});}
      let stageHeight=0;
      const resizeGallery=()=>{
        // Safari's browser chrome can change the viewport height while playing.
        // Keep the selected snap synchronized instead of swapping the Reel.
        const h=stage.clientHeight;
        if(filmstripStableTrial&&current>=0&&!touchDrag&&h&&stageHeight&&h!==stageHeight)stage.scrollTop=current*h;
        stageHeight=h;requestScrollUpdate();
      };
      if(scrollPilot){stage.addEventListener("scroll",requestScrollUpdate,{passive:true});win.addEventListener("resize",filmstripStableTrial?resizeGallery:requestScrollUpdate);}

      // Only ONE adjacent paused official embed, only after consent and player
      // entry. It stays in its own slide from construction through activation:
      // moving/recreating an iframe loses the already-loaded provider document.
      function clearWarm(){
        if(nextTapTrial)clearNavPreviews();
        if(warmEmbed){warmEmbed.host.remove();warmEmbed=null;}
      }
      function fitWarm(record){
        if(!record)return;
        const {host,frame,item}=record,w=host.clientWidth,h=host.clientHeight;
        if(!w||!h)return;
        const z=cinemaZoom(w,h,cinemaLayouts.get(item.id));
        if(z){
          host.setAttribute("data-fm-scaled","true");host.setAttribute("data-fm-cinema-focus","true");
          frame.style.width=z.logicalWidth+"px";frame.style.height=z.logicalHeight+"px";
          frame.style.transform="translate("+z.x+"px,"+z.y+"px) scale("+z.scale+")";
        }else if(w<658){
          const logicalWidth=Math.min(658,w/.75),scale=w/logicalWidth;
          host.setAttribute("data-fm-scaled","true");
          frame.style.width=logicalWidth+"px";frame.style.height=h/scale+"px";frame.style.transform="scale("+scale+")";
        }
      }
      // Two visible, correctly labelled adjacent Play surfaces. The genuine
      // Instagram button receives the tap. Focus only selects and enlarges
      // that same loaded document, exactly like the confirmed wall One Tap.
      // No synthetic click, iframe DOM access, stream extraction or playback claim.
      function navParent(){return dialog.getAttribute("aria-modal")==="false"?section:dialog;}
      function cancelNavFocus(){if(navTimer)win.clearTimeout(navTimer);navTimer=0;navFocus=null;}
      function releaseNav(record){
        if(navFocus===record)cancelNavFocus();
        record.host.remove();navPreviews.delete(record.index);
      }
      function clearNavPreviews(){
        cancelNavFocus();if(navPoll)win.clearTimeout(navPoll);navPoll=0;
        for(const record of [...navPreviews.values()])releaseNav(record);
        win.removeEventListener("blur",checkNavFocus);document.removeEventListener("focusin",checkNavFocus);
        document.removeEventListener("keydown",navKey);document.removeEventListener("pointerdown",navPointer);
        navKeyboard=false;
      }
      function navKey(e){if(e.key==="Tab"){navKeyboard=true;cancelNavFocus();}}
      function navPointer(){navKeyboard=false;}
      function checkNavFocus(){
        if(dead||current<0||document.hidden||touchDrag||navKeyboard||!mediaAllowed()||(filmstripTrial&&filmMoving)){cancelNavFocus();return;}
        const record=[...navPreviews.values()].find(r=>r.frame&&document.activeElement===r.frame);
        if(!record){cancelNavFocus();return;}
        if(navFocus===record)return;
        cancelNavFocus();navFocus=record;
        navTimer=win.setTimeout(()=>{
          navTimer=0;navFocus=null;
          if(dead||current<0||touchDrag||!mediaAllowed()||document.hidden||navKeyboard||
             navPreviews.get(record.index)!==record||(!filmstripTrial&&Math.abs(record.index-current)!==1)||
             (filmstripTrial&&(filmMoving||!filmVisible().some(v=>v.index===record.index)))||document.activeElement!==record.frame)return;
          record.tapped=true;warmDirection=record.index>current?1:-1;
          // Direct navigation after the REAL tap. Do not remove/reparent the
          // now-playing iframe or wait for another click on the enlarged view.
          stage.scrollTop=record.index*stage.clientHeight;scrollUpdate();
        },700);
      }
      function fitNavMini(record){
        if(!record.frame)return;
        const {host,frame,layout,wall}=record;
        const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
        const geom=w+"/"+h;
        if(filmstripStableTrial&&record.miniGeometry===geom)return;
        if(filmstripStableTrial)record.miniGeometry=geom;
        const lw=layout?658:wall.width,lh=layout?1200:700;
        const mh=layout?lw*layout.box:wall.contentWidth*wall.box;
        const header=layout?layout.header:wall.header;
        // The small window is a visible crop of the actual provider video,
        // with its real Play centered and sized for a finger; label is separate.
        // Only shrink the genuine provider document within its existing 54px
        // touch surface. Portrait and wall layouts have different natural
        // glyph sizes, so calibrate their visual scales independently.
        const scale=filmstripRoundTrial?(layout?0.14:0.115):filmstripMiniTrial?(layout?0.20:0.18):(layout?0.68:1.04)*(cinemaPolishTrial?0.5:1);
        frame.style.width=lw+"px";frame.style.height=lh+"px";
        frame.style.transform="translate("+((w-lw*scale)/2)+"px,"+((h-mh*scale)/2-header*scale)+"px) scale("+scale+")";
      }
      function positionFilmPlay(record,rect){
        // Fixed sibling, not inside the overflow scroller. Only the small
        // visible genuine Play hit area covers the thumbnail; the surrounding
        // top/bottom edges remain available for native horizontal scrolling.
        const size=Math.min(filmstripRoundTrial?26:54,rect.width-2,rect.height-8);if(size<(filmstripRoundTrial?24:48))return false;
        const props={left:(rect.left+(rect.width-size)/2)+"px",top:(filmstripRoundTrial?rect.top+(rect.height-size)/2:filmstripMiniTrial?rect.top+rect.height*.60-size/2:filmstripScrollTrial?rect.bottom-size-3:rect.top+(rect.height-size)/2)+"px",width:size+"px",height:size+"px"};
        // Do not resize/reposition the same composited iframe when the scroll
        // geometry hasn't changed. The true Play remains the same hit target.
        for(const [key,value] of Object.entries(props))if(!filmstripStableTrial||record.host.style[key]!==value)record.host.style[key]=value;
        return true;
      }
      function syncNavPreviews(){
        if(!nextTapTrial)return;
        // Do not refit/remove any provider surfaces while the vertical gesture
        // is moving. Revocation/visibility cleanup must still be immediate.
        if(steadyTrial&&touchDrag&&!dead&&current>=0&&autoAllowed())return;
        if(filmstripTrial)syncFilmstrip();
        if(dead||current<0||!autoAllowed()){clearNavPreviews();return;}
        if(filmstripTrial&&filmMoving)return;
        const filmRects=filmstripTrial?new Map(filmVisible().filter(v=>v.index!==current&&v.rect.width>=52&&v.rect.height>=56).map(v=>[v.index,v.rect])):null;
        const adjacent=filmstripTrial?[...filmRects.keys()]:[current-1,current+1].filter(n=>n>=0&&n<slides.length);
        for(const record of [...navPreviews.values()])if(!adjacent.includes(record.index))releaseNav(record);
        for(const index of adjacent){
          const existing=navPreviews.get(index);if(existing){if(filmstripTrial)positionFilmPlay(existing,filmRects.get(index));fitNavMini(existing);continue;}
          const item=native[index],direction=index<current?"previous":"next",labelText=direction==="previous"?"Previous video":"Next video";
          const layout=cinemaLayouts.get(item.id),wall=wallLayouts.get(item.id);
          const permitted=authorized(item),url=!permitted&&containedEmbedUrl(officialEmbed(item));
          const direct=Boolean(url&&(layout||wall)&&!warmFailures.has(item.id));
          if(filmstripTrial&&!direct)continue; // clickable cover is the honest fallback
          const host=node("div");host.className="fm-gallery-nav-live";host.setAttribute("data-direction",direction);
          if(filmstripTrial){host.setAttribute("data-fm-film-play","true");positionFilmPlay({host},filmRects.get(index));}
          host.setAttribute("data-fm-nav-index",String(index));
          const record={index,item,host,frame:null,nav:true,layout,wall,tapped:false};
          navPreviews.set(index,record);
          if(direct){
            const frame=node("iframe");record.frame=frame;
            frame.setAttribute("title",(filmstripTrial?label(item):labelText)+" · Instagram Play");
            frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-presentation");
            frame.setAttribute("allow","fullscreen");frame.setAttribute("allowfullscreen","");
            frame.setAttribute("loading","eager");frame.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
            const text=node("span",cinemaPolishTrial?(direction==="previous"?"Prev":"Next"):thumbTapTrial?(direction==="previous"?"Previous · Play":"Next · Play"):labelText+" · tap Play");text.className="fm-gallery-nav-label";record.label=text;
            host.append(frame,text);navParent().append(host);fitNavMini(record);
            frame.addEventListener("error",()=>{if(navPreviews.get(index)===record){warmFailures.add(item.id);releaseNav(record);syncNavPreviews();}},{once:true});
            frame.setAttribute("src",url);
          }else{
            host.classList.add("fm-gallery-nav-manual");
            const b=node("button",permitted?labelText+" ▶":officialEmbed(item)?labelText+" · open":labelText+" · preview");
            b.type="button";b.addEventListener("click",()=>choose(index));host.append(b);navParent().append(host);
          }
        }
        if(!navPoll){
          win.addEventListener("blur",checkNavFocus);document.addEventListener("focusin",checkNavFocus);
          document.addEventListener("keydown",navKey);document.addEventListener("pointerdown",navPointer);
          const tick=()=>{checkNavFocus();navPoll=win.setTimeout(tick,180);};tick();
        }
      }
      function warmAdjacent(index){
        if(nextTapTrial){syncNavPreviews();return;}
        if(!smoothSwipe||dead||current<0||!autoAllowed()||index<0||index>=slides.length||index===current){clearWarm();return;}
        const item=native[index],url=!authorized(item)&&containedEmbedUrl(officialEmbed(item));
        if(!url||warmFailures.has(item.id)){clearWarm();return;}
        if(warmEmbed?.index===index&&warmEmbed.frame.getAttribute("src")===url)return;
        clearWarm();
        const host=node("div");host.className="fm5-ig-host fm-gallery-native fm-gallery-contained fm-gallery-prewarm";
        host.setAttribute("aria-hidden","true");host.setAttribute("data-fm-warm-index",String(index));host.inert=true;
        const frame=node("iframe");
        frame.setAttribute("title","Instagram video player");frame.setAttribute("tabindex","-1");
        frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-presentation");
        frame.setAttribute("allow","fullscreen");frame.setAttribute("loading","eager");frame.setAttribute("allowfullscreen","");
        frame.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
        const record={index,item,host,frame};warmEmbed=record;
        frame.addEventListener("error",()=>{if(warmEmbed===record){warmFailures.add(item.id);clearWarm();}},{once:true});
        host.append(frame);slides[index].slide.append(host);fitWarm(record);
        frame.setAttribute("src",url);
      }
      function takeWarm(item,url){
        if(nextTapTrial){
          const record=navPreviews.get(current);
          if(!record?.frame||record.item!==item||record.frame.getAttribute("src")!==url)return null;
          cancelNavFocus();navPreviews.delete(current);activeWarm=record;
          record.host.className="fm5-ig-host fm-gallery-native fm-gallery-contained fm-gallery-warm-active fm-gallery-nav-active";
          record.host.removeAttribute("data-direction");record.label?.remove();
          if(filmstripTrial){record.host.removeAttribute("data-fm-film-play");for(const prop of ["left","top","width","height"])record.host.style[prop]="";}
          record.frame.setAttribute("title","Instagram video player");
          dialog.setAttribute("data-fm-prewarmed-active","true");
          if(record.tapped)dialog.setAttribute("data-fm-next-tap-signal","frame-focus");
          return record;
        }
        if(!smoothSwipe||warmEmbed?.item!==item||warmEmbed.frame.getAttribute("src")!==url)return null;
        const record=warmEmbed;warmEmbed=null;activeWarm=record;
        record.host.classList.remove("fm-gallery-prewarm");record.host.classList.add("fm-gallery-warm-active");
        record.host.removeAttribute("aria-hidden");record.host.inert=false;record.frame.removeAttribute("tabindex");
        dialog.setAttribute("data-fm-prewarmed-active","true");return record;
      }
      function fitCompactFrame(host,frame,item){
        if(!compactTrial)return;
        // The focus view is a reversible, user-selected enlargement of the
        // intact frame, not a new video source. For unknown geometry keep fit.
        const layout=maxTrial?cinemaLayouts.get(item.id):null;
        const wall=cinemaPolishTrial?wallLayouts.get(item.id):null,measured=Boolean(layout||wall);
        let zoom=measured,lastFit="";
        const fit=()=>{
          const geometry=[host.clientWidth,host.clientHeight,zoom].join("/");
          if(filmstripStableTrial&&geometry===lastFit)return;
          if(filmstripStableTrial)lastFit=geometry;
          if(cinemaPolishTrial){if(zoom)host.setAttribute("data-fm-polish-view","cover");else host.removeAttribute("data-fm-polish-view");}
          const w=host.clientWidth,h=host.clientHeight;
          const z=zoom?(cinemaPolishTrial?cinemaCover(w,h,layout,wall):cinemaZoom(w,h,layout)):null;
          cinemaToggle.hidden=!measured;
          cinemaCredit.hidden=!measured;
          if(measured){
            cinemaCredit.textContent=(layout?.author||item.preview_credit||"Original creator")+" · Instagram";
            cinemaToggle.textContent=zoom?"Full player":"Maximise";
            cinemaToggle.setAttribute("aria-label",zoom?"Restore full Instagram player":"Maximise video view");
            cinemaToggle.setAttribute("aria-pressed",String(zoom));
          }
          if(z){
            host.setAttribute("data-fm-scaled","true");host.setAttribute("data-fm-cinema-focus","true");
            host.scrollTop=0;host.scrollLeft=0;
            frame.style.width=z.logicalWidth+"px";
            frame.style.height=z.logicalHeight+"px";
            frame.style.transform="translate("+z.x+"px,"+z.y+"px) scale("+z.scale+")";
            return;
          }
          host.removeAttribute("data-fm-cinema-focus");
          host.scrollTop=0;host.scrollLeft=0;
          // Never scale a normal fit view below 75 percent.
          if(!w||!h||w>=658){host.removeAttribute("data-fm-scaled");frame.style.width="";frame.style.height="";frame.style.transform="";return;}
          const logicalWidth=Math.min(658,w/0.75),scale=w/logicalWidth;
          host.setAttribute("data-fm-scaled","true");
          frame.style.width=logicalWidth+"px";
          frame.style.height=h/scale+"px";
          frame.style.transform="scale("+scale+")";
        };
        const toggle=()=>{if(measured){zoom=!zoom;fit();}};
        if(measured)cinemaToggle.addEventListener("click",toggle);
        fit();
        let dispose;
        if(typeof win.ResizeObserver==="function"){
          const resize=new win.ResizeObserver(fit);resize.observe(host);
          dispose=()=>resize.disconnect();
        }else{
          win.addEventListener("resize",fit);dispose=()=>win.removeEventListener("resize",fit);
        }
        compactCleanup=()=>{dispose();cinemaToggle.removeEventListener("click",toggle);cinemaToggle.hidden=true;cinemaCredit.hidden=true;};
      }
      let swipeCleanup=null;
      // Safari's iframe compositor may retain touch hit-testing even when CSS
      // pointer-events is disabled. Put a genuine same-document gesture plane
      // ABOVE the cross-origin frame, not behind it. The center is untouched
      // until Play has been tapped; a ready frame has only peripheral rails.
      function installTouchPlane(){
        if(!touchSwipe)return null;
        const layer=node("div");layer.className="fm-gallery-touch-plane";layer.setAttribute("aria-hidden","true");
        if(smoothSwipe&&cinemaLayouts.has(native[current]?.id))layer.setAttribute("data-fm-measured","true");
        for(const edge of ["top","bottom","left","right","center"]){
          const part=node("span");part.className="fm-gallery-touch-part fm-gallery-touch-"+edge;layer.append(part);
        }
        // Retained One Tap uses a nonmodal dialog with a fixed sibling iframe.
        // Ordinary opens use a modal in the top layer; keep the plane inside it.
        (dialog.getAttribute("aria-modal")==="false"?section:dialog).append(layer);
        let drag=null,settling=null,animation=0;
        const start=(x,y,id,kind)=>{
          if(current<0||drag||settling||layer.getAttribute("data-mode")==="controls"||!stage.clientHeight)return false;
          drag={x,y,id,kind,index:current,top:stage.scrollTop||current*stage.clientHeight,lastY:y,height:stage.clientHeight,snap:stage.style.scrollSnapType||"",moved:false};
          touchDrag=drag;if(nextTapTrial){cancelNavFocus();if(!steadyTrial)section.setAttribute("data-fm-nav-drag","true");}stage.style.scrollSnapType="none";return true;
        };
        function move(x,y){
          if(!drag)return;
          const dx=x-drag.x,dy=y-drag.y;drag.lastY=y;
          if(!drag.moved&&(Math.abs(dy)<8||Math.abs(dy)<=Math.abs(dx)))return;
          if(steadyTrial&&nextTapTrial&&!drag.moved)section.setAttribute("data-fm-nav-drag","true");
          drag.moved=true;
          const h=drag.height,max=(slides.length-1)*h;
          const to=Math.max(0,Math.min(max,drag.top+Math.max(-h,Math.min(h,-dy))));
          if(smoothSwipe&&Math.abs(dy)>18){
            const direction=dy<0?1:-1;
            if(warmDirection!==direction){warmDirection=direction;warmAdjacent(drag.index+direction);}
          }
          paintScroll(drag,to);
        }
        function paintScroll(d,to){
          stage.scrollTop=to;
          // Move the fixed retained frame on the compositor instead of reading
          // its anchor and resizing the iframe every time a finger moves.
          if(nextTapTrial&&activeWarm?.nav)activeWarm.host.style.transform="translate3d(0,"+(d.top-to)+"px,0)";
          if(activeDirect&&directAnchor){
            if(smoothSwipe)activeDirect.host.style.transform="translate3d(0,"+(d.top-to)+"px,0)";
            else wallTap?.expand(activeDirect,directAnchor,directWhole);
          }
        }
        function end(y,cancelled=false){
          if(!drag)return;
          const d=drag;drag=null;
          const dy=y-d.y;
          const advance=!cancelled&&d.moved&&Math.abs(dy)>=Math.min(smoothSwipe?42:50,d.height*.09);
          const target=Math.max(0,Math.min(slides.length-1,d.index+(advance?(dy<0?1:-1):0)));
          const destination=target*stage.clientHeight;
          const finish=()=>{
            settling=null;animation=0;touchDrag=null;
            if(nextTapTrial){if(!steadyTrial)section.removeAttribute("data-fm-nav-drag");if(activeWarm?.nav)activeWarm.host.style.transform="";}
            stage.scrollTo({top:destination,behavior:"auto"});stage.style.scrollSnapType=d.snap;
            if(activeDirect&&directAnchor){activeDirect.host.style.transform="";if(!steadyTrial||target===d.index)wallTap?.expand(activeDirect,directAnchor,directWhole);}
            if(steadyTrial){
              // Commit snap, counter, controls and preview positions in the
              // same task. Never expose the previous strip for a paint frame.
              if(scrollFrame){win.cancelAnimationFrame(scrollFrame);scrollFrame=0;}
              scrollUpdate();section.removeAttribute("data-fm-nav-drag");
            }else requestScrollUpdate();
          };
          const from=stage.scrollTop,distance=destination-from;
          if(!smoothSwipe||Math.abs(distance)<1||win.matchMedia?.("(prefers-reduced-motion: reduce)").matches){finish();return;}
          // Ease out from the actual finger position; no jump or source reload
          // until snap is complete. Keep the same touch surface during settle.
          settling=d;const started=Date.now(),duration=Math.max(130,Math.min(280,110+Math.abs(distance)/d.height*190));
          const animate=()=>{
            if(settling!==d)return;
            const t=Math.min(1,(Date.now()-started)/duration),eased=1-Math.pow(1-t,3);
            paintScroll(d,from+distance*eased);
            if(t<1)animation=win.requestAnimationFrame(animate);else finish();
          };
          animation=win.requestAnimationFrame(animate);
        }
        function touchPoint(list,id){return Array.from(list||[]).find(t=>t.identifier===id);}
        layer.addEventListener("touchstart",e=>{
          if(e.touches.length!==1){if(drag)end(drag.lastY,true);return;}
          const t=e.touches[0];if(start(t.clientX,t.clientY,t.identifier,"touch")&&e.cancelable)e.preventDefault();
        },{passive:false});
        layer.addEventListener("touchmove",e=>{
          if(drag?.kind!=="touch")return;
          const t=touchPoint(e.touches,drag.id);if(!t||e.touches.length!==1){end(drag.lastY,true);return;}
          if(e.cancelable)e.preventDefault();move(t.clientX,t.clientY);
        },{passive:false});
        layer.addEventListener("touchend",e=>{
          if(drag?.kind!=="touch")return;
          const t=touchPoint(e.changedTouches,drag.id);if(t){if(e.cancelable)e.preventDefault();move(t.clientX,t.clientY);end(t.clientY);}
        },{passive:false});
        layer.addEventListener("touchcancel",()=>{if(drag?.kind==="touch")end(drag.lastY,true);},{passive:false});
        // Mouse drag and wheel preserve the same desktop interaction; touch
        // events above are independent of PointerEvent support in WKWebView.
        layer.addEventListener("pointerdown",e=>{
          if(e.pointerType!=="mouse"||e.button!==0)return;
          if(start(e.clientX,e.clientY,e.pointerId,"mouse")){e.target.setPointerCapture?.(e.pointerId);e.preventDefault();}
        });
        layer.addEventListener("pointermove",e=>{if(drag?.kind==="mouse"&&drag.id===e.pointerId){e.preventDefault();move(e.clientX,e.clientY);}});
        layer.addEventListener("pointerup",e=>{if(drag?.kind==="mouse"&&drag.id===e.pointerId){move(e.clientX,e.clientY);end(e.clientY);}});
        layer.addEventListener("pointercancel",()=>{if(drag?.kind==="mouse")end(drag.lastY,true);});
        layer.addEventListener("wheel",scrollVideo,{passive:false});
        return {set(mode){layer.setAttribute("data-mode",mode);},destroy(){
          if(animation)win.cancelAnimationFrame(animation);
          if(drag||settling){stage.style.scrollSnapType=(drag||settling).snap;drag=null;settling=null;touchDrag=null;}
          if(smoothSwipe&&activeDirect)activeDirect.host.style.transform="";
          if(nextTapTrial){section.removeAttribute("data-fm-nav-drag");if(activeWarm?.nav)activeWarm.host.style.transform="";}
          layer.remove();
        }};
      }
      function clearSwipe(){if(swipeCleanup){swipeCleanup();swipeCleanup=null;}}
      function installSwipe(host,frame,tapped=false){
        if(!swipeTrial||!host||!frame)return;
        clearSwipe();
        let state="",beforeFull="ready",timer=0,poll=0,keyboard=false,disposed=false;
        const gutters=[],plane=installTouchPlane();
        // Only ordinary slide frames live inside the native scroll container.
        // On unplayed slides these see-through margins leave the actual Play
        // target exposed while giving the parent a native vertical gesture.
        if(!touchSwipe&&host!==activeDirect?.host)for(const edge of ["top","bottom","left","right"]){
          const rail=node("span");rail.className="fm-gallery-gesture-gutter fm-gallery-gesture-"+edge;
          rail.setAttribute("aria-hidden","true");host.append(rail);gutters.push(rail);
        }
        const cancel=()=>{if(timer)win.clearTimeout(timer);timer=0;};
        const set=next=>{
          if(disposed)return;
          cancel();state=next;host.setAttribute("data-fm-swipe-state",next);dialog.setAttribute("data-fm-swipe-state",next);
          plane?.set(next);
          swipeButton.hidden=false;swipeHint.hidden=next!=="scroll";
          swipeButton.textContent=next==="scroll"?"Controls":"Swipe ↕";
          swipeButton.setAttribute("aria-label",next==="scroll"?"Enable video controls":"Enable full-area vertical swipe");
          swipeButton.setAttribute("aria-pressed",String(next==="scroll"));
        };
        const toggle=()=>set(state==="scroll"?"controls":"scroll");
        // A genuine provider tap has already occurred for a retained entry.
        // Otherwise detect frame focus after the same brief delay. Focus is
        // only a UI gesture signal, never proof the provider started playback.
        const check=()=>{
          if(disposed||touchDrag||state!=="ready"||document.hidden||keyboard||document.activeElement!==frame){cancel();return;}
          if(!timer)timer=win.setTimeout(()=>{timer=0;if(!disposed&&state==="ready"&&!document.hidden&&!keyboard&&document.activeElement===frame)set("scroll");},700);
        };
        const tick=()=>{if(disposed)return;check();poll=win.setTimeout(tick,180);};
        const key=e=>{if(e.key==="Tab"){keyboard=true;cancel();if(state==="scroll")set("controls");}};
        const pointer=()=>{keyboard=false;};
        // Restore actual provider interaction whenever the whole player is
        // requested; on returning to Cinema the swipe area is restored.
        const full=()=>{if(cinemaToggle.textContent==="Maximise"){beforeFull=state;set("controls");}else set(beforeFull==="ready"?"ready":"scroll");};
        swipeButton.addEventListener("click",toggle);cinemaToggle.addEventListener("click",full);
        win.addEventListener("blur",check);document.addEventListener("focusin",check);document.addEventListener("keydown",key);document.addEventListener("pointerdown",pointer);
        set(tapped?"scroll":"ready");tick();
        swipeCleanup=()=>{
          disposed=true;cancel();if(poll)win.clearTimeout(poll);
          swipeButton.removeEventListener("click",toggle);cinemaToggle.removeEventListener("click",full);
          win.removeEventListener("blur",check);document.removeEventListener("focusin",check);document.removeEventListener("keydown",key);document.removeEventListener("pointerdown",pointer);
          host.removeAttribute("data-fm-swipe-state");dialog.removeAttribute("data-fm-swipe-state");
          for(const rail of gutters)rail.remove();plane?.destroy();
          swipeButton.hidden=true;swipeHint.hidden=true;
        };
      }
      function unload(){
        clearSwipe();
        if(activeWarm){activeWarm.host.remove();activeWarm=null;dialog.removeAttribute("data-fm-prewarmed-active");dialog.removeAttribute("data-fm-next-tap-signal");}
        generation++;mounted=false;attempted=false;attemptedKey=null;
        if(embedTimer)win.clearTimeout(embedTimer);embedTimer=0;
        if(compactCleanup){compactCleanup();compactCleanup=null;}
        if(activeDirect){wallTap?.release(activeDirect);activeDirect=null;directAnchor=null;if(swipeTrial)dialog.removeAttribute("data-fm-direct-entry");}
        // Preserve the actual HTMLVideoElement across catalog slides. WebKit
        // remembers interaction per element, not merely per page. Release all
        // media bytes and per-source handlers before moving to another slide.
        for(const dispose of videoCleanup.splice(0))dispose();
        if(playerVideo){const v=playerVideo;playerVideo=null;try{v.pause();v.removeAttribute("src");v.removeAttribute("poster");v.load();}catch(e){}}
        slot.replaceChildren();dialog.removeAttribute("data-fm-playback");dialog.removeAttribute("data-fm-autoplay");
      }
      function updatePlayer(){
        if(dead||current<0)return;
        const item=native[current],permitted=mediaAllowed();
        const counter=(current+1)+" / "+native.length;if(!filmstripStableTrial||count.textContent!==counter)count.textContent=counter;original.href=item.url;
        prev.disabled=current===0;next.disabled=current===native.length-1;
        allow.hidden=permitted||document.hidden;
        if(!permitted){
          clearWarm();
          if(pendingDirect){wallTap?.release(pendingDirect);pendingDirect=null;}
          if(mounted||attempted)unload();
          status.hidden=false;status.textContent=document.hidden?"Video paused":"Enable external media to watch here.";
          return;
        }
        const permissionNow=authorized(item);
        if(catalogPilot){
          // Allow a new authorized URL to replace the old player, including a
          // previous unavailable state. Errors never remount the same URL.
          const key=permissionNow?JSON.stringify([permissionNow.url,permissionNow.expires,permissionNow.mime,permissionNow.credit,permissionNow.license,permissionNow.proof]):"unavailable";
          if((mounted||attempted)&&attemptedKey!==key)unload();
          attemptedKey=key;
        }else if(v12Pilot&&playerVideo&&playback.get(item.id)?.expires<=Date.now())unload();
        if(mounted||attempted)return;
        status.hidden=true;attempted=true;
        if(pendingDirect){
          const selected=pendingDirect;pendingDirect=null;
          if(selected.card.item===item&&!permissionNow&&officialEmbed(item)){
            activeDirect=selected;directWhole=false;
            directAnchor=node("div");directAnchor.className="fm-gallery-contained fm-direct-live-anchor";
            const canZoom=Boolean(selected.layout||(cinemaPolishTrial&&selected.wallLayout));
            if(cinemaPolishTrial&&canZoom)directAnchor.setAttribute("data-fm-polish-view","cover");
            slot.replaceChildren(directAnchor);mounted=true;dialog.setAttribute("data-fm-playback","embed");
            dialog.setAttribute("data-fm-autoplay","provider-controlled");dialog.setAttribute("data-fm-direct-entry","retained");
            cinemaCredit.textContent=selected.credit+" · Instagram";cinemaCredit.hidden=false;
            cinemaToggle.hidden=!canZoom;cinemaToggle.textContent="Full player";cinemaToggle.setAttribute("aria-label","Restore full Instagram player");
            const change=()=>{directWhole=!directWhole;if(cinemaPolishTrial&&canZoom){if(directWhole)directAnchor.removeAttribute("data-fm-polish-view");else directAnchor.setAttribute("data-fm-polish-view","cover");}cinemaToggle.textContent=directWhole?"Maximise":"Full player";cinemaToggle.setAttribute("aria-label",directWhole?"Maximise video view":"Restore full Instagram player");wallTap?.expand(selected,directAnchor,directWhole);};
            if(canZoom)cinemaToggle.addEventListener("click",change);
            compactCleanup=()=>{cinemaToggle.removeEventListener("click",change);cinemaToggle.hidden=true;cinemaCredit.hidden=true;};
            wallTap?.expand(selected,directAnchor,directWhole);
            installSwipe(selected.host,selected.frame,dialog.getAttribute("data-fm-direct-signal")==="frame-focus");return;
          }
          wallTap?.release(selected);
        }
        function showSource(allowProvider=true){
          if(scrollPilot){
            const panel=node("div");panel.className="fm-gallery-v11-fallback";
            const embedUrl=allowProvider?officialEmbed(item):null;
            if(embedUrl){
              // No simulated click, video URL extraction or autoplay claim.
              // A single provider-controlled frame belongs to the active slide;
              // people start playback using Instagram's own controls.
              const openProvider=()=>{
                if(!mediaAllowed()||current<0||native[current]!==item||scrollActive!==current)return;
                const serial=++generation,failedKey=attemptedKey;
                const trialAllowed=providerPermissionTrial&&autoAllowed();
                slot.replaceChildren();dialog.setAttribute("data-fm-playback","embed");
                dialog.setAttribute("data-fm-autoplay",trialAllowed?"provider-permitted-unverified":"provider-controlled");
                const failed=()=>{if(serial===generation&&current>=0){unload();attempted=true;attemptedKey=failedKey;showSource(false);}};
                try{
                  // Constrain the official provider frame BEFORE navigating it:
                  // no popup, top-level navigation, app deep link or download
                  // permission. Do not mask controls or simulate Play.
                  const frameUrl=containedEmbedUrl(embedUrl);
                  if(!frameUrl){failed();return;}
                  const prewarmed=takeWarm(item,frameUrl);
                  const host=prewarmed?.host||node("div");host.classList.add("fm5-ig-host");host.classList.add("fm-gallery-native");host.classList.add("fm-gallery-contained");
                  const frame=prewarmed?.frame||node("iframe");
                  frame.addEventListener("error",failed,{once:true});
                  if(!prewarmed){
                    frame.setAttribute("title","Instagram video player");
                    frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-presentation");
                    frame.setAttribute("allow",trialAllowed?"autoplay; fullscreen":"fullscreen");
                    frame.setAttribute("loading","eager");
                    frame.setAttribute("allowfullscreen","");
                    frame.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
                    frame.setAttribute("src",frameUrl);host.append(frame);slot.append(host);
                  }
                  fitCompactFrame(host,frame,item);
                  installSwipe(host,frame,Boolean(prewarmed?.tapped));
                  if(serial!==generation)return;
                  embedTimer=win.setTimeout(()=>{embedTimer=0;if(serial===generation&&!slot.querySelector("iframe")&&!activeWarm?.frame)failed();},15000);
                }catch(e){failed();}
              };
              const playHere=node("button","Open Instagram player");playHere.type="button";playHere.className="fm-gallery-v11-embed-button";
              playHere.setAttribute("aria-label","Load official Instagram player");playHere.addEventListener("click",openProvider,{once:true});panel.append(playHere);
              slot.replaceChildren(panel);mounted=true;dialog.setAttribute("data-fm-playback","source");
              // The provider loads only after the viewer has entered the gallery
              // and this slide is active. Respect reduced motion / Data Saver.
              if(autoAllowed())openProvider();
              return;
            }
            if(!catalogPilot&&item.embed_mode!=="link_only"){
              const playHere=node("button",v12Pilot?"Open embedded video":"Play here");playHere.type="button";playHere.className="fm-gallery-v11-embed-button";
              playHere.setAttribute("aria-label","Play original in embedded player");
              playHere.addEventListener("click",()=>{
                if(!mediaAllowed()||current<0||native[current]!==item||scrollActive!==current)return;
                const serial=++generation;
                slot.replaceChildren();dialog.setAttribute("data-fm-playback","embed");
                const failed=()=>{if(serial===generation&&current>=0){unload();attempted=true;showSource();}};
                try{if(!hooks.mountBare(slot,item.url,failed))failed();}catch(e){failed();}
              },{once:true});
              panel.append(playHere);
            }else{
              const unavailable=node("p","Video unavailable for in-site playback");unavailable.className="fm-gallery-v11-unavailable";panel.append(unavailable);
              if(hybridCatalog){const stay=node("p","Keep scrolling for more videos");stay.className="fm-gallery-stay-hint";panel.append(stay);}
            }
            slot.replaceChildren(panel);mounted=true;dialog.setAttribute("data-fm-playback","source");
            return;
          }
          const panel=node("div");panel.className="fm-gallery-source-only";
          const source=originalLink(item,"");source.className="fm-gallery-source-cover";
          if(item.thumbnail_url&&(!item.preview_expires||item.preview_expires>Date.now())){
            const image=node("img");image.alt="Original share cover — "+(item.preview_credit||"Instagram");image.referrerPolicy="no-referrer";
            image.src=item.thumbnail_url;image.addEventListener("error",()=>source.remove());source.append(image);panel.append(source);
          }
          const call=originalLink(item,nativePilot?"Watch on Instagram ↗":"Watch original on Instagram");
          if(nativePilot){call.className="fm-gallery-v10-open-source";dialog.setAttribute("data-fm-playback","source");}
          panel.append(call);
          slot.replaceChildren(panel);mounted=true;
        }
        if(nativePilot){
          const permission=permissionNow;
          if(!permission||permission.expires<=Date.now()){showSource();return;}
          const serial=++generation;
          const v=catalogPilot?(reusableVideo||(reusableVideo=node("video"))):node("video");v.className="fm-gallery-v10-video";
          v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");v.setAttribute("muted","");v.setAttribute("aria-label","Video — "+permission.credit);
          v.playsInline=true;v.defaultMuted=true;v.muted=true;v.loop=true;v.preload="metadata";v.controls=false;v.disablePictureInPicture=true;
          // Public Reel gallery is silent by design. Muting helps WebKit's
          // autoplay policy, but never changes provider availability or rights.
          const silentOnly=catalogPilot||directPilot;
          const forceSilent=()=>{if(silentOnly&&!v.muted)v.muted=true;};
          const listen=(type,fn,opts)=>{v.addEventListener(type,fn,opts);videoCleanup.push(()=>v.removeEventListener(type,fn,opts));};
          if(v12Pilot){const p=preview(item);if(p)v.poster=p.url;if(!catalogPilot&&permission.captureFirstFrame)v.crossOrigin="anonymous";}
          else if(item.thumbnail_url&&(!item.preview_expires||item.preview_expires>Date.now()))v.poster=item.thumbnail_url;
          const play=node("button","▶");play.type="button";play.className="fm-gallery-v10-play";play.setAttribute("aria-label","Play video");
          const mute=node("button","🔇");mute.type="button";mute.className="fm-gallery-v10-mute";mute.setAttribute("aria-label","Unmute video");
          const credit=node(hybridCatalog?"span":"a",permission.credit+" · "+permission.license);if(!hybridCatalog){credit.href=permission.proof;credit.target="_blank";credit.rel="noopener noreferrer";}credit.className="fm-gallery-v10-credit";credit.setAttribute("aria-label","Video credit and license: "+permission.credit);
          const valid=()=>!dead&&current>=0&&serial===generation&&playerVideo===v;
          const rejected=err=>{if(!valid())return;play.hidden=false;dialog.setAttribute("data-fm-autoplay",err?.name==="NotAllowedError"?"gesture-required":"play-error");};
          // The first play is synchronous with the tile tap when possible.
          // Reusing the element preserves WebKit's per-element interaction.
          // A genuine device autoplay restriction gets an explicit retry, not
          // an "unavailable source" verdict or a hidden synthetic click.
          const playNow=()=>{if(!valid()||(v12Pilot&&(!mediaAllowed()||permission.expires<=Date.now())))return;forceSilent();dialog.setAttribute("data-fm-autoplay","starting");try{Promise.resolve(v.play()).catch(rejected);}catch(e){rejected(e);}};
          const toggle=()=>{if(!valid()||Date.now()<suppressClickUntil)return;if(v.paused)playNow();else v.pause();};
          listen("playing",()=>{if(valid()){play.hidden=true;dialog.setAttribute("data-fm-autoplay","playing");}});listen("pause",()=>{if(valid()){play.hidden=false;dialog.setAttribute("data-fm-autoplay","paused");}});
          if(v12Pilot&&!catalogPilot&&permission.captureFirstFrame&&!(permission.firstFrame&&permission.firstFrameExpires>Date.now())&&!capturedFrames.has(item.id)){
            // Capture only the active authorized stream at t=0, in memory, never
            // prefetch another video or upload an image. CORS failure is harmless.
            listen("loadeddata",()=>{
              if(!valid()||!mediaAllowed()||v.currentTime!==0||!v.videoWidth||!v.videoHeight)return;
              try{const canvas=node("canvas"),ratio=Math.min(1,720/v.videoWidth);canvas.width=Math.round(v.videoWidth*ratio);canvas.height=Math.round(v.videoHeight*ratio);
                canvas.getContext("2d").drawImage(v,0,0,canvas.width,canvas.height);
                const image=canvas.toDataURL("image/jpeg",.85);
                if(image.startsWith("data:image/jpeg;")){capturedFrames.set(item.id,image);refreshWall();}
              }catch(e){}
            },{once:true});
          }
          listen("error",()=>{if(valid()&&(!v.currentSrc||v.currentSrc===permission.url)){const failedKey=attemptedKey;unload();attempted=true;attemptedKey=failedKey;showSource();if(catalogPilot)checkCatalog();}});
          play.addEventListener("click",playNow);listen("click",toggle);
          if(silentOnly)listen("volumechange",()=>{if(valid())forceSilent();});
          else mute.addEventListener("click",()=>{if(!valid())return;v.muted=!v.muted;mute.textContent=v.muted?"🔇":"🔊";mute.setAttribute("aria-label",v.muted?"Unmute video":"Mute video");});
          playerVideo=v;slot.replaceChildren(...(silentOnly?[v,play,credit]:[v,play,mute,credit]));mounted=true;dialog.setAttribute("data-fm-playback","native");
          v.setAttribute("src",permission.url);
          if(autoAllowed())playNow();else dialog.setAttribute("data-fm-autoplay","manual");return;
        }
        if(item.embed_mode==="link_only"){showSource();return;}
        const serial=++generation;
        const fail=()=>{
          if(dead||current<0||serial!==generation)return;
          showSource();status.hidden=true;
        };
        try{mounted=hooks.mountBare(slot,item.url,fail);if(!mounted)fail();}catch(e){fail();}
      }
      function choose(n){
        if(current<0||n<0||n>=native.length||n===current)return;
        if(scrollPilot){if(smoothSwipe){warmDirection=n>current?1:-1;warmAdjacent(n);}stage.scrollTo({top:n*stage.clientHeight,behavior:autoAllowed()?"smooth":"auto"});return;}
        unload();current=n;content.scrollTop=0;updatePlayer();
      }
      function closeNow(restore=true){
        if(current<0)return;
        stopCatalogChecks();clearWarm();closeFilmstrip();
        current=-1;entry=null;if(pendingDirect){wallTap?.release(pendingDirect);pendingDirect=null;}unload();
        if(scrollPilot){if(scrollFrame)win.cancelAnimationFrame(scrollFrame);scrollFrame=0;scrollActive=-1;content.remove();if(catalogPilot)syncPosters();else for(const {poster} of slides){poster.removeAttribute("src");poster.hidden=true;}}
        if(dialog.open&&dialog.close)dialog.close();else dialog.removeAttribute("open");
        dialog.hidden=true;dialog.setAttribute("aria-modal","true");dialog.removeAttribute("data-fm-direct-entry");dialog.removeAttribute("data-fm-direct-signal");stream.inert=false;root.classList.remove("fm-gallery-player-open");
        if(document.body){
          for(const [key,value] of Object.entries(bodyStyle))document.body.style[key]=value;
        }
        if(restore){const clicked=cards.find(c=>c.tile===origin)?.item;
          if(hybridCatalog)refreshWall();
          win.scrollTo?.(0,scroll);(cards.find(c=>c.item===clicked)?.tile||origin)?.focus?.({preventScroll:true});
        }
        origin=null;
      }
      let bodyStyle={};
      function ownsEntry(token){
        try{return Boolean(token&&win.history?.state?.fmGalleryPlayer===token);}catch(e){return false;}
      }
      function registerEntry(){
        // Register while the tap still owns the navigation, before opening the
        // modal or mounting a cross-origin frame. A relative URL keeps the
        // existing gallery route and avoids origin aliases in embedded browsers.
        const token="fm-"+Date.now()+"-"+Math.random().toString(36).slice(2);
        try{
          const playerUrl=new URL(win.location.href);
          playerUrl.searchParams.set("fm-player",token);
          const state={...win.history.state,fmGalleryPlayer:token};
          win.history.pushState(state,"",playerUrl.pathname+playerUrl.search+playerUrl.hash);
          if(ownsEntry(token)){dialog.setAttribute("data-fm-history","registered");return token;}
        }catch(e){}
        dialog.setAttribute("data-fm-history","unavailable");
        return null;
      }
      function dismiss(){
        if(current<0)return;
        const token=entry,owns=ownsEntry(token);
        // Release the player immediately even if the native history navigation
        // is asynchronous. Do not send Back to an unrelated page.
        backPending=owns;
        closeNow();
        if(owns){
          try{win.history.back();}catch(e){backPending=false;}
          // Release the tap guard if the host browser never emits popstate.
          win.setTimeout?.(()=>{backPending=false;},800);
        }
      }
      function open(item,button,retained=null){
        if(current>=0||backPending){if(retained)wallTap?.release(retained);return;}
        tapPilot?.stop();wallTap?.stop(retained);
        if(hybridCatalog&&!retained)rankWhenClosed();
        current=native.indexOf(item);if(current<0){if(retained)wallTap?.release(retained);return;}
        pendingDirect=retained;warmDirection=1;
        wheelLast=0;wheelDelta=0;wheelTimer=0;origin=cards.find(c=>c.item===item)?.tile||button;scroll=win.scrollY||0;
        entry=registerEntry();
        if(document.body){
          // iOS Safari can scroll an overflow:hidden body behind a modal. Lock its
          // visual position without changing the existing photo/contextual layouts.
          const style=document.body.style;
          bodyStyle=Object.fromEntries(["overflow","position","top","left","right","width"].map(key=>[key,style[key]||""]));
          Object.assign(style,{overflow:"hidden",position:"fixed",top:`-${scroll}px`,left:"0",right:"0",width:"100%"});
        }
        root.classList.add("fm-gallery-player-open");dialog.hidden=false;
        if(retained){dialog.setAttribute("aria-modal","false");dialog.setAttribute("open","");stream.inert=true;}
        else if(typeof dialog.showModal==="function")dialog.showModal();
        else dialog.setAttribute("open","");
        if(filmstripTrial)buildFilmstrip();
        if(filmstripStableTrial)stageHeight=stage.clientHeight;
        if(scrollPilot){syncPosters();stage.scrollTop=current*stage.clientHeight;scrollUpdate();}else updatePlayer();
        if(catalogPilot){checkCatalog(true);scheduleCatalogCheck();}
        // Focus the dialog rather than drawing a keyboard outline around Back on touch.
        dialog.setAttribute("tabindex","-1");if(!retained)dialog.focus({preventScroll:true});
      }
      back.addEventListener("click",dismiss);
      dialog.addEventListener("cancel",e=>{e.preventDefault();dismiss();});
      dialog.addEventListener("keydown",e=>{
        if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();choose(current+(e.key==="ArrowDown"?1:-1));}
      });
      const pop=()=>{backPending=false;if(current>=0&&!ownsEntry(entry))closeNow();};
      win.addEventListener("popstate",pop);
      prev.addEventListener("click",()=>choose(current-1));next.addEventListener("click",()=>choose(current+1));
      // V10 owns the whole stage; V9 retains the original cross-origin provider
      // surfaces. Each deliberate vertical gesture advances one item.
      let wheelLast=0,wheelDelta=0,wheelTimer=0;
      function scrollVideo(e){
        if(current<0||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;
        if(e.cancelable)e.preventDefault();
        const now=Date.now();
        if(now-wheelLast<450)return;
        if(now-wheelTimer>220)wheelDelta=0;
        wheelTimer=now;
        const unit=e.deltaMode===1?16:e.deltaMode===2?win.innerHeight||500:1;
        wheelDelta+=e.deltaY*unit;
        if(Math.abs(wheelDelta)<38)return;
        const n=current+(wheelDelta>0?1:-1);
        wheelDelta=0;wheelLast=now;choose(n);
      }
      if(nativePilot&&!scrollPilot)stage.addEventListener("click",e=>{if(Date.now()<suppressClickUntil){e.preventDefault();e.stopPropagation?.();}},{capture:true});
      for(const surface of scrollPilot?[]:nativePilot?[stage,top,controls]:[railLeft,railRight,top,controls,slot]){
        surface.addEventListener("wheel",scrollVideo,{passive:false});
        let start=null;
        surface.addEventListener("touchstart",e=>{if(e.touches.length===1)start={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
        surface.addEventListener("touchend",e=>{
          if(!start||!e.changedTouches.length){start=null;return;}
          const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;start=null;
          if(Math.abs(dy)>=36&&Math.abs(dy)>Math.abs(dx)*1.3){if(e.cancelable)e.preventDefault();if(nativePilot)suppressClickUntil=Date.now()+400;choose(current+(dy<0?1:-1));}
        },{passive:false});
        surface.addEventListener("touchcancel",()=>{start=null;});
      }
      function refreshWall(){
        if(dead)return;
        if(hybridCatalog)rankWhenClosed();
        const permitted=mediaAllowed(),show=mode==="videos";
        gate.hidden=!show||permitted||!result.length;
        stream.hidden=!show||!result.length;nav.hidden=!show;
        more.hidden=!show||shown>=result.length;empty.hidden=!show||result.length>0;
        for(const c of cards){
          if(v12Pilot){
            paintPreview(c.img,c.item);
            const p=mediaAllowed()?preview(c.item):null;
            c.tile.setAttribute("data-fm-poster-kind",p?.kind||"unavailable");
            const playable=!!authorized(c.item),embeddable=!!officialEmbed(c.item);
            if(catalogPilot){
              c.tile.classList.toggle("fm-gallery-tile-source",!playable&&!embeddable);
              c.glyph.textContent=playable||embeddable?"▶":"";
              if(contextual)c.tile.setAttribute("data-fm-context-playable",String(playable||embeddable));
            }
            c.tile.setAttribute("aria-label",(catalogPilot?(playable?"Open video: ":embeddable?"Open Instagram player: ":"Preview only: "):"")+label(c.item)+(p?.kind==="first_frame"?" — first frame":p?" — original share cover":" — preview unavailable"));
            if(!p){c.tile.classList.remove("fm-gallery-has-preview");c.tile.classList.add("fm-gallery-no-preview");}
            continue;
          }
          if(c.item.thumbnail_url&&(!c.item.preview_expires||c.item.preview_expires>Date.now())&&permitted&&!c.failed){
            if(!c.img.getAttribute("src")){
              // Lazy + display:none never starts loading in Chrome/Safari.
              // Keep the image laid out but invisible until the load event.
              c.img.hidden=false;
              c.img.setAttribute("src",c.item.thumbnail_url);
            }
          }else{c.img.removeAttribute("src");c.img.hidden=true;c.tile.classList.remove("fm-gallery-has-preview");c.tile.classList.add("fm-gallery-no-preview");}
        }
        if(v12Pilot){if(!permitted)capturedFrames.clear();scheduleExpiry();}
        tapPilot?.refresh(show&&current<0&&autoAllowed());
        wallTap?.refresh(show&&current<0&&autoAllowed());
        if(!show&&current>=0)dismiss();
        else if(current>=0){if(scrollPilot){syncPosters();scrollUpdate();}else updatePlayer();if(catalogPilot)checkCatalog();}
        if(contextual)updateContextLimit();
      }
      function setMode(nextMode){
        mode=nextMode;
        if(!contextual){galleryMode=nextMode;root.classList.toggle("fm-gallery-video-mode",nextMode==="videos");
          root.classList.toggle("fm-gallery-photo-mode",nextMode==="photos");}
        videos.setAttribute("aria-pressed",String(nextMode==="videos"));photos.setAttribute("aria-pressed",String(nextMode==="photos"));
        refreshWall();
      }
      videos.addEventListener("click",()=>setMode("videos"));photos.addEventListener("click",()=>setMode("photos"));
      function appendBatch(batch){
        for(const item of batch){
          const article=node("article");article.className="fm-gallery-tile";
          const linkOnly=catalogPilot?!authorized(item)&&!officialEmbed(item):scrollPilot?!playback.has(item.id)&&item.embed_mode==="link_only":nativePilot?!playback.has(item.id):item.embed_mode==="link_only";
          const tile=node("button");
          tile.type="button";
          tile.className="fm-gallery-tile-action"+(linkOnly?" fm-gallery-tile-source":"");
          tile.setAttribute("aria-label",(linkOnly?(scrollPilot?"Preview only: ":"View original source: "):"Open video: ")+label(item)+(item.preview_credit?" — cover: "+item.preview_credit:"")+(item.thumbnail_url?"":" — preview unavailable"));
          const img=node("img");img.hidden=true;img.alt="";img.loading="eager";img.decoding="async";img.referrerPolicy="no-referrer";if(item.preview_credit)img.title="Original share cover · "+item.preview_credit;
          const glyph=node("span",linkOnly?(scrollPilot?"":"↗"):"▶");glyph.className="fm-gallery-tile-glyph";glyph.setAttribute("aria-hidden","true");
          const caption=node("span",label(item));caption.className="fm-gallery-tile-label";
          const card={item,img,tile,glyph,article,failed:false};
          tile.classList.add("fm-gallery-no-preview");
          img.addEventListener("load",()=>{if(mediaAllowed()&&img.getAttribute("src")&&img.naturalWidth>0){img.hidden=false;tile.classList.add("fm-gallery-has-preview");tile.classList.remove("fm-gallery-no-preview");}});
          img.addEventListener("error",()=>{card.failed=true;img.hidden=true;tile.classList.remove("fm-gallery-has-preview");tile.classList.add("fm-gallery-no-preview");
            if(v12Pilot){const src=img.getAttribute("src");if(src)failedPosters.add(src);paintPreview(img,item);}
          });
          tile.append(img,glyph,caption);
          if(contextual){
            tile.setAttribute("data-fm-context-playable",String(!linkOnly));
            const playCue=node("span");playCue.className="fm-context-play-cue";playCue.setAttribute("aria-hidden","true");
            const arrow=node("span","↗");arrow.className="fm-context-open-cue";arrow.setAttribute("aria-hidden","true");
            const creator=node("span",(item.preview_credit||"Original Instagram post")+" · Instagram");creator.className="fm-context-credit";creator.setAttribute("aria-hidden","true");
            tile.append(playCue,arrow,creator);
          }
          article.append(tile);
          if(directPilot&&item.title){
            const permission=playback.get(item.id), attribution=node("a",permission.credit+" · "+permission.license);attribution.className="fm-gallery-direct-demo-credit";attribution.href=permission.proof;attribution.target="_blank";attribution.rel="noopener noreferrer";article.append(attribution);
          }
          stream.append(article);cards.push(card);wallTap?.add(card);
          tile.addEventListener("click",()=>open(item,tile));
        }
      }
      function nextBatch(){appendBatch(result.slice(shown,shown+24));shown+=24;refreshWall();}
      more.addEventListener("click",()=>{
        if(!contextual){nextBatch();return;}
        contextExpanded=!contextExpanded;
        if(contextExpanded&&shown<result.length){
          appendBatch(result.slice(shown));shown=result.length;
        }
        refreshWall();
        if(!contextExpanded)more.scrollIntoView?.({block:"nearest"});
      });
      // The opt-in experiment has its own visibly interactive provider tile;
      // all 24 original wall cards and the ordinary MAX CINEMA path stay intact.
      if(directTapTrial&&route==="#/gallery"){
        const candidate=native.find(item=>officialEmbed(item)&&cinemaLayouts.has(item.id));
        if(candidate){
          tapPilot=createDirectTapPanel(document,win,node,candidate,officialEmbed(candidate),cinemaLayouts.get(candidate.id),mediaAllowed);
          section.insertBefore(tapPilot.panel,stream);
          section.setAttribute("data-fm-direct-tap","trial");
        }
      }
      // Context feeds use one real tile action and a uniform host-owned Play cue.
      // Provider iframe controls are unstyleable; load the original player only
      // after a viewer opens a tile. The stand-alone Gallery keeps its direct wall.
      if(directTapWall&&!contextual&&typeof win.IntersectionObserver==="function"){
        section.setAttribute("data-fm-directtap-wall","trial");
        wallTap=createDirectTapWall(document,win,node,section,card=>{
          const permalink=officialEmbed(card.item);
          if(!permalink||authorized(card.item)||!autoAllowed())return null;
          const layout=cinemaLayouts.get(card.item.id)||null,wallLayout=wallLayouts.get(card.item.id)||null;
          // Unmeasured future layouts retain their approved cover and ordinary
          // in-site player instead of displaying ill-fitting provider chrome.
          if(swipeTrial&&!layout&&!wallLayout)return null;
          return {permalink,layout,wallLayout,credit:layout?.author||card.item.preview_credit||"Original creator",label:label(card.item)};
        },(record,signal)=>{dialog.setAttribute("data-fm-direct-signal",signal);open(record.card.item,record.card.tile,record);},swipeTrial,cinemaPolishTrial,filmstripStableTrial,filmstripNativeTrial,steadyWallTrial);
      }
      if(contextual){
        mountContextFeed(root,section,route);
        win.addEventListener("resize",updateContextLimit);
        if(typeof win.ResizeObserver==="function"){contextResize=new win.ResizeObserver(updateContextLimit);contextResize.observe(stream);}
      }else root.insertBefore(section,root.firstChild);
      gallery={refresh:refreshWall,destroy:()=>{dead=true;contextResize?.disconnect();if(contextual)win.removeEventListener("resize",updateContextLimit);tapPilot?.destroy();wallTap?.destroy();closeNow(false);stopCatalogChecks();if(sourceTimer)win.clearTimeout(sourceTimer);capturedFrames.clear();win.removeEventListener?.("popstate",pop);if(catalogPilot)win.removeEventListener("online",catalogOnline);if(scrollPilot)win.removeEventListener("resize",filmstripStableTrial?resizeGallery:requestScrollUpdate);root.classList.remove("fm-gallery-video-mode","fm-gallery-photo-mode","fm-gallery-player-open");}};
      setMode(contextual?"videos":galleryMode);nextBatch();
    }
    function draw(){
      if(!taxonomy)return;
      const root=mountRoot(),route=getRoute(),ids=scope(route,taxonomy);
      const galleryRoute=!standalone&&(route==="#/gallery"||route.startsWith("#/gallery/"));
      const contextual=scopedGold&&!galleryRoute;
      const scopedItems=contextual?contextItems(items,route,taxonomy):[];
      const contextIds=contextual?[...new Set([...contextScope(route,taxonomy),...scopedItems.flatMap(i=>i.routes?.includes(route)?i.categories:[])])]:[];
      if(route!==lastRoute||!contextIds.includes(contextCategory))contextCategory="";
      const result=contextual?(goldDefaults&&contextCategory?scopedItems.filter(i=>i.categories.includes(contextCategory)):scopedItems):directPilot&&route==="#/gallery"?directItems:select(items,ids,route,taxonomy);
      const scopedContext=contextual&&(contextIds.length>0||scopedItems.length>0);
      if(!root || (!result.length && !galleryRoute && !scopedContext)){clear();signature="";return;}
      const next=route+"|"+contextCategory+"|"+result.map(i=>i.id).join(",");
      if(section?.isConnected && signature===next)return;
      clear();signature=next;lastRoute=route;
      if(galleryRoute||scopedContext){
        const pilotIds=new Set(["De9L58jRu2w","DfbT2-FNV6X","DgyTJvnAJ6I","Dhh-SzmtvAx","DhiRpzSgpeu"]);
        drawGallery(root,route,result.filter(i=>catalogPilot||directPilot&&route==="#/gallery"||!v12Pilot||pilotIds.has(i.id)).map(i=>({...i,...previews.get(i.id)})),scopedContext,contextIds);return;}
      section=node("section");section.className="wrap fm-story-section";section.setAttribute("aria-label","Feel Malawi stories");
      const heading=node("h2","Feel Malawi Stories");section.append(heading);
      if(standalone){
        const nav=node("nav"); nav.setAttribute("aria-label","Related stories");
        ids.forEach(id=>{
          if(!select(items,[id]).length)return;
          const link=node("a",taxonomy.categories.find(c=>c.id===id).label+" · Stories");
          link.href=new URL("index.html#/gallery/"+id,rootUrl).href;link.className="link";nav.append(link);
        });
        section.append(nav);root.append(section);return;
      }
      if(route==="#/gallery"){
        const nav=node("nav");nav.className="fm-story-filters";nav.setAttribute("aria-label","Story categories");
        ids.forEach(id=>{
          const count=select(items,[id]).length;
          if(!count)return;
          const a=node("a",taxonomy.categories.find(c=>c.id===id).label+" ("+count+")");
          a.href="#/gallery/"+id;a.className="chip";nav.append(a);
        });section.append(nav);
      }else if(route.startsWith("#/gallery/")){
        const a=node("a","All stories");a.href="#/gallery";a.className="link";section.append(a);
      }
      const note=node("p","Original posts are displayed by Instagram. Enable external media in privacy settings to view here. Playback depends on Instagram.");
      note.className="muted";section.append(note);
      const label=node("label"),box=node("input");box.type="checkbox";box.checked=enabled;box.setAttribute("data-fm-story-autoload","");
      label.append(box,document.createTextNode(" Show visible stories automatically"));section.append(label);
      box.addEventListener("change",()=>{enabled=box.checked;if(!enabled){manual=false;cleanupPlayer();}refresh();});
      const stream=node("div");stream.className="fm-story-stream";section.append(stream);
      const cards=[];
      const render=(batch)=>{
        batch.forEach(item=>{
          const article=node("article");article.className="fm-story-card";
          const button=node("button","View original post here");button.type="button";button.className="btn";
          const original=node("a","Open on Instagram ↗");original.href=item.url;original.target="_blank";original.rel="noopener noreferrer";original.className="link";
          const slot=node("div");slot.className="fm-story-slot";
          if(item.embed_mode==="link_only"){
            article.className+=" fm-story-link-only";
            const unavailable=node("p","Instagram preview unavailable");unavailable.className="muted";
            article.append(unavailable,original);
          }else article.append(button,slot,original);
          stream.append(article);
          const card={article,button,slot,item};cards.push(card);
          button.addEventListener("click",()=>{if(mediaAllowed()){manual=true;activate(card,true);}else original.focus();});
          if(item.embed_mode!=="link_only")io?.observe(article);
        });
      };
      if(win.IntersectionObserver)io=new win.IntersectionObserver(entries=>{
        for(const entry of entries){
          const card=cards.find(c=>c.article===entry.target);if(!card)continue;
          if(entry.isIntersecting){
            const rect=entry.intersectionRect, cardRect=entry.boundingClientRect, viewport=entry.rootBounds;
            const score=rect&&cardRect&&viewport?rect.height/Math.max(1,Math.min(cardRect.height,viewport.height)):entry.intersectionRatio;
            visible.set(card,score);
          }
          else visible.delete(card);
        }refresh();
      },{threshold:[0,0.1,0.25,0.5,0.75,1]});
      let shown=0;
      const more=node("button","Show more stories");more.type="button";more.className="btn";
      function nextBatch(){render(result.slice(shown,shown+12));shown+=12;more.hidden=shown>=result.length;}
      more.addEventListener("click",nextBatch);
      section.append(more);
      const photoGallery=route.startsWith("#/gallery")?root.querySelector(".gallery-section"):null;
      if(photoGallery?.parentNode===root)root.insertBefore(section,photoGallery);else root.append(section);
      nextBatch();
    }
    function requestDraw(){try{draw();refresh();}catch(e){clear();}}
    function initialise(){
      const root=mountRoot();
      if(!root)return;
      Promise.all([win.fetch(resource("feed.json"),{cache:"no-cache",credentials:"same-origin"}),
        win.fetch(resource("taxonomy.json"),{cache:"no-cache",credentials:"same-origin"}),
        !fullCatalog?Promise.resolve(null):win.fetch(resource("previews.json"),{cache:"no-cache",credentials:"same-origin"}).then(r=>r.ok?r.json():null).catch(()=>null),
        nativePilot?win.fetch(resource("playback.json"),{cache:"no-cache",credentials:"same-origin"}).then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null),
        hybridCatalog?win.fetch(resource("embeds.json"),{cache:"no-cache",credentials:"same-origin"}).then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null)])
        .then(async responses=>{
          if(responses.slice(0,2).some(r=>!r.ok))throw Error("Feed unavailable");
          const [feed,tax]=await Promise.all(responses.slice(0,2).map(r=>r.json()));
          items=normalizeFeed(feed,tax);taxonomy=tax;previews=normalizePreviews(responses[2],items);playback=normalizePlayback(responses[3],items);embeds=normalizeEmbeds(responses[4],items);cinemaLayouts=normalizeCinemaLayouts(responses[4],embeds);wallLayouts=normalizeWallLayouts(responses[4],embeds);
          if(directPilot){
            const demo=normalizeDirectDemo(responses[3],tax);directItems=demo.items;
            for(const [id,p] of demo.playback)playback.set(id,p);
          }
          requestDraw();
          if(!standalone && win.MutationObserver){
            observer=new win.MutationObserver(()=>{if(!section?.isConnected||getRoute()!==lastRoute)requestDraw();});
            observer.observe(root,{childList:true});
          }
        }).catch(()=>clear());
    }
    win.addEventListener("fm-external-media-change",refresh);
    win.addEventListener("storage",refresh);
    win.addEventListener("hashchange",()=>{galleryMode="videos";contextCategory="";clear();requestDraw();});
    document.addEventListener("visibilitychange",refresh);
    win.addEventListener("pagehide",clear);
    win.addEventListener("pageshow",()=>{if(taxonomy)requestDraw();});
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initialise,{once:true});else initialise();
  }
  if(typeof module==="object"&&module.exports)module.exports={normalizeFeed,normalizePreviews,normalizePlayback,normalizeEmbeds,normalizeCinemaLayouts,normalizeWallLayouts,wallCrop,cinemaZoom,cinemaCover,normalizeDirectDemo,containedEmbedUrl,scope,select,contextScope,contextItems,contextualWallLimit};
  else if(global.document)start(global.document,global,{
    allowed:()=>typeof fmExternalMediaAllowed==="function"&&fmExternalMediaAllowed(),
    mount:(slot,url)=>{if(typeof fmWallMountInstagram!=="function")return false;fmWallMountInstagram(slot,url);return Boolean(slot.querySelector(".fm5-ig-host"));},
    mountBare:(slot,url,onFailure)=>{
      if(typeof fmWallInstagramProcess!=="function")return false;
      const d=global.document, host=d.createElement("div"), q=d.createElement("blockquote"), a=d.createElement("a");
      host.className="fm5-ig-host fm-gallery-native";q.className="instagram-media";
      q.setAttribute("data-instgrm-permalink",url);q.setAttribute("data-instgrm-version","14");
      // Deliberately omit the optional data-instgrm-captioned attribute. Do not mask the provider iframe.
      a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="View original video on Instagram";
      q.append(a);host.append(q);slot.append(host);
      Promise.resolve(fmWallInstagramProcess()).then(ok=>{if(!ok)onFailure();}).catch(onFailure);
      return true;
    }
  });
})(typeof window==="undefined"?globalThis:window);



