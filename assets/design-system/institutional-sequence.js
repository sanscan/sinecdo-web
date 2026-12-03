(() => {
  'use strict';
  // Progressive enhancement: all approved text is available in ordinary HTML.
  // No fetch, persistence, analytics, timer, or auto-advancing selection.
  for (const root of document.querySelectorAll('[data-sc-stepper]')) {
    const tablist = root.querySelector('.sc-stepper-tabs');
    const panels = Array.from(root.querySelectorAll('.sc-stepper-panel'));
    if (!tablist || panels.length < 2 || panels.some(panel => !panel.id ||
      !panel.querySelector('[data-step-title]') || !panel.querySelector('.sc-stepper-index') ||
      !panel.querySelector('.sc-stepper-panel-meta img'))) continue;
    const fragment = document.createDocumentFragment();
    const tabs = panels.map(panel => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'sc-stepper-tab';
      tab.id = panel.id.replace('-panel-', '-tab-');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      const meta = document.createElement('span');
      meta.className = 'sc-stepper-tab-meta';
      meta.setAttribute('aria-hidden', 'true');
      const index = document.createElement('span');
      index.className = 'sc-stepper-tab-index';
      index.textContent = panel.querySelector('.sc-stepper-index').textContent;
      meta.append(index, panel.querySelector('.sc-stepper-panel-meta img').cloneNode(true));
      const label = document.createElement('span');
      label.className = 'sc-stepper-tab-label';
      label.textContent = panel.querySelector('[data-step-title]').textContent;
      tab.append(meta, label);
      fragment.append(tab);
      return tab;
    });
    function select(index, focus) {
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[i].hidden = !active;
        if (active) panels[i].tabIndex = 0;
        else panels[i].removeAttribute('tabindex');
      });
      if (focus) tabs[index].focus();
    }
    const updateOrientation = () => tablist.setAttribute('aria-orientation',
      root.classList.contains('sc-stepper--method') && matchMedia('(min-width:981px)').matches ? 'vertical' : 'horizontal');
    tablist.setAttribute('role','tablist');
    tablist.setAttribute('aria-label',root.dataset.stepLabel || '');
    updateOrientation();
    const mq = matchMedia('(min-width:981px)');
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', updateOrientation);
    panels.forEach((panel,i) => {
      panel.setAttribute('role','tabpanel');
      panel.setAttribute('aria-labelledby',tabs[i].id);
      tabs[i].addEventListener('click',() => select(i,false));
      tabs[i].addEventListener('keydown',event => {
        let next = i;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (i+1)%tabs.length;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (i+tabs.length-1)%tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length-1;
        else return;
        event.preventDefault();
        select(next,true);
      });
    });
    tablist.append(fragment);
    select(0,false);
    tablist.hidden = false;
    root.setAttribute('data-ready','true');
  }
})();
