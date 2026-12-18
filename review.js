import { prepare, planEvents } from './planner.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const run = promisify(execFile);

async function reviewKey() {
  if (process.platform === 'darwin') {
    try {
      const { stdout } = await run('/usr/bin/security', [
        'find-generic-password', '-a', 'purple', '-s', 'Purple.OpenAI', '-w',
      ]);
      return stdout.trim();
    } catch (error) {
      // Only fall back when the item is absent, never after a denied prompt.
      if (error.code !== 44) return;
    }
  }
  return process.env.OPENAI_API_KEY;
}

// Terra standard pricing https://developers.openai.com/api/docs/pricing
// At $1/$5 per million, 32k input bytes plus 2k tokens for instructions
// and framing, and 1,200 output tokens cost at most $0.04 per attempt.
// Plans use 12k input bytes, up to 8k framing/schema tokens and 4k output.
// Count prior attempts in the same ledger and reserve before calling OpenAI.
export async function reserveReview(directory) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const occupied = new Set(await readdir(directory));
  for (let slot = 1; slot <= 100; slot++) {
    const name = String(slot);
    if (occupied.has(name)) continue;
    try {
      await writeFile(join(directory, name), '', { flag: 'wx', mode: 0o600 });
      return true;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  return false;
}

export function reviewPlugin() {
  return {
    name: 'purple-local-review',
    configureServer(server) {
      server.middlewares.use('/api/review', async (req, res) => {
        const host = req.headers.host;
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
        if (!local || req.headers.forwarded || req.headers['x-forwarded-for'] || req.headers['x-forwarded-host'] ||
            (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
            req.headers.origin !== 'http://' + host || req.method !== 'POST' ||
            req.headers['content-type'] !== 'application/json') {
          return res.writeHead(403).end();
        }
        try {
          let body = '';
          req.setEncoding('utf8');
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 70000) return res.writeHead(413).end();
          }
          const payload = JSON.parse(body);
          const { request, studio, planning, game, status } = prepare(payload, process.env.VITE_COMPILER_MODEL);
          if (status) return res.writeHead(status).end();
          const key = await reviewKey();
          if (!key) return res.writeHead(503).end();
          const directory = join(server.config.root, '.purple-reviews');
          // Studio can use 68k bytes + framing and 8k output tokens. Reserve $0.12.
          for (let i = 0; i < (studio ? 3 : 1); i++) {
            if (!await reserveReview(directory)) return res.writeHead(429).end();
          }
          const disconnect = new AbortController();
          res.once('close', () => disconnect.abort());
          const upstream = await fetch('https://api.openai.com/v1/responses', {
            method: 'POST', redirect: 'error',
            headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
            signal: AbortSignal.any([disconnect.signal, AbortSignal.timeout(studio ? 240000 : planning ? 90000 : 30000)]),
            body: JSON.stringify(request),
          });
          if (!upstream.ok) {
            if (upstream.status === 401) return res.writeHead(401).end();
            const { error } = await upstream.json();
            const exhausted = error?.code === 'credit_balance_exhausted' || error?.type === 'insufficient_quota';
            return res.writeHead(exhausted ? 402 : 502).end();
          }
          if (planning) {
            res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store, no-transform' });
            for await (const event of planEvents(upstream.body, game, studio)) {
              res.write(JSON.stringify(event) + '\n');
            }
            return res.end();
          }
          const data = await upstream.json();
          const text = data.output.flatMap(item => item.content ?? []).find(item => item.type === 'output_text')?.text;
          if (!text) return res.writeHead(502).end();
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ text, model: data.model, usage: data.usage }));
        } catch {
          if (res.headersSent) return res.end();
          res.writeHead(502).end();
        }
      });
    },
  };
}
