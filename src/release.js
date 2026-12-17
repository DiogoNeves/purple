export function rulesFor(game) {
  const r = game.release ?? {};
  const named = r.named !== false;
  const scores = r.scores !== false;
  const online = named && scores && !!r.online;
  const profiles = named && !!r.profiles;
  const persistent = profiles || r.persist !== false;
  const fields = persistent && r.checkpoint !== false
    ? (r.fields ?? ['wave','score','shields']).filter(k => /^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(k)).slice(0,12) : [];
  return { named, profiles, hosted:profiles || online, scores, online, persistent, fields, limit: r.limit === 10 ? 10 : 5,
    lower: !!r.lower, winsOnly: !!r.winsOnly, title: game.title, controls: game.controls,
    id: game.id ?? game.title };
}

// Shared by the player and optional Node host. Keep these functions self-contained.
export function recordScore(rows, name, score, rules) {
  if (!Number.isSafeInteger(score) || score < 0 || score > 999999999 ||
      typeof name !== 'string' || !/^[\p{L}\p{N} _-]{1,16}$/u.test(name) || !name.trim()) return rows;
  const key = name.trim().toLowerCase();
  const compare = (a,b) => rules.lower ? a.score-b.score : b.score-a.score;
  const best = [...rows, { name:name.trim(), score }].sort(compare);
  let seen = false;
  return best.filter(row => {
    if (row.name.toLowerCase() !== key) return true;
    if (seen) return false;
    seen = true;
    return true;
  }).slice(0,rules.limit);
}

export function checkpoint(input, fields) {
  return Object.fromEntries(fields.filter(k => Number.isSafeInteger(input?.[k]) &&
    input[k] >= 0 && input[k] <= 999999999).map(k => [k,input[k]]));
}

