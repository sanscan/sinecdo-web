(() => {
  'use strict';
  const page = document.body;
  if (!page.classList.contains('cp-page')) return;
  page.classList.add('cp-js');
  const menu = document.querySelector('.cp-menu');
  const nav = document.getElementById('cp-nav-links');
  if (menu && nav) {
    menu.hidden = false;
    const close = () => { menu.setAttribute('aria-expanded', 'false'); nav.classList.remove('cp-nav-open'); };
    menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('cp-nav-open', open); });
    nav.addEventListener('click', e => { if (e.target.closest('a')) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { close(); menu.focus(); } });
    matchMedia('(min-width:851px)').addEventListener('change', close);
  }
  const form = document.getElementById('cp-application');
  if (!form) return;
  const submit = form.querySelector('button[type=submit]');
  const status = form.querySelector('.cp-form-status');
  const note = document.getElementById('cp-demo-note');
  const production = ['sinecdo.com','www.sinecdo.com'].includes(location.hostname);
  const endpoint='/api/creator-partners-intake.php';
  const privacyVersion='CP-2026-12-03.1';
  const fieldIds=['name','email','country','instagram','specialty','web','community','product','fit'];
  let token='',ready=false,busy=false,requestId='',lastPayload='',confirmed=false;
  const show=(message)=>{status.hidden=false;status.textContent=message;};
  const controls=[...form.querySelectorAll('input,select,textarea')];
  const lockFields=(locked)=>{for(const el of controls)el.disabled=locked;};
  const enable=(value)=>{ready=value;submit.disabled=!value||busy||confirmed;lockFields(!value||confirmed);};
  const getJSON=async(url,opts={})=>{
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);
    try{const res=await fetch(url,{...opts,signal:ctl.signal,cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json',...(opts.headers||{})}});
      const body=await res.json();return {status:res.status,body};
    }finally{clearTimeout(timer);}
  };
  const availability=async()=>{
    enable(false);note.textContent='Comprobando disponibilidad del formulario…';
    try{
      const r=await getJSON(endpoint);
      if(r.status!==200||r.body.ok!==true||r.body.ready!==true||r.body.privacy_version!==privacyVersion||typeof r.body.token!=='string')throw Error('not_ready');
      token=r.body.token;note.textContent='Tu postulación se registra para evaluación. No implica aceptación ni suscripción a campañas.';
      enable(true);return true;
    }catch{
      note.textContent='Las postulaciones online todavía no están habilitadas. Podés volver a intentarlo más tarde.';
      enable(false);return false;
    }
  };
  form.addEventListener('input',()=>{if(!busy&&!confirmed){status.hidden=true;status.textContent='';}});
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!form.reportValidity()||busy||confirmed)return;
    if(!production){show('Simulación completada. No se enviaron ni almacenaron datos. La postulación real todavía no está habilitada.');return;}
    if(!ready)return;
    const d=Object.fromEntries(fieldIds.map(k=>[k,document.getElementById('cp-'+k).value.trim()]));
    d.privacy=document.getElementById('cp-consent-privacy').checked;
    d.contact=document.getElementById('cp-consent-contact').checked;
    d.privacy_version=privacyVersion;
    d.website_check=document.getElementById('cp-website-check')?.value||'';
    const params=new URLSearchParams(location.search);
    d.attribution=Object.fromEntries(['utm_source','utm_medium','utm_campaign'].map(k=>{const v=params.get(k)||'';return [k,/^[A-Za-z0-9_.-]{0,100}$/.test(v)?v:''];}));
    const signature=JSON.stringify(d);
    if(!requestId||signature!==lastPayload){
      if(typeof crypto.randomUUID!=='function'){show('No pudimos preparar el envío seguro. Actualizá tu navegador e intentá de nuevo.');return;}
      requestId=crypto.randomUUID();lastPayload=signature;
    }
    busy=true;submit.disabled=true;form.setAttribute('aria-busy','true');lockFields(true);show('Enviando postulación…');
    try{
      const r=await getJSON(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...d,request_id:requestId,token})});
      if(r.status===200&&r.body.ok===true&&r.body.request_id===requestId&&/^CP-[a-f0-9]{24}$/.test(r.body.receipt||'')){
        confirmed=true;form.reset();show('Postulación recibida. Tu identificador es '+r.body.receipt+'. Revisaremos tu caso; esto no implica aceptación.');
      }else if(r.body.code==='challenge'){
        await availability();show('La sesión del formulario se renovó. Volvé a enviar cuando estés listo; no cambiamos tu identificador.');
      }else if(r.status===429){show('Hay demasiados intentos. Probá más tarde; conservamos los datos en este formulario.');}
      else if(r.status===409){show('Necesitamos revisar esta postulación. Escribinos a partners@sinecdo.com para continuar.');}
      else if(r.status===400){show('Revisá los campos y el usuario de Instagram. No se confirmó la recepción.');}
      else{show('No pudimos confirmar la recepción. Conservamos tus datos aquí; podés reintentar sin duplicar el registro.');}
    }catch{show('No pudimos confirmar la recepción. Reintentá sin cambiar los datos para conservar el mismo identificador.');}
    finally{busy=false;form.removeAttribute('aria-busy');enable(ready);}
  });
  if(production)availability();else submit.disabled=false;
})();
