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
})();
