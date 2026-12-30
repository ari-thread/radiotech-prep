// Mock license service for the existing browser-simulation tests.
const PRODUCTS = {
  prod_VtsrgnrRVjAo9d: 'epa608',
  prod_VtvAaUCpAzSNlQ: 'epa609',
  prod_VtvhnvxhBKp4to: 'part107'
};

module.exports = function createMock(allowed) {
  const state = { offline: false, revoked: false, calls: [] };
  function token(product) {
    const payload = { v: 1, product, email: 'hashed-email', iat: '2026-12-29T00:00:00.000Z', ref: 'mock' };
    return 'lic1.' + Buffer.from(JSON.stringify(payload)).toString('base64url') + '.mocksignature';
  }
  function response(status, data) {
    return { ok: status >= 200 && status < 300, status, json: async () => data };
  }
  async function fetchMock(url, options) {
    if (!String(url).startsWith('https://license.608fieldprep.com/')) throw new Error('Unexpected network request');
    const path = new URL(url).pathname;
    const body = JSON.parse(options.body);
    state.calls.push({ path, body });
    if (state.offline) throw new Error('offline');
    const denied = () => response(path === '/restore' ? 404 : 403, {
      ok: false, code: path === '/check' ? 'invalid_license' : 'invalid_purchase', error: 'Purchase not verified.'
    });
    if (state.revoked || !PRODUCTS[body.product]) return denied();
    let valid = false;
    if (path === '/verify') valid = Object.hasOwn(allowed, body.session_id) && allowed[body.session_id] === body.product;
    if (path === '/restore') {
      valid = String(body.email || '').toLowerCase() === 'buyer@example.com' &&
        (Object.values(allowed).includes(body.product)) &&
        (body.last4 === '4242' || (body.session_id && allowed[body.session_id] === body.product));
    }
    if (path === '/check') {
      valid = body.token === token(body.product);
    }
    return valid ? response(200, { ok: true, product: body.product, token: token(body.product) }) : denied();
  }
  return { state, fetch: fetchMock, token };
};
