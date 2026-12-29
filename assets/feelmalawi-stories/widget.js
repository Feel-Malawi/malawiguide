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
      return normalized;
    });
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
    return items.filter(i=>i.categories.some(c=>ids.includes(c))||(trusted&&i.routes?.includes(route)));
  };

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
    let items=[],taxonomy, section, active=null, io, observer, signature="", enabled=true, lastRoute="";
    let manual=false, visible=new Map();
    const mediaAllowed=()=>!standalone && hooks.allowed()===true && !document.hidden;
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
      cleanupPlayer();io?.disconnect();visible.clear();section?.remove();section=null;manual=false;
    }
    function draw(){
      if(!taxonomy)return;
      const root=mountRoot(),route=getRoute(),ids=scope(route,taxonomy), result=select(items,ids,route,taxonomy);
      if(!root || !result.length){clear();signature="";return;}
      const next=route+"|"+result.map(i=>i.id).join(",");
      if(section?.isConnected && signature===next)return;
      clear();signature=next;lastRoute=route;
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
        win.fetch(resource("taxonomy.json"),{cache:"no-cache",credentials:"same-origin"})])
        .then(async responses=>{
          if(responses.some(r=>!r.ok))throw Error("Feed unavailable");
          const [feed,tax]=await Promise.all(responses.map(r=>r.json()));
          items=normalizeFeed(feed,tax);taxonomy=tax;
          requestDraw();
          if(!standalone && win.MutationObserver){
            observer=new win.MutationObserver(()=>{if(!section?.isConnected||getRoute()!==lastRoute)requestDraw();});
            observer.observe(root,{childList:true});
          }
        }).catch(()=>clear());
    }
    win.addEventListener("fm-external-media-change",refresh);
    win.addEventListener("storage",refresh);
    win.addEventListener("hashchange",()=>{clear();requestDraw();});
    document.addEventListener("visibilitychange",refresh);
    win.addEventListener("pagehide",clear);
    win.addEventListener("pageshow",()=>{if(taxonomy)requestDraw();});
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initialise,{once:true});else initialise();
  }
  if(typeof module==="object"&&module.exports)module.exports={normalizeFeed,scope,select};
  else if(global.document)start(global.document,global,{
    allowed:()=>typeof fmExternalMediaAllowed==="function"&&fmExternalMediaAllowed(),
    mount:(slot,url)=>{if(typeof fmWallMountInstagram!=="function")return false;fmWallMountInstagram(slot,url);return Boolean(slot.querySelector(".fm5-ig-host"));}
  });
})(typeof window==="undefined"?globalThis:window);
