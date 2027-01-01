const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const code=fs.readFileSync(require("node:path").join(__dirname,"../../assets/feelmalawi-stories/widget.js"),"utf8");
const taxonomy=require("../../assets/feelmalawi-stories/taxonomy.json");
function events(o={}){o.listeners={};o.addEventListener=(k,f)=>(o.listeners[k]??=[]).push(f);o.removeEventListener=(k,f)=>{o.listeners[k]=(o.listeners[k]||[]).filter(x=>x!==f);};o.fire=(k,event={})=>(o.listeners[k]||[]).slice().forEach(f=>f({target:o,preventDefault(){},...event}));return o;}
class El{
 constructor(tag,doc){Object.assign(this,events({tagName:tag.toUpperCase(),children:[],textContent:"",className:"",attrs:{},hidden:false,parent:null,doc}));this.style={};this.classList={remove:(...rs)=>this.className=this.className.split(" ").filter(t=>!rs.includes(t)).join(" "),toggle:(s,on)=>{let a=this.className.split(" ").filter(t=>t&&t!==s);if(on)a.push(s);this.className=a.join(" ");},add:(s)=>{this.className+=" "+s;}};}
 append(...nodes){for(const c of nodes){if(c instanceof El)c.parent=this;this.children.push(c);}}
 replaceChildren(...nodes){this.children.forEach(c=>{if(c instanceof El)c.parent=null;});this.children=[];this.append(...nodes);}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}}
 setAttribute(k,v){this.attrs[k]=v;if(this.tagName==="IFRAME"&&k==="src")this.doc.onFrame?.(this,v);}
 getAttribute(k){return this.attrs[k]??this[k]??null;}
 hasAttribute(k){return k in this.attrs;}
 removeAttribute(k){delete this.attrs[k];}
 get firstChild(){return this.children[0]||null;}
 insertBefore(c,b){c.parent=this;let at=this.children.indexOf(b);this.children.splice(at<0?this.children.length:at,0,c);}
 getBoundingClientRect(){return {height:560};}
 get isConnected(){return this===this.doc.root||Boolean(this.parent?.isConnected);}
 matches(s){if(s.startsWith("."))return this.className.split(" ").includes(s.slice(1));if(s==="input[data-fm-story-autoload]")return this.tagName==="INPUT"&&"data-fm-story-autoload" in this.attrs;return this.tagName===s.toUpperCase();}
 querySelectorAll(s){return this.children.flatMap(c=>c instanceof El?[...(c.matches(s)?[c]:[]),...c.querySelectorAll(s)]:[]);}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 focus(){this.doc.focused=this;}
}
const fake=(route="#/place/likoma-island",standalone="",initialItems=[{id:"Fake_ONE",url:"https://www.instagram.com/reel/Fake_ONE/",categories:["likoma"]},{id:"Fake_TWO",url:"https://www.instagram.com/reel/Fake_TWO/",categories:["likoma","birds"]}],previews=null,playback=null,nativePilot=false,embedRegistry=null)=>{
 const doc=events({readyState:"complete",hidden:false});
 doc.root=new El("main",doc);doc.body=new El("body",doc);doc.createElement=t=>{const el=new El(t,doc);if(t==="div"){el.clientHeight=600;el.scrollTop=0;el.scrollTo=({top})=>{el.scrollTop=top;el.fire("scroll");};}if(t==="video"){el.paused=true;el.play=()=>{el.paused=false;el.fire("playing");return Promise.resolve()};el.pause=()=>{el.pauseCount=(el.pauseCount||0)+1;el.paused=true;el.fire("pause")};el.load=()=>{el.loadCount=(el.loadCount||0)+1;};}return el;};doc.createTextNode=t=>String(t);doc.getElementById=()=>doc.root;doc.querySelector=()=>doc.root;
 doc.currentScript={src:"https://preview.invalid/assets/feelmalawi-stories/widget.js",dataset:{route:standalone,mount:standalone?"main":""}};
 const fetches=[], mountCalls=[], observers=[];
 let consent=false,reduced=false,desktop=false,playbackFailure=false,embedFailure=false;
 doc.onFrame=(frame,src)=>{assert.equal(frame.getAttribute("sandbox"),"allow-scripts allow-same-origin allow-presentation");assert.ok(src.includes("/embed/"));mountCalls.push(src.split("embed/")[0]);if(embedFailure)setImmediate(()=>frame.fire("error"));};
 const configured=nativePilot==="gold"?"":nativePilot==="production"?"?fm-gallery=v12-embed":nativePilot?"?fm-gallery="+(typeof nativePilot==="string"?nativePilot:"v10"):"?fm-gallery=legacy";
 const win=events({document:doc,location:{origin:"https://preview.invalid",href:"https://preview.invalid/"+configured+route,hash:route},navigator:{},matchMedia:q=>({matches:q.includes("min-width")?desktop:reduced}),fetch:async u=>{
  fetches.push(u.href);if(playbackFailure&&u.href.endsWith("playback.json"))throw Error("fixture registry network failure");return {ok:true,json:async()=>u.href.endsWith("feed.json")?{schema_version:1,source:"feelmalawi",items:initialItems}:u.href.endsWith("previews.json")?previews:u.href.endsWith("playback.json")?playback:u.href.endsWith("embeds.json")?embedRegistry:taxonomy};
 }});
 let states=[{state:null,url:win.location.href}];win.scrollY=247;win.scrollTo=(x,y)=>{win.scrollY=y;};win.history={get state(){return states.at(-1).state;},pushState(v,title,url){url=new URL(url,win.location.href).href;states.push({state:v,url});win.location.href=url;},back(){if(states.length>1)states.pop();win.location.href=states.at(-1).url;win.fire("popstate");}};
 win.requestAnimationFrame=f=>{const t=setTimeout(f,0);return t;};win.cancelAnimationFrame=clearTimeout;win.setTimeout=(f,ms)=>{const t=setTimeout(f,ms);t.unref();return t;};win.clearTimeout=clearTimeout;
 win.IntersectionObserver=class{constructor(cb){this.cb=cb;observers.push(this);}observe(){}disconnect(){}};
 win.MutationObserver=class{constructor(cb){this.cb=cb;}observe(){}};
 const context={window:win, URL, fmExternalMediaAllowed:()=>consent,
  fmWallMountInstagram:(slot,url)=>{mountCalls.push(url);const host=doc.createElement("div");host.className="fm5-ig-host";slot.append(host);},
  fmWallInstagramProcess:()=>{const q=doc.root.querySelectorAll("blockquote");q.forEach(v=>{if(!v.hasAttribute("data-processed")){v.setAttribute("data-processed","");mountCalls.push(v.getAttribute("data-instgrm-permalink"));}});return Promise.resolve(!embedFailure);}};
 vm.runInNewContext(code,context);
 return {doc,win,fetches,mountCalls,observers,consent:v=>{consent=v;win.fire("fm-external-media-change");},reduced:v=>{reduced=v;},desktop:v=>{desktop=v;},setPlayback:v=>{playback=v;},failPlayback:v=>{playbackFailure=v;},failEmbed:v=>{embedFailure=v;},settle:()=>new Promise(r=>setImmediate(r)),cards:()=>doc.root.querySelectorAll(".fm-story-card")};
};
test("no external mount before consent; same-origin JSON only",async()=>{
 const x=fake();await x.settle();
 assert.equal(x.cards().length,2);
 x.cards()[0].querySelector("button").fire("click");
 assert.equal(x.mountCalls.length,0);assert.equal(x.fetches.length,3);
 assert.ok(x.fetches.every(u=>u.startsWith("https://preview.invalid/")));
});
test("manual switch preserves only one native embed; revoke unmounts",async()=>{
 const x=fake();await x.settle();x.consent(true);
 x.cards()[0].querySelector("button").fire("click");
 assert.equal(x.doc.root.querySelectorAll(".fm5-ig-host").length,1);
 x.cards()[1].querySelector("button").fire("click");
 assert.equal(x.doc.root.querySelectorAll(".fm5-ig-host").length,1);
 assert.equal(x.mountCalls.length,2);x.consent(false);
 assert.equal(x.doc.root.querySelectorAll(".fm5-ig-host").length,0);
});
test("automatic visible selection starts after consent and has pause control",async()=>{
 const x=fake();await x.settle();x.consent(true);
 const obs=x.observers[0];obs.cb([{target:x.cards()[0],isIntersecting:true,intersectionRatio:.9}]);
 assert.equal(x.mountCalls.length,1);
 const box=x.doc.root.querySelector("input[data-fm-story-autoload]");box.checked=false;box.fire("change");
 assert.equal(x.doc.root.querySelectorAll(".fm5-ig-host").length,0);
 box.checked=true;box.fire("change");
 assert.equal(x.mountCalls.length,2);
 obs.cb([{target:x.cards()[0],isIntersecting:false,intersectionRatio:0},{target:x.cards()[1],isIntersecting:true,intersectionRatio:.9}]);
 assert.equal(x.mountCalls.length,3);assert.equal(x.doc.root.querySelectorAll(".fm5-ig-host").length,1);
 x.doc.hidden=true;x.doc.fire("visibilitychange");
 assert.equal(x.doc.root.querySelectorAll(".fm5-ig-host").length,0);
});
test("reduced motion prevents automatic native load",async()=>{
 const x=fake();await x.settle();x.consent(true);x.reduced(true);
 const box=x.doc.root.querySelector("input[data-fm-story-autoload]");box.checked=true;box.fire("change");
 x.observers[0].cb([{target:x.cards()[0],isIntersecting:true,intersectionRatio:.95}]);
 assert.equal(x.mountCalls.length,0);
});
test("standalone page links to scoped gallery instead of extra player",async()=>{
 const x=fake("","wildlife.html");await x.settle();x.consent(true);
 assert.equal(x.mountCalls.length,0);assert.equal(x.cards().length,0);
 assert.ok(x.doc.root.querySelectorAll("a").some(a=>a.href.endsWith("#/gallery/birds")));
});
test("empty catalog changes no site content",async()=>{
 const x=fake("#/place/likoma-island","",[]);await x.settle();
 assert.equal(x.doc.root.children.length,0);assert.equal(x.mountCalls.length,0);
});
test("route change removes irrelevant cards and active mount",async()=>{
 const x=fake();await x.settle();x.consent(true);x.cards()[0].querySelector("button").fire("click");
 x.win.location.hash="#/place/cape-maclear";x.win.fire("hashchange");
 assert.equal(x.cards().length,0);assert.equal(x.doc.root.querySelectorAll(".fm5-ig-host").length,0);
});
test("link-only item never mounts or presents a misleading player button",async()=>{
 const x=fake("#/place/likoma-island","",[{id:"Fake_ONE",url:"https://www.instagram.com/reel/Fake_ONE/",categories:["likoma"],embed_mode:"link_only"}]);await x.settle();
 x.consent(true);assert.equal(x.cards().length,1);assert.equal(x.cards()[0].querySelector("button"),null);
 assert.ok(x.cards()[0].querySelector("a"));assert.equal(x.mountCalls.length,0);
});

test("main gallery opens one official embed only on explicit tap and consent; back restores wall",async()=>{
 const x=fake("#/gallery");await x.settle();
 const tiles=x.doc.root.querySelectorAll(".fm-gallery-tile");
 assert.equal(tiles.length,2);assert.equal(x.mountCalls.length,0);
 assert.equal(x.doc.root.querySelector(".fm-gallery-wall").hidden,false);
 x.consent(true);assert.equal(x.mountCalls.length,0);
 const tile=tiles[0].querySelector("button");tile.fire("click");
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,false);
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,1);
 assert.equal(x.doc.root.querySelectorAll("blockquote").filter(q=>q.hasAttribute("data-instgrm-captioned")).length,0);
 assert.equal(x.win.history.state.fmGalleryPlayer.startsWith("fm-"),true);assert.ok(new URL(x.win.location.href).searchParams.has("fm-player"));
 x.win.scrollY=0;x.win.history.back();
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,0);
 assert.equal(x.win.scrollY,247);assert.equal(x.doc.focused,tile);assert.equal(x.win.location.href,"https://preview.invalid/?fm-gallery=legacy#/gallery");
 assert.equal(x.doc.body.style.overflow,"");
});
test("gallery player supports vertical swipe, explicit previous/next, consent revocation and photo mode",async()=>{
 const x=fake("#/gallery");await x.settle();x.consent(true);
 const tile=x.doc.root.querySelectorAll(".fm-gallery-tile")[0].querySelector("button");tile.fire("click");
 const rail=x.doc.root.querySelector(".fm-gallery-swipe-rail");
 rail.fire("touchstart",{touches:[{clientX:10,clientY:180}]});
 rail.fire("touchend",{changedTouches:[{clientX:12,clientY:60}],cancelable:true});
 assert.equal(x.mountCalls.at(-1),"https://www.instagram.com/reel/Fake_TWO/");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,1);
 assert.equal(x.doc.root.querySelector(".fm-gallery-count").textContent,"2 / 2");
 rail.fire("touchstart",{touches:[{clientX:12,clientY:60}]});rail.fire("touchend",{changedTouches:[{clientX:10,clientY:180}],cancelable:true});
 assert.equal(x.doc.root.querySelector(".fm-gallery-count").textContent,"1 / 2");
 rail.fire("wheel",{deltaY:90,deltaX:0,deltaMode:0,cancelable:true});
 assert.equal(x.doc.root.querySelector(".fm-gallery-count").textContent,"2 / 2");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,1);
 const prev=x.doc.root.querySelectorAll("button").find(b=>b.getAttribute("aria-label")==="Previous video");prev.fire("click");
 assert.equal(x.mountCalls.at(-1),"https://www.instagram.com/reel/Fake_ONE/");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,1);
 x.consent(false);assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,0);
 x.consent(true);assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,1);
 const photo=x.doc.root.querySelectorAll("button").find(b=>b.textContent==="Photos");photo.fire("click");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,0);
 assert.ok(x.doc.root.className.includes("fm-gallery-photo-mode"));
 x.win.location.hash="#/gallery/birds";x.win.fire("hashchange");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-tile").length,1);
 assert.ok(x.doc.root.className.includes("fm-gallery-video-mode"));
});
test("gallery does not request optional provider thumbnails without consent, no unknown hosts or fabricated imagery",async()=>{
 const x=fake("#/gallery","",[
 {id:"Fake_ONE",url:"https://www.instagram.com/reel/Fake_ONE/",categories:["likoma"],thumbnail_url:"https://scontent.cdninstagram.com/example.jpg"},
 {id:"Fake_TWO",url:"https://www.instagram.com/reel/Fake_TWO/",categories:["likoma"],thumbnail_url:"https://invalid.example/movie.jpg",embed_mode:"link_only"}
 ]);
 await x.settle();let tiles=x.doc.root.querySelectorAll(".fm-gallery-tile");
 assert.equal(tiles.length,2);
 assert.equal(tiles[0].querySelector("img").getAttribute("src"),null);
 assert.ok(tiles[1].querySelector("button"));
 x.consent(true);
 assert.equal(tiles[0].querySelector("img").getAttribute("src"),"https://scontent.cdninstagram.com/example.jpg");
 assert.equal(tiles[1].querySelector("img").getAttribute("src"),null);
 assert.equal(x.mountCalls.length,0);
 x.consent(false);assert.equal(tiles[0].querySelector("img").getAttribute("src"),null);
});
test("gallery consent blocks player load, route change cleans active player",async()=>{
 const x=fake("#/gallery");await x.settle();
 x.doc.root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 assert.equal(x.mountCalls.length,0);
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog-allow").hidden,false);
 x.consent(true);assert.equal(x.mountCalls.length,1);
 x.win.location.hash="#/place/cape-maclear";x.win.fire("hashchange");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-dialog").length,0);
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,0);
 assert.equal(x.doc.body.style.overflow,"");
});
test("immersive UI hides nonessential text and wheel moves to previous video from second tile",async()=>{
 const x=fake("#/gallery");await x.settle();x.consent(true);
 const tiles=x.doc.root.querySelectorAll(".fm-gallery-tile");
 tiles[1].querySelector("button").fire("click");
 assert.equal(x.doc.root.querySelector(".fm-gallery-count").textContent,"2 / 2");
 assert.ok(x.doc.root.querySelector(".fm-gallery-count").className.includes("fm-gallery-sr-only"));
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog-original").textContent,"↗");
 x.doc.root.querySelector(".fm-gallery-swipe-rail").fire("wheel",{deltaY:-90,deltaX:0,deltaMode:0,cancelable:true});
 assert.equal(x.doc.root.querySelector(".fm-gallery-count").textContent,"1 / 2");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,1);
});

 test("pilot body position is locked while video is open and restored on close",async()=>{
 const x=fake("#/gallery");await x.settle();x.consent(true);
 Object.assign(x.doc.body.style,{position:"relative",top:"2px",overflow:"auto"});
 const tile=x.doc.root.querySelector(".fm-gallery-tile").querySelector("button");tile.fire("click");
 assert.equal(x.doc.body.style.position,"fixed");assert.equal(x.doc.body.style.top,"-247px");
 assert.equal(x.doc.focused,x.doc.root.querySelector(".fm-gallery-dialog"));
 x.win.history.back();assert.equal(x.doc.body.style.position,"relative");assert.equal(x.doc.body.style.top,"2px");assert.equal(x.doc.body.style.overflow,"auto");assert.equal(x.win.scrollY,247);assert.equal(x.doc.focused,tile);
 });

