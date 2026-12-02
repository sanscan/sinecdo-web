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
  // Preview only. No names on inputs, no storage, no fetch, no real lead.
  // method=dialog also prevents network submission without JavaScript.
  const form = document.getElementById('cp-application');
  if (form) {
    const submit = form.querySelector('button[type=submit]');
    const status = form.querySelector('.cp-form-status');
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      status.hidden = false;
      status.textContent = 'Simulación completada. No se enviaron ni almacenaron datos. La postulación real todavía no está habilitada.';
    });
    form.addEventListener('input', () => { status.hidden = true; status.textContent = ''; });
    submit.disabled = false;
  }
})();