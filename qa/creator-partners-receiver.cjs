'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
let tests=0;function check(name,fn){fn();tests++;console.log('PASS CP receiver '+name);}
const props={CP_MODE:'qa',CP_CRM_ID:'QA_ONLY_SHEET_01234567890123456789',CP_LIVE_CRM_ID:'LIVE_ONLY_SHEET_01234567890123456789',CP_RELAY_SECRET:'a'.repeat(64),CP_ENABLED:'true',CP_PRIVACY_APPROVED:'false',CP_PRIVACY_VERSION:'CP-2026-12-04.1'};
let tables={},mails=[],batches=0,failBatch=false,failMail=false,quota=100,locked=false;
const signedBytes=b=>Array.from(b,x=>x>127?x-256:x);
const fakeSheet=(id)=>({getSheetId:()=>id,getLastColumn:()=>tables[id][0].length,getLastRow:()=>tables[id].length,getRange:()=>({getValues:()=>structuredClone(tables[id])})});
const ctx=vm.createContext({
 console,Date,
 PropertiesService:{getScriptProperties:()=>({getProperties:()=>({...props})})},
 Utilities:{DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'UTF-8'},computeDigest:(_,s)=>signedBytes(crypto.createHash('sha256').update(s).digest()),computeHmacSha256Signature:(s,k)=>signedBytes(crypto.createHmac('sha256',k).update(s).digest()),getUuid:()=>crypto.randomUUID()},
 ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({getContent:()=>s,setMimeType(){return this;}})},
 SpreadsheetApp:{openById:id=>{assert.equal(id,props.CP_CRM_ID);return {getSheetByName:n=>n==='INBOUND_LEADS'?fakeSheet(200007):n==='INBOUND_INTERACTIONS'?fakeSheet(200008):null};}},
 Sheets:{Spreadsheets:{batchUpdate:({requests},id)=>{
   assert.equal(id,props.CP_CRM_ID);if(failBatch)throw Error('mock atomic failure');
   const next=structuredClone(tables);
   for(const req of requests){
     if(req.appendCells){const a=req.appendCells;assert.equal(a.fields,'userEnteredValue');assert.ok([200007,200008].includes(a.sheetId));for(const row of a.rows){next[a.sheetId].push(row.values.map(c=>{assert.deepEqual(Object.keys(c.userEnteredValue),['stringValue']);return c.userEnteredValue.stringValue;}));}}
     else{const u=req.updateCells;assert.equal(u.fields,'userEnteredValue');assert.ok([200007,200008].includes(u.start.sheetId));u.rows.forEach((r,i)=>r.values.forEach((c,j)=>{assert.deepEqual(Object.keys(c.userEnteredValue),['stringValue']);next[u.start.sheetId][u.start.rowIndex+i][u.start.columnIndex+j]=c.userEnteredValue.stringValue;}));}
   }
   tables=next;batches++;
 }}},
 LockService:{getScriptLock:()=>({tryLock:()=>{if(locked)return false;locked=true;return true;},hasLock:()=>locked,releaseLock:()=>{locked=false;}})},
 ScriptApp:{getProjectTriggers:()=>[{getHandlerFunction:()=> 'drainPartnerNotifications'}]},
 MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:o=>{if(failMail)throw Error('mock ambiguous provider failure');mails.push({...o});quota--;}}
});
vm.runInContext(fs.readFileSync('integrations/creator-partners/Code.gs','utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
tables[200007]=[Array.from(run('CP_LEADS'))];tables[200008]=[Array.from(run('CP_EVENTS'))];
function rows(id){return tables[id].slice(1).map(r=>Object.fromEntries(tables[id][0].map((h,i)=>[h,r[i]])));}
function fixture(overrides={}){const id=crypto.randomUUID(),s=id.replace(/-/g,'').slice(0,12);return {request_id:id,name:'QA Creator Partners',email:'qa+'+s+'@example.invalid',country:'Argentina',instagram:'qa_cp_'+s,specialty:'=1+1',web:'',community:'Fixture sintético',product:'No',fit:'Sí',privacy:true,contact:true,privacy_version:props.CP_PRIVACY_VERSION,utm_source:'qa',utm_medium:'internal',utm_campaign:'launch',...overrides};}
function envelope(payload,age=0,bad=false){const p=JSON.stringify(payload),timestamp=String(Math.floor(Date.now()/1000)-age);return {postData:{contents:JSON.stringify({timestamp,payload:p,signature:bad?'0'.repeat(64):crypto.createHmac('sha256',props.CP_RELAY_SECRET).update(timestamp+'.'+p).digest('hex')})}};}
function post(p,age=0,bad=false){ctx.event=envelope(p,age,bad);return JSON.parse(run('doPost(event).getContent()'));}
const apply=a=>({action:'apply',mode:props.CP_MODE,application:a});
const a=fixture();
check('unsigned request rejected without writes',()=>{assert.equal(post(apply(a),0,true).code,'unauthorized');assert.equal(batches,0);});
check('stale request rejected',()=>assert.equal(post(apply(a),301).code,'unauthorized'));
check('cross-environment refused',()=>assert.equal(post({...apply(a),mode:'production'}).code,'not_configured'));
check('signed ping checks schema and worker',()=>assert.equal(post({action:'ping',mode:'qa'}).worker,true));
check('disabled receiver blocks writes',()=>{props.CP_ENABLED='false';assert.equal(post(apply(a)).code,'not_configured');props.CP_ENABLED='true';});
check('missing privacy consent rejected',()=>assert.equal(post(apply({...a,privacy:false})).code,'invalid'));
check('invalid enum rejected',()=>assert.equal(post(apply({...a,product:'X'})).code,'invalid'));
check('real email cannot enter QA',()=>assert.equal(post(apply({...a,email:'person@example.com'})).code,'invalid'));
let receipt;
check('atomic application creates one lead and three events',()=>{const r=post(apply(a));assert.equal(r.ok,true);receipt=r.receipt;assert.match(receipt,/^CP-[a-f0-9]{24}$/);assert.equal(rows(200007).length,1);assert.equal(rows(200008).length,3);assert.equal(batches,1);});
check('formula-like text written literally via stringValue',()=>assert.equal(rows(200007)[0].Especialidad_Declarada,'=1+1'));
check('no implicit marketing or proposal consent',()=>{const r=rows(200007)[0];assert.equal(r.Marketing_Consent,'FALSE');assert.equal(r.Email_Proposal_Consent,'FALSE');});
check('same request id same receipt no duplicate',()=>{assert.equal(post(apply(a)).receipt,receipt);assert.equal(batches,1);});
check('same request id different payload conflict',()=>assert.equal(post(apply({...a,community:'changed'})).code,'conflict'));
check('identity collision requires human review',()=>{assert.equal(post(apply(fixture({instagram:a.instagram}))).code,'review_identity');assert.equal(rows(200007).length,1);});
check('atomic failure has no rows or receipt',()=>{const b=fixture();failBatch=true;assert.equal(post(apply(b)).code,'server');failBatch=false;assert.equal(rows(200007).length,1);assert.equal(rows(200008).length,3);});
check('quota exhaustion leaves messages queued',()=>{quota=0;run('drainPartnerNotifications()');assert.equal(rows(200008).filter(r=>r.Delivery_Status==='QUEUED').length,2);quota=100;});
check('worker sends two QA messages only to verified alias',()=>{run('drainPartnerNotifications()');assert.equal(mails.length,2);assert.ok(mails.every(m=>m.to==='partners@sinecdo.com'&&m.subject.startsWith('[QA INTERNO]')&&m.replyTo==='partners@sinecdo.com'));assert.equal(rows(200008).filter(r=>r.Delivery_Status==='SENT').length,2);});
check('worker does not repeat sent messages',()=>{run('drainPartnerNotifications()');assert.equal(mails.length,2);});
check('resubmission keeps existing lead and does not queue second acknowledgement',()=>{const b=fixture({email:a.email,instagram:a.instagram,community:'Otra necesidad'});assert.equal(post(apply(b)).ok,true);assert.equal(rows(200007).length,1);assert.equal(rows(200008).filter(r=>r.Event_Type==='CONFIRMATION_CREATOR').length,1);assert.equal(rows(200007)[0].Problema_Audiencia,a.community);});
check('ambiguous provider failure requires review and never auto-resends',()=>{failMail=true;run('drainPartnerNotifications()');failMail=false;const n=mails.length;assert.equal(rows(200008).filter(r=>r.Delivery_Status==='REVIEW_REQUIRED').length,1);run('drainPartnerNotifications()');assert.equal(mails.length,n);});
check('production requires privacy approval and exact canonical target',()=>{props.CP_MODE='production';assert.equal(post({action:'ping',mode:'production'}).code,'server');props.CP_CRM_ID=props.CP_LIVE_CRM_ID;assert.equal(post(apply(a)).code,'not_configured');props.CP_MODE='qa';props.CP_CRM_ID='QA_ONLY_SHEET_01234567890123456789';});
check('QA self-test returns one application and two accepted notification statuses',()=>{const result=run('runPartnersSelfTest()');assert.equal(result.ok,true);assert.equal(result.events.filter(e=>e.status==='SENT').length,2);assert.ok(mails.every(m=>m.to==='partners@sinecdo.com'));});
check('all locks released',()=>assert.equal(locked,false));
console.log('ALL CP RECEIVER CHECKS PASSED: '+tests);