test("Hybrid V9 accepts only exact signed unexpired original cover, including link-only entries",async()=>{
 const expiry=Math.floor(Date.now()/1000)+86400*3, signed=expiry.toString(16);
 const items=[{id:"Fake_ONE",url:"https://www.instagram.com/reel/Fake_ONE/",categories:["likoma"],embed_mode:"link_only"},{id:"Fake_TWO",url:"https://www.instagram.com/reel/Fake_TWO/",categories:["likoma"]}];
 const poster="https://scontent.cdninstagram.com/example.jpg?oe="+signed;
 const rec={id:items[0].id,source_url:items[0].url,poster_kind:"provider_share_cover",poster_url:poster,credit:"Original creator",expires_at:new Date(expiry*1000).toISOString()};
 const x=fake("#/gallery","",items,{schema_version:1,source:"feelmalawi",items:[rec,{...rec,id:items[1].id,source_url:"https://www.instagram.com/reel/Other/"}]});
 await x.settle();
 const tiles=x.doc.root.querySelectorAll(".fm-gallery-tile");
 assert.equal(tiles[0].querySelector("img").getAttribute("src"),null);
 x.consent(true);assert.equal(tiles[0].querySelector("img").getAttribute("src"),poster);
 assert.equal(tiles[0].querySelector("img").loading,"eager");
 assert.equal(tiles[0].querySelector("img").hidden,false);
 tiles[0].querySelector("img").naturalWidth=640;
 tiles[0].querySelector("img").fire("load");
 assert.ok(tiles[0].querySelector("button").className.includes("fm-gallery-has-preview"));
 assert.equal(tiles[1].querySelector("img").getAttribute("src"),null);
 tiles[0].querySelector("button").fire("click");
 assert.ok(x.doc.root.querySelector(".fm-gallery-source-only"));
 assert.equal(x.mountCalls.length,0);
 x.doc.root.querySelector(".fm-gallery-swipe-rail").fire("wheel",{deltaY:90,deltaX:0,deltaMode:0,cancelable:true});
 assert.equal(x.doc.root.querySelector(".fm-gallery-source-only"),null);
 assert.equal(x.mountCalls.length,1);
 x.win.history.back();assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
});
test("reject expired cover and mismatched or duplicate source metadata",()=>{
 const {normalizePreviews}=require("../../assets/feelmalawi-stories/widget.js");
 const item={id:"Fake_ONE",url:"https://www.instagram.com/reel/Fake_ONE/"};
 const expiry=1800000000;
 const p={id:item.id,source_url:item.url,poster_kind:"provider_share_cover",poster_url:"https://scontent.cdninstagram.com/example.jpg?oe="+expiry.toString(16),credit:"Creator",expires_at:new Date(expiry*1000).toISOString()};
 const wrap=items=>({schema_version:1,source:"feelmalawi",items});
 assert.equal(normalizePreviews(wrap([p]),[item],expiry*1000-1).size,1);
 assert.equal(normalizePreviews(wrap([p]),[item],expiry*1000).size,0);
 assert.equal(normalizePreviews(wrap([p,p]),[item],expiry*1000-1).size,0);
 assert.equal(normalizePreviews(wrap([{...p,poster_url:p.poster_url.replace("cdninstagram.com","evil.example")}]),[item],expiry*1000-1).size,0);
});

test("history registration precedes provider mount, and failed registration never navigates away",async()=>{
 const x=fake("#/gallery");await x.settle();x.consent(true);
 const first=x.doc.root.querySelector(".fm-gallery-tile").querySelector("button");
 x.win.history.pushState=()=>{throw new Error("blocked history");};
 let back=0;x.win.history.back=()=>{back++;};
 first.fire("click");
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-history"),"unavailable");
 x.doc.root.querySelectorAll("button").find(b=>b.getAttribute("aria-label")==="Back to video wall").fire("click");
 assert.equal(back,0);assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
});
test("source cover itself is a clickable original link",async()=>{
 const expiry=Math.floor(Date.now()/1000)+86400*3, signed=expiry.toString(16);
 const item={id:"Fake_ONE",url:"https://www.instagram.com/reel/Fake_ONE/",categories:["likoma"],embed_mode:"link_only"};
 const rec={id:item.id,source_url:item.url,poster_kind:"provider_share_cover",poster_url:"https://scontent.cdninstagram.com/example.jpg?oe="+signed,credit:"Creator",expires_at:new Date(expiry*1000).toISOString()};
 const x=fake("#/gallery","",[item],{schema_version:1,source:"feelmalawi",items:[rec]});await x.settle();x.consent(true);
 x.doc.root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const cover=x.doc.root.querySelector(".fm-gallery-source-cover");
 assert.ok(cover);assert.equal(cover.href,item.url);assert.ok(cover.querySelector("img"));
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-history"),"registered");
});

const v10Items=[{id:"Fake_ONE",url:"https://www.instagram.com/reel/Fake_ONE/",categories:["birds"]},{id:"Fake_TWO",url:"https://www.instagram.com/reel/Fake_TWO/",categories:["birds"]}];
const v10Entry={id:"Fake_ONE",source_url:v10Items[0].url,stream_url:"https://media.example.test/fixture.mp4",mime_type:"video/mp4",source_page:"https://media.example.test/source",rights_ref:"https://media.example.test/rights",rights_status:"verified",authority:"owner_provided",audio_rights:"silent",credit:"Test author",license:"Owned fixture",verified_at:"2026-01-01T00:00:00Z"};
const v10Registry=entries=>({schema_version:1,source:"feelmalawi",items:entries});
test("V10 registry rejects unknown rights, invalid URLs, mismatched source, duplicate and expired entries",()=>{
 const {normalizePlayback}=require("../../assets/feelmalawi-stories/widget.js"), now=Date.parse("2026-12-30T00:00:00Z");
 const resolve=(entries)=>normalizePlayback(v10Registry(entries),v10Items,now);
 assert.equal(resolve([v10Entry]).size,1);
 for(const patch of [{rights_status:"unknown"},{audio_rights:"unknown"},{source_url:v10Items[1].url},{expires_at:"2026-01-02T00:00:00Z"},{stream_url:"http://media.example.test/fixture.mp4"},{stream_url:"https://media.example.test/fixture.mp4?access_token=secret"},{stream_url:"https://scontent.cdninstagram.com/video.mp4"},{rights_ref:""},{verified_at:"2028-01-01T00:00:00Z"}])assert.equal(resolve([{...v10Entry,...patch}]).size,0);
 assert.equal(resolve([v10Entry,v10Entry]).size,0);
});
test("V10 is opt-in and empty registry never opens an Instagram iframe or pretends to play",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),true);await x.settle();
 assert.equal(x.fetches.length,4);assert.ok(x.fetches.some(u=>u.endsWith("playback.json")));
 x.consent(true);x.doc.root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 assert.equal(x.mountCalls.length,0);assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-playback"),"source");
 assert.equal(x.doc.root.querySelector(".fm-gallery-v10-open-source").href,v10Items[0].url);
 const stage=x.doc.root.querySelector(".fm-gallery-stage");stage.fire("touchstart",{touches:[{clientX:150,clientY:460}]});stage.fire("touchend",{changedTouches:[{clientX:150,clientY:200}],cancelable:true});
 assert.equal(x.doc.root.querySelector(".fm-gallery-count").textContent,"2 / 2");assert.equal(x.doc.root.querySelector(".fm-gallery-v10-open-source").href,v10Items[1].url);
 x.win.history.back();assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);assert.equal(x.doc.body.style.position,"");
});
test("V10 native source mounts one video only after consent and stops it on swipe, error, revoke and back",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([v10Entry]),true);await x.settle();
 x.doc.root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");assert.equal(x.doc.root.querySelectorAll("video").length,0);
 x.consent(true);let v=x.doc.root.querySelector("video");assert.ok(v);assert.equal(v.getAttribute("src"),v10Entry.stream_url);assert.equal(v.muted,true);assert.equal(v.playsInline,true);assert.equal(v.paused,false);
 const stage=x.doc.root.querySelector(".fm-gallery-stage");stage.fire("touchstart",{touches:[{clientX:150,clientY:500}]});stage.fire("touchend",{changedTouches:[{clientX:150,clientY:160}],cancelable:true});
 assert.equal(v.paused,true);assert.equal(v.getAttribute("src"),null);assert.equal(x.doc.root.querySelectorAll("video").length,0);assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-playback"),"source");
 stage.fire("touchstart",{touches:[{clientX:150,clientY:160}]});stage.fire("touchend",{changedTouches:[{clientX:150,clientY:500}],cancelable:true});v=x.doc.root.querySelector("video");assert.ok(v);assert.equal(x.doc.root.querySelectorAll("video").length,1);
 v.fire("error");assert.equal(x.doc.root.querySelectorAll("video").length,0);assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-playback"),"source");
 x.consent(false);assert.equal(x.doc.root.querySelector(".fm-gallery-source-only"),null);x.consent(true);assert.equal(x.doc.root.querySelectorAll("video").length,1);
 x.win.history.back();assert.equal(x.doc.root.querySelectorAll("video").length,0);assert.equal(x.mountCalls.length,0);
});


const v12items=[{id:"De9L58jRu2w",url:"https://www.instagram.com/reel/De9L58jRu2w/",categories:["birds"],embed_mode:"link_only"},{id:"DfbT2-FNV6X",url:"https://www.instagram.com/reel/DfbT2-FNV6X/",categories:["birds"]},{id:"NOT_PILOT",url:"https://www.instagram.com/reel/NOT_PILOT/",categories:["birds"]}];
const firstFrame={...v10Entry,id:v12items[0].id,source_url:v12items[0].url,poster_kind:"first_frame",poster_rights_status:"verified",poster_url:"https://media.example.test/frame.jpg"};
test("V12 accepts exact authorized first frame only and rejects unknown rights or expiry",()=>{
 const {normalizePlayback}=require("../../assets/feelmalawi-stories/widget.js"), now=Date.parse("2026-12-30T00:00:00Z");
 const get=e=>normalizePlayback(v10Registry([e]),v12items,now).get(e.id);
 assert.equal(get(firstFrame).firstFrame,firstFrame.poster_url);
 for(const patch of [{poster_rights_status:"unknown"},{poster_kind:"provider_share_cover"},{poster_expires_at:"2026-03-01T00:00:00Z"},{poster_url:"http://media.example.test/frame.jpg"}])assert.equal(get({...firstFrame,...patch}).firstFrame,undefined);
 assert.equal(get({...firstFrame,first_frame_capture:"authorized_cors"}).captureFirstFrame,true);
 assert.equal(get({...firstFrame,first_frame_capture:"unknown"}).captureFirstFrame,undefined);
});
test("V12 is limited to five pilot IDs, uses first frame URL only after consent and opens one native stream",async()=>{
 const x=fake("#/gallery","",v12items,null,v10Registry([firstFrame]),"v12-legacy");await x.settle();
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-tile").length,2);
 const tile=x.doc.root.querySelector(".fm-gallery-tile");
 assert.equal(tile.querySelector("img").getAttribute("src"),null);
 x.consent(true);
 assert.equal(tile.querySelector("img").getAttribute("src"),firstFrame.poster_url);
 tile.querySelector("button").fire("click");assert.equal(x.doc.root.querySelectorAll("video").length,1);
 const v=x.doc.root.querySelector("video");assert.equal(v.paused,false);
 const stage=x.doc.root.querySelector(".fm-gallery-stage");
 stage.scrollTop=300;stage.fire("scroll");await new Promise(r=>setTimeout(r,20));
 assert.equal(x.doc.root.querySelectorAll("video").length,0);
 assert.equal(v.paused,true);
 stage.scrollTop=600;stage.fire("scroll");await new Promise(r=>setTimeout(r,20));
 assert.equal(x.doc.root.querySelector(".fm-gallery-count").textContent,"2 / 2");
 assert.equal(x.doc.root.querySelectorAll("video").length,0);
 x.win.history.back();assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
 x.consent(false);assert.equal(tile.querySelector("img").getAttribute("src"),null);
});

test("native-demo validates independently licensed silent source and first frame without changing original feed",()=>{
 const registry=require("../../assets/feelmalawi-stories/playback.json");
 const {normalizeDirectDemo}=require("../../assets/feelmalawi-stories/widget.js");
 const demo=normalizeDirectDemo(registry,taxonomy);
 assert.equal(demo.items.length,2);
 assert.equal(demo.playback.size,2);
 assert.ok(demo.items.every(i=>i.embed_mode==="link_only"&&i.title));
 const mutate=patch=>({...registry,demo_items:[{...registry.demo_items[0],...patch}]});
 for(const patch of [{audio_rights:"unknown"},{poster_kind:"provider_share_cover"},{stream_url:"https://instagram.com/movie.webm"},{rights_status:"unknown"}])
  assert.equal(normalizeDirectDemo(mutate(patch),taxonomy).items.length,0);
 assert.equal(registry.items.length,0);
});
test("native-demo scrolls between two separate native sources with exclusive playback and no provider embed",async()=>{
 const registry=require("../../assets/feelmalawi-stories/playback.json");
 const x=fake("#/gallery","",v12items,null,registry,"native-demo");await x.settle();
 const tiles=x.doc.root.querySelectorAll(".fm-gallery-tile");
 assert.equal(tiles.length,2);
 assert.equal(x.doc.root.querySelectorAll("video").length,0);
 assert.equal(tiles[0].querySelector("img").getAttribute("src"),null);
 x.consent(true);assert.equal(tiles[0].querySelector("img").getAttribute("src"),registry.demo_items[0].poster_url);
 tiles[0].querySelector("button").fire("click");
 let v=x.doc.root.querySelector("video");assert.ok(v);assert.equal(v.getAttribute("src"),registry.demo_items[0].stream_url);assert.equal(v.paused,false);
 const stage=x.doc.root.querySelector(".fm-gallery-stage");
 stage.scrollTop=600;stage.fire("scroll");await new Promise(r=>setTimeout(r,25));
 assert.equal(x.doc.root.querySelectorAll("video").length,1);assert.equal(v.paused,true);assert.equal(v.getAttribute("src"),null);
 const v2=x.doc.root.querySelector("video");assert.equal(v2.getAttribute("src"),registry.demo_items[1].stream_url);assert.equal(v2.paused,false);
 x.consent(false);assert.equal(x.doc.root.querySelectorAll("video").length,0);
 assert.equal(x.mountCalls.length,0);
 x.win.history.back();
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
 const normal=fake("#/gallery","",v12items,null,registry);await normal.settle();
 assert.equal(normal.doc.root.querySelectorAll(".fm-gallery-tile").length,3);assert.equal(normal.doc.root.querySelector(".fm-gallery-direct-demo-note"),null);
});

