'use strict';
// Creator Partners isolated QA. External calls blocked; no real submission.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = process.cwd();
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server = http.createServer((req,res)=>{
 let url; try{url=new URL(req.url,'http://localhost');}catch{res.writeHead(400);return res.end();}
 let pathname;try{pathname=decodeURIComponent(url.pathname);}catch{res.writeHead(400);return res.end();}
 if(pathname.endsWith('/')) pathname+='index.html';
 const file=path.resolve(root,'.'+pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch(); let count=0;
 const check=(name,value)=>{assert.ok(value,name);console.log('PASS CP '+name);count++;};
 try {
  for(const width of [390,720,980,1440]){
   const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
   const unexpected=[]; await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin||u.pathname.startsWith('/api/')||route.request().method()!=='GET'){if(!['fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))unexpected.push(u.pathname);return route.abort();}return route.continue();});
   const page=await context.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
   const res=await page.goto(origin+'/creator-partners/');check('route '+width,res.status()===200);
   await page.locator('.cp-photo').evaluateAll(async imgs=>{for(const img of imgs){img.loading='eager';await img.decode();}});
   check('five decoded originals '+width,await page.locator('.cp-photo').evaluateAll(imgs=>imgs.length===5&&imgs.every(i=>i.naturalWidth>0)));
   check('no horizontal overflow '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   check('one H1 '+width,await page.locator('h1').count()===1);
   check('noindex '+width,(await page.locator('meta[name=robots]').getAttribute('content')).includes('noindex'));
   check('staging banner '+width,await page.locator('.sinecdo-staging-banner').isVisible());
   check('anchors '+width,await page.locator('a[href^="#"]').evaluateAll(a=>a.every(n=>document.getElementById(n.hash.slice(1)))));
   const faq=page.locator('.cp-faq details').first();await faq.locator('summary').click();check('FAQ opens '+width,await faq.evaluate(n=>n.open));await faq.locator('summary').click();
   check('reduced motion '+width,await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior==='auto'));
   if(width<=850){await page.locator('.cp-menu').click();check('nav opens '+width,await page.locator('#cp-nav-links').isVisible());await page.keyboard.press('Escape');check('nav closes '+width,!(await page.locator('#cp-nav-links').isVisible()));}
   if(width===390){
    const form=page.locator('#cp-application');
    check('preview does not name fields',await form.locator('input[name],select[name],textarea[name]').count()===0);
    await page.locator('#cp-name').fill('QA Demo');await page.locator('#cp-email').fill('qa@example.invalid');await page.locator('#cp-country').selectOption('Argentina');await page.locator('#cp-instagram').fill('@qa-demo');await page.locator('#cp-specialty').fill('Educación');await page.locator('#cp-community').fill('Preguntas de prueba');await page.locator('#cp-product').selectOption('No');await page.locator('#cp-fit').selectOption('Sí');await page.locator('#cp-consent-privacy').check();await page.locator('#cp-consent-contact').check();
    await form.locator('button[type=submit]').click();
    check('demo receipt is explicitly simulation',(await form.locator('.cp-form-status').innerText()).includes('No se enviaron ni almacenaron datos'));
    check('no navigation after demo',page.url()===origin+'/creator-partners/');
   }
   check('no runtime errors '+width,errors.length===0);check('no network submission or analytics '+width,unexpected.length===0);
   await context.close();
  }
  const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:900}});await nojs.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());const p=await nojs.newPage();await p.goto(origin+'/creator-partners/');check('no JS content available',await p.locator('h1').isVisible());check('no JS submit disabled',await p.locator('#cp-application button[type=submit]').isDisabled());check('no JS nav visible',await p.locator('#cp-nav-links').isVisible());await nojs.close();
  console.log('ALL CREATOR PARTNERS CHECKS PASSED: '+count);
 } finally {await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);server.close();process.exit(1);});