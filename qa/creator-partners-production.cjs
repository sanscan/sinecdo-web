'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=process.cwd(),origin='https://sinecdo.com',endpoint='/api/creator-partners-intake.php';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{
 const b=await chromium.launch();let checks=0;const check=(n,x)=>{assert.ok(x,n);checks++;console.log('PASS CP production mock '+n);};
 try{
  for(const home of ['index.html','en/index.html','it/index.html']){
   const html=fs.readFileSync(path.join(root,home),'utf8'),footer=html.match(/<footer[\s\S]*?<\/footer>/)?.[0]||'';
   check('Homepage footer links to CP '+home,footer.includes('href="/creator-partners/" hreflang="es-AR"'));
  }
  check('sitemap lists CP production URL',fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').includes('<loc>'+origin+'/creator-partners/</loc>'));
  for(const mode of ['disabled','ready']){
   const ctx=await b.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'});
   let requests=[],external=[],errors=[],postCount=0,behavior='timeout';
   await ctx.route('**/*',async r=>{
    const q=r.request(),u=new URL(q.url());
    if(u.origin!==origin){if(!['fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))external.push(u.hostname);return r.abort();}
    if(u.pathname===endpoint){
     if(q.method()==='GET')return r.fulfill({status:mode==='ready'?200:503,json:mode==='ready'?{ok:true,ready:true,privacy_version:'CP-2026-12-05.1',token:'synthetic-form-token'}:{ok:false,code:'not_configured'}});
     requests.push(q.postDataJSON());postCount++;
     if(behavior==='timeout')return r.fulfill({status:503,json:{ok:false,code:'upstream'}});
     if(behavior==='mismatch')return r.fulfill({status:200,json:{ok:true,request_id:crypto.randomUUID(),receipt:'CP-'+'a'.repeat(24)}});
     if(behavior==='challenge')return r.fulfill({status:400,json:{ok:false,code:'challenge'}});
     return r.fulfill({status:200,json:{ok:true,request_id:requests.at(-1).request_id,receipt:'CP-'+'a'.repeat(24)}});
    }
    if(q.method()!=='GET'||u.pathname.startsWith('/api/')){external.push(u.pathname);return r.abort();}
    const f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:'not found'});
    return r.fulfill({status:200,contentType:types[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
   });
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/creator-partners/');
   const form=p.locator('#cp-application'),button=form.locator('button[type=submit]'),status=form.locator('.cp-form-status'),note=p.locator('#cp-demo-note');
   await p.waitForFunction(()=>!document.querySelector('#cp-demo-note').textContent.includes('Comprobando'));
   check('no staging banner '+mode,await p.locator('.sinecdo-staging-banner').count()===0);
   check('production robots directives '+mode,await p.locator('meta[name=robots]').getAttribute('content')==='index,follow');
   if(mode==='disabled'){
    check('unconfigured production has disabled submit',await button.isDisabled());check('unconfigured production has disabled inputs',await p.locator('#cp-email').isDisabled());check('clear availability notice',(await note.innerText()).includes('no están habilitadas'));check('no post when disabled',postCount===0);
   }else{
    check('readiness enables form',await button.isEnabled());
    for(const [id,v] of [['name','QA Demo'],['email','qa@example.invalid'],['instagram','@qa_cp_demo'],['specialty','Educación'],['community','Fixture sintético']])await p.locator('#cp-'+id).fill(v);
    await p.locator('#cp-country').selectOption('Argentina');await p.locator('#cp-product').selectOption('No');await p.locator('#cp-fit').selectOption('Sí');await p.locator('#cp-consent-privacy').check();await p.locator('#cp-consent-contact').check();
    await button.click();await status.getByText('No pudimos confirmar', {exact:false}).count().catch(()=>0);
    await p.waitForFunction(()=>document.querySelector('.cp-form-status').textContent.includes('No pudimos confirmar')&&!document.querySelector('#cp-application button[type=submit]').disabled);
    check('failed attempt retains data and does not claim receipt',await p.locator('#cp-name').inputValue()==='QA Demo'&&postCount===1);
    behavior='mismatch';await button.click();await p.waitForFunction(()=>document.querySelector('.cp-form-status').textContent.includes('No pudimos confirmar')&&!document.querySelector('#cp-application button[type=submit]').disabled);
    check('mismatched receipt rejected',postCount===2&&requests[0].request_id===requests[1].request_id);
    behavior='challenge';await button.click();await p.waitForFunction(()=>document.querySelector('.cp-form-status').textContent.includes('sesión del formulario se renovó')&&!document.querySelector('#cp-application button[type=submit]').disabled);
    check('expired token renews without new request id',postCount===3&&requests[0].request_id===requests[2].request_id);
    behavior='success';await button.click();await p.waitForFunction(()=>document.querySelector('.cp-form-status').textContent.includes('Postulación recibida'));
    check('receipt only after matching server response',postCount===4&&(await status.innerText()).includes('CP-'+'a'.repeat(24)));
    check('payload carries current consent version',requests.every(r=>r.privacy_version==='CP-2026-12-05.1'&&r.privacy===true&&r.contact===true));
    check('all retries share identical id and payload',requests.every(r=>JSON.stringify(r)===JSON.stringify(requests[0])));
    check('successful receipt locks and clears form',await button.isDisabled()&&await p.locator('#cp-name').inputValue()==='');
    check('nothing written to browser storage',await p.evaluate(()=>!localStorage.length&&!sessionStorage.length));
   }
   check('no external services or runtime errors '+mode,!external.length&&!errors.length);
   await ctx.close();
  }
  console.log('ALL CP PRODUCTION MOCK CHECKS PASSED: '+checks);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
