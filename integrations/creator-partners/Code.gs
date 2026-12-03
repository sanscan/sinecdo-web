/**
 * Creator Partners — standalone Apps Script project, NOT the B2B project.
 * Enable Advanced Google Sheets service v4. All writes use typed stringValue
 * and atomic batchUpdate. Configure script properties outside source control.
 */
const CP_PRIVACY = 'CP-2026-12-03.1';
const CP_NOTIFY = 'partners@sinecdo.com';
const CP_LEADS = ['Lead_ID','Creator_ID','Nombre','Instagram_Handle','Instagram_URL','IGSID','Email','Pais','Idioma','Web_Otros_Canales','Nicho_ID','Especialidad_Declarada','Seguidores_Declarados','Seguidores_Observados','Seguidores_Fecha','Seguidores_Fuente','Problema_Audiencia','Producto_Digital_Actual','Producto_Hipotetico','Disposicion_Validar_Promocionar','Fit','Motivo_Fit','Source_Channel','Source_Ref','UTM_Source','UTM_Medium','UTM_Campaign','Entry_Point','First_Touch_At','Last_Touch_At','Landing_URL','Privacy_Accepted','Privacy_Version','Contact_Requested','Contact_Consent_At','Email_Proposal_Consent','Marketing_Consent','Opt_Out_At','Do_Not_Contact','Status','Owner','Qualification_Score','Qualification_Notes','Next_Action','Next_Action_At','Last_Response_At','Meeting_Invited_At','Meeting_Booked_At','Proposal_Sent_At','Agreement_Signed_At','Lost_Reason','Created_At','Updated_At'];
const CP_EVENTS = ['Interaction_ID','Lead_ID','Creator_ID','Timestamp_UTC','Channel','Direction','Event_Type','Provider_Event_ID','Source_Ref','Campaign','Summary_Sanitizado','Consent_Status','Messaging_Window_Expires_At','Automation_State','Human_Handoff','Delivery_Status','Provider_ID','Error_Code','Approved_By','Approved_At','Request_ID','Receipt','Fingerprint'];
function cpJson_(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);}
function cpHex_(bytes){return bytes.map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');}
function cpHash_(s){return cpHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8));}
function cpSign_(s,key){return cpHex_(Utilities.computeHmacSha256Signature(s,key,Utilities.Charset.UTF_8));}
function cpEqual_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
function cpCfg_(){
  const p=PropertiesService.getScriptProperties().getProperties();
  if(!/^[a-f0-9]{64}$/.test(p.CP_RELAY_SECRET||'')||!/^[A-Za-z0-9_-]{20,}$/.test(p.CP_CRM_ID||'')||!/^[A-Za-z0-9_-]{20,}$/.test(p.CP_LIVE_CRM_ID||'')||!['qa','production'].includes(p.CP_MODE))throw Error('config');
  if((p.CP_MODE==='production')!==(p.CP_CRM_ID===p.CP_LIVE_CRM_ID))throw Error('target');
  return {id:p.CP_CRM_ID,mode:p.CP_MODE,key:p.CP_RELAY_SECRET,enabled:p.CP_ENABLED==='true',privacyApproved:p.CP_PRIVACY_APPROVED==='true',version:p.CP_PRIVACY_VERSION||''};
}
function cpTable_(book,name,headers){
  const sheet=book.getSheetByName(name);
  if(!sheet||sheet.getLastColumn()!==headers.length||sheet.getLastRow()<1)throw Error('schema');
  const data=sheet.getRange(1,1,sheet.getLastRow(),headers.length).getValues();
  if(JSON.stringify(data[0])!==JSON.stringify(headers))throw Error('schema');
  return {id:sheet.getSheetId(),headers,rows:data.slice(1).map((r,i)=>({row:i+1,value:Object.fromEntries(headers.map((h,j)=>[h,r[j]]))}))};
}
function cpTables_(cfg){const b=SpreadsheetApp.openById(cfg.id);return {leads:cpTable_(b,'INBOUND_LEADS',CP_LEADS),events:cpTable_(b,'INBOUND_INTERACTIONS',CP_EVENTS)};}
function cpValue_(x){return {userEnteredValue:{stringValue:String(x??'')}};}
function cpAppend_(table,obj){return {appendCells:{sheetId:table.id,rows:[{values:table.headers.map(h=>cpValue_(obj[h]))}],fields:'userEnteredValue'}};}
function cpUpdate_(table,row,obj){return Object.entries(obj).map(([k,v])=>{const col=table.headers.indexOf(k);if(col<0)throw Error('schema');return {updateCells:{start:{sheetId:table.id,rowIndex:row,columnIndex:col},rows:[{values:[cpValue_(v)]}],fields:'userEnteredValue'}};});}
function cpBatch_(cfg,requests){if(requests.length)Sheets.Spreadsheets.batchUpdate({requests},cfg.id);}
function cpValidate_(a,mode){
  if(!a||typeof a!=='object'||Array.isArray(a))return false;
  for(const [k,max] of Object.entries({request_id:36,name:180,email:254,country:60,instagram:30,specialty:180,web:180,community:1500,product:30,fit:40})){
    const s=a[k];if(typeof s!=='string'||Array.from(s).length>max||(k!=='web'&&!s.trim())||/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(s))return false;
  }
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(a.request_id)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)||/[\r\n]/.test(a.email)||a.email!==a.email.toLowerCase()||!/^[a-z0-9._]{1,30}$/.test(a.instagram))return false;
  if(!['Argentina','Bolivia','Brasil','Chile','Colombia','Costa Rica','Ecuador','España','México','Paraguay','Perú','Uruguay','Estados Unidos','Otro'].includes(a.country)||!['Sí','No','En desarrollo'].includes(a.product)||!['Sí','Quiero conocer más','No'].includes(a.fit))return false;
  if(a.privacy!==true||a.contact!==true||a.privacy_version!==CP_PRIVACY)return false;
  for(const k of ['utm_source','utm_medium','utm_campaign'])if(typeof a[k]!=='string'||!/^[A-Za-z0-9_.-]{0,100}$/.test(a[k]))return false;
  if(mode==='qa'&&(!a.name.startsWith('QA ')||!a.email.endsWith('@example.invalid')||!a.instagram.startsWith('qa_cp_')))return false;
  return true;
}
function cpEvent_(id,lead,creator,time,type,request,receipt,extra={}){
  return Object.assign({Interaction_ID:id,Lead_ID:lead,Creator_ID:creator,Timestamp_UTC:time,Channel:'LANDING',Direction:'INBOUND',Event_Type:type,Consent_Status:'PRIVACY_ACCEPTED; CONTACT_REQUESTED',Request_ID:request,Receipt:receipt},extra);
}
function cpApply_(cfg,a,fingerprint){
  const t=cpTables_(cfg),existing=t.events.rows.find(r=>r.value.Event_Type==='LANDING_APPLICATION'&&r.value.Request_ID===a.request_id);
  if(existing)return existing.value.Fingerprint===fingerprint?{ok:true,request_id:a.request_id,receipt:existing.value.Receipt}:{ok:false,code:'conflict'};
  const matches=t.leads.rows.filter(r=>String(r.value.Email).trim().toLowerCase()===a.email||String(r.value.Instagram_Handle).trim().toLowerCase().replace(/^@/,'')===a.instagram);
  if(matches.length>1||(matches.length===1&&(String(matches[0].value.Email).toLowerCase()!==a.email||String(matches[0].value.Instagram_Handle).toLowerCase().replace(/^@/,'')!==a.instagram)))return {ok:false,code:'review_identity'};
  const prev=matches[0],time=new Date().toISOString(),lead=prev?String(prev.value.Lead_ID):'CP-L-'+cpHash_(a.email+'|'+a.instagram).slice(0,24),creator=prev?String(prev.value.Creator_ID||''):'';
  const receipt='CP-'+cpHash_('receipt|'+a.request_id).slice(0,24);
  const recent=t.events.rows.filter(r=>r.value.Event_Type==='LANDING_APPLICATION'&&Date.parse(r.value.Timestamp_UTC)>Date.now()-86400000);
  if(recent.length>=40||recent.filter(r=>r.value.Lead_ID===lead).length>=3)return {ok:false,code:'rate_limit'};
  const prefix='CP-I-'+cpHash_(a.request_id).slice(0,24);
  const req=[];
  if(!prev){
    req.push(cpAppend_(t.leads,{Lead_ID:lead,Nombre:a.name,Instagram_Handle:a.instagram,Instagram_URL:'https://www.instagram.com/'+a.instagram+'/',Email:a.email,Pais:a.country,Idioma:'es',Web_Otros_Canales:a.web,Especialidad_Declarada:a.specialty,Problema_Audiencia:a.community,Producto_Digital_Actual:a.product,Disposicion_Validar_Promocionar:a.fit,Source_Channel:'LANDING',UTM_Source:a.utm_source,UTM_Medium:a.utm_medium,UTM_Campaign:a.utm_campaign,Entry_Point:'CREATOR_PARTNERS',First_Touch_At:time,Last_Touch_At:time,Landing_URL:'https://sinecdo.com/creator-partners/',Privacy_Accepted:'TRUE',Privacy_Version:CP_PRIVACY,Contact_Requested:'TRUE',Contact_Consent_At:time,Email_Proposal_Consent:'FALSE',Marketing_Consent:'FALSE',Do_Not_Contact:'FALSE',Status:'QUALIFICATION_PENDING',Next_Action:'Revisar postulación',Created_At:time,Updated_At:time}));
  }else{
    // A public unauthenticated resubmission must not overwrite verified identity,
    // prior qualification, marketing permissions or opt-out decisions.
    req.push(...cpUpdate_(t.leads,prev.row,{Last_Touch_At:time,Updated_At:time}));
  }
  req.push(cpAppend_(t.events,cpEvent_(prefix,lead,creator,time,'LANDING_APPLICATION',a.request_id,receipt,{Fingerprint:fingerprint,Source_Ref:a.utm_source,Campaign:a.utm_campaign,Summary_Sanitizado:prev?'Nueva presentación a revisar: '+a.specialty+' | '+a.community+' | Producto: '+a.product+' | Validación: '+a.fit:'Postulación web registrada. Consultar perfil inbound.',Automation_State:'QUALIFICATION_PENDING',Human_Handoff:'TRUE',Delivery_Status:'REGISTERED'})));
  req.push(cpAppend_(t.events,cpEvent_(prefix+'-N',lead,creator,time,'NOTIFICATION_INTERNAL',a.request_id,receipt,{Direction:'OUTBOUND',Delivery_Status:'QUEUED',Summary_Sanitizado:'Aviso interno de nueva postulación'})));
  const doNotContact=prev&&(/^(true|si|sí|1)$/i.test(String(prev.value.Do_Not_Contact))||String(prev.value.Opt_Out_At||'').trim()!=='');
  // Acknowledgement only for a new identity: no repeated external mail on re-submission.
  if(!prev&&!doNotContact)req.push(cpAppend_(t.events,cpEvent_(prefix+'-A',lead,creator,time,'CONFIRMATION_CREATOR',a.request_id,receipt,{Direction:'OUTBOUND',Delivery_Status:'QUEUED',Summary_Sanitizado:'Acuse transaccional; no implica aceptación ni marketing'})));
  cpBatch_(cfg,req);
  return {ok:true,request_id:a.request_id,receipt};
}
function doPost(e){
  let lock;
  try{
    const cfg=cpCfg_(),raw=e?.postData?.contents||'';
    if(typeof raw!=='string'||raw.length>24000)return cpJson_({ok:false,code:'invalid'});
    const env=JSON.parse(raw);
    if(typeof env.timestamp!=='string'||!/^\d{10}$/.test(env.timestamp)||Math.abs(Math.floor(Date.now()/1000)-Number(env.timestamp))>300||typeof env.payload!=='string'||!cpEqual_(cpSign_(env.timestamp+'.'+env.payload,cfg.key),env.signature))return cpJson_({ok:false,code:'unauthorized'});
    const p=JSON.parse(env.payload);
    if(p.mode!==cfg.mode)return cpJson_({ok:false,code:'not_configured'});
    if(p.action==='ping'){cpTables_(cfg);return cpJson_({ok:true,mode:cfg.mode,enabled:cfg.enabled,privacy_version:cfg.version,worker:ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='drainPartnerNotifications')});}
    if(!cfg.enabled||(cfg.mode==='production'&&(!cfg.privacyApproved||cfg.version!==CP_PRIVACY)))return cpJson_({ok:false,code:'not_configured'});
    if(p.action!=='apply'||!cpValidate_(p.application,cfg.mode))return cpJson_({ok:false,code:'invalid'});
    lock=LockService.getScriptLock();
    if(!lock.tryLock(10000))return cpJson_({ok:false,code:'busy'});
    return cpJson_(cpApply_(cfg,p.application,cpHash_(env.payload)));
  }catch(err){return cpJson_({ok:false,code:'server'});}
  finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