export function lobby(rules, launch, rank, filterSave) {
  const find = id => document.getElementById(id);
  const menu = find('menu'), name = find('name'), panel = find('ranks');
  const prefix = 'purple-play:' + encodeURIComponent(rules.id) + ':' +
    [rules.named, rules.scores, rules.online, rules.lower, rules.winsOnly, rules.fields.join('.')].join(':');
  let rows = [], saves = {}, player = 'Solo', active = false;
  const cloud = rules.profiles && !rules.preview;
  const durable = !cloud && rules.persistent && !rules.preview;
  function warn() { find('note').textContent = 'Storage unavailable. Progress lasts until reload.'; }
  if (durable) {
    try {
      const data = JSON.parse(localStorage.getItem(prefix));
      if (Array.isArray(data?.rows)) for (const row of data.rows) rows = rank(rows,row.name,row.score,rules);
      if (data?.saves && typeof data.saves === 'object') saves = data.saves;
    } catch { warn(); }
  }
  function store() {
    if (!durable) return;
    try { localStorage.setItem(prefix,JSON.stringify({rows:rules.online?[]:rows,saves})); }
    catch { warn(); }
  }
  function show() {
    panel.replaceChildren();
    if (!rules.scores) return;
    find('board').hidden = false;
    find('boardTitle').textContent = rules.online ? 'Shared scores' : rules.named && !rules.profiles ? 'Top scores' : 'Personal best';
    rows.slice(0,rules.limit).forEach((row,i) => {
      const line = document.createElement('div'), value = document.createElement('b');
      value.textContent = row.score;
      line.append((i+1)+'  ·  '+row.name,value);
      panel.append(line);
    });
    if (!rows.length) panel.textContent = 'No scores yet';
  }
  async function sync(entry) {
    if (!rules.online || rules.preview) return;
    try {
      const res = await fetch('./scores',entry ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(entry)} : {});
      if (!res.ok) throw new Error();
      rows = await res.json();
      show();
    } catch { find('note').textContent = 'Leaderboard unavailable. Try again later.'; }
  }
  let token = '', queue = Promise.resolve();
  const code = find('code');
  function profile(action, fields={}) {
    const auth = token;
    queue = queue.then(async () => {
      const res = await fetch('./profile',{method:'POST',redirect:'error',credentials:'omit',
        headers:{'Content-Type':'application/json',...(auth ? {Authorization:'Bearer '+auth} : {})},
        body:JSON.stringify({action,...fields})});
      if (!res.ok) throw new Error(res.status===409?'Name taken. Choose another.':res.status===401?'Check your player code.':'Profile unavailable.');
      const user = await res.json();
      if (action==='create' || action==='load') {
        token = user.token || auth;
        name.value = user.name;
        name.readOnly = true;
        code.value = token;
        code.type = user.token ? 'text' : 'password';
        code.readOnly = true;
        find('note').textContent = 'Keep your private code to play on another device.';
        if (Object.keys(user.save).length) saves[account()] = user.save;
        if (!rules.online) rows = user.best;
        find('sign').hidden = true;
        find('out').hidden = false;
        find('actions').hidden = false;
        show(); update();
      }
      if (action==='finish' && token===auth) sync();
    }).catch(error=>{
      find('note').textContent = error.message+' Changes may be unsaved.';
      if (action==='load' || action==='create') token='';
    });
    return queue;
  }
  find('identity').hidden = !cloud;
  find('actions').hidden = cloud;
  find('sign').onclick = async () => {
    if (!code.value && !name.value.trim()) {find('note').textContent='Enter a new name or your private code.';return;}
    find('sign').disabled=true;
    token=code.value.trim();
    await profile(token?'load':'create',{name:name.value.trim()});
    find('sign').disabled=false;
  };
  find('out').onclick = async () => { await queue; location.reload(); };
  find('reveal').onclick = () => {code.type=code.type==='text'?'password':'text';};
  const account = () => '@' + (rules.named ? name.value.trim().toLowerCase() : 'solo');
  function update() {
    const saved = filterSave(saves[account()],rules.fields);
    find('resume').hidden = !Object.keys(saved).length;
    find('play').textContent = find('resume').hidden ? 'Play' : 'New run';
    find('forget').hidden = cloud || !saves[account()] && !rows.some(row => !rules.online && '@'+row.name.toLowerCase()===account());
  }
  name.hidden = !rules.named;
  name.required = rules.named && !cloud;
  name.oninput = () => { name.setCustomValidity(''); update(); };
  find('title').textContent = document.title = rules.title;
  find('guide').textContent = rules.controls;
  find('location').textContent = rules.preview ? 'Playtest · resets on reload' :
    rules.online ? 'Names and scores are public' : cloud ? 'Private profile' : durable ? 'Saved in this browser' : 'This session only';
  find('forget').onclick = () => {
    if (!rules.preview && !confirm('Clear this player’s local progress?')) return;
    delete saves[account()];
    if (!rules.online) rows = rows.filter(row => '@'+row.name.toLowerCase()!==account());
    store(); show(); update();
  };
  find('form').onsubmit = event => {
    event.preventDefault();
    if (cloud && !token) {find('sign').click(); return;}
    player = rules.named ? name.value.trim() : 'Solo';
    if (!/^[\p{L}\p{N} _-]{1,16}$/u.test(player)) {
      name.setCustomValidity('Use letters, digits, spaces, _ or -'); name.reportValidity(); return;
    }
    const key = account();
    const resume = event.submitter === find('resume');
    if (!resume && saves[key]) {
      if (!rules.preview && !confirm('Replace the saved checkpoint?')) return;
      delete saves[key]; store(); if (cloud) profile('save',{save:{}});
    }
    active = true;
    menu.hidden = true;
    find('exit').hidden = false;
    launch(filterSave(saves[key],rules.fields), data => {
      if (!active) return;
      if (data.type === 'save') {
        const value = filterSave(data.value,rules.fields);
        if (Object.keys(value).length) {
          saves[key] = value;
          if (cloud) profile('save',{save:value});
          if (Object.keys(saves).length>50) delete saves[Object.keys(saves)[0]];
          store();
        }
        return;
      }
      active = false;
      const done = data.type === 'finish';
      if (done) {
        if (cloud) profile('finish',{score:data.score,win:data.win});
        delete saves[key];
        if (rules.scores && (!rules.winsOnly || data.win === true)) {
          rows = rank(rows,player,data.score,rules);
          if (!cloud) sync({name:player,score:data.score});
        }
        store();
      }
      find('title').textContent = done ? (data.win ? 'You won' : 'Game over') +
        (rules.scores && Number.isSafeInteger(data.score) ? ' · '+data.score : '') : rules.title;
      find('exit').hidden = true;
      menu.hidden = false;
      show(); update(); find('play').focus();
    });
  };
  show(); update(); sync();
}