test("Catalog V12 keeps all 600 original IDs, their covers, a bounded poster window, and one native video",async()=>{
 const items=Array.from({length:600},(_,n)=>({id:"Reel_"+n,url:"https://www.instagram.com/reel/Reel_"+n+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/cover_"+n+".jpg"}));
 const entry=n=>({...v10Entry,id:items[n].id,source_url:items[n].url,stream_url:"https://media.example.test/fixture_"+n+".mp4",poster_kind:"first_frame",poster_rights_status:"verified",poster_url:"https://media.example.test/different_poster.jpg"});
 const x=fake("#/gallery","",items,null,v10Registry([entry(0),entry(599)]),"v12-catalog");await x.settle();
 const root=x.doc.root,stage=root.querySelector(".fm-gallery-stage");
 const posters=()=>stage.querySelectorAll(".fm-gallery-v11-poster").filter(p=>p.getAttribute("src"));
 assert.equal(root.querySelectorAll(".fm-gallery-tile").length,24);
 assert.equal(stage.querySelectorAll(".fm-gallery-v11-slide").length,600);
 assert.equal(posters().length,0);
 x.consent(true);const first=root.querySelector(".fm-gallery-tile");
 assert.equal(first.querySelector("img").getAttribute("src"),items[0].thumbnail_url);
 first.querySelector("button").fire("click");await x.settle();
 assert.equal(posters().length,3);let v=root.querySelector("video");
 assert.equal(v.getAttribute("src"),entry(0).stream_url);assert.equal(v.paused,false);
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 600");
 stage.scrollTop=350*600;stage.fire("scroll");await new Promise(r=>setTimeout(r,20));
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"351 / 600");
 assert.equal(posters().length,5);assert.equal(v.paused,true);assert.equal(v.getAttribute("src"),null);
 assert.equal(root.querySelectorAll("video").length,0);assert.equal(root.querySelectorAll(".fm-gallery-v11-embed-button").length,0);
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-playback"),"source");
 stage.scrollTop=599*600;stage.fire("scroll");await new Promise(r=>setTimeout(r,20));
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"600 / 600");assert.equal(posters().length,3);
 assert.equal(root.querySelectorAll("video").length,1);assert.equal(root.querySelector("video").getAttribute("src"),entry(599).stream_url);
 x.win.history.back();assert.equal(posters().length,0);assert.equal(root.querySelectorAll("video").length,0);
 const count=x.fetches.length;x.win.fire("online");await x.settle();assert.equal(x.fetches.length,count);
 assert.equal(x.mountCalls.length,0);
});

test("Catalog V12 consumes a refreshed same-origin manifest without replacing existing covers or retrying failed URLs",async()=>{
 const item={...v10Items[0],thumbnail_url:"https://scontent.cdninstagram.com/current.jpg"};
 const x=fake("#/gallery","",[item],null,v10Registry([v10Entry]),"v12-catalog");await x.settle();
 const root=x.doc.root,tile=root.querySelector(".fm-gallery-tile"),click=tile.querySelector("button");
 click.fire("click");await x.settle();assert.equal(root.querySelectorAll("video").length,0);
 x.consent(true);await x.settle();let initial=root.querySelector("video");
 assert.equal(initial.getAttribute("src"),v10Entry.stream_url);
 const renewed={...v10Entry,stream_url:"https://media.example.test/renewed.mp4",poster_kind:"first_frame",poster_rights_status:"verified",poster_url:"https://media.example.test/different.jpg"};
 x.setPlayback(v10Registry([renewed]));x.win.fire("online");await x.settle();await x.settle();
 const replacement=root.querySelector("video");
 assert.equal(replacement,initial);assert.ok(initial.pauseCount>=1);assert.ok(initial.loadCount>=1);
 assert.equal(replacement.getAttribute("src"),renewed.stream_url);
 assert.equal(replacement.paused,false);assert.equal(root.querySelectorAll("video").length,1);
 assert.equal(tile.querySelector("img").getAttribute("src"),item.thumbnail_url);
 x.failPlayback(true);x.win.fire("online");await x.settle();assert.equal(root.querySelector("video"),replacement);
 x.failPlayback(false);replacement.fire("error");assert.equal(root.querySelector("video"),null);
 x.win.fire("online");await x.settle();assert.equal(root.querySelector("video"),null);
 const renewedAgain={...renewed,stream_url:"https://media.example.test/renewed-again.mp4"};
 x.setPlayback(v10Registry([renewedAgain]));x.win.fire("online");await x.settle();assert.equal(root.querySelector("video").getAttribute("src"),renewedAgain.stream_url);
 x.setPlayback(v10Registry([]));x.win.fire("online");await x.settle();
 assert.equal(root.querySelector("video"),null);assert.equal(root.querySelector(".fm-gallery-v11-embed-button"),null);
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-playback"),"source");
 assert.match(click.getAttribute("aria-label"),/^Preview only:/);
 assert.equal(tile.querySelector("img").getAttribute("src"),item.thumbnail_url);
 x.setPlayback(v10Registry([renewedAgain]));x.win.fire("online");await x.settle();
 assert.equal(root.querySelectorAll("video").length,1);x.consent(false);assert.equal(root.querySelectorAll("video").length,0);
 assert.ok(x.fetches.every(url=>url.startsWith("https://preview.invalid/")));assert.equal(x.mountCalls.length,0);
 x.win.history.back();
});

test("official Instagram playback refuses missing or mismatched signed expiry",()=>{
 const {normalizePlayback}=require("../../assets/feelmalawi-stories/widget.js");
 const now=Date.now(),expiry=Math.floor(now/1000)+3600;
 const signed={...v10Entry,authority:"official_api_authorized",stream_url:"https://scontent.cdninstagram.com/fixture.mp4?oe="+expiry.toString(16),expires_at:new Date(expiry*1000).toISOString()};
 const get=entry=>normalizePlayback(v10Registry([entry]),v10Items,now);
 assert.equal(get(signed).size,1);
 assert.equal(get({...signed,expires_at:undefined}).size,0);
 assert.equal(get({...signed,stream_url:"https://scontent.cdninstagram.com/fixture.mp4"}).size,0);
 assert.equal(get({...signed,expires_at:new Date((expiry+1)*1000).toISOString()}).size,0);
 const expired=Math.floor(now/1000)-1;
 assert.equal(get({...signed,stream_url:"https://scontent.cdninstagram.com/fixture.mp4?oe="+expired.toString(16),expires_at:new Date(expired*1000).toISOString()}).size,0);
});

test("Public default gallery: exact original covers, preview-only without a released stream or exact embed evidence",async()=>{
 const items=[{...v10Items[0],thumbnail_url:"https://scontent.cdninstagram.com/current.jpg"},v10Items[1]];
 const x=fake("#/gallery","",items,null,v10Registry([]),"production");await x.settle();
 const root=x.doc.root,tiles=root.querySelectorAll(".fm-gallery-tile");
 assert.equal(root.querySelector(".fm-video-gallery").getAttribute("data-fm-gallery-release"),"v12-embed");
 assert.equal(tiles.length,2);x.consent(true);
 assert.equal(tiles[0].querySelector("img").getAttribute("src"),items[0].thumbnail_url);
 assert.equal(tiles[1].querySelector("img").getAttribute("src"),null);
 tiles[0].querySelector("button").fire("click");await x.settle();
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-playback"),"source");
 assert.equal(root.querySelectorAll("video").length,0);
 assert.equal(root.querySelectorAll(".fm-gallery-v11-embed-button").length,0);
 assert.equal(x.mountCalls.length,0);
 const renewed={...v10Entry,poster_kind:"first_frame",poster_rights_status:"verified",poster_url:"https://media.example.test/replacement.jpg"};
 x.setPlayback(v10Registry([renewed]));x.win.fire("online");await x.settle();await x.settle();
 assert.equal(root.querySelector("video").getAttribute("src"),renewed.stream_url);
 assert.equal(tiles[0].querySelector("img").getAttribute("src"),items[0].thumbnail_url);
 assert.equal(tiles[1].querySelector("img").getAttribute("src"),null);
 x.setPlayback(v10Registry([]));x.win.fire("online");await x.settle();await x.settle();
 assert.equal(root.querySelector("video"),null);
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-playback"),"source");
 assert.equal(x.mountCalls.length,0);
 x.win.history.back();
});
const embedRecord=item=>({id:item.id,source_url:item.url,provider_permalink:item.url,status:"official_embed_available",checked_at:"2026-01-01T00:00:00Z",qa_checked_at:"2026-01-01T00:00:00Z",player_qa:"in_site_play_control_observed",audio_observation:"original_audio_label"});
const embedFixture=entries=>({schema_version:1,source:"feelmalawi",items:entries});
test("Official embed evidence is exact, fail closed, and accepts a verified post alias of the same shortcode",()=>{
 const {normalizeEmbeds}=require("../../assets/feelmalawi-stories/widget.js"),a=embedRecord(v10Items[0]);
 const get=entries=>normalizeEmbeds(embedFixture(entries),v10Items);
 for(const fields of [{status:"requires_player_qa"},{status:"provider_link_only"},{status:"audio_review_required"},{player_qa:undefined},{audio_observation:"named_audio_unverified"},{qa_checked_at:undefined}])assert.equal(get([{...a,...fields}]).size,0);
 assert.equal(get([a]).get(a.id),a.provider_permalink);
 assert.equal(get([{...a,provider_permalink:a.provider_permalink.replace("/reel/","/p/")}]).size,1);
 for(const wrong of [{...a,provider_permalink:v10Items[1].url},{...a,source_url:v10Items[1].url},{...a,status:"permission_denied"},{...a,provider_permalink:"https://untrusted.example/reel/Fake_ONE/"},{...a,checked_at:"2999-01-01T00:00:00Z"}])assert.equal(get([wrong]).size,0);
 assert.equal(get([a,a]).size,0);
});
test("Hybrid catalog respects consent, loads only the active official embed, and leaves denied or unknown clips in preview",async()=>{
 const items=[...v10Items.map(i=>({...i,thumbnail_url:`https://scontent.cdninstagram.com/${i.id}.jpg`,embed_mode:"link_only"})),{id:"Fake_THREE",url:"https://www.instagram.com/reel/Fake_THREE/",categories:["birds"]}];
 const x=fake("#/gallery","",items,null,v10Registry([]),"production",embedFixture([embedRecord(items[0]),{...embedRecord(items[1]),status:"permission_denied"},embedRecord(items[2])]));await x.settle();
 const root=x.doc.root,tiles=root.querySelectorAll(".fm-gallery-tile"),dialog=root.querySelector(".fm-gallery-dialog"),stage=root.querySelector(".fm-gallery-stage");
 assert.match(tiles[0].querySelector("button").getAttribute("aria-label"),/^Open Instagram player:/);assert.match(tiles[2].querySelector("button").getAttribute("aria-label"),/^Preview only:/);
 tiles[0].querySelector("button").fire("click");assert.equal(x.mountCalls.length,0);x.consent(true);await x.settle();
 assert.equal(x.mountCalls.length,1);assert.equal(dialog.getAttribute("data-fm-playback"),"embed");assert.equal(dialog.getAttribute("data-fm-autoplay"),"provider-controlled");assert.equal(root.querySelectorAll(".fm-gallery-native").length,1);assert.equal(root.querySelectorAll("video").length,0);
 assert.equal(tiles[0].querySelector("img").getAttribute("src"),items[0].thumbnail_url);
 stage.scrollTop=stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,10));
 assert.equal(x.mountCalls.at(-1),items[2].url);assert.equal(root.querySelectorAll(".fm-gallery-native").length,1);assert.equal(x.mountCalls.length,2);
 stage.scrollTop=2*stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,10));
 assert.equal(root.querySelectorAll(".fm-gallery-native").length,0);assert.equal(dialog.getAttribute("data-fm-playback"),"source");assert.equal(x.mountCalls.length,2);
 assert.equal(root.querySelector(".fm-gallery-provider-source-link"),null);assert.ok(root.querySelector(".fm-gallery-stay-hint"));
 x.consent(false);assert.equal(root.querySelectorAll(".fm-gallery-native").length,0);
 x.win.history.back();assert.equal(dialog.hidden,true);assert.equal(root.querySelectorAll(".fm-gallery-native").length,0);
});
test("Hybrid prefers native playback and uses provider fallback only on a native failure",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([v10Entry]),"production",embedFixture(v10Items.map(embedRecord)));await x.settle();x.consent(true);
 const root=x.doc.root;root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 assert.equal(root.querySelectorAll("video").length,1);assert.equal(x.mountCalls.length,0);assert.equal(root.querySelector("video").muted,true);
 root.querySelector("video").fire("error");await x.settle();assert.equal(root.querySelectorAll("video").length,0);assert.equal(root.querySelectorAll(".fm-gallery-native").length,1);assert.equal(x.mountCalls.length,1);
 x.win.fire("online");await x.settle();assert.equal(x.mountCalls.length,1);x.win.history.back();
});
test("Hybrid reduced motion offers manual provider load and frame failure stays inside the gallery, not an autoplay claim",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"production",embedFixture([embedRecord(v10Items[0])]));await x.settle();x.consent(true);x.reduced(true);x.failEmbed(true);
 const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog");root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 assert.equal(x.mountCalls.length,0);root.querySelector(".fm-gallery-v11-embed-button").fire("click");await x.settle();
 assert.equal(x.mountCalls.length,1);assert.equal(root.querySelectorAll(".fm-gallery-native").length,0);assert.equal(dialog.getAttribute("data-fm-playback"),"source");assert.equal(dialog.getAttribute("data-fm-autoplay"),null);assert.equal(root.querySelector(".fm-gallery-provider-source-link"),null);assert.ok(root.querySelector(".fm-gallery-stay-hint"));
 x.win.fire("online");await x.settle();assert.equal(x.mountCalls.length,1);x.win.history.back();
});
test("Catalog autoplay reuses the same video element across visible sources without accumulating handlers",async()=>{
 const entries=[v10Entry,{...v10Entry,id:v10Items[1].id,source_url:v10Items[1].url,stream_url:"https://media.example.test/second.mp4"}];
 const x=fake("#/gallery","",v10Items,null,v10Registry(entries),"production");await x.settle();x.consent(true);
 const root=x.doc.root,tile=root.querySelector(".fm-gallery-tile").querySelector("button");
 tile.fire("click");const v=root.querySelector("video"),stage=root.querySelector(".fm-gallery-stage");
 assert.ok(v);assert.equal(v.defaultMuted,true);assert.equal(v.paused,false);
 assert.equal(v.muted,true);assert.equal(root.querySelector(".fm-gallery-v10-mute"),null);
 v.muted=false;v.fire("volumechange");assert.equal(v.muted,true);
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-autoplay"),"playing");
 stage.scrollTop=stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,10));
 assert.equal(root.querySelector("video"),v);assert.equal(v.getAttribute("src"),entries[1].stream_url);assert.equal(v.paused,false);
 assert.equal(v.muted,true);assert.equal(v.listeners.volumechange.length,1);
 assert.equal(v.listeners.playing.length,1);assert.equal(v.listeners.error.length,1);assert.equal(v.listeners.click.length,1);
 x.win.history.back();assert.equal(v.getAttribute("src"),null);assert.equal(v.paused,true);assert.equal(v.listeners.playing.length,0);
 assert.equal(v.listeners.volumechange.length,0);
});
test("A browser autoplay denial keeps the source and explicit retry available",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([v10Entry]),"production");await x.settle();x.consent(true);
 const make=x.doc.createElement;x.doc.createElement=t=>{const el=make(t);if(t==="video"){const normal=el.play;let allowed=false;el.play=()=>allowed?normal():Promise.reject(Object.assign(Error("autoplay denied"),{name:"NotAllowedError"}));el.allowGesture=()=>{allowed=true;};}return el;};
 x.doc.root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 const root=x.doc.root,v=root.querySelector("video"),dialog=root.querySelector(".fm-gallery-dialog"),play=root.querySelector(".fm-gallery-v10-play");
 assert.equal(v.getAttribute("src"),v10Entry.stream_url);assert.equal(dialog.getAttribute("data-fm-playback"),"native");
 assert.equal(dialog.getAttribute("data-fm-autoplay"),"gesture-required");assert.equal(play.hidden,false);
 v.allowGesture();play.fire("click");await x.settle();assert.equal(dialog.getAttribute("data-fm-autoplay"),"playing");assert.equal(play.hidden,true);
 x.win.history.back();
});

