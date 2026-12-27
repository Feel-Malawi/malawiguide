import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('./golden-master.js',import.meta.url),'utf8');
const macros=['likoma-island','nkhata-bay','nyika-national-park','livingstonia','senga-bay','nkhotakota-wildlife-reserve','dedza-mountain','cape-maclear','mangochi-boadzulu-island','liwonde-national-park','majete-wildlife-reserve','mount-mulanje','zomba-plateau','satemwa-thyolo-tea-estates'];
let called=0;
const root={dataset:{},querySelector:()=>null,querySelectorAll:()=>[]};
const doc={currentScript:{src:'https://feelmalawi.com/assets/brand/subpage-ui.js'},body:{hasAttribute:()=>false},getElementById:()=>root,addEventListener:()=>{}};
const window={fmApplySubpageUI(){called++;return 'original-result';}};
vm.runInNewContext(source,{URL,document:doc,window,location:{href:'https://feelmalawi.com/'},queueMicrotask});
function apply(route,places=[]){return window.fmApplySubpageUI(route,'All',places,null,null,{})}
let checks=0;
for(const route of ['home','area/cape-maclear-mangochi',...macros.map(id=>'place/'+id)]){
 apply('stay/signature');assert.equal(root.dataset.fmGm,'collection');assert.equal(apply(route),'original-result');
 assert.equal(root.dataset.fmGm,undefined,route);assert.equal(root.dataset.fmGmPhoto,undefined,route);checks++;
}
for(const [route,want] of [['gallery','media'],['restaurant/kips-mangochi','restaurant'],['story/lake','editorial'],['itineraries/7','planner'],['essentials','service'],['place/lilongwe','destination'],['social','media'],['top10','collection']]){assert.equal(apply(route),'original-result');assert.equal(root.dataset.fmGm,want,route);checks++}
apply('place/kaya-mawa',[{id:'kaya-mawa',cat:'Stays'}]);assert.equal(root.dataset.fmGm,'accommodation');checks++;
// Runtime class fallback guards even a future macro not in this pinned list.
root.querySelector=s=>s.includes('area-golden-macro')?{}:null;apply('place/unknown-future-area');assert.equal(root.dataset.fmGm,undefined);checks++;
assert.ok(called>checks);
console.log('PASS',checks,'SPA scope/route fixture checks; 14 explicit macro IDs + home + area alias + future marker protected. This is not browser/visual QA.');