export const lobbyMarkup = `
<style>
[hidden]{display:none!important}
body{font:clamp(13px,2.3vw,18px)/1.35 system-ui;color:#fcfaff;background:#100d28}
#menu{position:absolute;inset:0;overflow:auto;background:radial-gradient(ellipse at 78% 15%,#6a42bc55,transparent 60%),linear-gradient(125deg,#141033f5,#201747de);display:flex;align-items:safe center;justify-content:safe center;gap:6vw;padding:4vw}
#form{width:min(48vw,440px)}#board{width:min(30vw,280px)}
#title{font-size:clamp(21px,5vw,60px);line-height:1;margin:.25em 0;overflow-wrap:anywhere}
#location,#boardTitle{color:#cfbaff;text-transform:uppercase;font-weight:700;letter-spacing:.09em;font-size:.78em}
#ranks{margin-top:1em}#ranks div{display:flex;justify-content:space-between;border-top:1px solid #ffffff25;padding:.4em 0;overflow-wrap:anywhere}
#ranks b{color:#ffe88e;margin-left:5px}
#identity{margin-bottom:.6em;font-size:.88em}#guide{margin:.6em 0;color:#e4deff}
input,button{font:inherit;padding:.55em .8em;border-radius:.7em;border:none;color:inherit;background:#ffffff22}
input{width:100%;box-sizing:border-box;margin-bottom:.55em}input::placeholder{color:#e0d3ff}
button{cursor:pointer;font-weight:650}#play,#resume{background:#fce790;color:#271b44}
#forget{font-size:.85em}#exit{position:absolute;bottom:2%;right:2%;background:#141033bc}
@media(max-width:460px){#menu{flex-direction:column;gap:20px;padding:7vw}#board,#form{width:100%}}
</style>
<button id="exit" hidden>Menu</button>
<div id="menu"><form id="form"><div id="location"></div><h1 id="title"></h1><p id="guide"></p>
<input id="name" maxlength="16" aria-label="Player name" placeholder="Player name" autocomplete="off">
<div id="identity" hidden><input id="code" aria-label="Private player code" type="password" autocomplete="off" placeholder="Returning? Paste private code">
<button type="button" id="sign">Create or sign in</button> <button type="button" id="reveal">Show / hide</button> <button type="button" id="out" hidden>Sign out</button></div>
<div id="actions"><button id="resume" hidden>Continue</button> <button id="play">Play</button> <button id="forget" type="button" hidden>Clear save</button></div>
<div id="note" role="status"></div></form><div id="board" hidden><div id="boardTitle"></div><div id="ranks"></div></div></div>`;

// Only the outer page owns storage and the optional score endpoint.
function mount(html, rules, start, rank, filterSave) {
  let frame;
  function launch(resume, report) {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.title = 'Game surface';
    frame.sandbox = 'allow-scripts';
    frame.srcdoc = html.replace('/*resume*/{}', () => JSON.stringify(resume));
    function stop(data) {
      window.onmessage = null;
      frame.remove();
      report(data);
    }
    document.getElementById('exit').onclick = () => stop({type:'exit'});
    window.onmessage = event => {
      if (event.source !== frame.contentWindow) return;
      const data = event.data;
      if (data === 'ready') frame.focus();
      if (data === 'failed' || data === 'no-webgl') {
        document.getElementById('note').textContent = 'Game unavailable. Check browser support.';
        stop({type:'exit'});
      }
      if (data?.type === 'finish') stop(data);
      if (data?.type === 'save') report(data);
    };
    document.body.prepend(frame);
  }
  start(rules,launch,rank,filterSave);
}

export function releaseDocument(html, rules) {
  const encode = value => JSON.stringify(value).replaceAll('<','\\u003c');
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src 'self'; worker-src blob:; connect-src ${rules.hosted && !rules.preview ? "'self'" : "'none'"}; base-uri 'none'; form-action 'none'">
<style>body{margin:0}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style>
${lobbyMarkup}
<script>(${mount})(${encode(html)},${encode(rules)},${lobby},${recordScore},${checkpoint})</script>`;
}
