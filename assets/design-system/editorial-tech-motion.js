(() => {
  'use strict';
  const body=document.body;
  if(!body.matches('.cp-page,.sc-home')) return;
  if(body.classList.contains('sc-home')){
    // Decorate existing elements without changing their content, role or events.
    for(const node of document.querySelectorAll('.hero .quiz-banner,#problema .symptom-grid,.trust-grid .trust-signals,#fit .fit-grid,#diagnostico .diagnostic-shell'))node.setAttribute('data-sc-reveal','');
    const quizVisual=document.querySelector('.hero .sc-quiz-visual');
    if(quizVisual)quizVisual.setAttribute('data-sc-art','');
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if ('IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add(body.classList.contains('cp-page')?'cp-in-view':'sc-editorial-in-view'); observer.unobserve(entry.target); } });
    }, { threshold: 0.12 });
    document.querySelectorAll('[data-cp-reveal], [data-cp-art], [data-sc-reveal], [data-sc-art]').forEach(node => observer.observe(node));
    reduced.addEventListener('change', e => { if (e.matches) observer.disconnect(); });
  }
  const pointer = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)');
  for (const art of document.querySelectorAll('[data-cp-art], [data-sc-art]')) {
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