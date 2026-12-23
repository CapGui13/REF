const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname,'..');
const output = process.env.REF_TEST_OUTPUT || '/tmp/ref-test-artifacts';
fs.mkdirSync(output,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.svg':'image/svg+xml','.json':'application/json'};
const requests=[];
let servePreviousRoot = true;
const PREVIOUS_SW = "// Cache REF autonome; aucun ancien scan ni ressource tierce.\nconst CACHE = 'ref-arbitrage-90e6e69efd3c9c6b';\nconst ASSETS = [\"./\", \"index.html\", \"ref.css\", \"ref.js\", \"00_Patton_Suisse_Feuille_de_route.svg\", \"Patton_Suisse_FDR_B.svg\"].map(path => new URL(path, self.registration.scope).href);\nself.addEventListener('install', event => {\n  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));\n});\nself.addEventListener('activate', event => {\n  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ref-arbitrage-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));\n});\nself.addEventListener('fetch', event => {\n  if (event.request.method !== 'GET' || !ASSETS.includes(event.request.url)) return;\n  event.respondWith(fetch(event.request).catch(async () => {\n    const cache = await caches.open(CACHE);\n    return await cache.match(event.request) || Response.error();\n  }));\n});\n";
const ROOT_INDEX_BLOB = '6d460b62bdbf04432fcabeebdc3c6156545a543e';
const server=http.createServer((req,res)=>{
  let url;
  try { url = new URL(req.url,'http://127.0.0.1'); } catch { res.writeHead(400).end(); return; }
  requests.push(url.pathname);
  if(!url.pathname.startsWith('/REF/')) { res.writeHead(404).end(); return; }
  let rel=decodeURIComponent(url.pathname.slice(5));
  if(!rel || rel.endsWith('/')) rel += 'index.html';
  if(servePreviousRoot && rel === 'sw.js'){
    res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'no-store'});res.end(PREVIOUS_SW);return;
  }
  if(servePreviousRoot && rel === 'index.html') rel='fiches/index.html';
  const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(file).pipe(res);
});
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const EXPECTED_SVG = {
  '00_Patton_Suisse_Feuille_de_route.svg':'038984b383e407841b61976abb461b8808883a24f482c12050666bb2c4e9a0e9',
  'Patton_Suisse_FDR_B.svg':'4530e7e75ffc720380db047b6f8e7b4031abd7d929740c6558a35b4e481b1a70',
};
async function run(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const rootUrl='http://127.0.0.1:'+server.address().port+'/REF/';
  const url=rootUrl+'fiches/';
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/tmp/qpjb-splash-23/browser/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
  try {
    const context=await browser.newContext({viewport:{width:1280,height:900}});
    await context.route('**/*', route=>route.request().url().startsWith(new URL(rootUrl).origin+'/')?route.continue():route.abort());
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    // Real migration: old root worker installed, then alternative first use and root retirement.
    const gitBlob = bytes=>crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
    assert.equal(gitBlob(fs.readFileSync(path.join(root,'index.html'))),ROOT_INDEX_BLOB);
    assert.equal(gitBlob(Buffer.from(PREVIOUS_SW)),'94916a9bb6e7f70799e5c508035ebd66614130f7');
    await page.goto(rootUrl,{waitUntil:'networkidle'});
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/REF/sw.js'));
    await page.evaluate(async()=>{
      await caches.open('other-site-cache');
      await caches.open('ref-arbitrage-other-site');
      await caches.open('ref-fiches-/OTHER/fiches/-fixture');
    });
    // The old root worker must not handle or prevent the first child visit.
    await page.goto(url,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/REF/fiches/sw.js'));
    assert.equal(await page.locator('.sheet').count(),18);
    assert.ok(await page.evaluate(async()=>!!await navigator.serviceWorker.getRegistration('/REF/')));
    servePreviousRoot=false;
    await page.goto(rootUrl,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.querySelectorAll('.file-item').length===20);
    const rootResponse=await context.request.get(rootUrl);
    assert.equal(gitBlob(await rootResponse.body()),ROOT_INDEX_BLOB);
    await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration('/REF/');if(reg)await reg.update();});
    let retired=false; const deadline=Date.now()+10000; while(Date.now()<deadline){retired=await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration('/REF/'); const keys=await caches.keys(); return !reg&&!keys.includes('ref-arbitrage-90e6e69efd3c9c6b');}); if(retired)break; await new Promise(resolve=>setTimeout(resolve,100));} assert.ok(retired,'root worker and previous cache retired');
    const after=await page.evaluate(async()=>({keys:await caches.keys(),scopes:(await navigator.serviceWorker.getRegistrations()).map(r=>r.scope)}));
    assert.ok(!after.keys.includes('ref-arbitrage-90e6e69efd3c9c6b'));
    for(const k of ['other-site-cache','ref-arbitrage-other-site','ref-fiches-/OTHER/fiches/-fixture'])assert.ok(after.keys.includes(k),k);
    assert.ok(after.keys.some(k=>k.startsWith('ref-fiches-/REF/fiches/-')));
    assert.deepEqual(after.scopes,[url]);
    await page.goto(url,{waitUntil:'networkidle'});
    const ids=await page.locator('.sheet').evaluateAll(nodes=>nodes.map(n=>n.id));
    assert.equal(ids.length,18); assert.equal(new Set(ids).size,18);
    const records=JSON.parse(fs.readFileSync(path.join(root,'fiches.json'),'utf8'));
    assert.deepEqual(ids,records.map(x=>x.id));
    const rendered=await page.locator('.sheet').evaluateAll(nodes=>nodes.map(n=>({
      id:n.id,title:n.querySelector('h2').textContent,immediate:n.querySelector('.first-action p').textContent,
      decision:[...n.querySelectorAll('.decisions li')].map(li=>({label:li.querySelector('h4').textContent,text:li.querySelector('p').textContent})),
      nuances:n.querySelector('.details-body p').textContent,example:n.querySelector('.example p').textContent,
      sourceLinks:n.querySelectorAll('.sheet-source a').length
    })));
    assert.deepEqual(rendered,records.map(({id,title,immediate,decision,nuances,example})=>({id,title,immediate,decision,nuances,example,sourceLinks:2})));
    const links=await page.locator('.index-link').evaluateAll(ns=>ns.map(n=>n.getAttribute('href').slice(1)));
    assert.deepEqual(new Set(links),new Set(ids));
    for (const [file,expected] of Object.entries(EXPECTED_SVG)) {
      assert.equal(hash(path.join(root,file)),expected);
      assert.equal(hash(path.join(root,'fiches',file)),expected);
      assert.equal(await page.locator('a[href="'+file+'"]').count(),1);
      const response=await context.request.get(new URL(file,url).href);
      assert.equal(response.status(),200);
      assert.equal(crypto.createHash('sha256').update(await response.body()).digest('hex'),expected);
    }
    const search=page.locator('#search');
    for (const [query,count] of [['renonce',2],['écran',2],['ecran',2],['75',1],['loi 75',1],['30',3],['90',1],['introuvable-abcd',0],['',18]]) {
      await search.fill(query);
      assert.equal(await page.locator('.sheet:visible').count(),count,query);
      assert.equal(await page.locator('.index-link:visible').count(),count,query);
      assert.equal(await page.locator('#no-results').isVisible(),count===0);
    }
    await page.getByRole('button',{name:'Annonces',exact:true}).click();
    assert.equal(await page.locator('.sheet:visible').count(),9);
    await page.getByRole('button',{name:'Effacer',exact:true}).click();
    assert.equal(await page.locator('.sheet:visible').count(),18);
    assert.equal(await page.locator('#search').evaluate(el=>el===document.activeElement),true);
    await search.fill('renonce');
    const link=page.getByRole('link',{name:/La renonce peut-elle/});
    await link.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/#renonce-a-corriger$/);
    assert.equal(await page.locator('#renonce-a-corriger-title').evaluate(el=>el===document.activeElement),true);
    await page.goto(url+'#entame-hors-tour-ecran',{waitUntil:'networkidle'});
    assert.equal(await page.locator('#entame-hors-tour-ecran').isVisible(),true);
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:900});
      await page.evaluate(()=>window.scrollTo(0,0));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true,'overflow '+width);
      await page.screenshot({path:path.join(output,width===1280?'desktop.png':'mobile-'+width+'.png')});
    }
    await page.setViewportSize({width:1280,height:900});
    await page.goto(url+'#renonce-a-corriger',{waitUntil:'networkidle'});
    await page.locator('#renonce-a-corriger .nuances summary').click();
    await page.locator('#renonce-a-corriger').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(output,'fiche-desktop.png')});
    await page.setViewportSize({width:390,height:900});
    await page.evaluate(()=>document.getElementById('renonce-a-corriger').scrollIntoView({block:'start'}));
    await page.screenshot({path:path.join(output,'fiche-mobile.png')});
    await page.setViewportSize({width:1280,height:900});
    await page.evaluate(()=>window.scrollTo(0,0));
    // All details appear in print even after filtering.
    await search.fill('75');
    await page.pdf({path:path.join(output,'REF-Toutes-fiches.pdf'),preferCSSPageSize:true,printBackground:true});
    await search.fill('');
    await page.evaluate(()=>{window.print=()=>{}});
    await page.locator('[data-print-sheet="renonce-a-corriger"]').click();
    await page.pdf({path:path.join(output,'REF-Renonce.pdf'),preferCSSPageSize:true,printBackground:true});
    for(const [name,count] of [['REF-Toutes-fiches.pdf',18],['REF-Renonce.pdf',1]]) {
      const file=path.join(output,name);
      const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
      assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),count);
      assert.match(info,/Page size[^\n]*\(A4\)/);
      const pdfText=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
      assert.equal((pdfText.match(/Points de vigilance et cas particuliers/g)||[]).length,count);
      assert.equal((pdfText.match(/(?:^|\f)FICHE \d+/g)||[]).length,count);
    }
    // Real offline reload(s) after first online visit; no old scan requests.
    await page.evaluate(async () => {await navigator.serviceWorker.ready;});
    await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    const cached=await page.evaluate(async()=> {
      const names=await caches.keys();
      return (await Promise.all(names.filter(n=>n.startsWith('ref-fiches-/REF/fiches/-')).map(async n=>(await (await caches.open(n)).keys()).map(r=>r.url)))).flat();
    });
    assert.equal(cached.length,6); assert.ok(cached.every(u=>!u.endsWith('.png')));
    await context.setOffline(true);
    await page.goto(url,{waitUntil:'networkidle'});
    assert.equal(await page.locator('.sheet').count(),18);
    await page.locator('#search').fill('écran');
    assert.equal(await page.locator('.sheet:visible').count(),2);
    assert.equal(await page.locator('link[rel=stylesheet]').count(),1);
    await page.goto(new URL('Patton_Suisse_FDR_B.svg',url).href,{waitUntil:'networkidle'});
    assert.ok(await page.locator('svg').count()>=1);
    assert.ok(!requests.some(r=>/\.png$/i.test(r)),requests.join('\n'));
    assert.deepEqual(errors,[]);
    await context.close();
    console.log('PASS REF: exact old root, migration, separate scope, 18 cards, IDs/hash anchors, exact SVG hashes and HTTP bytes, search/accent/theme/reset/no results, keyboard/focus, 320/390/1280 layout, A4 PDFs generated, offline reload and SVG, zero old PNG requests, no page errors.');
  }finally{await browser.close();server.close();}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1;});