test("Public hybrid sorts current authorized native streams first, then manual embeds, then previews, retaining original within-tier order",async()=>{
 const items=Array.from({length:30},(_,i)=>({id:"Priority_"+i,url:"https://www.instagram.com/reel/Priority_"+i+"/",categories:["birds"],title:"Clip "+i,thumbnail_url:"https://scontent.cdninstagram.com/"+i+".jpg"}));
 const e=(i)=>({...v10Entry,id:items[i].id,source_url:items[i].url,stream_url:"https://media.example.test/"+i+".mp4"});
 const x=fake("#/gallery/birds","",items,null,v10Registry([e(29),e(3)]),"production",embedFixture([embedRecord(items[5]),embedRecord(items[1])]));
 await x.settle();x.consent(true);
 const root=x.doc.root,labels=()=>root.querySelectorAll(".fm-gallery-tile").map(t=>t.querySelector(".fm-gallery-tile-label").textContent),slides=()=>root.querySelectorAll(".fm-gallery-v11-slide").map(s=>s.getAttribute("aria-label"));
 assert.deepEqual(labels().slice(0,6),["Clip 3","Clip 29","Clip 1","Clip 5","Clip 0","Clip 2"]);
 assert.deepEqual(slides().slice(0,6),labels().slice(0,6));assert.equal(labels().length,24);
 root.querySelector(".fm-gallery-more").fire("click");assert.equal(labels().length,30);
 root.querySelectorAll(".fm-gallery-tile")[2].querySelector("button").fire("click");await x.settle();
 const f=root.querySelector("iframe");assert.ok(f);assert.equal(f.getAttribute("src"),items[1].url+"embed/?cr=1&v=14&wp=658");
 assert.equal(f.getAttribute("sandbox"),"allow-scripts allow-same-origin allow-presentation");assert.equal(f.getAttribute("allow"),"fullscreen");
 assert.equal(root.querySelector(".fm-gallery-provider-hint"),null);assert.ok(root.querySelector(".fm-gallery-contained"));
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-playback"),"embed");
 assert.equal(root.querySelector(".fm-gallery-dialog-original"),null);
 x.setPlayback(v10Registry([e(0),e(3)]));x.win.fire("online");await x.settle();await x.settle();
 assert.deepEqual(slides().slice(0,4),["Clip 3","Clip 29","Clip 1","Clip 5"]);
 x.win.history.back();assert.deepEqual(labels().slice(0,5),["Clip 0","Clip 3","Clip 1","Clip 5","Clip 2"]);assert.deepEqual(slides(),labels());
 assert.equal(root.querySelectorAll("iframe").length,0);assert.equal(root.querySelectorAll("video").length,0);
});
test("Contained provider URLs accept exact official public permalinks only",()=>{
 const {containedEmbedUrl}=require("../../assets/feelmalawi-stories/widget.js");
 assert.equal(containedEmbedUrl("https://www.instagram.com/p/Test_abc/"),"https://www.instagram.com/p/Test_abc/embed/?cr=1&v=14&wp=658");
 for(const bad of ["https://example.test/reel/Test_abc/","https://www.instagram.com/reel/Test_abc/?x=1","https://www.instagram.com/reel/Test_abc/embed/","https://instagram.com/reel/Test_abc/"])assert.equal(containedEmbedUrl(bad),null);
});

test("Opt-in provider permission trial delegates autoplay only to eligible active frames, never reports playing, and preserves default",async()=>{
 const items=Array.from({length:24},(_,i)=>({id:"Trial_"+i,url:"https://www.instagram.com/reel/Trial_"+i+"/",categories:["birds"],title:"Trial "+i,thumbnail_url:"https://scontent.cdninstagram.com/"+i+".jpg"}));
 const registry=embedFixture(items.map((item,i)=>i<12?embedRecord(item):{...embedRecord(item),status:i<14?"permission_denied":i<20?"provider_link_only":"audio_review_required"}));
 const trial=fake("#/gallery","",items,null,v10Registry([]),"v12-embed&fm-gallery-autoplay=1",registry);await trial.settle();
 const root=trial.doc.root,dialog=root.querySelector(".fm-gallery-dialog"),stage=root.querySelector(".fm-gallery-stage");
 assert.equal(root.querySelector(".fm-video-gallery").getAttribute("data-fm-gallery-autoplay-trial"),"permission-only");
 assert.equal(root.querySelectorAll(".fm-gallery-tile").length,24);
 root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");assert.equal(trial.mountCalls.length,0);
 trial.consent(true);await trial.settle();
 for(let i=0;i<24;i++){
   if(i){stage.scrollTop=i*stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,5));}
   const frames=root.querySelectorAll("iframe");
   if(i<12){assert.equal(frames.length,1);assert.equal(frames[0].getAttribute("allow"),"autoplay; fullscreen");assert.equal(frames[0].getAttribute("src"),items[i].url+"embed/?cr=1&v=14&wp=658");assert.equal(dialog.getAttribute("data-fm-autoplay"),"provider-permitted-unverified");}
   else{assert.equal(frames.length,0);assert.equal(dialog.getAttribute("data-fm-autoplay"),null);assert.ok(root.querySelector(".fm-gallery-stay-hint"));}
   assert.equal(root.querySelectorAll("video").length,0);
 }
 trial.consent(false);trial.win.history.back();assert.equal(root.querySelectorAll("iframe").length,0);
 const control=fake("#/gallery","",items,null,v10Registry([]),"production",registry);await control.settle();control.consent(true);control.doc.root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await control.settle();
 assert.equal(control.doc.root.querySelector("iframe").getAttribute("allow"),"fullscreen");
 assert.equal(control.doc.root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-autoplay"),"provider-controlled");control.win.history.back();
});
test("Permission experiment respects reduced motion and manual load never delegates autoplay",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-autoplay=1",embedFixture([embedRecord(v10Items[0])]));
 await x.settle();x.consent(true);x.reduced(true);
 const root=x.doc.root;root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 assert.equal(root.querySelector("iframe"),null);
 root.querySelector(".fm-gallery-v11-embed-button").fire("click");await x.settle();
 assert.equal(root.querySelector("iframe").getAttribute("allow"),"fullscreen");
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-autoplay"),"provider-controlled");x.win.history.back();
});

test("Legacy feed link opens the intact 24-card wall first; tile tap loads the active iframe eagerly and scrolls, Back restores the wall",async()=>{
 const items=Array.from({length:24},(_,i)=>({id:"Feed_"+i,url:"https://www.instagram.com/reel/Feed_"+i+"/",categories:["birds"],title:"Feed "+i,thumbnail_url:"https://scontent.cdninstagram.com/"+i+".jpg"}));
 const registry=embedFixture(items.map((item,i)=>i<12?embedRecord(item):{...embedRecord(item),status:"provider_link_only"}));
 const x=fake("#/gallery","",items,null,v10Registry([]),"v12-embed&fm-gallery-feed=1",registry);await x.settle();
 const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog"),stage=root.querySelector(".fm-gallery-stage");
 assert.equal(root.querySelector(".fm-video-gallery").getAttribute("data-fm-gallery-entry"),null);
 assert.equal(dialog.hidden,true);assert.equal(x.mountCalls.length,0);assert.equal(root.querySelectorAll(".fm-gallery-tile").length,24);
 x.consent(true);await x.settle();
 assert.equal(dialog.hidden,true);assert.equal(x.mountCalls.length,0);assert.equal(root.querySelectorAll("iframe").length,0);
 root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 assert.equal(dialog.hidden,false);assert.equal(dialog.getAttribute("data-fm-history"),"registered");assert.equal(stage.scrollTop,0);
 for(let i=0;i<24;i++){
   if(i){stage.scrollTop=i*stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,5));}
   const frames=root.querySelectorAll("iframe");
   if(i<12){assert.equal(frames.length,1);assert.equal(frames[0].getAttribute("src"),items[i].url+"embed/?cr=1&v=14&wp=658");assert.equal(frames[0].getAttribute("loading"),"eager");assert.equal(frames[0].getAttribute("allow"),"fullscreen");assert.equal(dialog.getAttribute("data-fm-autoplay"),"provider-controlled");assert.equal(root.querySelector(".fm-gallery-v11-embed-button"),null);}
   else{assert.equal(frames.length,0);assert.ok(root.querySelector(".fm-gallery-stay-hint"));}
   assert.equal(root.querySelectorAll("video").length,0);
 }
 x.win.history.back();assert.equal(dialog.hidden,true);assert.equal(root.querySelectorAll("iframe").length,0);
 x.win.fire("fm-external-media-change");await x.settle();assert.equal(dialog.hidden,true);assert.equal(x.mountCalls.length,12);
 assert.deepEqual(root.querySelectorAll(".fm-gallery-tile").map(t=>t.querySelector("img").getAttribute("src")),items.map(i=>i.thumbnail_url));
 // The user can still explicitly choose a card from the restored wall.
 root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();assert.equal(dialog.hidden,false);x.win.history.back();
});
test("Legacy feed link stays wall-first with reduced-motion, Data Saver, preview-only categories and the previous combined trial link",async()=>{
 const registry=embedFixture([embedRecord(v10Items[0])]);
 const reduced=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-feed=1&fm-gallery-autoplay=1",registry);
 await reduced.settle();reduced.reduced(true);reduced.consent(true);await reduced.settle();
 assert.equal(reduced.doc.root.querySelector(".fm-gallery-dialog").hidden,true);assert.equal(reduced.mountCalls.length,0);
 assert.equal(reduced.doc.root.querySelector(".fm-video-gallery").getAttribute("data-fm-gallery-autoplay-trial"),null);
 reduced.doc.root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await reduced.settle();reduced.doc.root.querySelector(".fm-gallery-v11-embed-button").fire("click");await reduced.settle();
 assert.equal(reduced.doc.root.querySelector("iframe").getAttribute("allow"),"fullscreen");reduced.win.history.back();
 const save=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-feed=1",registry);await save.settle();save.win.navigator.connection={saveData:true};save.consent(true);await save.settle();assert.equal(save.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
 const preview=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-feed=1",embedFixture([]));await preview.settle();preview.consent(true);await preview.settle();assert.equal(preview.doc.root.querySelector(".fm-gallery-dialog").hidden,true);assert.equal(preview.doc.root.querySelectorAll("iframe").length,0);
});
test("Stable gallery never opens automatically after consent",async()=>{
 const normal=fake("#/gallery","",v10Items,null,v10Registry([]),"production",embedFixture([embedRecord(v10Items[0])]));await normal.settle();normal.consent(true);await normal.settle();assert.equal(normal.doc.root.querySelector(".fm-gallery-dialog").hidden,true);assert.equal(normal.mountCalls.length,0);assert.equal(normal.doc.root.querySelector(".fm-video-gallery").getAttribute("data-fm-gallery-entry"),null);
});


test("Compact provider trial scales the entire active frame, never opens the wall automatically, and detaches resize handler",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-compact=qa",embedFixture([embedRecord(v10Items[0])]));
 await x.settle();x.consent(true);await x.settle();
 const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog");
 assert.equal(dialog.hidden,true);assert.equal(x.mountCalls.length,0);
 const old=x.doc.createElement;x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=378;el.clientHeight=660;}return el;};
 root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 const host=root.querySelector(".fm-gallery-contained"),frame=host.querySelector("iframe");
 assert.equal(host.getAttribute("data-fm-scaled"),"true");
 assert.equal(frame.style.width,"504px");assert.equal(frame.style.height,"880px");
 assert.equal(frame.style.transform,"scale(0.75)");assert.equal(frame.getAttribute("allow"),"fullscreen");
 assert.equal(root.querySelectorAll("iframe").length,1);assert.equal(x.win.listeners.resize.length,2);
 host.clientWidth=658;x.win.fire("resize");assert.equal(host.getAttribute("data-fm-scaled"),null);assert.equal(frame.style.transform,"");
 x.win.history.back();assert.equal(dialog.hidden,true);assert.equal(root.querySelectorAll("iframe").length,0);assert.equal(x.win.listeners.resize.length,1);
});
test("Compact QA control and default leave frame geometry untouched",async()=>{
 for(const mode of ["production","v12-embed&fm-gallery-compact=control"]){
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),mode,embedFixture([embedRecord(v10Items[0])]));await x.settle();x.consent(true);await x.settle();
 const root=x.doc.root;assert.equal(root.querySelector(".fm-gallery-dialog").hidden,true);
 root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 assert.equal(root.querySelector("iframe").style.transform,undefined);assert.equal(root.querySelector(".fm-gallery-contained").getAttribute("data-fm-scaled"),null);
 x.win.history.back();
 }
});


test("Max cinema uses measured portrait layout and keeps provider attribution and a reversible same-frame toggle",async()=>{
 const data={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=qa",embedFixture([{...embedRecord(v10Items[0]),cinema_layout:data},embedRecord(v10Items[1])]));
 await x.settle();x.consent(true);await x.settle();
 const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog");
 assert.equal(dialog.hidden,true);assert.equal(x.mountCalls.length,0);
 const old=x.doc.createElement;x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=378;el.clientHeight=660;}return el;};
 root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 const host=root.querySelector(".fm-gallery-contained"),frame=host.querySelector("iframe"),toggle=root.querySelector(".fm-gallery-cinema-toggle"),credit=root.querySelector(".fm-gallery-cinema-credit");
 assert.equal(host.getAttribute("data-fm-cinema-focus"),"true");assert.equal(frame.style.width,"658px");assert.equal(frame.style.height,"1200px");
 assert.equal(credit.textContent,"@Creator · Instagram");assert.equal(credit.hidden,false);assert.equal(toggle.hidden,false);
 assert.equal(toggle.textContent,"Full player");assert.equal(frame.getAttribute("allow"),"fullscreen");
 host.scrollTop=108;host.scrollLeft=15;toggle.fire("click");assert.equal(host.scrollTop,0);assert.equal(host.scrollLeft,0);assert.equal(host.getAttribute("data-fm-cinema-focus"),null);assert.equal(frame.style.transform,"scale(0.75)");assert.equal(root.querySelector("iframe"),frame);assert.equal(x.mountCalls.length,1);
 toggle.fire("click");assert.equal(host.getAttribute("data-fm-cinema-focus"),"true");assert.equal(root.querySelector("iframe"),frame);
 const stage=root.querySelector(".fm-gallery-stage");stage.scrollTop=stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,10));
 assert.equal(root.querySelectorAll("iframe").length,1);assert.equal(root.querySelector(".fm-gallery-contained").getAttribute("data-fm-cinema-focus"),null);assert.equal(toggle.hidden,true);assert.equal(credit.hidden,true);
 x.win.history.back();assert.equal(dialog.hidden,true);assert.equal(root.querySelectorAll("iframe").length,0);
});
test("Cinema geometry covers maximum portrait without changing aspect; reject unknown and unapproved layouts",()=>{
 const {normalizeCinemaLayouts,cinemaZoom}=require("../../assets/feelmalawi-stories/widget.js");
 const l={author:"@Creator",ratio:16/9,box:1.25,header:54};
 const z=cinemaZoom(378,660,l);const imageH=z.logicalWidth*l.box*z.scale,imageW=imageH/l.ratio;
 assert.ok(Math.abs(imageH-660)<1e-8);assert.ok(imageW<=378);assert.ok(imageW>370);assert.equal(cinemaZoom(0,660,l),null);
 const o={id:"X",cinema_layout:{evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54}};
 assert.equal(normalizeCinemaLayouts({items:[o]},new Map()).size,0);
 assert.equal(normalizeCinemaLayouts({items:[o,o]},new Map([["X","known"]])).size,0);
 assert.equal(normalizeCinemaLayouts({items:{}},new Map()).size,0);
 assert.equal(normalizeCinemaLayouts({items:[{...o,cinema_layout:{...o.cinema_layout,cover_ratio:1}}]},new Map([["X","known"]])).size,0);
 assert.equal(normalizeCinemaLayouts({items:[o]},new Map([["X","known"]])).size,1);
});

