'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd(),prod='https://sinecdo.com',preview='https://sinecdo-preview.invalid';
const mailto='mailto:partners@sinecdo.com';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
let count=0;
function check(label,value){assert.ok(value,label);count++;console.log('PASS CP mailto '+label);}
(async()=>{
 for(const route of ['index.html','en/index.html','it/index.html']){
  const html=fs.readFileSync(path.join(root,route),'utf8');
  check('localized Home links to Spanish Creator Partners '+route,html.split('href="/creator-partners/" hreflang="es-AR"').length===2);
 }
 for(const loc of ['es','en','it']){
  const html=fs.readFileSync(path.join(root,'privacy',loc,'index.html'),'utf8');
  check('public notice describes manual email, not CP intake '+loc,html.includes(mailto)&&html.includes('mailto:diagnostico@sinecdo.com')&&!/Apps Script|casillas deben|both must be accepted|entrambe devono essere selezionate|plazo operativo específico|specific operational period|periodo operativo specifico/.test(html));
 }
 check('canonical production sitemap',fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').includes('<loc>'+prod+'/creator-partners/</loc>'));
 const browser=await chromium.launch();
 try{
  for(const [origin,width] of [[prod,390],[prod,720],[prod,980],[prod,1440],[preview,390]]){
   const suffix=origin+' '+width;
   const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
   const forbidden=[],missing=[],errors=[];
   await ctx.route('**/*',async route=>{
    const q=route.request(),u=new URL(q.url());
    if(u.origin!==origin){if(!['fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))forbidden.push(u.origin);return route.abort();}
    if(q.method()!=='GET'||u.pathname.startsWith('/api/')){forbidden.push(u.pathname);return route.abort();}
    const f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){missing.push(u.pathname);return route.fulfill({status:404,body:'not found'});}
    return route.fulfill({status:200,contentType:types[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
   });
   try{
    const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
    const response=await p.goto(origin+'/creator-partners/',{waitUntil:'networkidle'});
    const c=p.locator('#contacto'),cta=c.getByRole('link',{name:'Escribir por email',exact:true}),address=c.getByRole('link',{name:'partners@sinecdo.com',exact:true});
    check('landing and artwork '+suffix,response.status()===200&&await p.locator('.cp-hero img.cp-photo').evaluate(e=>e.complete&&e.naturalWidth>0));
    check('right recipient, visible address and send instructions '+suffix,await cta.getAttribute('href')===mailto&&await address.isVisible()&&await address.getAttribute('href')===mailto&&(await c.innerText()).includes('envialo desde ahí'));
    check('no web form, hidden intake, or success claims '+suffix,await p.locator('form,input,textarea,select,button[type=submit],#cp-demo-note,.cp-form-status').count()===0&&!/Postulación recibida|No se enviarán datos|identificador de postulación/i.test(await p.locator('body').innerText()));
    check('section links target contact area '+suffix,await p.locator('a[href="#contacto"]').count()===3);
    check('tap target and no horizontal overflow '+suffix,await cta.evaluate(e=>e.getBoundingClientRect().height>=44&&e.getBoundingClientRect().width>=44)&&await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await cta.evaluate(el=>el.addEventListener('click',e=>{e.preventDefault();window.qaMailto=el.getAttribute('href');},{once:true}));
    await cta.click();
    check('visitor click targets mailto, never sends from site '+suffix,await p.evaluate(()=>window.qaMailto)===mailto);
    const robots=await p.locator('meta[name=robots]').getAttribute('content');
    check('production indexing and staging isolation '+suffix,origin===prod?robots==='index,follow'&&await p.locator('.sinecdo-staging-banner').count()===0:/noindex.*nofollow/i.test(robots)&&await p.locator('.sinecdo-staging-banner').count()===1);
    check('no service calls, missing assets, or script errors '+suffix,!forbidden.length&&!missing.length&&!errors.length);
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
 console.log('ALL CP MAILTO CHECKS PASSED: '+count);
})().catch(e=>{console.error(e);process.exit(1);});