function doGet(){return cpJson_({ok:false,code:'method'});}
/** Time-driven worker: no automatic duplicate mail after an ambiguous provider outcome. */
function drainPartnerNotifications(){
  const cfg=cpCfg_();
  if(!cfg.enabled||(cfg.mode==='production'&&(!cfg.privacyApproved||cfg.version!==CP_PRIVACY)))return;
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))return;
  try{
    const t=cpTables_(cfg);
    const pending=t.events.rows.filter(r=>r.value.Delivery_Status==='QUEUED'&&['NOTIFICATION_INTERNAL','CONFIRMATION_CREATOR'].includes(r.value.Event_Type)).slice(0,10);
    for(const row of pending){
      if(MailApp.getRemainingDailyQuota()<1)break;
      const ev=row.value,lead=t.leads.rows.find(r=>r.value.Lead_ID===ev.Lead_ID)?.value;
      if(!lead){cpBatch_(cfg,cpUpdate_(t.events,row.row,{Delivery_Status:'REVIEW_REQUIRED',Error_Code:'lead_missing'}));continue;}
      const internal=ev.Event_Type==='NOTIFICATION_INTERNAL';
      if(!internal&&(/^(true|si|sí|1)$/i.test(String(lead.Do_Not_Contact))||String(lead.Opt_Out_At||'').trim()!=='')){cpBatch_(cfg,cpUpdate_(t.events,row.row,{Delivery_Status:'SUPPRESSED',Error_Code:'opt_out'}));continue;}
      const email=String(lead.Email||'');
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||/[\r\n]/.test(email)){cpBatch_(cfg,cpUpdate_(t.events,row.row,{Delivery_Status:'REVIEW_REQUIRED',Error_Code:'email_invalid'}));continue;}
      const qa=cfg.mode==='qa';
      if(qa&&!email.endsWith('@example.invalid')){cpBatch_(cfg,cpUpdate_(t.events,row.row,{Delivery_Status:'REVIEW_REQUIRED',Error_Code:'qa_guard'}));continue;}
      const subject=(qa?'[QA INTERNO] ':'')+(internal?'Creator Partners — nueva postulación ':'Creator Partners — recibimos tu postulación ')+ev.Receipt;
      const body=internal?'Hay una nueva postulación registrada.\nRecibo: '+ev.Receipt+'\nLead: '+ev.Lead_ID+'\nRevisar CRM inbound: https://docs.google.com/spreadsheets/d/'+cfg.id+'/edit\n'+(qa?'Sólo prueba sintética.':'No implica aceptación.'):
        'Recibimos tu postulación a Sinecdo Creator Partners.\nTu identificador es '+ev.Receipt+'.\nVamos a revisar el perfil y la oportunidad. Si hay encaje, nos pondremos en contacto. Este mensaje no implica aceptación ni te suscribe a campañas.\nSinecdo Creator Partners';
      // Persist SENDING before sending. A crash or ambiguous failure must not
      // generate an automatic duplicate. Operator reconciles REVIEW_REQUIRED/SENDING.
      cpBatch_(cfg,cpUpdate_(t.events,row.row,{Delivery_Status:'SENDING',Error_Code:''}));
      try{
        MailApp.sendEmail({to:qa||internal?CP_NOTIFY:email,subject,body,name:'Sinecdo Creator Partners',replyTo:qa||!internal?CP_NOTIFY:email});
      }catch(err){cpBatch_(cfg,cpUpdate_(t.events,row.row,{Delivery_Status:'REVIEW_REQUIRED',Error_Code:'mail_outcome_unknown'}));continue;}
      cpBatch_(cfg,cpUpdate_(t.events,row.row,{Delivery_Status:'SENT',Error_Code:'',Automation_State:'MAIL_ACCEPTED'}));
    }
  }finally{lock.releaseLock();}
}
function installPartnersWorker(){
  cpCfg_();
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='drainPartnerNotifications'))ScriptApp.newTrigger('drainPartnerNotifications').timeBased().everyMinutes(5).create();
}
/** Run manually ONLY in the QA project. No real applicant email or CRM writes. */
function runPartnersSelfTest(){
  const cfg=cpCfg_();if(cfg.mode!=='qa'||!cfg.enabled)throw Error('QA project only');
  const id=Utilities.getUuid().toLowerCase(),suffix=id.replace(/-/g,'').slice(0,12);
  const application={request_id:id,name:'QA Creator Partners',email:'qa+'+suffix+'@example.invalid',country:'Argentina',instagram:'qa_cp_'+suffix,specialty:'Prueba de registro',web:'',community:'Fixture sintético sin datos reales',product:'No',fit:'Sí',privacy:true,contact:true,privacy_version:CP_PRIVACY,utm_source:'qa',utm_medium:'internal',utm_campaign:'launch'};
  const payload=JSON.stringify({action:'apply',mode:'qa',application}),timestamp=String(Math.floor(Date.now()/1000));
  const e={postData:{contents:JSON.stringify({timestamp,payload,signature:cpSign_(timestamp+'.'+payload,cfg.key)})}};
  const a=JSON.parse(doPost(e).getContent()),b=JSON.parse(doPost(e).getContent());
  if(!a.ok||!b.ok||a.receipt!==b.receipt)throw Error('QA receipt');
  drainPartnerNotifications();
  const t=cpTables_(cfg),rows=t.events.rows.filter(r=>r.value.Request_ID===id);
  if(rows.filter(r=>r.value.Event_Type==='LANDING_APPLICATION').length!==1||rows.filter(r=>r.value.Delivery_Status==='SENT').length!==2)throw Error('QA persistence or mail queue');
  return {ok:true,request_id:id,receipt:a.receipt,events:rows.map(r=>({type:r.value.Event_Type,status:r.value.Delivery_Status}))};
}
