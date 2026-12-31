const assert=require("node:assert/strict"), {test}=require("node:test");
const {normalizeFeed,scope,select}=require("../../assets/feelmalawi-stories/widget.js");
const tax=require("../../assets/feelmalawi-stories/taxonomy.json");
const valid={schema_version:1,source:"feelmalawi",items:[{id:"Fake_TEST",url:"https://www.instagram.com/reel/Fake_TEST/",categories:["likoma","birds"]}]};
test("28 exact categories",()=>assert.equal(tax.categories.length,28));
test("gallery all 28",()=>assert.equal(scope("#/gallery",tax).length,28));
test("gallery filter",()=>assert.deepEqual(scope("#/gallery/birds",tax),["birds"]));
test("macro route",()=>assert.deepEqual(scope("#/place/likoma-island",tax),["likoma"]));
test("wildlife page",()=>assert.deepEqual(scope("wildlife.html",tax),["big-five","birds","wildlife","underwater"]));
test("unknown route not inferred",()=>assert.deepEqual(scope("#/place/somewhere",tax),[]));
test("multi-category no duplicates",()=>assert.equal(select(normalizeFeed(valid,tax),["birds","likoma"]).length,1));
test("unsafe URL rejected",()=>assert.throws(()=>normalizeFeed({...valid,items:[{...valid.items[0],url:"https://www.instagram.com.evil.invalid/reel/Fake_TEST/"}]},tax)));
test("wrong account rejected",()=>assert.throws(()=>normalizeFeed({...valid,source:"thandiwe"},tax)));
test("unknown category rejected",()=>assert.throws(()=>normalizeFeed({...valid,items:[{...valid.items[0],categories:["unknown"]}]},tax)));
test("duplicate ID rejected",()=>assert.throws(()=>normalizeFeed({...valid,items:[...valid.items,...valid.items]},tax)));
test("empty safe feed",()=>assert.deepEqual(normalizeFeed({schema_version:1,source:"feelmalawi",items:[]},tax),[]));
test("approved individual lodge assignment",()=>{
 const f=normalizeFeed({...valid,items:[{...valid.items[0],routes:["#/place/kaya-mawa"]}]},tax);
 assert.equal(select(f,[],"#/place/kaya-mawa",tax).length,1);
 assert.equal(select(f,[],"#/place/pure-likoma",tax).length,0);
});
test("held route blocked",()=>{
 assert.deepEqual(scope("#/place/cape-maclear",tax),[]);
 assert.throws(()=>normalizeFeed({...valid,items:[{...valid.items[0],routes:["#/place/cape-maclear"]}]},tax));
});

test("catalog-only clip not injected into geographic pages",()=>{const f=normalizeFeed({...valid,items:[{...valid.items[0],gallery_only:true,title:"Florida"}]},tax);assert.equal(f[0].title,"Florida");assert.equal(select(f,["birds"],"#/gallery/birds",tax).length,1);assert.equal(select(f,["birds"],"wildlife.html",tax).length,0);});
