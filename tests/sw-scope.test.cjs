const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const oldWorker=JSON.parse(read('tests/ref-smoke.cjs').match(/^const PREVIOUS_SW = (.+);$/m)[1]);
const rootWorker=read('sw.js'),childWorker=read('fiches/sw.js');
const origin='https://fixture.invalid',rootScope=origin+'/REF/',childScope=rootScope+'fiches/';
const oldCache='ref-arbitrage-90e6e69efd3c9c6b';
const childPrefix='ref-fiches-/REF/fiches/-';
function fixture(source,scope,existing=[]){
 const handlers={},names=new Set(existing),cached=new Map(),fetches=[];
 let unregistered=false,claimed=false,waiting=false,offline=false;
 const self={registration:{scope,unregister:async()=>{unregistered=true;return true;}},clients:{claim:async()=>{claimed=true;}},skipWaiting:async()=>{waiting=true;},addEventListener:(k,fn)=>handlers[k]=fn};
 const caches={keys:async()=>[...names],delete:async k=>names.delete(k),open:async k=>{names.add(k);return {
   addAll:async urls=>{for(const u of urls){assert.ok(u.startsWith(scope));cached.set(u,new Response(u));}},
   match:async req=>cached.get(req.url||req)
 };}};
 vm.runInNewContext(source,{self,caches,URL,Response,fetch:async r=>{fetches.push(r.url||r);if(offline)throw Error('offline');return new Response(r.url||r);}});
 const lifecycle=name=>new Promise((resolve,reject)=>{let p;handlers[name]?.({waitUntil:v=>{p=v;}});return p?Promise.resolve(p).then(resolve,reject):resolve();});
 return {names,cached,fetches,get unregistered(){return unregistered;},get claimed(){return claimed;},get waiting(){return waiting;},goOffline(){offline=true;},install:()=>lifecycle('install'),activate:()=>lifecycle('activate'),request(url){let result;handlers.fetch?.({request:{method:'GET',url},respondWith:p=>{result=p;}});return result;}};
}
test('root worker retirement: exact previous cache only and no fetch/claim',async()=>{
 const initial=[oldCache,'ref-arbitrage-other-site',childPrefix+'keep','ref-fiches-/OTHER/fiches/-keep','other-site'];
 const f=fixture(rootWorker,rootScope,initial);await f.install();assert.equal(f.waiting,true);
 await f.activate();assert.equal(f.unregistered,true);assert.equal(f.claimed,false);
 assert.deepEqual([...f.names],initial.slice(1));assert.equal(f.request(rootScope),undefined);assert.equal(f.request(childScope),undefined);
});
test('retirement and child install refuse unrelated scope',async()=>{
 for(const source of [rootWorker,childWorker]){
  const f=fixture(source,origin+'/OTHER/',[oldCache,childPrefix+'keep']);await assert.rejects(f.install(),/Invalid REF/);
  await f.activate();assert.equal(f.unregistered,false);assert.equal(f.claimed,false);assert.equal(f.waiting,false);
  assert.deepEqual([...f.names],[oldCache,childPrefix+'keep']);
 }
});
test('previous root worker never intercepts first navigation or files under fiches',async()=>{
 const f=fixture(oldWorker,rootScope);
 for(const file of ['', 'index.html','ref.css','ref.js','sw.js','Patton_Suisse_FDR_B.svg'])assert.equal(f.request(childScope+file),undefined);
});
test('child precache and offline use limited to six child URLs, own prior generations only',async()=>{
 const initial=[oldCache,'ref-arbitrage-other-site',childPrefix+'previous','ref-fiches-/OTHER/fiches/-keep','other-site'];
 const f=fixture(childWorker,childScope,initial);await f.install();assert.equal(f.cached.size,6);
 await f.activate();assert.equal(f.claimed,true);assert.equal(f.names.has(childPrefix+'previous'),false);
 for(const key of initial.filter(k=>k!==childPrefix+'previous'))assert.ok(f.names.has(key),key);
 assert.equal(f.request(rootScope),undefined);assert.equal(f.request(rootScope+'Patton_Suisse_FDR_B.svg'),undefined);
 f.goOffline();for(const url of f.cached.keys())assert.equal(await (await f.request(url)).text(),url);
});
