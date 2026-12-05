(() => {
'use strict';
const page=document.body;if(!page.classList.contains('cp-page'))return;page.classList.add('cp-js');
const menu=document.querySelector('.cp-menu'),nav=document.getElementById('cp-nav-links');
if(menu&&nav){menu.hidden=false;const close=()=>{menu.setAttribute('aria-expanded','false');nav.classList.remove('cp-nav-open');};menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('cp-nav-open',open);});nav.addEventListener('click',e=>{if(e.target.closest('a'))close();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){close();menu.focus();}});matchMedia('(min-width:851px)').addEventListener('change',close);}
const form=document.getElementById('cp-contact');if(!form)return;
const button=form.querySelector('button[type=submit]'),status=form.querySelector('.cp-form-status');let busy=false;
form.addEventListener('submit',async e=>{e.preventDefault();if(busy||!form.reportValidity())return;busy=true;button.disabled=true;form.setAttribute('aria-busy','true');status.hidden=false;status.textContent='Enviando tu consulta…';
try{const response=await fetch(form.action,{method:'POST',body:new FormData(form),headers:{Accept:'application/json'},credentials:'same-origin',cache:'no-store'});let result={};try{result=await response.json();}catch{}if(!response.ok||result.ok!==true)throw new Error(result.message||'No pudimos enviar tu consulta. Escribinos a partners@sinecdo.com.');form.reset();status.textContent='El servidor aceptó tu consulta para envío. Si necesitás confirmar la recepción, también podés escribir a partners@sinecdo.com.';}
catch(error){status.textContent=error.message||'No pudimos enviar tu consulta. Escribinos a partners@sinecdo.com.';}
finally{busy=false;button.disabled=false;form.removeAttribute('aria-busy');}});
})();