test("Direct Play opt-in keeps all wall cards, uses one visible original iframe, and expands the same node on focus",async()=>{
 const data={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-direct-tap=1",embedFixture([{...embedRecord(v10Items[0]),cinema_layout:data},embedRecord(v10Items[1])]));
 await x.settle();
 const root=x.doc.root,panel=root.querySelector(".fm-directtap-panel"),host=root.querySelector(".fm-directtap-host");
 assert.ok(panel);assert.equal(root.querySelectorAll(".fm-gallery-tile").length,2);
 assert.equal(root.querySelector(".fm-gallery-dialog").hidden,true);
 assert.equal(root.querySelectorAll("iframe").length,0);
 x.consent(true);await x.settle();assert.equal(root.querySelectorAll("iframe").length,0);
 host.clientWidth=150;host.clientHeight=266;
 x.observers.forEach(o=>o.cb([{target:panel,isIntersecting:true,intersectionRatio:1}]));
 const frame=host.querySelector("iframe");assert.ok(frame);assert.equal(root.querySelectorAll("iframe").length,1);assert.equal(x.mountCalls.length,1);
 assert.equal(frame.getAttribute("allow"),"fullscreen");
 assert.equal(panel.getAttribute("data-fm-directtap-expanded"),null);
 x.doc.activeElement=frame;x.win.fire("blur");
 await new Promise(r=>setTimeout(r,760));
 assert.equal(panel.getAttribute("data-fm-directtap-expanded"),"true");assert.equal(panel.getAttribute("data-fm-directtap-signal"),"frame-focus");assert.equal(host.querySelector("iframe"),frame);assert.equal(x.mountCalls.length,1);
 root.querySelector(".fm-directtap-full").fire("click");assert.equal(host.querySelector("iframe"),frame);assert.equal(x.mountCalls.length,1);
 root.querySelector(".fm-directtap-back").fire("click");assert.equal(panel.hidden,true);assert.equal(root.querySelectorAll("iframe").length,0);
 assert.equal(root.querySelectorAll(".fm-gallery-tile").length,2);
 root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");await x.settle();
 assert.equal(root.querySelectorAll("iframe").length,1);assert.equal(root.querySelector(".fm-gallery-dialog").hidden,false);
 x.win.history.back();assert.equal(root.querySelectorAll("iframe").length,0);
});

test("Direct Play panel is absent from ordinary and MAX CINEMA routes; revoking consent unloads trial",async()=>{
 const data={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture([{...embedRecord(v10Items[0]),cinema_layout:data}]);
 for(const mode of ["production","v12-embed&fm-gallery-max=1","v12-embed&fm-gallery-direct-tap=1"]){
  const x=fake("#/gallery","",v10Items,null,v10Registry([]),mode,registry);await x.settle();x.consent(true);await x.settle();
  assert.equal(x.doc.root.querySelector(".fm-directtap-panel"),null);assert.equal(x.doc.root.querySelectorAll("iframe").length,0);
 }
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-direct-tap=1",registry);await x.settle();x.consent(true);
 const panel=x.doc.root.querySelector(".fm-directtap-panel");x.observers.forEach(o=>o.cb([{target:panel,isIntersecting:true,intersectionRatio:1}]));
 assert.equal(x.doc.root.querySelectorAll("iframe").length,1);
 x.consent(false);assert.equal(x.doc.root.querySelectorAll("iframe").length,0);assert.equal(panel.hidden,true);
});

test("Integrated One Tap preserves the original wall and the actual focused iframe on player entry, then releases it on scroll",async()=>{
 const data={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1",embedFixture([{...embedRecord(v10Items[0]),cinema_layout:data},embedRecord(v10Items[1])]));
 await x.settle();
 const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog"),tiles=root.querySelectorAll(".fm-gallery-tile");
 assert.equal(tiles.length,v10Items.length);assert.equal(dialog.hidden,true);assert.equal(root.querySelector(".fm-directtap-panel"),null);
 assert.equal(root.querySelectorAll("iframe").length,0);
 const old=x.doc.createElement;x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=378;el.clientHeight=660;}return el;};
 for(const a of tiles)a.getBoundingClientRect=()=>({left:20,top:100,width:125,height:220});
 x.consent(true);x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));
 const hosts=root.querySelectorAll(".fm-direct-live-host"),frame=hosts[0].querySelector("iframe"),src=frame.getAttribute("src");
 assert.equal(hosts.length,2);assert.equal(dialog.hidden,true);assert.equal(x.mountCalls.length,2);
 x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(dialog.hidden,false);assert.equal(dialog.getAttribute("data-fm-direct-entry"),"retained");assert.equal(dialog.getAttribute("data-fm-direct-signal"),"frame-focus");
 assert.equal(root.querySelectorAll("iframe").length,1);assert.equal(root.querySelector("iframe"),frame);assert.equal(frame.getAttribute("src"),src);assert.equal(frame.parent,hosts[0]);
 assert.equal(hosts[0].getAttribute("data-fm-direct-live"),"cinema");assert.equal(x.mountCalls.length,2);
 root.querySelector(".fm-gallery-cinema-toggle").fire("click");assert.equal(root.querySelector("iframe"),frame);
 const stage=root.querySelector(".fm-gallery-stage");stage.scrollTop=stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,20));
 assert.equal(root.querySelectorAll(".fm-direct-live-host").length,0);assert.notEqual(root.querySelector("iframe"),frame);
 x.win.history.back();assert.equal(dialog.hidden,true);assert.equal(root.querySelectorAll(".fm-gallery-tile").length,tiles.length);
 x.consent(false);assert.equal(root.querySelectorAll("iframe").length,0);
});

test("Integrated wall loads at most six visible approved embeds and removes offscreen frames",async()=>{
 const items=Array.from({length:9},(_,i)=>({id:"Fake_"+String(i).padStart(3,"0"),url:"https://www.instagram.com/reel/Fake_"+String(i).padStart(3,"0")+"/",categories:["birds"]}));
 const x=fake("#/gallery","",items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1",embedFixture(items.slice(0,8).map(embedRecord)));await x.settle();x.consent(true);
 const root=x.doc.root,tiles=root.querySelectorAll(".fm-gallery-tile");
 for(const a of tiles)a.getBoundingClientRect=()=>({left:20,top:100,width:125,height:220});
 x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));
 assert.equal(root.querySelectorAll("iframe").length,6);
 x.doc.activeElement=root.querySelector("iframe");
 x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:false,intersectionRatio:0}))));
 assert.equal(root.querySelectorAll("iframe").length,0);
 x.observers.forEach(o=>o.cb([{target:tiles[8],isIntersecting:true,intersectionRatio:1}]));
 assert.equal(root.querySelectorAll("iframe").length,0);
 x.consent(false);
});

test("One Tap Swipe changes only the hit-test mode after genuine frame focus, preserving the iframe and restoring controls",async()=>{
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const square={evidence:"visible_embed_geometry",logical_width:320,content_width:305,media_box_ratio:1,header_px:54};
 const registry=embedFixture([{...embedRecord(v10Items[0]),cinema_layout:portrait},{...embedRecord(v10Items[1]),wall_layout:square}]);
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=1",registry);await x.settle();
 const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog"),tiles=root.querySelectorAll(".fm-gallery-tile");
 const old=x.doc.createElement;x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=378;el.clientHeight=660;}return el;};
 for(const a of tiles)a.getBoundingClientRect=()=>({left:20,top:100,width:125,height:166});
 x.consent(true);x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));
 const hosts=root.querySelectorAll(".fm-direct-live-host"),frame=hosts[0].querySelector("iframe"),src=frame.getAttribute("src");
 assert.equal(hosts.length,2);assert.equal(dialog.hidden,true);assert.equal(tiles[0].querySelector("button").hidden,false);
 assert.equal(tiles[0].querySelector("button").getAttribute("aria-hidden"),"true");
 const secondFrame=hosts[1].querySelector("iframe");
 assert.equal(secondFrame.style.width,"320px");
 assert.equal(secondFrame.style.transform,"translate(-25.5px,-29.39016393442623px) scale(0.5442622950819672)");
 x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(dialog.getAttribute("data-fm-swipe-state"),"scroll");
 assert.equal(hosts[0].getAttribute("data-fm-swipe-state"),"scroll");
 assert.equal(root.querySelector("iframe"),frame);assert.equal(frame.getAttribute("src"),src);assert.equal(x.mountCalls.length,2);
 const toggle=root.querySelector(".fm-gallery-swipe-toggle"),full=root.querySelector(".fm-gallery-cinema-toggle");
 assert.equal(toggle.textContent,"Controls");assert.equal(root.querySelector(".fm-gallery-swipe-hint").hidden,false);
 toggle.fire("click");assert.equal(dialog.getAttribute("data-fm-swipe-state"),"controls");assert.equal(root.querySelector("iframe"),frame);
 toggle.fire("click");assert.equal(dialog.getAttribute("data-fm-swipe-state"),"scroll");
 full.fire("click");assert.equal(dialog.getAttribute("data-fm-swipe-state"),"controls");full.fire("click");assert.equal(dialog.getAttribute("data-fm-swipe-state"),"scroll");
 const stage=root.querySelector(".fm-gallery-stage");stage.scrollTop=stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,20));
 const next=root.querySelector("iframe");assert.notEqual(next,frame);assert.equal(root.querySelectorAll("iframe").length,1);assert.equal(root.querySelectorAll(".fm-gallery-gesture-gutter").length,4);
 assert.equal(root.querySelectorAll(".fm-gallery-gesture-top").length,1);assert.equal(dialog.getAttribute("data-fm-swipe-state"),"ready");
 x.doc.activeElement=next;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(dialog.getAttribute("data-fm-swipe-state"),"scroll");assert.equal(root.querySelector("iframe"),next);
 x.consent(false);assert.equal(dialog.getAttribute("data-fm-swipe-state"),null);assert.equal(root.querySelectorAll("iframe").length,0);assert.equal(toggle.hidden,true);
 x.win.history.back();assert.equal(dialog.hidden,true);assert.equal(tiles[0].querySelector("button").getAttribute("aria-hidden"),null);
});

test("Wall geometry supports verified square and 4:5 formats without granting new embed permission",()=>{
 const {normalizeWallLayouts,wallCrop}=require("../../assets/feelmalawi-stories/widget.js");
 const l={evidence:"visible_embed_geometry",logical_width:320,content_width:305,media_box_ratio:1.25,header_px:54};
 const e={id:"X",wall_layout:l};
 assert.equal(normalizeWallLayouts({items:[e]},new Map()).size,0);
 assert.equal(normalizeWallLayouts({items:[e,e]},new Map([["X","known"]])).size,0);
 assert.equal(normalizeWallLayouts({items:[{...e,wall_layout:{...l,media_box_ratio:2}}]},new Map([["X","known"]])).size,0);
 const map=normalizeWallLayouts({items:[e]},new Map([["X","known"]]));
 const box=map.get("X"),z=wallCrop(118,166,box);
 assert.ok(box.contentWidth*z.scale>=118);assert.ok(box.contentWidth*box.box*z.scale>=166);
 assert.ok(z.y+box.header*z.scale<=0);assert.ok(z.y+(box.header+box.contentWidth*box.box)*z.scale>=165.999);
});

test("Swipe trial leaves unmeasured, eligible clips as original covers with the standard in-site player",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=1",embedFixture([embedRecord(v10Items[0])]));
 await x.settle();x.consent(true);const root=x.doc.root,tiles=root.querySelectorAll(".fm-gallery-tile");
 x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));
 assert.equal(root.querySelectorAll("iframe").length,0);assert.equal(tiles[0].querySelector("button").hidden,false);
 tiles[0].querySelector("button").fire("click");assert.equal(root.querySelectorAll("iframe").length,1);
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-swipe-state"),"ready");
 root.querySelector(".fm-gallery-swipe-toggle").fire("click");assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-swipe-state"),"scroll");
 x.win.history.back();assert.equal(root.querySelectorAll("iframe").length,0);
});

test("explicit iOS touch plane keeps retained one-tap iframe alive during a real drag, snaps forward, and restores controls",async()=>{
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(v10Items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=2",registry);await x.settle();
 const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog"),tiles=root.querySelectorAll(".fm-gallery-tile");
 const old=x.doc.createElement;x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=378;el.clientHeight=660;}return el;};
 for(const a of tiles)a.getBoundingClientRect=()=>({left:20,top:100,width:125,height:166});
 x.consent(true);x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));
 const initial=root.querySelector("iframe"),src=initial.getAttribute("src");
 x.doc.activeElement=initial;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 const plane=root.querySelector(".fm-gallery-touch-plane"),stage=root.querySelector(".fm-gallery-stage");
 assert.equal(plane.getAttribute("data-mode"),"scroll");assert.notEqual(plane.parent,dialog);assert.equal(root.querySelector("iframe"),initial);
 const point=(y,x=190)=>({identifier:4,clientX:x,clientY:y});let cancelled=0;
 plane.fire("touchstart",{touches:[point(510)],cancelable:true,preventDefault(){cancelled++;}});
 plane.fire("touchmove",{touches:[point(410)],cancelable:true,preventDefault(){cancelled++;}});
 assert.equal(stage.scrollTop,100);assert.equal(stage.style.scrollSnapType,"none");
 stage.fire("scroll");await new Promise(r=>setTimeout(r,20));
 assert.equal(root.querySelector("iframe"),initial);assert.equal(initial.getAttribute("src"),src);
 plane.fire("touchmove",{touches:[point(150)],cancelable:true,preventDefault(){cancelled++;}});
 assert.equal(stage.scrollTop,360);stage.fire("scroll");await new Promise(r=>setTimeout(r,20));assert.equal(root.querySelector("iframe"),initial);
 plane.fire("touchend",{changedTouches:[point(150)],cancelable:true,preventDefault(){cancelled++;}});
 await new Promise(r=>setTimeout(r,25));assert.equal(stage.scrollTop,stage.clientHeight);assert.ok(cancelled>=4);
 assert.notEqual(root.querySelector("iframe"),initial);assert.equal(root.querySelectorAll("iframe").length,1);
 const next=root.querySelector(".fm-gallery-touch-plane");assert.equal(next.getAttribute("data-mode"),"ready");
 // A ready slide leaves the center Play hole exposed but supports peripheral swipe back.
 next.fire("touchstart",{touches:[point(100,30)],cancelable:true});
 next.fire("touchmove",{touches:[point(250,30)],cancelable:true});
 assert.equal(stage.scrollTop,stage.clientHeight-150);
 next.fire("touchend",{changedTouches:[point(250,30)],cancelable:true});await new Promise(r=>setTimeout(r,25));
 assert.equal(stage.scrollTop,0);assert.equal(root.querySelectorAll("iframe").length,1);
 const backPlane=root.querySelector(".fm-gallery-touch-plane");
 root.querySelector(".fm-gallery-swipe-toggle").fire("click");assert.equal(backPlane.getAttribute("data-mode"),"scroll");
 root.querySelector(".fm-gallery-swipe-toggle").fire("click");assert.equal(backPlane.getAttribute("data-mode"),"controls");
 x.consent(false);assert.equal(root.querySelector(".fm-gallery-touch-plane"),null);assert.equal(root.querySelector("iframe"),null);
});

test("explicit touch plane inside a modal preserves an unplayed center and cancels short or interrupted gestures",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=2",embedFixture(v10Items.map(embedRecord)));
 await x.settle();x.consent(true);const root=x.doc.root;root.querySelector(".fm-gallery-tile").querySelector("button")?.fire("click");
 // In catalog fixtures the tile itself is the button.
 if(root.querySelector(".fm-gallery-dialog").hidden)root.querySelector(".fm-gallery-tile").fire("click");
 const dialog=root.querySelector(".fm-gallery-dialog"),plane=root.querySelector(".fm-gallery-touch-plane"),stage=root.querySelector(".fm-gallery-stage");
 assert.equal(plane.parent,dialog);assert.equal(plane.getAttribute("data-mode"),"ready");
 const p=(y,x=25)=>({identifier:1,clientX:x,clientY:y});
 plane.fire("touchstart",{touches:[p(355)],cancelable:true});plane.fire("touchmove",{touches:[p(325)],cancelable:true});assert.equal(stage.scrollTop,30);
 plane.fire("touchend",{changedTouches:[p(325)],cancelable:true});await new Promise(r=>setTimeout(r,15));assert.equal(stage.scrollTop,0);
 plane.fire("touchstart",{touches:[p(455)],cancelable:true});plane.fire("touchmove",{touches:[p(150)],cancelable:true});assert.equal(stage.scrollTop,305);
 plane.fire("touchcancel");await new Promise(r=>setTimeout(r,15));assert.equal(stage.scrollTop,0);assert.equal(root.querySelector(".fm-gallery-touch-plane"),plane);
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-touch-plane"),null);assert.equal(stage.style.scrollSnapType,"");
});

test("Motion 3 eases the real stage to the next snap, retains the actual prewarmed iframe without a new navigation, and bounds warm frames",async()=>{
 const items=[...v10Items,{id:"Fake_THREE",url:"https://www.instagram.com/reel/Fake_THREE/",categories:["birds"]}];
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const x=fake("#/gallery","",items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=3",embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait}))));
 await x.settle();const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog"),tiles=root.querySelectorAll(".fm-gallery-tile");
 const old=x.doc.createElement;x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=378;el.clientHeight=660;}return el;};
 for(const a of tiles)a.getBoundingClientRect=()=>({left:20,top:100,width:125,height:166});
 x.consent(true);x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));
 const first=root.querySelector(".fm-direct-live-host").querySelector("iframe");x.doc.activeElement=first;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 const warmHost=root.querySelector(".fm-gallery-prewarm"),warm=warmHost.querySelector("iframe"),warmParent=warmHost.parent,src=warm.getAttribute("src");
 assert.equal(warmHost.getAttribute("data-fm-warm-index"),"1");assert.equal(root.querySelectorAll("iframe").length,2);
 assert.equal(warm.getAttribute("allow"),"fullscreen");assert.equal(warmHost.inert,true);
 const plane=root.querySelector(".fm-gallery-touch-plane"),stage=root.querySelector(".fm-gallery-stage");
 const point=y=>({identifier:4,clientX:190,clientY:y});
 plane.fire("touchstart",{touches:[point(510)],cancelable:true});
 plane.fire("touchmove",{touches:[point(300)],cancelable:true});assert.equal(stage.scrollTop,210);
 assert.equal(root.querySelector(".fm-direct-live-host").style.transform,"translate3d(0,-210px,0)");
 plane.fire("touchend",{changedTouches:[point(300)],cancelable:true});
 assert.equal(stage.scrollTop,210);await new Promise(r=>setTimeout(r,80));assert.ok(stage.scrollTop>210&&stage.scrollTop<stage.clientHeight);
 assert.equal(root.querySelector(".fm-direct-live-host").querySelector("iframe"),first);
 await new Promise(r=>setTimeout(r,320));assert.equal(stage.scrollTop,stage.clientHeight);
 const adopted=root.querySelector(".fm-gallery-warm-active");assert.equal(adopted,warmHost);assert.equal(adopted.parent,warmParent);assert.equal(adopted.querySelector("iframe"),warm);assert.equal(warm.getAttribute("src"),src);
 assert.equal(x.mountCalls.filter(s=>s===items[1].url).length,2); // original wall + single prewarm, no activation reload
 assert.equal(warmHost.inert,false);assert.equal(dialog.getAttribute("data-fm-prewarmed-active"),"true");
 assert.equal(root.querySelector(".fm-gallery-touch-plane").getAttribute("data-mode"),"ready");
 assert.equal(root.querySelector(".fm-gallery-prewarm").getAttribute("data-fm-warm-index"),"2");assert.equal(root.querySelectorAll("iframe").length,2);
 // A real subsequent provider tap leaves its warmed document intact and re-enables all-area swipe.
 x.doc.activeElement=warm;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));assert.equal(root.querySelector(".fm-gallery-touch-plane").getAttribute("data-mode"),"scroll");
 assert.equal(root.querySelector(".fm-gallery-warm-active").querySelector("iframe"),warm);
 x.consent(false);assert.equal(root.querySelectorAll("iframe").length,0);assert.equal(root.querySelector(".fm-gallery-touch-plane"),null);assert.equal(dialog.getAttribute("data-fm-prewarmed-active"),null);
});

