'use strict';
// Verify the live code of the alignment and method sections; no external I/O.
const {chromium}=require('playwright');
const {normalizeClosing,stripCreatorFooter}=require('./institutional-closing-normalize.cjs');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=process.cwd(),out=path.join(root,'qa-output','institutional-sequence');
fs.mkdirSync(out,{recursive:true});
const tests=[];const check=(name,pass,details='')=>{tests.push({name,pass:!!pass,details});console.log((pass?'PASS ':'FAIL ')+name+(pass?'':': '+details));};
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json'};
const server=http.createServer((req,res)=>{let p;try{p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);return res.end();}if(req.method!=='GET'||p.startsWith('/api/')){res.writeHead(503);return res.end('not_configured');}const f=path.resolve(root,'.'+p+(p.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep)||!mime[path.extname(f)]||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(f)],'Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
let browser,origin;
async function open(route,width,options={}){
 const context=await browser.newContext({viewport:{width,height:900},locale:route==='/en/'?'en-US':route==='/it/'?'it-IT':'es-AR',...options});
 const forbidden=[],errors=[],missing=[];
 await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin){if(/google-analytics|googletagmanager|script\.google/.test(u.hostname))forbidden.push(u.hostname);return r.abort();}if(u.pathname.startsWith('/api/')||r.request().method()!=='GET'){forbidden.push(u.pathname);return r.abort();}return r.continue();});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)missing.push(r.url());});
 await page.goto(origin+route,{waitUntil:'networkidle'});
 if(options.javaScriptEnabled!==false){const dismiss=page.locator('#language-suggestion .language-dismiss');if(await dismiss.isVisible().catch(()=>false))await dismiss.click();}
 return {context,page,forbidden,errors,missing};
}
async function state(root) {
 return root.evaluate(el=>{
  const tabs=[...el.querySelectorAll('[role=tab]')],panels=[...el.querySelectorAll('[role=tabpanel]')];
  const selected=tabs.filter(t=>t.getAttribute('aria-selected')==='true');
  const shown=panels.filter(p=>!p.hidden&&getComputedStyle(p).display!=='none');
  return {selected:selected.map(t=>t.id),shown:shown.map(p=>p.id),controlled:selected[0]?.getAttribute('aria-controls'),labelled:shown[0]?.getAttribute('aria-labelledby'),focusable:tabs.filter(t=>t.tabIndex===0).map(t=>t.id),focused:document.activeElement?.id,valid:tabs.every(t=>!!document.getElementById(t.getAttribute('aria-controls'))),count:tabs.length};
 });
}
const consistent=(s,i,kind)=>s.selected.length===1&&s.shown.length===1&&s.selected[0]==='sc-'+kind+'-tab-'+(i+1)&&s.controlled===s.shown[0]&&s.labelled===s.selected[0]&&s.focusable.length===1&&s.focusable[0]===s.selected[0]&&s.valid;
(async()=>{try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
 for(const route of ['/','/en/','/it/']){
  const source=route==='/'?'index.html':route.slice(1)+'index.html';
  const before=execFileSync('git',['show','1d32476358d2ca76054f9f7a79e755b6274d22a8:'+source],{encoding:'utf8'});
  const after=fs.readFileSync(path.join(root,source),'utf8');
  const outside=s=>s.replace(/<section\b[^>]*\bid="(?:problema|metodo)"[^>]*>[\s\S]*?<\/section>/g,'').replace(/<link rel="stylesheet" href="\/assets\/design-system\/institutional-sequence\.css\?v=[^"]+">/g,'').replace(/<script defer src="\/assets\/design-system\/institutional-sequence\.js\?v=[^"]+"><\/script>/g,'');
  check(route+' only the two sections and declared includes changed',normalizeClosing(outside(stripCreatorFooter(after,route==='/'?'es':route.split('/')[1])))===normalizeClosing(outside(before)));
  for(const width of [390,720,980,1440]){
   const f=await open(route,width,{reducedMotion:'reduce'}),p=f.page,label=route+' @ '+width;
   try{
    const content=await p.evaluate(original=>{
     const doc=new DOMParser().parseFromString(original,'text/html');
     const htmls=(r,s)=>[...r.querySelectorAll(s)].map(n=>n.innerHTML);
     const texts=(r,s)=>[...r.querySelectorAll(s)].map(n=>n.textContent.trim());
     return {
      heads:JSON.stringify(htmls(doc,'#problema .section-head,#metodo .section-head'))===JSON.stringify(htmls(document,'#problema .section-head,#metodo .section-head')),
      symptoms:JSON.stringify(htmls(doc,'#problema .symptom-grid .card p'))===JSON.stringify(htmls(document,'#problema .symptom-grid .card p')),
      chain:JSON.stringify(texts(doc,'.alignment-item strong'))===JSON.stringify(texts(document,'.sc-stepper--alignment [data-step-title]')),
      method:JSON.stringify(htmls(doc,'.method-card h3,.method-card p'))===JSON.stringify(htmls(document,'.sc-stepper--method [data-step-title],.sc-stepper--method .sc-stepper-panel p')),
      microcopy:[...document.querySelectorAll('.sc-stepper--alignment .sc-stepper-panel p')].length===5&&[...document.querySelectorAll('.sc-stepper--alignment .sc-stepper-panel p')].every(n=>n.textContent.trim().length>10),
      icons:[...document.querySelectorAll('.sc-symptom-icon img,.sc-stepper img')].every(img=>img.complete&&img.naturalWidth===Number(img.getAttribute('width'))&&img.naturalHeight===Number(img.getAttribute('height'))&&img.alt===''&&img.getAttribute('aria-hidden')==='true'&&img.getAttribute('src').startsWith('/assets/design-system/visual/')),
      noOverflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)<=innerWidth+1,
      targets:[...document.querySelectorAll('.sc-stepper-tab')].every(t=>{const r=t.getBoundingClientRect();return r.width>=44&&r.height>=44&&t.scrollWidth<=t.clientWidth+1;}),
      staticCards:[...document.querySelectorAll('#problema .symptom-grid .card')].every(c=>getComputedStyle(c).cursor!=='pointer'&&c.querySelector('button,a[href]')===null)
     };
    },before);
    check(label+' approved headings and symptom copy unchanged',content.heads&&content.symptoms);
    check(label+' all five labels and four method texts unchanged',content.chain&&content.method&&content.microcopy);
    check(label+' original decorative SVGs loaded',content.icons);
    check(label+' no overflow, touch targets, no fake card controls',content.noOverflow&&content.targets&&content.staticCards,JSON.stringify(content));
    for(const [kind,count] of [['alignment',5],['method',4]]){
     const step=p.locator('.sc-stepper--'+kind),tabs=step.getByRole('tab');
     check(label+' '+kind+' default, count and ARIA',await tabs.count()===count&&consistent(await state(step),0,kind));
     for(let i=0;i<count;i++){
      await tabs.nth(i).evaluate(t=>t.scrollIntoView({block:'center',inline:'nearest'}));
      await tabs.nth(i).click();
      check(label+' '+kind+' select '+(i+1),consistent(await state(step),i,kind));
     }
     await tabs.last().press('Home');
     let s=await state(step);check(label+' '+kind+' Home and focus',consistent(s,0,kind)&&s.focused===s.selected[0]);
     await tabs.first().press('ArrowRight');
     s=await state(step);check(label+' '+kind+' arrow and roving focus',consistent(s,1,kind)&&s.focused===s.selected[0]);
     await tabs.nth(1).press('End');
     s=await state(step);check(label+' '+kind+' End and focus',consistent(s,count-1,kind)&&s.focused===s.selected[0]);
     await tabs.last().press('Home');
     const motion=await step.locator('[role=tabpanel]:not([hidden])').evaluate(el=>getComputedStyle(el).animationName);
     check(label+' '+kind+' reduced motion suppresses fade',motion==='none',motion);
    }
    check(label+' local-only, no errors or unavailable assets',f.forbidden.length===0&&f.errors.length===0&&f.missing.length===0,JSON.stringify({forbidden:f.forbidden,errors:f.errors,missing:f.missing}));
    if([390,1440].includes(width)){
     const locale=route==='/'?'es':route.split('/')[1];
     await p.locator('#problema').screenshot({path:path.join(out,locale+'-alignment-'+width+'.png'),animations:'disabled'});
     await p.locator('#metodo').screenshot({path:path.join(out,locale+'-method-'+width+'.png'),animations:'disabled'});
    }
   }finally{await f.context.close();}
  }
  const nojs=await open(route,390,{javaScriptEnabled:false});
  try{
   const panels=nojs.page.locator('.sc-stepper-panel');
   check(route+' no JS: all nine descriptions visible',await panels.count()===9&&await panels.filter({visible:true}).count()===9);
   check(route+' no JS: no dead tab controls',await nojs.page.locator('.sc-stepper-tabs:visible').count()===0);
  }finally{await nojs.context.close();}
 }
 const touch=await open('/',390,{isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 try{const t=touch.page.locator('.sc-stepper--alignment');await t.getByRole('tab').nth(3).tap();check('Touch selects alignment stage',consistent(await state(t),3,'alignment'));const m=touch.page.locator('.sc-stepper--method');await m.getByRole('tab').nth(2).tap();check('Touch selects method stage',consistent(await state(m),2,'method'));}finally{await touch.context.close();}
 const normal=await open('/',1440);
 try{const m=normal.page.locator('.sc-stepper--method');await m.getByRole('tab').nth(1).click();const anim=await m.locator('[role=tabpanel]:not([hidden])').evaluate(el=>{const s=getComputedStyle(el);return [s.animationName,s.animationIterationCount,s.animationDuration];});check('Normal motion: finite 220 ms panel transition',anim[0]==='sc-stepper-enter'&&anim[1]==='1'&&anim[2]==='0.22s',JSON.stringify(anim));}finally{await normal.context.close();}
 }finally{if(browser)await browser.close();server.close();const failed=tests.filter(t=>!t.pass).length;fs.writeFileSync(path.join(out,'sequence-qa.json'),JSON.stringify({scope:'Local Chromium; external services and font CDN blocked. No production writes.',passed:tests.length-failed,failed,tests},null,2));console.log('INSTITUTIONAL SEQUENCE CHECKS: '+(tests.length-failed)+' passed, '+failed+' failed');if(failed)process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
