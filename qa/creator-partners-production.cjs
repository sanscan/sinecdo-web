'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://sinecdo.com',endpoint='/api/creator-partners-contact.php';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{const browser=await chromium.launch();let checks=0;const check=(n,v)=>{assert.ok(v,n);checks++;console.log('PASS CP email contact '+n);};
try{
 for(const home of ['index.html','en/index.html','it/index.html']){const h=fs.readFileSync(path.join(root,home),'utf8'),i=h.indexOf('<footer'),j=h.indexOf('</footer>',i),footer=i>=0&&j>=0?h.slice(i,j+9):'';check('homepage footer links to Creator Partners '+home,footer.includes('href="/creator-partners/" hreflang="es-AR"'));}
 check('sitemap includes Creator Partners',fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').includes('<loc>'+origin+'/creator-partners/</loc>'));
 for(const width of [390,720,980,1440])for(const mode of ['success','failure']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});let payload=null,external=[],errors=[];
  await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==origin){if(!['fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))external.push(u.hostname);return route.abort();}
   if(u.pathname===endpoint){payload=await req.postDataBuffer();return route.fulfill({status:mode==='success'?200:503,contentType:'application/json',body:JSON.stringify(mode==='success'?{ok:true,message:'accepted'}:{ok:false,message:'No pudimos enviar tu consulta. Escribinos a partners@sinecdo.com.'})});}
   if(req.method()!=='GET')return route.abort();const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'not found'});return route.fulfill({status:200,contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/creator-partners/');
  check('public index directives '+width,await page.locator('meta[name=robots]').getAttribute('content')==='index,follow');
  const form=page.locator('#cp-contact'),button=form.locator('button[type=submit]');
  check('simple form fields '+width,await form.locator('#cp-name').count()===1&&await form.locator('#cp-email').count()===1&&await form.locator('#cp-message').count()===1);
  check('privacy consent required '+width,await form.locator('#cp-consent-contact').isVisible());
  await form.locator('#cp-name').fill('QA Contact');await form.locator('#cp-email').fill('qa@example.invalid');await form.locator('#cp-message').fill('Consulta sintética de prueba.');await form.locator('#cp-consent-contact').check();
  await button.click();const status=form.locator('.cp-form-status');await page.waitForFunction(()=>document.querySelector('.cp-form-status').textContent.length>0);
  if(mode==='success'){check('success only after accepted email endpoint '+width,(await status.innerText()).includes('aceptó tu consulta')&&payload!==null);}
  else{check('failure is explicit and does not claim success '+width,(await status.innerText()).includes('No pudimos enviar')&&payload!==null);}
  const body=payload.toString();check('only name email message consent transmitted '+width,body.includes('name')&&body.includes('email')&&body.includes('message')&&body.includes('contact_consent')&&!body.includes('instagram'));
  check('no runtime errors or unintended external services '+width,errors.length===0&&external.length===0);
  await context.close();
 }
 console.log('ALL CREATOR PARTNERS EMAIL CONTACT CHECKS PASSED: '+checks);
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