test("Motion 3 consent revocation during settle cancels animation and adjacent loading",async()=>{
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=3",embedFixture(v10Items.map(embedRecord)));
 await x.settle();x.consent(true);const root=x.doc.root;root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const plane=root.querySelector(".fm-gallery-touch-plane"),stage=root.querySelector(".fm-gallery-stage");
 const p=y=>({identifier:2,clientX:20,clientY:y});
 plane.fire("touchstart",{touches:[p(500)],cancelable:true});plane.fire("touchmove",{touches:[p(200)],cancelable:true});plane.fire("touchend",{changedTouches:[p(200)],cancelable:true});
 x.consent(false);await new Promise(r=>setTimeout(r,320));
 assert.equal(root.querySelectorAll("iframe").length,0);assert.equal(root.querySelector(".fm-gallery-touch-plane"),null);assert.equal(stage.style.scrollSnapType,"");
});

test("Motion 3 retains silent native autoplay for the next exact authorized source, with no Instagram prewarm",async()=>{
 const entries=[v10Entry,{...v10Entry,id:v10Items[1].id,source_url:v10Items[1].url,stream_url:"https://media.example.test/second.mp4"}];
 const x=fake("#/gallery","",v10Items,null,v10Registry(entries),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=3",embedFixture([]));
 await x.settle();x.consent(true);const root=x.doc.root;root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const stage=root.querySelector(".fm-gallery-stage"),video=root.querySelector("video");assert.ok(video);assert.equal(video.muted,true);assert.equal(video.paused,false);
 stage.scrollTop=stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,25));
 assert.equal(root.querySelector("video"),video);assert.equal(video.getAttribute("src"),entries[1].stream_url);assert.equal(video.muted,true);assert.equal(video.paused,false);
 assert.equal(root.querySelectorAll("iframe").length,0);
});

test("Next Tap: actual adjacent iframe focus promotes same document and readies swipe; previous tap also retains the document",async()=>{
 const items=[...v10Items,{id:"Fake_THREE",url:"https://www.instagram.com/reel/Fake_THREE/",categories:["birds"]}];
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const x=fake("#/gallery","",items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=3&fm-gallery-next-tap=1",embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait}))));
 await x.settle();const root=x.doc.root,dialog=root.querySelector(".fm-gallery-dialog"),tiles=root.querySelectorAll(".fm-gallery-tile");
 const old=x.doc.createElement;x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=154;el.clientHeight=104;}return el;};
 for(const a of tiles)a.getBoundingClientRect=()=>({left:20,top:100,width:125,height:166});
 x.consent(true);x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));
 const first=root.querySelector(".fm-direct-live-host").querySelector("iframe");x.doc.activeElement=first;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 const nav=root.querySelector(".fm-gallery-nav-live"),frame=nav.querySelector("iframe"),parent=nav.parent,src=frame.getAttribute("src");
 assert.equal(nav.getAttribute("data-direction"),"next");assert.equal(nav.getAttribute("data-fm-nav-index"),"1");assert.equal(frame.getAttribute("allow"),"fullscreen");
 assert.equal(root.querySelectorAll("iframe").length,2);const before=x.mountCalls.filter(s=>s===items[1].url).length;
 x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-nav-active"),nav);assert.equal(nav.parent,parent);assert.equal(nav.querySelector("iframe"),frame);assert.equal(frame.getAttribute("src"),src);
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"2 / 3");assert.equal(dialog.getAttribute("data-fm-next-tap-signal"),"frame-focus");assert.equal(root.querySelector(".fm-gallery-touch-plane").getAttribute("data-mode"),"scroll");
 assert.equal(x.mountCalls.filter(s=>s===items[1].url).length,before);assert.equal(root.querySelectorAll("iframe").length,3);
 const prev=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-direction")==="previous"),prevFrame=prev.querySelector("iframe"),prevParent=prev.parent;
 x.doc.activeElement=prevFrame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-nav-active"),prev);assert.equal(prev.parent,prevParent);assert.equal(prev.querySelector("iframe"),prevFrame);
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 3");assert.equal(root.querySelectorAll("iframe").length,2);
 x.consent(false);assert.equal(root.querySelectorAll("iframe").length,0);assert.equal(root.querySelector(".fm-gallery-nav-live"),null);
});

test("Thumb Tap is opt-in; its real adjacent Play keeps the same iframe, source and parent",async()=>{
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const items=[...v10Items,{id:"Fake_THREE",url:"https://www.instagram.com/reel/Fake_THREE/",categories:["birds"]}];
 const registry=embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const flags="v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=3&fm-gallery-next-tap=1";
 const legacy=fake("#/gallery","",items,null,v10Registry([]),flags,registry);await legacy.settle();
 assert.equal(legacy.doc.root.querySelector(".fm-gallery-v11").getAttribute("data-fm-gallery-thumb-tap"),null);
 const x=fake("#/gallery","",items,null,v10Registry([]),flags+"&fm-gallery-thumb-tap=1",registry);await x.settle();
 const root=x.doc.root,section=root.querySelector(".fm-gallery-v11");assert.equal(section.getAttribute("data-fm-gallery-thumb-tap"),"trial");
 assert.equal(root.querySelector(".fm-gallery-nav-live"),null);
 x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const nav=root.querySelector(".fm-gallery-nav-live"),frame=nav.querySelector("iframe"),parent=nav.parent,src=frame.getAttribute("src");
 assert.equal(nav.querySelector(".fm-gallery-nav-label").textContent,"Next · Play");assert.equal(nav.getAttribute("data-direction"),"next");
 x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-nav-active"),nav);assert.equal(nav.parent,parent);assert.equal(nav.querySelector("iframe"),frame);assert.equal(frame.getAttribute("src"),src);
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"2 / 3");
 const prev=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-direction")==="previous");assert.equal(prev.querySelector(".fm-gallery-nav-label").textContent,"Previous · Play");
 assert.equal(root.querySelectorAll("iframe").length,3);x.consent(false);assert.equal(root.querySelectorAll("iframe").length,0);
});

test("Cinema polish: all measured portrait and square videos cover phone-sized stages without stretching",()=>{
 const {cinemaCover,cinemaZoom,normalizeCinemaLayouts,normalizeWallLayouts}=require("../../assets/feelmalawi-stories/widget.js");
 const registry=require("../../assets/feelmalawi-stories/embeds.json"),accepted=new Map(registry.items.map(e=>[e.id,e.provider_permalink]));
 const a=normalizeCinemaLayouts(registry,accepted),b=normalizeWallLayouts(registry,accepted);
 assert.ok(a.size>=9&&b.size>=3);
 for(const [w,h] of [[320,520],[375,620],[393,660],[430,730],[658,886]])for(const id of [...a.keys(),...b.keys()]){
   const l=a.get(id),wall=b.get(id),z=cinemaCover(w,h,l,wall);
   const mh=l?z.logicalWidth*l.box:wall.contentWidth*wall.box,mw=l?mh/l.ratio:wall.contentWidth;
   assert.ok(mw*z.scale>=w&&mh*z.scale>=h);assert.ok(z.scale>0&&Number.isFinite(z.x)&&Number.isFinite(z.y));
   if(l)assert.ok(z.scale>=cinemaZoom(w,h,l).scale);
 }
 assert.equal(cinemaCover(393,660,null,null),null);
});

for(const editorial of [false,true])test(`Cinema polish${editorial?" editorial skin":""} halves only the adjacent Play, retains frame on tap, and restores full provider view`,async()=>{
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const square={evidence:"visible_embed_geometry",logical_width:320,content_width:305,media_box_ratio:1,header_px:54};
 const registry=embedFixture([{...embedRecord(v10Items[0]),cinema_layout:portrait},{...embedRecord(v10Items[1]),wall_layout:square}]);
 const flags="v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=3&fm-gallery-next-tap=1&fm-gallery-thumb-tap=1";
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),flags+"&fm-gallery-polish=1"+(editorial?"&fm-gallery-editorial=1":""),registry);await x.settle();
 const root=x.doc.root,section=root.querySelector(".fm-gallery-v11"),old=x.doc.createElement;
 x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=64;el.clientHeight=64;}return el;};
 assert.equal(section.getAttribute("data-fm-gallery-polish"),"trial");assert.equal(root.querySelector(".fm-gallery-nav-live"),null);
 assert.equal(section.getAttribute("data-fm-gallery-editorial"),editorial?"trial":null);
 assert.equal(root.querySelector(".fm-gallery-count").className.includes("fm-gallery-sr-only"),!editorial);
 x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const nav=root.querySelector(".fm-gallery-nav-live"),frame=nav.querySelector("iframe"),src=frame.getAttribute("src"),parent=nav.parent;
 assert.match(frame.style.transform,/scale\(0\.52\)$/);assert.equal(nav.querySelector(".fm-gallery-nav-label").textContent,"Next");
 x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-nav-active"),nav);assert.equal(nav.querySelector("iframe"),frame);assert.equal(nav.parent,parent);assert.equal(frame.getAttribute("src"),src);
 assert.equal(nav.getAttribute("data-fm-polish-view"),"cover");assert.equal(root.querySelector(".fm-gallery-count").textContent,"2 / 2");
 const toggle=root.querySelector(".fm-gallery-cinema-toggle");assert.equal(toggle.hidden,false);toggle.fire("click");assert.equal(nav.getAttribute("data-fm-polish-view"),null);assert.equal(nav.querySelector("iframe"),frame);
 toggle.fire("click");assert.equal(nav.getAttribute("data-fm-polish-view"),"cover");assert.equal(frame.getAttribute("src"),src);
 const prev=root.querySelector(".fm-gallery-nav-live");assert.match(prev.querySelector("iframe").style.transform,/scale\(0\.34\)$/);
 x.consent(false);assert.equal(root.querySelectorAll("iframe").length,0);
});

test("Next Tap keeps Motion 3 swiping, uses no fake Play for unavailable neighbors, and cleans up on Back",async()=>{
 const items=[...v10Items,{id:"Fake_THREE",url:"https://www.instagram.com/reel/Fake_THREE/",categories:["birds"]}];
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const x=fake("#/gallery","",items,null,v10Registry([]),"v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=3&fm-gallery-next-tap=1",embedFixture(items.slice(0,2).map(item=>({...embedRecord(item),cinema_layout:portrait}))));
 await x.settle();x.consent(true);const root=x.doc.root;root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const warm=root.querySelector(".fm-gallery-nav-live"),frame=warm.querySelector("iframe"),parent=warm.parent;
 const stage=root.querySelector(".fm-gallery-stage"),plane=root.querySelector(".fm-gallery-touch-plane");
 const p=y=>({identifier:1,clientX:12,clientY:y});plane.fire("touchstart",{touches:[p(500)],cancelable:true});plane.fire("touchmove",{touches:[p(220)],cancelable:true});plane.fire("touchend",{changedTouches:[p(220)],cancelable:true});
 await new Promise(r=>setTimeout(r,320));assert.equal(stage.scrollTop,stage.clientHeight);
 assert.equal(root.querySelector(".fm-gallery-nav-active"),warm);assert.equal(warm.querySelector("iframe"),frame);assert.equal(warm.parent,parent);
 assert.equal(root.querySelector(".fm-gallery-touch-plane").getAttribute("data-mode"),"ready");
 const fallback=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-direction")==="next");
 assert.equal(fallback.querySelector("iframe"),null);assert.match(fallback.querySelector("button").textContent,/preview/);
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-nav-live"),null);assert.equal(root.querySelector(".fm-gallery-nav-active"),null);
});

// Model the scroll rail's five 58px cards, independently of the vertical stage.
const filmFlags="v12-embed&fm-gallery-max=1&fm-gallery-one-tap=1&fm-gallery-swipe=3&fm-gallery-next-tap=1&fm-gallery-thumb-tap=1&fm-gallery-polish=1&fm-gallery-editorial=1&fm-gallery-filmstrip=1";
function filmGeometry(x,n){
 const old=x.doc.createElement;const rect=(left,top,width,height)=>({left,right:left+width,top,bottom:top+height,width,height});
 let track;
 x.doc.createElement=t=>{const el=old(t);if(t==="div"){el.clientWidth=54;el.clientHeight=54;}
  el.getBoundingClientRect=()=>{
   if(el.className==="fm-gallery-film-track"){track=el;el.clientWidth=306;el.scrollWidth=n*62-4;el.scrollLeft??=0;return rect(44,500,306,88);}
   if(el.className==="fm-gallery-film-cell")return rect(44+Number(el.getAttribute("data-fm-film-index"))*62-(track?.scrollLeft||0),500,58,88);
   return rect(12,40,120,166);
  };return el;
 };
}
test("Filmstrip stays opt-in, selects a nonadjacent REAL Play without remount, follows category, browses and clears on close",async()=>{
 const items=Array.from({length:9},(_,i)=>({id:"Film_"+i,url:"https://www.instagram.com/reel/Film_"+i+"/",categories:[i===8?"food":"birds"],thumbnail_url:"https://scontent.cdninstagram.com/film_"+i+".jpg"}));
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(items.slice(0,5).map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const x=fake("#/gallery/birds","",items,null,v10Registry([]),filmFlags,registry);filmGeometry(x,8);await x.settle();
 const root=x.doc.root,section=root.querySelector(".fm-gallery-v11");assert.equal(section.getAttribute("data-fm-gallery-filmstrip"),"trial");assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
 x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const cells=root.querySelectorAll(".fm-gallery-film-cell"),track=root.querySelector(".fm-gallery-film-track"),dialog=root.querySelector(".fm-gallery-dialog");
 assert.equal(cells.length,8);assert.equal(cells[0].getAttribute("aria-current"),"true");assert.equal(root.querySelectorAll(".fm-gallery-nav-live").length,4);assert.ok(root.querySelectorAll("iframe").length<=5);
 const nav=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="3"),frame=nav.querySelector("iframe"),parent=nav.parent,src=frame.getAttribute("src");
 x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"4 / 8");assert.equal(cells[3].getAttribute("aria-current"),"true");assert.equal(cells[0].getAttribute("aria-current"),null);assert.equal(root.querySelector(".fm-gallery-nav-active"),nav);assert.equal(frame.getAttribute("src"),src);assert.equal(nav.parent,parent);assert.equal(dialog.getAttribute("data-fm-next-tap-signal"),"frame-focus");assert.ok(track.scrollLeft>0);
 track.scrollLeft=track.scrollWidth-track.clientWidth;track.fire("scroll");await new Promise(r=>setTimeout(r,180));assert.equal(root.querySelector(".fm-gallery-count").textContent,"4 / 8");
 cells[7].fire("click");assert.equal(root.querySelector(".fm-gallery-count").textContent,"8 / 8");assert.equal(dialog.getAttribute("data-fm-playback"),"source");assert.equal(root.querySelectorAll(".fm-gallery-film-arrow")[1].disabled,true);
 root.querySelectorAll(".fm-gallery-film-arrow")[0].fire("click");assert.equal(root.querySelector(".fm-gallery-count").textContent,"7 / 8");
 x.consent(false);assert.equal(root.querySelectorAll("iframe").length,0);assert.ok(cells.every(c=>!c.querySelector("img").getAttribute("src")));
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);assert.equal(root.querySelectorAll(".fm-gallery-nav-live").length,0);
});
test("Filmstrip scales to 600 entries with a bounded cover window and no provider mount without consent",async()=>{
 const items=Array.from({length:600},(_,i)=>({id:"Strip_"+i,url:"https://www.instagram.com/reel/Strip_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/strip_"+i+".jpg"}));
 const x=fake("#/gallery","",items,null,v10Registry([]),filmFlags,embedFixture([]));filmGeometry(x,600);await x.settle();
 const root=x.doc.root;x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");const cells=root.querySelectorAll(".fm-gallery-film-cell");
 assert.equal(cells.length,600);assert.ok(cells.filter(c=>c.querySelector("img").getAttribute("src")).length<=8);
 cells[350].fire("click");assert.equal(root.querySelector(".fm-gallery-count").textContent,"351 / 600");assert.equal(cells[350].getAttribute("aria-current"),"true");assert.ok(cells.filter(c=>c.querySelector("img").getAttribute("src")).length<=8);
 x.consent(false);assert.ok(cells.every(c=>!c.querySelector("img").getAttribute("src")));assert.equal(root.querySelectorAll("iframe").length,0);x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
});

