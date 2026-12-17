import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewPlugin } from '../review.js';

test('public origins cannot call the developer proxy', async () => {
  let handler;
  reviewPlugin().configureServer({ middlewares: { use: (_, fn) => { handler = fn; } } });
  for (const [origin, remoteAddress] of [['https://example.org', '127.0.0.1'], ['http://localhost:4173', '192.0.2.1']]) {
    let status;
    await handler({ headers: { origin, host: 'localhost:4173', 'content-type': 'application/json' },
      method: 'POST', socket: { remoteAddress } }, { writeHead(code) { status = code; return this; }, end() {} });
    assert.equal(status, 403);
  }
});

test('encrypt, lock, unlock, send only to OpenAI, remove', async t => {
  globalThis.window = new EventTarget();
  const storage = new Map();
  globalThis.localStorage = { setItem: (k,v) => storage.set(k,v), getItem: k => storage.get(k), removeItem: k => storage.delete(k) };
  const vault = await import('../src/key-vault.js');
  const key = 'sk-' + crypto.randomUUID();
  const passphrase = crypto.randomUUID();
  await vault.saveKey(key, passphrase);
  const data = JSON.stringify([...storage]);
  assert.ok(!data.includes(key) && !data.includes(passphrase));
  vault.lockKey();
  assert.equal(vault.keyState(), 'locked');
  await assert.rejects(vault.unlockKey('wrong password'));
  assert.throws(() => vault.sendToOpenAI({}));
  await vault.unlockKey(passphrase);
  const mock = t.mock.method(globalThis, 'fetch', (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.ok(options.headers.Authorization === 'Bearer ' + key);
    assert.ok(!options.body.includes(key));
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
  });
  vault.sendToOpenAI({ input: 'test' });
  assert.equal(mock.mock.callCount(), 1);
  vault.removeKey();
  assert.equal(vault.keyState(), 'empty');
  assert.equal(storage.size, 0);
  assert.throws(() => vault.sendToOpenAI({}));
});

test('forwarded or cross-site browser requests cannot spend local credits', async () => {
  let handler;
  reviewPlugin().configureServer({middlewares:{ use:(_,fn)=>{ handler=fn; } }});
  for (const extra of [{'x-forwarded-for':'192.0.2.1'},{'x-forwarded-host':'example.org'},
    {forwarded:'for=192.0.2.1'},{'sec-fetch-site':'cross-site'}]) {
    let status;
    await handler({method:'POST',socket:{remoteAddress:'127.0.0.1'},
      headers:{host:'127.0.0.1:4173',origin:'http://127.0.0.1:4173','content-type':'application/json',...extra}},
    {writeHead(code){status=code;return this;},end(){}});
    assert.equal(status,403);
  }
});
