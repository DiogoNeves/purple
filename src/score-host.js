import { checkpoint, recordScore } from './release.js';

// Included only in the downloadable Node game. Never execute game code on the server.
function serve(page, rules, rank, filterSave, http, fs, crypto, env) {
  const file = env.SCORES_FILE || './scores.json';
  const version = JSON.stringify([rules.id, rules.profiles, rules.online, rules.lower, rules.winsOnly]);
  let state = { version, rows:[], users:{} };
  if (fs.existsSync(file)) {
    state = JSON.parse(fs.readFileSync(file,'utf8'));
    if (state.version !== version) throw new Error('Use a different SCORES_FILE for this game or scoring system.');
    state.rows = state.rows.slice(0,rules.limit);
  }
  function write(next) {
    fs.writeFileSync(file+'.tmp', JSON.stringify(next), {mode:0o600});
    fs.renameSync(file+'.tmp',file);
    state = next;
  }
  const limits = new Map();
  setInterval(() => limits.clear(),60000).unref();
  const hash = token => crypto.createHash('sha256').update(token).digest('hex');
  const server = http.createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    const reject = status => res.writeHead(status).end();
    if (req.method === 'GET' && req.url === '/') {
      res.setHeader('Content-Type','text/html; charset=utf-8');
      return res.end(page);
    }
    res.setHeader('Content-Type','application/json');
    const answer = data => res.end(JSON.stringify(data));
    if (req.url === '/scores' && rules.online && req.method === 'GET') return answer(state.rows);
    if (req.url !== (rules.profiles ? '/profile' : '/scores')) return reject(404);
    if (req.method !== 'POST') return reject(405);
    if (!['https://'+req.headers.host,'http://'+req.headers.host].includes(req.headers.origin) ||
        req.headers['content-type'] !== 'application/json') return reject(403);
    const ip = req.socket.remoteAddress;
    const n = limits.get(ip) || 0;
    if (n >= 60 || (!n && limits.size >= 2000)) return reject(429);
    limits.set(ip,n+1);
    let body = '', entry;
    try {
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 1024) return reject(413);
      }
      entry = JSON.parse(body);
    } catch { return reject(400); }
    try {
      if (!rules.profiles) {
        const rows = rank(state.rows,entry?.name,entry?.score,rules);
        if (rows === state.rows) return reject(400);
        write({...state,rows});
        return answer(rows);
      }
      const {action,name,score} = entry ?? {};
      if (action === 'create') {
        if (!rank([],name,0,rules).length) return reject(400);
        const users = Object.values(state.users);
        if (users.length >= 1000) return reject(429);
        if (users.some(user => user.name.toLowerCase()===name.trim().toLowerCase())) return reject(409);
        const token = crypto.randomBytes(24).toString('base64url');
        const user = {name:name.trim(),save:{},best:[]};
        write({...state,users:{...state.users,[hash(token)]:user}});
        return answer({token,...user});
      }
      const token = req.headers.authorization?.match(/^Bearer ([\w-]{32})$/)?.[1];
      if (!token || !state.users[hash(token)]) return reject(401);
      const key = hash(token);
      const user = {...state.users[key]};
      let rows = state.rows;
      if (action === 'load') return answer(user);
      if (action === 'save') user.save = filterSave(entry.save,rules.fields);
      else if (action === 'finish') {
        user.save = {};
        if (rules.scores && (!rules.winsOnly || entry.win === true)) {
          const best = rank(user.best,user.name,score,rules);
          if (best === user.best) return reject(400);
          user.best = best;
          if (rules.online) rows = rank(rows,user.name,score,rules);
        }
      } else return reject(400);
      write({...state,rows,users:{...state.users,[key]:user}});
      answer(user);
    } catch { reject(503); }
  });
  server.listen(Number(env.PORT || 3000), env.HOST || '127.0.0.1',
    () => console.log('Game listening on port',server.address().port));
}

export function nodeGame(page,rules) {
  return `import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
(${serve})(${JSON.stringify(page)},${JSON.stringify(rules)},${recordScore},${checkpoint},http,fs,crypto,process.env);
`;
}