test("Filmstrip V2 horizontal touch browse reaches the whole catalog without changing the current video; independent scrubber and genuine Play remain functional",async()=>{
 const items=Array.from({length:24},(_,i)=>({id:"Browse_"+i,url:"https://www.instagram.com/reel/Browse_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/browse_"+i+".jpg"}));
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const x=fake("#/gallery","",items,null,v10Registry([]),filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=2"),registry);filmGeometry(x,24);x.reduced(false);await x.settle();
 const root=x.doc.root;x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const track=root.querySelector(".fm-gallery-film-track"),range=root.querySelector(".fm-gallery-film-range"),cells=root.querySelectorAll(".fm-gallery-film-cell"),section=root.querySelector(".fm-gallery-v11");
 assert.equal(section.getAttribute("data-fm-filmstrip-scroll"),"all");assert.equal(cells.length,24);assert.equal(Number(range.max),track.scrollWidth-track.clientWidth);assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");
 // Start from the host-owned upper part of a cover, not the provider iframe.
 const touch=(x,y)=>({identifier:4,clientX:x,clientY:y});let cancelled=0;
 track.fire("touchstart",{touches:[touch(270,515)]});track.fire("touchmove",{touches:[touch(20,515)],preventDefault(){cancelled++;}});
 assert.equal(track.scrollLeft,250);assert.ok(cancelled>0);assert.equal(section.getAttribute("data-fm-film-moving"),"true");assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");
 track.fire("touchend",{changedTouches:[touch(20,515)]});cells[4].fire("click");assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");
 // Scrub all the way to the end and back, without changing active Reel.
 range.value=range.max;range.fire("input");await new Promise(r=>setTimeout(r,180));assert.equal(track.scrollLeft,track.scrollWidth-track.clientWidth);assert.match(range.getAttribute("aria-valuetext"),/to 24 of 24/);assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");assert.ok(cells.filter(c=>c.querySelector("img").getAttribute("src")).length<=8);
 const record=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="23"),frame=record.querySelector("iframe"),parent=record.parent,src=frame.getAttribute("src");
 assert.ok(record);x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));assert.equal(root.querySelector(".fm-gallery-count").textContent,"24 / 24");assert.equal(root.querySelector(".fm-gallery-nav-active"),record);assert.equal(record.querySelector("iframe"),frame);assert.equal(record.parent,parent);assert.equal(frame.getAttribute("src"),src);
 range.value="0";range.fire("input");await new Promise(r=>setTimeout(r,180));assert.equal(track.scrollLeft,0);assert.equal(root.querySelector(".fm-gallery-count").textContent,"24 / 24");assert.match(range.getAttribute("aria-valuetext"),/Videos 1 to 5 of 24/);
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);assert.equal(root.querySelector(".fm-gallery-nav-live"),null);
});

test("Filmstrip V3 removes scrubber, keeps passive branded progress, stable covers and real Play on touch browse",async()=>{
 const items=Array.from({length:24},(_,i)=>({id:"Stable_"+i,url:"https://www.instagram.com/reel/Stable_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/stable_"+i+".jpg"}));
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const x=fake("#/gallery","",items,null,v10Registry([]),filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=3"),registry);filmGeometry(x,24);x.reduced(false);await x.settle();
 const root=x.doc.root;x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const track=root.querySelector(".fm-gallery-film-track"),progress=root.querySelector(".fm-gallery-film-progress"),cells=root.querySelectorAll(".fm-gallery-film-cell"),section=root.querySelector(".fm-gallery-v11");
 assert.equal(section.getAttribute("data-fm-filmstrip-stable"),"true");assert.equal(cells.length,24);assert.equal(root.querySelector(".fm-gallery-film-scrub"),null);assert.equal(root.querySelector(".fm-gallery-film-range"),null);assert.equal(progress.getAttribute("aria-valuenow"),"0");
 const original=cells[0].querySelector("img"),src=original.getAttribute("src");
 assert.ok(src);
 let srcWrites=0;const setter=original.setAttribute.bind(original);original.setAttribute=(k,v)=>{if(k==="src")srcWrites++;setter(k,v);};
 const record=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="1"),frame=record.querySelector("iframe"),frameSrc=frame.getAttribute("src");
 // Small touch movement does not recreate still-visible provider frames or source.
 const point=(x,y)=>({identifier:4,clientX:x,clientY:y});
 track.fire("touchstart",{touches:[point(180,515)]});track.fire("touchmove",{touches:[point(160,515)]});track.fire("touchcancel");await new Promise(r=>setTimeout(r,220));
 assert.equal(root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="1"),record);
 assert.equal(record.querySelector("iframe"),frame);assert.equal(frame.getAttribute("src"),frameSrc);assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");
 // Several finger-scroll windows, all the way to the far end, are independent.
 for(let i=0;i<5;i++){track.fire("touchstart",{touches:[point(290,515)]});track.fire("touchmove",{touches:[point(-30,515)]});track.fire("touchcancel");}
 await new Promise(r=>setTimeout(r,220));
 assert.equal(track.scrollLeft,track.scrollWidth-track.clientWidth);assert.equal(progress.getAttribute("aria-valuenow"),"100");assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");assert.equal(original.getAttribute("src"),src);assert.equal(srcWrites,0);
 const last=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="23"),lastFrame=last.querySelector("iframe"),parent=last.parent,lastSrc=lastFrame.getAttribute("src");
 x.doc.activeElement=lastFrame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"24 / 24");assert.equal(root.querySelector(".fm-gallery-nav-active"),last);assert.equal(last.parent,parent);assert.equal(lastFrame.getAttribute("src"),lastSrc);
 // Resizing / repeated events don't switch the video; all retained covers clear on revoke.
 x.win.fire("resize");await x.settle();assert.equal(root.querySelector(".fm-gallery-count").textContent,"24 / 24");
 x.consent(false);assert.ok(cells.every(c=>!c.querySelector("img").getAttribute("src")));assert.equal(root.querySelectorAll("iframe").length,0);
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
});

test("Filmstrip V3 bounds retained images for 600 entries and retains the current Reel during intermediate snap",async()=>{
 const items=Array.from({length:600},(_,i)=>({id:"StableMany_"+i,url:"https://www.instagram.com/reel/StableMany_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/many_"+i+".jpg"}));
 const x=fake("#/gallery","",items,null,v10Registry([]),filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=3"),embedFixture([]));filmGeometry(x,600);await x.settle();
 const root=x.doc.root;x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const track=root.querySelector(".fm-gallery-film-track"),cells=root.querySelectorAll(".fm-gallery-film-cell"),stage=root.querySelector(".fm-gallery-stage");
 assert.equal(cells.length,600);
 for(let i=1;i<=30;i++){track.scrollLeft=i*306;track.fire("scroll");}
 assert.ok(cells.filter(c=>c.querySelector("img").getAttribute("src")).length<=40);
 // The inter-slide gap must not blank the active player or flicker the count.
 stage.scrollTop=stage.clientHeight*.49;stage.fire("scroll");await new Promise(r=>setTimeout(r,30));assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 600");
 stage.scrollTop=stage.clientHeight;stage.fire("scroll");await new Promise(r=>setTimeout(r,30));assert.equal(root.querySelector(".fm-gallery-count").textContent,"2 / 600");
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
});

test("Filmstrip V4 uses reduced real Play geometry without shrinking host or changing retained iframe promotion",async()=>{
 const items=Array.from({length:6},(_,i)=>({id:"Small_"+i,url:"https://www.instagram.com/reel/Small_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/small_"+i+".jpg"}));
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54},square={evidence:"visible_embed_geometry",logical_width:320,content_width:305,media_box_ratio:1,header_px:54};
 const registry=embedFixture(items.map((item,i)=>({...embedRecord(item),...(i<3?{cinema_layout:portrait}:{wall_layout:square})})));
 const x=fake("#/gallery","",items,null,v10Registry([]),filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=4"),registry);filmGeometry(x,6);await x.settle();
 const root=x.doc.root;x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const section=root.querySelector(".fm-gallery-v11");assert.equal(section.getAttribute("data-fm-filmstrip-mini"),"true");assert.equal(section.getAttribute("data-fm-filmstrip-stable"),"true");
 const navs=root.querySelectorAll(".fm-gallery-nav-live"),portraitHost=navs.find(n=>n.getAttribute("data-fm-nav-index")==="1"),squareHost=navs.find(n=>n.getAttribute("data-fm-nav-index")==="3");
 assert.equal(portraitHost.style.width,"54px");assert.equal(squareHost.style.height,"54px");assert.match(portraitHost.querySelector("iframe").style.transform,/scale\(0\.2\)$/);assert.match(squareHost.querySelector("iframe").style.transform,/scale\(0\.18\)$/);
 const frame=squareHost.querySelector("iframe"),src=frame.getAttribute("src"),parent=squareHost.parent;x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"4 / 6");assert.equal(root.querySelector(".fm-gallery-nav-active"),squareHost);assert.equal(squareHost.parent,parent);assert.equal(squareHost.querySelector("iframe"),frame);assert.equal(frame.getAttribute("src"),src);assert.equal(squareHost.getAttribute("data-fm-film-play"),null);assert.doesNotMatch(frame.style.transform,/scale\(0\.18\)$/);
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
});

test("Filmstrip V5 restores both host-owned swipe rails, circular small genuine Play, and single-tap promotion",async()=>{
 const items=Array.from({length:24},(_,i)=>({id:"Rail_"+i,url:"https://www.instagram.com/reel/Rail_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/rail_"+i+".jpg"}));
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const x=fake("#/gallery","",items,null,v10Registry([]),filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=5"),registry);filmGeometry(x,24);x.reduced(false);await x.settle();
 const root=x.doc.root;x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const track=root.querySelector(".fm-gallery-film-track"),top=root.querySelector(".fm-gallery-film-gesture-top"),bottom=root.querySelector(".fm-gallery-film-gesture-bottom"),layer=root.querySelector(".fm-gallery-film-gesture"),progress=root.querySelector(".fm-gallery-film-progress");
 assert.equal(root.querySelector(".fm-gallery-v11").getAttribute("data-fm-filmstrip-round"),"true");
 assert.equal(layer.style.width,"306px");assert.equal(layer.style.height,"88px");
 const nav=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="1");
 assert.equal(nav.style.width,"26px");assert.equal(nav.style.height,"26px");assert.equal(nav.style.top,"531px");assert.match(nav.querySelector("iframe").style.transform,/scale\(0\.14\)$/);
 const point=(x,y)=>({identifier:4,clientX:x,clientY:y});let cancelled=0;
 for(let i=0;i<5;i++){
  const rail=i%2?bottom:top,y=i%2?575:510;
  rail.fire("touchstart",{touches:[point(290,y)]});rail.fire("touchmove",{touches:[point(-30,y)],preventDefault(){cancelled++;}});rail.fire("touchcancel");rail.fire("click",{clientX:110,clientY:y});
 }
 await new Promise(r=>setTimeout(r,220));
 assert.ok(cancelled>0);assert.equal(track.scrollLeft,track.scrollWidth-track.clientWidth);assert.equal(progress.getAttribute("aria-valuenow"),"100");assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");
 const last=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="23"),f=last.querySelector("iframe"),src=f.getAttribute("src"),parent=last.parent;
 x.doc.activeElement=f;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"24 / 24");assert.equal(root.querySelector(".fm-gallery-nav-active"),last);assert.equal(last.parent,parent);assert.equal(f.getAttribute("src"),src);assert.equal(last.getAttribute("data-fm-film-play"),null);
 for(let i=0;i<5;i++){bottom.fire("touchstart",{touches:[point(45,575)]});bottom.fire("touchmove",{touches:[point(365,575)]});bottom.fire("touchcancel");}
 await new Promise(r=>setTimeout(r,220));assert.equal(track.scrollLeft,0);assert.equal(root.querySelector(".fm-gallery-count").textContent,"24 / 24");assert.equal(progress.getAttribute("aria-valuenow"),"0");
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-film-gesture"),null);assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
});

test("Filmstrip V6 leaves native touch scrolling unblocked, falls back on a swallowed native pan, and retains genuine Play",async()=>{
 const items=Array.from({length:24},(_,i)=>({id:"NativeStrip_"+i,url:"https://www.instagram.com/reel/NativeStrip_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/native_"+i+".jpg"}));
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const x=fake("#/gallery","",items,null,v10Registry([]),filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=6"),registry);filmGeometry(x,24);x.reduced(false);await x.settle();
 const root=x.doc.root;x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const track=root.querySelector(".fm-gallery-film-track"),progress=root.querySelector(".fm-gallery-film-progress"),section=root.querySelector(".fm-gallery-v11");
 const cells=root.querySelectorAll(".fm-gallery-film-cell");
 assert.equal(section.getAttribute("data-fm-filmstrip-native"),"true");assert.equal(section.getAttribute("data-fm-filmstrip-round"),"true");assert.equal(root.querySelector(".fm-gallery-film-gesture"),null);assert.equal(cells.length,24);
 const nav=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="1");
 assert.equal(nav.style.width,"26px");assert.equal(nav.style.height,"26px");assert.match(nav.querySelector("iframe").style.transform,/scale\(0\.14\)$/);
 const point=(x,y)=>({identifier:4,clientX:x,clientY:y});let cancelled=0;const ev={preventDefault(){cancelled++;}};
 // The browser's scroll offset is authoritative; never translate the same gesture again.
 track.fire("touchstart",{touches:[point(290,515)],...ev});track.fire("touchmove",{touches:[point(40,515)],...ev});
 track.scrollLeft=250;track.fire("scroll");
 track.fire("touchend",{changedTouches:[point(40,515)],...ev});
 assert.equal(cancelled,0);assert.equal(track.scrollLeft,250);
 cells[4].fire("click");assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");
 // No native offset change: release-only fallback still browses the strip.
 for(let i=0;i<5;i++){track.fire("touchstart",{touches:[point(290,515)],...ev});track.fire("touchmove",{touches:[point(-30,515)],...ev});track.fire("touchend",{changedTouches:[point(-30,515)],...ev});}
 await new Promise(r=>setTimeout(r,220));
 assert.equal(cancelled,0);assert.equal(track.scrollLeft,track.scrollWidth-track.clientWidth);assert.equal(progress.getAttribute("aria-valuenow"),"100");assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");
 const last=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="23"),f=last.querySelector("iframe"),src=f.getAttribute("src"),parent=last.parent;
 x.doc.activeElement=f;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"24 / 24");assert.equal(root.querySelector(".fm-gallery-nav-active"),last);assert.equal(last.parent,parent);assert.equal(f.getAttribute("src"),src);
 for(let i=0;i<5;i++){track.fire("touchstart",{touches:[point(45,575)],...ev});track.fire("touchmove",{touches:[point(365,575)],...ev});track.fire("touchend",{changedTouches:[point(365,575)],...ev});}
 await new Promise(r=>setTimeout(r,220));assert.equal(track.scrollLeft,0);assert.equal(root.querySelector(".fm-gallery-count").textContent,"24 / 24");
 // A cancelled or predominantly vertical gesture cannot change the active Reel.
 track.fire("touchstart",{touches:[point(200,510)],...ev});track.fire("touchmove",{touches:[point(190,570)],...ev});track.fire("touchcancel",{changedTouches:[point(190,570)],...ev});assert.equal(track.scrollLeft,0);
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
});

