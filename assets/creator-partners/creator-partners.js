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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if ('IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('cp-in-view'); observer.unobserve(entry.target); } });
    }, { threshold: 0.12 });
    document.querySelectorAll('[data-cp-reveal], [data-cp-art]').forEach(node => observer.observe(node));
    reduced.addEventListener('change', e => { if (e.matches) observer.disconnect(); });
  }
  const pointer = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)');
  for (const art of document.querySelectorAll('[data-cp-art]')) {
    let frame = 0, point = null;
    art.addEventListener('pointermove', event => {
      if (!pointer.matches || event.pointerType !== 'mouse') return;
      point = [event.clientX, event.clientY];
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!point || !pointer.matches) return;
        const box = art.getBoundingClientRect();
        if (!box.width || !box.height) return;
        art.style.setProperty('--cp-x', Math.max(0, Math.min(100, (point[0] - box.left) / box.width * 100)) + '%');
        art.style.setProperty('--cp-y', Math.max(0, Math.min(100, (point[1] - box.top) / box.height * 100)) + '%');
      });
    }, { passive: true });
    art.addEventListener('pointerleave', () => { point = null; if (frame) cancelAnimationFrame(frame); frame = 0; art.style.removeProperty('--cp-x'); art.style.removeProperty('--cp-y'); });
  }
})();