import { aiFetch } from './ai';
import { Settings } from './settings';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Send, Sparkles, Workflow } from 'lucide-react';
import { buildProject, demoMechanic } from './decisions';
import { compileProject } from './analysis';
import { downloadGame } from './download';
import { readPlan } from './plan-stream';

const Game = lazy(() => import('./game'));
export const gameKey = 'purple-browser-game-v1';
export const starter = { mechanic: [{ ...demoMechanic, recipe: 3 }] };

// Derive allowed model actions from the same presets as the local compiler.
function catalogFor(additions) {
  const catalog = [];
  const seen = new Set();
  for (const answers of [
    { 'game-type': 2 },
    { 'game-type': 0, progression: 1, level: 0 },
    { 'game-type': 1, 'adventure-map': 1, 'adventure-goal': 1,
      'exit-1': 1, 'quest-2': 1, 'exit-2': 1, 'quest-3': 1 },
  ]) {
    for (const { id, options } of buildProject(answers, additions).questions) {
      if (seen.has(id)) continue;
      seen.add(id);
      options.forEach(({ name }, index) => catalog.push({ key: id + ':' + index, name }));
    }
  }
  return catalog;
}

export function BrowserOutput({ recipes, name }) {
  const [state, setState] = useState('');
  return <div className="browser-output">
    <small>Browser · HTML</small>
    <button className="quiet" disabled={state === 'Preparing…'} onClick={async () => {
      setState('Preparing…');
      try { await downloadGame(recipes, name); setState(''); }
      catch { setState('Retry download'); }
    }}>{state || 'Download draft'}</button>
  </div>;
}

export function GameChat({ initial, previousBrief, onIdea, current, history = [], additions, onStream, onDone, confirmReplace }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [incoming, setIncoming] = useState([]);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);

  async function send(event) {
    event.preventDefault();
    if (!message.trim() || busy || (confirmReplace && !confirmReplace())) return;
    const catalog = catalogFor(additions);
    const allowed = new Map(catalog.map(item => [item.key, item.name]));
    function changes(nodes) {
      return Object.fromEntries(nodes.filter(item => allowed.has(item.key)).map(({ key }) => {
        const [id, index] = key.split(':');
        return [id, Number(index)];
      }));
    }
    request.current = new AbortController();
    setError('');
    setBusy(true);
    onStream({});
    try {
      const response = await aiFetch({
        method: 'POST', signal: request.current.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'game', initial, message: message.trim(), current, catalog, history: history.slice(-4) }),
      });
      if (!response.ok) throw new Error(({
        400: 'Try a shorter message.', 413: 'Try a shorter message.', 429: 'Local AI budget reached.',
        401: 'OpenAI rejected the key. Run npm run key:setup.', 402: 'OpenAI credit exhausted.',
        503: 'Allow Keychain access or run npm run key:setup.',
      })[response.status] ?? 'Could not reach the game designer. Try again.');
      const { graph } = await readPlan(response.body, preview => {
        setIncoming(preview.nodes.map(item => ({ name: allowed.get(item.key), reason: item.reason })));
        onStream(changes(preview.nodes), preview.title);
      });
      const patch = changes(graph.nodes);
      if (initial && patch['game-type'] === undefined) throw new Error('No playable game type returned. Try a platformer, island adventure or 3D temple explorer.');
      onDone(patch, graph.title, { message: message.trim(), reply: graph.reply,
        changes: graph.nodes.map(item => allowed.get(item.key)).filter(Boolean) });
      setMessage('');
    } catch (err) {
      if (!request.current.signal.aborted) setError(err.message);
    } finally {
      setIncoming([]);
      setBusy(false);
      onStream(null);
    }
  }

  return <form className="game-chat" onSubmit={send}>
    {!!history.length && <details><summary>Game chat · {history.length}</summary>
      {history.map((turn, i) => <div key={i}><strong>{turn.message}</strong><p>{turn.reply}</p>
        <small>{turn.changes.join(' · ')}</small></div>)}</details>}
    {!initial && !busy && <p role="status">{history.at(-1)?.reply}</p>}
    {previousBrief && !message && <button type="button" className="quiet" onClick={() => {
      setMessage(previousBrief.brief.slice(0, 1200));
      onIdea(previousBrief.brief);
    }}>Use brief from {previousBrief.title}</button>}
    <textarea aria-label={initial ? 'Game idea' : 'Message the game designer'} autoFocus={initial} rows={initial ? 4 : 2}
      placeholder={initial ? 'A side-scrolling game where I dash between ledges and collect stars…' : 'Ask a question or change several decisions…'}
      value={message} disabled={busy} maxLength={1200} onChange={event => { setMessage(event.target.value); onIdea?.(event.target.value); }}
      onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault(); event.currentTarget.form.requestSubmit();
      } }} />
    <div className="plan-actions">
      <small>{initial ? 'OpenAI receives your brief and game options.' : 'OpenAI sees recent chat and game settings.'}</small>
      {busy ? <button className="secondary" type="button" onClick={() => request.current.abort()}>Stop</button>
        : <button className="primary" disabled={!message.trim()}>{initial ? <Sparkles /> : <Send />}{initial ? 'Start game' : 'Send'}</button>}
    </div>
    {busy && <div className="incoming" role="status"><p>{incoming.length ? 'Updating the game…' : 'Thinking…'}</p>
      <ul>{incoming.map(({ name, reason }, i) => <li key={i}><strong>{name}</strong>{reason && ' · ' + reason}</li>)}</ul></div>}
    {error && <p role="alert">{error}</p>}
  </form>;
}

export function GameHome({ previous }) {
  const [stream, setStream] = useState(null);
  const [title, setTitle] = useState('');
  const [idea, setIdea] = useState('');
  const [prior] = useState(() => {
    try { return JSON.parse(localStorage.getItem('purple-plan-v1')); }
    catch { return null; }
  });
  const type = /temple|tomb|3d ruins/i.test(idea) ? 2 : /isometric|island|rpg/i.test(idea) ? 1 : 0;
  const recipeKey = JSON.stringify(compileProject({ 'game-type': type, progression: 0,
    'adventure-map': 0, 'adventure-goal': 0, 'exit-1': 0, ...stream }, starter).recipes);
  const recipes = useMemo(() => JSON.parse(recipeKey), [recipeKey]);
  return <>
    <header className="topbar"><span className="brand"><Workflow /> Purple</span>
      <div className="toolbar"><Settings />{previous && <a href="#game">Resume game</a>}<a href="#little-worlds">Little Worlds</a></div>
    </header>
    <main className="workspace game-home">
      <section>
        <h1>What game are you building?</h1>
        <p>Start with a platformer, isometric adventure or 3D temple explorer. Play in the browser as the decisions come in.</p>
        <GameChat initial previousBrief={prior} onIdea={setIdea} additions={starter} confirmReplace={() => !previous || window.confirm('Replace your saved game when the new draft is ready?')}
          onStream={(next, name) => { setStream(next); setTitle(name ?? ''); }}
          onDone={(drafts, name, turn) => {
            localStorage.setItem(gameKey, JSON.stringify({ version: 3, name, drafts, additions: starter, history: [turn] }));
            location.hash = 'game';
          }} />
        {prior && <a href="#plans">Previous decision graph</a>}
      </section>
      <section className="preview panel"><h2>{title || 'Starter preview'}</h2>
        <BrowserOutput recipes={recipes} name={title || 'Starter game'} />
        <Suspense fallback={<p>Setting up the browser player…</p>}><Game decisions={recipes} initialLevel={1} /></Suspense>
      </section>
    </main>
  </>;
}
