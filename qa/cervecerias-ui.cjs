'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');

const root = new URL(process.env.TEST_ORIGIN || 'http://127.0.0.1:8765');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(root.hostname) && root.protocol === 'http:',
  'TEST_ORIGIN debe ser un servidor HTTP local');
const api = root.origin + '/api/cervecerias.php';
const reference = 'CER-1234ABCD1234';
// Snapshot de los 29 nombres de r10 en orden. El índice identifica el producto en la API.
const pages = [
  ['es', '/cervecerias/', '1ea2bf53a99d96cf76c6942c2626c0265beac6bcfa7988c3394d993827c3ada8'],
  ['en', '/en/breweries/', '7b81c24cbad854cc683e465e6bc7e5db9351f854405a7fa134ae8b3957c8aca7'],
  ['it', '/it/birrifici/', 'bdec42b8690104b6b3dd8e8a082a32cf1b19ec68f3e0009c94e3b7b22ab3a5d9']
];
const messages = {
  es: ['política de privacidad', 'correo electrónico válido', 'no está disponible', 'Consulta enviada'],
  en: ['privacy policy', 'valid email address', 'Sending is unavailable', 'Request sent'],
  it: ['informativa sulla privacy', 'indirizzo email valido', 'Invio non disponibile', 'Richiesta inviata']
};

async function checkWidth(page) {
  const overflow = await page.locator('html, #drawer[open], #drawer[open] .qbody').evaluateAll(nodes =>
    nodes.filter(n => n.scrollWidth > n.clientWidth + 1)
      .map(n => [n.id || n.className || n.tagName, n.scrollWidth, n.clientWidth]));
  assert.deepEqual(overflow, [], 'Desborde horizontal');
}

async function check(browser, [lang, path, snapshot], width) {
  console.log(path, width);
  const mobile = width < 600;
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 740 : 900 }, isMobile: mobile, hasTouch: mobile,
    locale: lang, reducedMotion: 'reduce', serviceWorkers: 'block'
  });
  page.setDefaultTimeout(8000);
  const requests = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Solo se leen archivos locales. Ningún POST llega al servidor.
  await page.context().route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== root.origin || req.method() !== 'GET' || url.pathname.startsWith('/api/'))
      return route.abort();
    const response = await route.fetch({ maxRedirects: 0 });
    if (response.status() >= 300 && response.status() < 400) return route.abort();
    await route.fulfill({ response });
  });
  const retry = width === 360;
  await page.route(api, route => {
    requests.push(route.request());
    return route.fulfill(retry && requests.length === 1
      ? { status: 503, json: { ok: false, error: 'unavailable' } }
      : { status: 200, json: { ok: true, reference } });
  });

  assert.equal((await page.goto(root.origin + path)).status(), 200);
  assert.equal((await page.locator('html').getAttribute('lang')).split('-')[0], lang);
  await checkWidth(page);
  await page.locator('[data-cart]').first().click();
  const drawer = page.locator('#drawer[open]');
  await drawer.locator('#quote-form').waitFor({ state: 'attached' });
  const names = await page.locator('[data-add]').evaluateAll(nodes => [...new Set(nodes.map(n => n.dataset.add))]);
  assert.equal(names.length, 29);
  assert.equal(createHash('sha256').update(JSON.stringify(names)).digest('hex'), snapshot);
  assert.deepEqual(await drawer.locator('#catalog option').evaluateAll(os => os.map(o => o.value)), ['', ...names]);
  const id = width === 320 ? 28 : mobile ? 16 : 0;
  await drawer.locator('#catalog').selectOption(names[id]);
  const quantity = drawer.locator('#chosen .chosen-item input');
  await quantity.fill('250');
  const fields = {
    name: 'María Pérez', phone: '+541155550123', brand: 'Prueba QA', town: 'Pilar',
    day: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    details: 'Dos diseños en verde y ámbar.', email: 'qa@example.com'
  };
  for (const [key, value] of Object.entries(fields)) await drawer.locator('#' + key).fill(value);
  const consent = drawer.locator('#consent'), send = drawer.locator('#send'), email = drawer.locator('#email');
  const [privacy, invalid, unavailable, sent] = messages[lang];
  const status = drawer.locator('#status');
  assert.equal(await consent.isChecked(), false);
  assert(await drawer.locator('a[href="/privacy/' + lang + '/"]').first().isVisible());
  assert(await consent.evaluate(el => el.validity.valueMissing));
  await send.click();
  await status.filter({ hasText: privacy }).waitFor();
  await consent.check();
  await email.fill('sin-arroba');
  assert(await email.evaluate(el => el.validity.typeMismatch));
  await send.click();
  await status.filter({ hasText: invalid }).waitFor();
  await email.fill(fields.email);
  await checkWidth(page);
  assert.equal(requests.length, 0, 'El formulario inválido intentó enviar datos');

  await send.click();
  if (retry) {
    await status.filter({ hasText: unavailable }).waitFor();
    assert.equal(requests.length, 1);
    assert(!(await status.textContent()).includes(reference));
    for (const [key, value] of Object.entries(fields)) assert.equal(await drawer.locator('#' + key).inputValue(), value);
    assert.equal(await quantity.inputValue(), '250');
    assert(await consent.isChecked());
    await checkWidth(page);
    await send.click();
  }
  await status.filter({ hasText: reference }).waitFor();
  assert.equal(await status.getAttribute('data-state'), 'sent');
  assert.equal(await send.textContent(), sent);
  assert(await send.isDisabled());
  assert.equal(await consent.isChecked(), false);
  await checkWidth(page);
  assert.equal(requests.length, retry ? 2 : 1);
  const { requestId } = requests[0].postDataJSON();
  assert(typeof requestId === 'string' && requestId.trim());
  for (const req of requests) {
    assert.equal(req.method(), 'POST');
    assert.match(req.headers()['content-type'], /^application\/json\b/i);
    assert.deepEqual(req.postDataJSON(), {
      requestId, lang, ...fields, items: [{ id, qty: '250' }], consent: true, website: ''
    });
  }
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const locale of pages) for (const width of [360, 1440, 320]) await check(browser, locale, width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
