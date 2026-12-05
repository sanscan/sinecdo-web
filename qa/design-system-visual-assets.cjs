'use strict';
// Original asset and hero QA. Local checkout only; no intake or analytics.
const {chromium}=require('playwright');
const {normalizeClosing,stripCreatorFooter}=require('./institutional-closing-normalize.cjs');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=process.cwd(),out=path.join(root,'qa-output','visual-assets');
fs.mkdirSync(out,{recursive:true});
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/design-system/visual/manifest.json'),'utf8'));
const tests=[];const check=(name,pass,detail='')=>{tests.push({name,pass:!!pass,detail});console.log((pass?'PASS ':'FAIL ')+name+(pass?'':': '+detail));};
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json'};
const server=http.createServer((req,res)=>{let p;try{p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);return res.end();}if(req.method!=='GET'||p.startsWith('/api/')){res.writeHead(503);return res.end('not_configured');}const f=path.resolve(root,'.'+p+(p.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep)||!mime[path.extname(f)]||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(f)],'Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
(async()=>{let browser;try{
 check('29 icons, seven motifs, six reference specimens',manifest.assets.length===42&&manifest.assets.filter(a=>a.path.includes('/icons/')).length===29&&manifest.assets.filter(a=>a.path.includes('/motifs/')).length===7&&manifest.assets.filter(a=>a.path.includes('/specimens/')).length===6);
 check('Unique source nodes and output paths',new Set(manifest.assets.map(a=>a.node)).size===42&&new Set(manifest.assets.map(a=>a.path)).size===42);
 for(const a of manifest.assets){const s=fs.readFileSync(path.join(root,a.path.slice(1)),'utf8');const head=s.match(/<svg\b[^>]*>/)?.[0]||'';check(a.name+' local SVG with original dimensions',s.startsWith('<svg')&&s.includes('</svg>')&&Number(head.match(/\bwidth="([^"]+)"/)?.[1])===a.width&&Number(head.match(/\bheight="([^"]+)"/)?.[1])===a.height&&!/<script\b|<foreignObject\b/i.test(s));}
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
 for(const route of ['/','/en/','/it/']){
 const source=route==='/'?'index.html':route.slice(1)+'index.html';
 const before=execFileSync('git',['show','5540d5bb7dda0397459d63f1fc7e0b9f9aab71cb:'+source],{encoding:'utf8'});
 const after=fs.readFileSync(path.join(root,source),'utf8');
 const strip=s=>s.replace(/<link rel="stylesheet" href="\/assets\/design-system\/(?:visual-assets|institutional-hero)\.css\?v=[^"]+">/g,'').replace(/<figure class="sc-quiz-visual" aria-hidden="true">[\s\S]*?<\/figure>/g,'');
 // The sequence increment has its own strict content and interaction checks.
 const outsideSequences=s=>s.replace(/<section\b[^>]*\bid="(?:problema|metodo)"[^>]*>[\s\S]*?<\/section>/g,'').replace(/<link rel="stylesheet" href="\/assets\/design-system\/institutional-sequence\.css\?v=[^"]+">/g,'').replace(/<script defer src="\/assets\/design-system\/institutional-sequence\.js\?v=[^"]+"><\/script>/g,'');
 check(route+' approved content, links and forms outside edited sequences unchanged',normalizeClosing(outsideSequences(strip(stripCreatorFooter(after,route==='/'?'es':route.split('/')[1]))))===normalizeClosing(outsideSequences(before)));
 for(const width of [390,720,980,1440]){
 const ctx=await browser.newContext({viewport:{width,height:960},locale:route==='/en/'?'en-US':route==='/it/'?'it-IT':'es-AR',reducedMotion:'reduce'});
 const forbidden=[],errors=[],missing=[];
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin){if(/google-analytics|googletagmanager|script\.google/.test(u.hostname))forbidden.push(u.hostname);return r.abort();}if(u.pathname.startsWith('/api/')||r.request().method()!=='GET'){forbidden.push(u.pathname);return r.abort();}return r.continue();});
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)missing.push(r.url());});
 await page.goto(origin+route,{waitUntil:'networkidle'});
 const dismiss=page.locator('#language-suggestion .language-dismiss');if(await dismiss.isVisible().catch(()=>false))await dismiss.click();
 await page.evaluate(()=>document.fonts.ready);
 const label=route+' @ '+width;
 const data=await page.evaluate(()=>{const hero=document.querySelector('.hero'),copy=hero.querySelector('.hero-copy'),h1=copy.querySelector('h1'),panel=hero.querySelector('.quiz-banner'),img=panel.querySelector('.sc-quiz-visual img');const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};return {hero:rect(hero),copy:rect(copy),h1:rect(h1),panel:rect(panel),img:rect(img),headingOverflow:h1.scrollWidth>h1.clientWidth+1,scrollWidth:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth),natural:[img.naturalWidth,img.naturalHeight],alt:img.alt,decorative:img.closest('figure').getAttribute('aria-hidden'),src:img.getAttribute('src'),actions:[...hero.querySelectorAll('a.button')].map(a=>({href:a.getAttribute('href'),w:a.getBoundingClientRect().width,h:a.getBoundingClientRect().height,scroll:a.scrollWidth,client:a.clientWidth})),font:getComputedStyle(h1).fontSize};});
 const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.x,b.x)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1;
 check(label+' heading and panel do not overlap',!overlap(data.h1,data.panel)&&!overlap(data.copy,data.panel)&&!data.headingOverflow,JSON.stringify(data));
 check(label+' responsive page within viewport',data.scrollWidth<=width+1,String(data.scrollWidth));
 check(label+' canonical network loads at original aspect',data.natural[0]===240&&data.natural[1]===140&&data.img.w>0&&Math.abs(data.img.w/data.img.h-240/140)<.01&&data.src==='/assets/design-system/visual/motifs/signal-network.svg',JSON.stringify(data.img));
 check(label+' image decorative, not interactive',data.alt===''&&data.decorative==='true');
 check(label+' CTA targets retained and fit',data.actions.length===3&&data.actions[0].href==='#solicitud'&&data.actions[1].href==='#metodo'&&data.actions[2].href.startsWith('/quest/')&&data.actions.every(a=>a.h>=44&&a.scroll<=a.client+1),JSON.stringify(data.actions));
 check(label+' no external service or API writes',forbidden.length===0&&errors.length===0&&missing.length===0,JSON.stringify({forbidden,errors,missing}));
 await page.locator('.hero').screenshot({path:path.join(out,(route==='/'?'es':route.split('/')[1])+'-hero-'+width+'.png'),animations:'disabled'});
 await ctx.close();
 }}
 }finally{if(browser)await browser.close();server.close();const failed=tests.filter(t=>!t.pass).length;fs.writeFileSync(path.join(out,'visual-qa.json'),JSON.stringify({scope:'local Chromium, external services and fonts blocked; no production writes',passed:tests.length-failed,failed,tests},null,2));console.log('VISUAL ASSET CHECKS: '+(tests.length-failed)+' passed, '+failed+' failed');if(failed)process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
