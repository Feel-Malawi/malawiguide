const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const code=fs.readFileSync(require("node:path").join(__dirname,"../../assets/feelmalawi-stories/widget.js"),"utf8");
const taxonomy=require("../../assets/feelmalawi-stories/taxonomy.json");
function events(o={}){o.listeners={};o.addEventListener=(k,f)=>(o.listeners[k]??=[]).push(f);o.fire=k=>(o.listeners[k]||[]).forEach(f=>f({target:o}));return o;}
class El{
 constructor(tag,doc){Object.assign(this,events({tagName:tag.toUpperCase(),children:[],textContent:"",className:"",attrs:{},hidden:false,parent:null,doc}));this.style={};this.classList={remove:(...rs)=>this.className=this.className.split(" ").filter(t=>!rs.includes(t)).join(" "),toggle:(s,on)=>{let a=this.className.split(" ").filter(t=>t&&t!==s);if(on)a.push(s);this.className=a.join(" ");},add:(s)=>{this.className+=" "+s;}};}
 append(...nodes){for(const c of nodes){if(c instanceof El)c.parent=this;this.children.push(c);}}
 replaceChildren(...nodes){this.children.forEach(c=>{if(c instanceof El)c.parent=null;});this.children=[];this.append(...nodes);}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}}
 setAttribute(k,v){this.attrs[k]=v;}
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
const fake=(route="#/place/likoma-island",standalone="",initialItems=[{id:"Fake_ONE",url:"https://www.instagram.com/reel/Fake_ONE/",categories:["likoma"]},{id:"Fake_TWO",url:"https://www.instagram.com/reel/Fake_TWO/",categories:["likoma","birds"]}])=>{
 const doc=events({readyState:"complete",hidden:false});
 doc.root=new El("main",doc);doc.createElement=t=>new El(t,doc);doc.createTextNode=t=>String(t);doc.getElementById=()=>doc.root;doc.querySelector=()=>doc.root;
 doc.currentScript={src:"https://preview.invalid/assets/feelmalawi-stories/widget.js",dataset:{route:standalone,mount:standalone?"main":""}};
 const fetches=[], mountCalls=[], observers=[];
 let consent=false,reduced=false,desktop=false;
 const win=events({document:doc,location:{origin:"https://preview.invalid",hash:route},navigator:{},matchMedia:q=>({matches:q.includes("min-width")?desktop:reduced}),fetch:async u=>{
  fetches.push(u.href);return {ok:true,json:async()=>u.href.endsWith("feed.json")?{schema_version:1,source:"feelmalawi",items:initialItems}:taxonomy};
 }});
 win.IntersectionObserver=class{constructor(cb){this.cb=cb;observers.push(this);}observe(){}disconnect(){}};
 win.MutationObserver=class{constructor(cb){this.cb=cb;}observe(){}};
 const context={window:win, URL, fmExternalMediaAllowed:()=>consent,
  fmWallMountInstagram:(slot,url)=>{mountCalls.push(url);const host=doc.createElement("div");host.className="fm5-ig-host";slot.append(host);},
  fmWallInstagramProcess:()=>{const q=doc.root.querySelectorAll("blockquote");q.forEach(v=>{if(!v.hasAttribute("data-processed")){v.setAttribute("data-processed","");mountCalls.push(v.getAttribute("data-instgrm-permalink"));}});return Promise.resolve(true);}};
 vm.runInNewContext(code,context);
 return {doc,win,fetches,mountCalls,observers,consent:v=>{consent=v;win.fire("fm-external-media-change");},reduced:v=>{reduced=v;},desktop:v=>{desktop=v;},settle:()=>new Promise(r=>setImmediate(r)),cards:()=>doc.root.querySelectorAll(".fm-story-card")};
};
test("no external mount before consent; same-origin JSON only",async()=>{
 const x=fake();await x.settle();
 assert.equal(x.cards().length,2);
 x.cards()[0].querySelector("button").fire("click");
 assert.equal(x.mountCalls.length,0);assert.equal(x.fetches.length,2);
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

test("gallery is a borderless internal wall, official embeds omit caption and no preview before consent",async()=>{
 const x=fake("#/gallery");await x.settle();assert.equal(x.cards().length,2);assert.equal(x.doc.root.querySelectorAll(".fm-video-gallery").length,1);assert.equal(x.doc.root.querySelectorAll(".fm-gallery-wall")[0].hidden,true);assert.equal(x.mountCalls.length,0);x.desktop(true);x.consent(true);x.observers[0].cb(x.cards().map(target=>({target,isIntersecting:true,intersectionRatio:.9})));await x.settle();assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,2);assert.equal(x.doc.root.querySelectorAll("blockquote").filter(q=>q.hasAttribute("data-instgrm-captioned")).length,0);assert.equal(x.cards().flatMap(c=>c.querySelectorAll("p")).length,0);x.consent(false);assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,0);
});
test("mobile gallery mounts one visible item, switches safely and preserves photos",async()=>{
 const x=fake("#/gallery");await x.settle();x.consent(true);const [one,two]=x.cards(),obs=x.observers[0];obs.cb([{target:one,isIntersecting:true,intersectionRatio:.9},{target:two,isIntersecting:true,intersectionRatio:.2}]);assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,1);obs.cb([{target:one,isIntersecting:false,intersectionRatio:0},{target:two,isIntersecting:true,intersectionRatio:.9}]);assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,1);const photo=x.doc.root.querySelectorAll("button").find(b=>b.textContent==="Photos");photo.fire("click");assert.equal(x.doc.root.querySelectorAll(".fm-gallery-native").length,0);assert.ok(x.doc.root.className.includes("fm-gallery-photo-mode"));x.win.location.hash="#/gallery/birds";x.win.fire("hashchange");assert.equal(x.cards().length,1);assert.ok(x.doc.root.className.includes("fm-gallery-video-mode"));
});