test("V6 wall edge fix fills the original 2:3 card while retaining scroll gutters and genuine iframe promotion",async()=>{
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const square={evidence:"visible_embed_geometry",logical_width:320,content_width:305,media_box_ratio:1,header_px:54};
 const registry=embedFixture([{...embedRecord(v10Items[0]),cinema_layout:portrait},{...embedRecord(v10Items[1]),wall_layout:square}]);
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=6"),registry);
 filmGeometry(x,v10Items.length);await x.settle();
 const root=x.doc.root,section=root.querySelector(".fm-gallery-v11"),tiles=root.querySelectorAll(".fm-gallery-tile");
 section.getBoundingClientRect=()=>({left:0,top:0,width:390,height:800});
 for(let i=0;i<tiles.length;i++)tiles[i].getBoundingClientRect=()=>({left:130*i,top:100,width:129,height:193.5});
 x.consent(true);x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));
 const hosts=root.querySelectorAll(".fm-direct-live-host");assert.equal(hosts.length,2);
 for(let i=0;i<hosts.length;i++){assert.equal(hosts[i].style.left,130*i+"px");assert.equal(hosts[i].style.width,"129px");assert.equal(hosts[i].style.height,"193.5px");assert.equal(hosts[i].querySelectorAll(".fm-direct-wall-scroll-edge").length,2);}
 const initial=hosts[0],frame=initial.querySelector("iframe"),src=frame.getAttribute("src"),parent=initial.parent;
 x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(initial.getAttribute("data-fm-direct-live"),"cinema");assert.equal(initial.querySelector("iframe"),frame);assert.equal(initial.parent,parent);assert.equal(frame.getAttribute("src"),src);
 assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-swipe-state"),"scroll");
 assert.equal(root.querySelectorAll(".fm-gallery-film-cell").length,v10Items.length);
 x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
});

test("V6 steady candidate keeps motion cues, real Play frames, controls and covers stable until a vertical snap commits",async()=>{
 const items=Array.from({length:24},(_,i)=>({id:"Steady_"+i,url:"https://www.instagram.com/reel/Steady_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/steady_"+i+".jpg"}));
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const flags=filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=6")+"&fm-gallery-steady=1";
 const x=fake("#/gallery","",items,null,v10Registry([]),flags,registry);filmGeometry(x,24);x.reduced(false);await x.settle();
 const root=x.doc.root,section=root.querySelector(".fm-gallery-v11");x.consent(true);root.querySelector(".fm-gallery-tile").querySelector("button").fire("click");
 const cells=root.querySelectorAll(".fm-gallery-film-cell"),track=root.querySelector(".fm-gallery-film-track"),stage=root.querySelector(".fm-gallery-stage"),plane=root.querySelector(".fm-gallery-touch-plane"),control=root.querySelector(".fm-gallery-swipe-toggle");
 assert.equal(section.getAttribute("data-fm-gallery-steady"),"true");assert.equal(cells.length,24);assert.equal(cells[1].getAttribute("data-fm-film-direct"),"true");
 const cover=cells[1].querySelector("img"),coverSrc=cover.getAttribute("src"),nav=root.querySelectorAll(".fm-gallery-nav-live"),record=nav.find(r=>r.getAttribute("data-fm-nav-index")==="1"),frame=record.querySelector("iframe"),parent=record.parent,src=frame.getAttribute("src");
 assert.ok(coverSrc);let writes=0;const setter=cover.setAttribute.bind(cover);cover.setAttribute=(k,v)=>{if(k==="src")writes++;setter(k,v);};
 const p=(x,y)=>({identifier:4,clientX:x,clientY:y});const e={cancelable:true};
 plane.fire("touchstart",{touches:[p(190,510)],...e});assert.equal(section.getAttribute("data-fm-nav-drag"),null);
 plane.fire("touchmove",{touches:[p(190,350)],...e});assert.equal(section.getAttribute("data-fm-nav-drag"),"true");assert.equal(root.querySelector(".fm-gallery-count").textContent,"1 / 24");assert.equal(root.querySelector(".fm-gallery-swipe-toggle"),control);
 plane.fire("touchmove",{touches:[p(190,540)],...e});assert.deepEqual(root.querySelectorAll(".fm-gallery-nav-live"),nav);assert.equal(record.querySelector("iframe"),frame);assert.equal(frame.getAttribute("src"),src);
 plane.fire("touchmove",{touches:[p(190,300)],...e});plane.fire("touchend",{changedTouches:[p(190,300)],...e});await new Promise(r=>setTimeout(r,350));
 assert.equal(root.querySelector(".fm-gallery-count").textContent,"2 / 24");assert.equal(section.getAttribute("data-fm-nav-drag"),null);assert.equal(root.querySelector(".fm-gallery-nav-active"),record);assert.equal(record.parent,parent);assert.equal(record.querySelector("iframe"),frame);assert.equal(frame.getAttribute("src"),src);assert.equal(writes,0);
 // One-tap promotion to a later Reel centers its thumbnail. The queued native
 // scroll notification must not flash the real Plays off again.
 const fourth=root.querySelectorAll(".fm-gallery-nav-live").find(n=>n.getAttribute("data-fm-nav-index")==="4"),fourthFrame=fourth.querySelector("iframe");
 x.doc.activeElement=fourthFrame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));assert.equal(root.querySelector(".fm-gallery-count").textContent,"5 / 24");assert.ok(track.scrollLeft>0);
 track.fire("scroll");assert.equal(section.getAttribute("data-fm-film-moving"),null);assert.equal(root.querySelector(".fm-gallery-nav-active"),fourth);
 // Horizontal movement still works, and real adjacent targets are restored.
 track.fire("touchstart",{touches:[p(290,515)]});track.fire("touchmove",{touches:[p(120,515)]});track.scrollLeft+=170;track.fire("scroll");assert.equal(section.getAttribute("data-fm-film-moving"),"true");track.fire("touchend",{changedTouches:[p(120,515)]});await new Promise(r=>setTimeout(r,225));assert.equal(section.getAttribute("data-fm-film-moving"),null);assert.equal(root.querySelector(".fm-gallery-count").textContent,"5 / 24");assert.equal(root.querySelector(".fm-gallery-nav-active"),fourth);assert.equal(writes,0);
 x.consent(false);assert.equal(root.querySelectorAll("iframe").length,0);assert.ok(cells.every(c=>!c.querySelector("img").getAttribute("src")));x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);
});

test("V6 wall steady keeps original covers and connected real Play while the feed scrolls, gates new embeds and never changes cinema",async()=>{
 const items=Array.from({length:12},(_,i)=>({id:"WallSteady_"+i,url:"https://www.instagram.com/reel/WallSteady_"+i+"/",categories:["birds"],thumbnail_url:"https://scontent.cdninstagram.com/wallsteady_"+i+".jpg"}));
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const flags=filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=6")+"&fm-gallery-steady=1&fm-gallery-wall-steady=1";
 const x=fake("#/gallery","",items,null,v10Registry([]),flags,registry);filmGeometry(x,12);await x.settle();
 const root=x.doc.root,section=root.querySelector(".fm-gallery-v11"),tiles=root.querySelectorAll(".fm-gallery-tile");
 section.getBoundingClientRect=()=>({left:0,top:0,width:390,height:900});
 for(let i=0;i<tiles.length;i++)tiles[i].getBoundingClientRect=()=>({left:(i%3)*130,top:100+Math.floor(i/3)*194,width:129,height:193.5});
 const visible=(start,end)=>x.observers.forEach(o=>o.cb(tiles.map((target,i)=>({target,isIntersecting:i>=start&&i<end,intersectionRatio:i>=start&&i<end?1:0}))));
 x.consent(true);visible(0,6);assert.equal(section.getAttribute("data-fm-gallery-wall-steady"),"true");
 const initial=root.querySelectorAll(".fm-direct-live-host"),before=initial.map(h=>h.querySelector("iframe"));assert.equal(initial.length,6);
 assert.ok(initial.every(h=>h.getAttribute("data-fm-wall-pending")==="true"));
 const img=tiles[3].querySelector("img"),original=img.getAttribute("src");assert.ok(original);img.naturalWidth=129;img.fire("load");assert.equal(img.hidden,false);
 before.forEach(f=>f.fire("load"));await new Promise(r=>setTimeout(r,140));assert.ok(initial.every(h=>h.getAttribute("data-fm-wall-pending")==null));
 let writes=0;const setter=img.setAttribute.bind(img);img.setAttribute=(k,v)=>{if(k==="src")writes++;setter(k,v);};
 const p=(x,y)=>({identifier:1,clientX:x,clientY:y});section.fire("touchstart",{touches:[p(40,550)]});section.fire("touchmove",{touches:[p(40,270)]});assert.equal(section.getAttribute("data-fm-wall-moving"),"true");
 visible(3,9);assert.deepEqual(root.querySelectorAll(".fm-direct-live-host"),initial);assert.equal(img.hidden,false);assert.equal(img.getAttribute("src"),original);assert.equal(writes,0);
 await new Promise(r=>setTimeout(r,240));assert.equal(section.getAttribute("data-fm-wall-moving"),"true");assert.deepEqual(root.querySelectorAll(".fm-direct-live-host"),initial);
 section.fire("touchend",{changedTouches:[p(40,270)]});x.win.scrollY+=300;x.win.fire("scroll");await new Promise(r=>setTimeout(r,220));
 let hosts=root.querySelectorAll(".fm-direct-live-host");assert.equal(hosts.length,6);assert.equal(section.getAttribute("data-fm-wall-moving"),null);assert.equal(section.getAttribute("data-fm-wall-settling"),"true");assert.equal(hosts[0],initial[3]);assert.equal(hosts[0].querySelector("iframe"),before[3]);assert.equal(hosts[3].getAttribute("data-fm-wall-pending"),"true");
 const target=hosts[3],frame=target.querySelector("iframe"),src=frame.getAttribute("src"),parent=frame.parent;
 // A genuine provider tap may be on a pending frame whose document has not
 // emitted load yet. It must still be promoted in place with the same src.
 x.doc.activeElement=frame;x.win.fire("blur");await new Promise(r=>setTimeout(r,760));
 assert.equal(target.getAttribute("data-fm-direct-live"),"cinema");assert.equal(frame.parent,parent);assert.equal(frame.getAttribute("src"),src);assert.equal(section.getAttribute("data-fm-wall-moving"),null);assert.equal(section.getAttribute("data-fm-wall-settling"),null);assert.equal(root.querySelector(".fm-gallery-dialog").getAttribute("data-fm-swipe-state"),"scroll");assert.equal(root.querySelectorAll(".fm-gallery-film-cell").length,12);
 x.win.fire("scroll");assert.equal(section.getAttribute("data-fm-wall-moving"),null);assert.equal(writes,0);x.win.history.back();assert.equal(root.querySelector(".fm-gallery-filmstrip"),null);x.consent(false);assert.equal(root.querySelectorAll("iframe").length,0);
});

test("V6 wall steady cancels pending mount and motion timers on consent revocation",async()=>{
 const portrait={evidence:"visible_embed_geometry",author:"@Creator",cover_ratio:16/9,media_box_ratio:1.25,header_px:54};
 const registry=embedFixture(v10Items.map(item=>({...embedRecord(item),cinema_layout:portrait})));
 const x=fake("#/gallery","",v10Items,null,v10Registry([]),filmFlags.replace("fm-gallery-filmstrip=1","fm-gallery-filmstrip=6")+"&fm-gallery-steady=1&fm-gallery-wall-steady=1",registry);filmGeometry(x,v10Items.length);await x.settle();
 const root=x.doc.root,section=root.querySelector(".fm-gallery-v11"),tiles=root.querySelectorAll(".fm-gallery-tile");section.getBoundingClientRect=()=>({left:0,top:0,width:390,height:800});for(const t of tiles)t.getBoundingClientRect=()=>({left:0,top:100,width:129,height:193.5});
 x.consent(true);x.observers.forEach(o=>o.cb(tiles.map(target=>({target,isIntersecting:true,intersectionRatio:1}))));const f=root.querySelector("iframe");f.fire("load");x.win.fire("scroll");assert.equal(section.getAttribute("data-fm-wall-moving"),"true");x.consent(false);await new Promise(r=>setTimeout(r,380));assert.equal(section.getAttribute("data-fm-wall-moving"),null);assert.equal(section.getAttribute("data-fm-wall-settling"),null);assert.equal(root.querySelectorAll("iframe").length,0);
});


test("Gold default: home uses total catalog, keeps existing page content and scoped player",async()=>{
 const x=fake("#/home","",undefined,null,null,"gold");await x.settle();
 const wall=x.doc.root.querySelector(".fm-video-gallery");
 assert.equal(wall.getAttribute("data-fm-context-feed"),"#/home");
 assert.equal(wall.getAttribute("data-fm-gallery-wall-steady"),"true");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-tile").length,2);
 assert.ok(!x.doc.root.className.includes("fm-gallery-video-mode"));
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
 x.win.location.hash="#/place/likoma-island";x.win.fire("hashchange");
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-tile").length,2);
});
test("Gold contextual scopes include category-only clips, never unrelated categories",()=>{
 const {contextItems}=require("../../assets/feelmalawi-stories/widget.js");
 const items=[{id:"l",categories:["likoma"],gallery_only:true},{id:"b",categories:["birds"]},{id:"c",categories:["cape-maclear"]}];
 for(const [route,ids] of [["#/home",["l","b","c"]],["#/place/likoma-island",["l"]],["wildlife.html",["b"]],["#/area/cape-maclear-mangochi",["c"]],["#/place/blantyre",[]]]){
  assert.deepEqual(contextItems(items,route,taxonomy).map(i=>i.id),ids);
 }
});
test("Gold standalone category uses same wall and player, no automatic open",async()=>{
 const x=fake("","wildlife.html",undefined,null,null,"gold");await x.settle();
 assert.equal(x.doc.root.querySelectorAll(".fm-gallery-tile").length,1);
 assert.equal(x.doc.root.querySelector(".fm-video-gallery").getAttribute("data-fm-context-feed"),"wildlife.html");
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
 assert.equal(x.mountCalls.length,0);
});

test("Gold default exposes all 28 categories even before population, legacy remains intact",async()=>{
 const x=fake("#/gallery","",[],null,null,"gold");await x.settle();
 const nav=x.doc.root.querySelector(".fm-gallery-categories");
 assert.equal(nav.querySelectorAll("a").length,29);
 for(const c of taxonomy.categories)assert.ok(nav.querySelectorAll("a").some(a=>a.href==="#/gallery/"+c.id));
 assert.equal(x.doc.root.querySelector(".fm-gallery-dialog").hidden,true);
 const old=fake("#/gallery","",[],null,null,"production");await old.settle();
 assert.equal(old.doc.root.querySelector(".fm-gallery-categories").querySelectorAll("a").length,1);
});
test("Gold categories all have contextual mapping and empty category pages are ready",async()=>{
 const {contextScope}=require("../../assets/feelmalawi-stories/widget.js");
 for(const c of taxonomy.categories){
  const route=c.routes[0]||"#/place/conforzi-lake-house";
  assert.ok(contextScope(route,taxonomy).includes(c.id),c.id);
  const x=fake(route.startsWith("#/")?route:"",route.startsWith("#/")?"":route,[],null,null,"gold");await x.settle();
  const wall=x.doc.root.querySelector(".fm-video-gallery");
  assert.ok(wall,c.id);
  assert.ok(wall.getAttribute("data-fm-context-categories").split(",").includes(c.id),c.id);
  assert.equal(wall.querySelector(".fm-gallery-empty").hidden,false);
  assert.equal(wall.querySelector(".fm-gallery-dialog").hidden,true);
 }
});
test("Gold Wildlife local filters preserve page and narrow the player sequence, including empty tabs",async()=>{
 const list=[{id:"Bird_ONE",url:"https://www.instagram.com/reel/Bird_ONE/",categories:["birds"]},{id:"Big_ONE",url:"https://www.instagram.com/reel/Big_ONE/",categories:["big-five"]},{id:"Food_ONE",url:"https://www.instagram.com/reel/Food_ONE/",categories:["food"]}];
 const x=fake("","wildlife.html",list,null,null,"gold");await x.settle();
 const wall=()=>x.doc.root.querySelector(".fm-video-gallery");
 const choose=id=>wall().querySelector(".fm-gallery-categories").querySelectorAll("button").find(b=>b.getAttribute("data-fm-category-filter")===id).fire("click");
 assert.equal(wall().querySelector(".fm-gallery-categories").querySelectorAll("button").length,5);
 assert.equal(wall().querySelectorAll(".fm-gallery-tile").length,2);
 choose("birds");assert.equal(wall().getAttribute("data-fm-context-filter"),"birds");assert.equal(wall().querySelectorAll(".fm-gallery-tile").length,1);
 choose("underwater");assert.equal(wall().querySelectorAll(".fm-gallery-tile").length,0);assert.equal(wall().querySelector(".fm-gallery-empty").hidden,false);
 choose("wildlife");assert.equal(wall().getAttribute("data-fm-context-filter"),"wildlife");
 choose("all");assert.equal(wall().querySelectorAll(".fm-gallery-tile").length,2);
 assert.equal(x.mountCalls.length,0);
});
