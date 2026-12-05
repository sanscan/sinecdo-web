'use strict';
// Institutional conversion surface QA. All services blocked; no real submissions.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const {normalizeClosing,creatorFooterMatch,stripCreatorFooter,include,motif,icons}=require('./institutional-closing-normalize.cjs');
const root=process.cwd(),out=path.join(root,'qa-output','institutional-conversion');
fs.mkdirSync(out,{recursive:true});
const tests=[];const check=(name,pass,details='')=>{tests.push({name,pass:!!pass,details});console.log((pass?'PASS ':'FAIL ')+name+(pass?'':': '+details));};
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json'};
const server=http.createServer((req,res)=>{let p;try{p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);return res.end();}if(req.method!=='GET'||p.startsWith('/api/')){res.writeHead(503);return res.end('not_configured');}const f=path.resolve(root,'.'+p+(p.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep)||!mime[path.extname(f)]||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(f)],'Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({headless:true});
 for(const route of ['/','/en/','/it/']){
 const source=route==='/'?'index.html':route.slice(1)+'index.html',locale=route==='/'?'es':route.split('/')[1];
 const before=execFileSync('git',['show','b80b897042c9f6424815b2e400d3abf0b0c31d43:'+source],{encoding:'utf8'}),after=fs.readFileSync(path.join(root,source),'utf8');
 check(route+' exactly one authorized localized Creator Partners footer anchor',!!creatorFooterMatch(after,locale));
 check(route+' entire approved source retained except declared decorations and Creator Partners footer anchor',normalizeClosing(stripCreatorFooter(after,locale))===normalizeClosing(before));
 check(route+' exactly one stylesheet and original rings motif; four declared icons',after.split(include).length===2&&after.split(motif).length===2&&icons.every(i=>after.split(i).length===2));
 const form=s=>s.match(/<form\b[^>]*\bid="lead-form"[^>]*>[\s\S]*?<\/form>/)?.[0];
 check(route+' B2B form markup and all field names untouched',!!form(before)&&form(after)===form(before));
 for(const width of [390,720,980,1440]){
 const ctx=await browser.newContext({viewport:{width,height:960},locale:locale==='es'?'es-AR':locale==='en'?'en-US':'it-IT',reducedMotion:'reduce'});
 const errors=[],missing=[],forbidden=[];
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin){if(/google-analytics|googletagmanager|script\.google/.test(u.hostname))forbidden.push(u.hostname);return r.abort();}if(u.pathname.startsWith('/api/')||r.request().method()!=='GET'){forbidden.push(u.pathname);return r.abort();}return r.continue();});
 try{
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)missing.push(r.url());});await p.goto(origin+route,{waitUntil:'networkidle'});
 const dismiss=p.locator('#language-suggestion .language-dismiss');if(await dismiss.isVisible().catch(()=>false))await dismiss.click();
 const data=await p.evaluate(()=>{
 const box=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};};
 const fits=el=>{const r=box(el);return r.w>0&&r.x>=-1&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1;};
 const grids=['#fit .fit-grid','#diagnostico .diagnostic-shell','.trust-grid','#solicitud .lead-capture-grid','#solicitud .form-grid','.footer-row'];
 const gridData=grids.map(s=>({s,cols:getComputedStyle(document.querySelector(s)).gridTemplateColumns,fit:fits(document.querySelector(s))}));
 const relevant=[...document.querySelectorAll('#fit .fit-column,#diagnostico .diagnostic-main,#diagnostico .next-step,.trust-signal,#solicitud .lead-capture-copy,#solicitud .lead-form-shell,#solicitud .form-field')];
 const images=[...document.querySelectorAll('.sc-map-visual img,.sc-trust-icon')];
 const targets=[...document.querySelectorAll('#diagnostico .button,#solicitud .form-actions .button,.site-footer .footer-row>a')];
 const fields=[...document.querySelectorAll('#lead-form .form-field input,#lead-form .form-field textarea')];
 return {gridData,fit:relevant.every(fits),overflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth),images:images.map(i=>({natural:[i.naturalWidth,i.naturalHeight],ratio:i.width/i.height,decorative:i.alt===''&&i.getAttribute('aria-hidden')==='true'})),targets:targets.map(e=>({h:box(e).h,w:box(e).w,href:e.getAttribute('href'),fit:fits(e)})),fields:fields.map(e=>({h:box(e).h,fit:fits(e),font:getComputedStyle(e).fontSize,label:!!e.labels?.length})),price:document.querySelector('#diagnostico .price').textContent.trim(),header:document.querySelector('#diagnostico .diagnostic-main h2').textContent,method:document.querySelector('#lead-form').getAttribute('method'),trust:document.querySelectorAll('.trust-signal').length};
 });
 const label=route+' @ '+width;
 check(label+' all closing panels and grids within viewport',data.fit&&data.overflow<=width+1&&data.gridData.every(g=>g.fit),JSON.stringify(data.gridData));
 check(label+' responsive column logic',data.gridData[0].cols.split(' ').length===(width<=720?1:2)&&data.gridData[1].cols.split(' ').length===(width<=980?1:2)&&data.gridData[3].cols.split(' ').length===(width<=980?1:2)&&data.gridData[4].cols.split(' ').length===(width<=720?1:2),JSON.stringify(data.gridData));
 check(label+' master rings and trust icons loaded, proportional and decorative',data.images.length===5&&data.images.every((im,i)=>im.natural[0]===(i===0?160:24)&&im.natural[1]===(i===0?160:24)&&Math.abs(im.ratio-1)<.02&&im.decorative),JSON.stringify(data.images));
 check(label+' diagnostic and footer actions fit with 44px targets',JSON.stringify(data.targets.map(t=>t.href))===JSON.stringify(['#solicitud',null,'#top','/creator-partners/','/privacy/'+locale+'/'])&&data.targets.every(t=>t.h>=44&&t.w>0&&t.fit),JSON.stringify(data.targets));
 check(label+' form fields fit, labelled, minimum 44px and 16px input text',data.fields.length===9&&data.fields.every(f=>f.h>=44&&f.fit&&parseFloat(f.font)>=16&&f.label)&&data.method==='post',JSON.stringify(data.fields));
 check(label+' offer facts and four trust signals preserved',/250/.test(data.price)&&data.trust===4);
 const focus=p.locator('#lead-nombre');await focus.scrollIntoViewIfNeeded();await p.keyboard.press('Tab');await focus.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');
 const focused=await focus.evaluate(e=>({active:document.activeElement===e,style:getComputedStyle(e).outlineStyle,width:parseFloat(getComputedStyle(e).outlineWidth)}));
 check(label+' keyboard focus on intake remains visible',focused.active&&focused.style!=='none'&&focused.width>=1,JSON.stringify(focused));
 check(label+' zero service writes, missing resources or JS errors',!errors.length&&!missing.length&&!forbidden.length,JSON.stringify({errors,missing,forbidden}));
 if(width===390||width===1440){for(const [name,sel] of [['fit','#fit'],['diagnostic','#diagnostico'],['trust','.trust-grid'],['application','#solicitud'],['footer','.site-footer']])await p.locator(sel).screenshot({path:path.join(out,locale+'-'+name+'-'+width+'.png'),animations:'disabled'});}
 }finally{await ctx.close();}
 }
 }
 }finally{if(browser)await browser.close();server.close();const failed=tests.filter(t=>!t.pass).length;fs.writeFileSync(path.join(out,'conversion-qa.json'),JSON.stringify({scope:'Local Chromium, external services and fonts blocked; no data writes',passed:tests.length-failed,failed,tests},null,2));console.log('INSTITUTIONAL CONVERSION CHECKS: '+(tests.length-failed)+' passed, '+failed+' failed');if(failed)process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
