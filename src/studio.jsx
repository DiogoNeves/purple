import './studio.css';
import { Usage } from './usage-panel';
import { recordUsage } from './usage.js';
const usageKey = 'purple-studio-usage-v1';
import { compilePayload, compareInputs, decisionContext, discardDraft, stageChoice } from './compile';
import { Actions, Consequences, TrialControls, Tradeoffs } from './decision-actions';
import { starfall, editStarter } from './starfall';
import { Publish, ReleaseSummary } from './publish';
import { rulesFor, releaseDocument } from './release';
import { aiFetch, localServer } from './ai';
import { Study } from './study';
import { descendants, lineage, nextDelegated } from './branch';
import { Settings } from './settings';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GitBranch, Maximize2, LoaderCircle, ChevronDown, ChevronRight, Download, RotateCcw, Send, Sparkles, Undo2, Gamepad2, Rocket } from 'lucide-react';
import { ProjectTools, Connections } from './project-tools';
import { activeDecisions, aspectOf, aspects, revise } from './studio-model';
import { loadThree, playerDocument } from './studio-player';
import { readPlan } from './plan-stream';

const key = 'purple-studio-v1';
function load(id) {
  try { return JSON.parse(localStorage.getItem(id)); } catch { return null; }
}
function saveFile(name, source, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([source], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

function Player({ game, result, publishing, onSource }) {
  const frame = useRef(null);
  const [source, setSource] = useState('');
  const is3D = game.engine === 'three';
  const html = useMemo(() => is3D && !source ? '' : playerDocument(game.modules, source), [game.modules, source, is3D]);
  useEffect(() => {
    if (!is3D) return;
    let live = true;
    loadThree().then(code => { if (live) setSource(code); }, () => { if (live) result('unavailable'); });
    return () => { live = false; };
  }, [is3D]);
  const [restart, setRestart] = useState(0);
  useLayoutEffect(() => {
    function receive(event) {
      if (event.source !== frame.current?.contentWindow) return;
      if (['ready', 'failed', 'no-webgl'].includes(event.data)) result(event.data);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [result]);
  useEffect(() => { onSource(html); },[html]);
  const page = useMemo(() => publishing ? releaseDocument(html,{...rulesFor(game),preview:true}) : html,[publishing,html,game]);
  if (!html) return <p role="status">Loading Three.js…</p>;
  return <>
    <iframe ref={frame} key={restart} title="Playable game" sandbox={publishing ? "allow-scripts allow-forms" : "allow-scripts"} srcDoc={page} />
    {publishing ? <ReleaseSummary game={game}/> : <p>{game.controls}</p>}
    <div className="browser-output">
      <button className="quiet" onClick={() => { frame.current.focus(); frame.current.requestFullscreen?.(); }}><Maximize2 /> Full screen</button>
      <button className="quiet" onClick={() => setRestart(n => n + 1)}><RotateCcw /> Restart</button>
      {!publishing && <button className="quiet" onClick={() => saveFile('game.html', html, 'text/html')}><Download /> Raw HTML</button>}
    </div>
  </>;
}

export function Studio({ previous, previousBrief }) {
  const [game, setGame] = useState(() => load(key));
  const [immediate, setImmediate] = useState(false);
  const [usage, setUsage] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(usageKey)) ?? []; } catch { return []; }
  });
  useEffect(() => {
    try { sessionStorage.setItem(usageKey, JSON.stringify(usage)); } catch { /* In-memory only. */ }
  }, [usage]);
  const [publishing,setPublishing] = useState(false);
  const [source,setSource] = useState('');
  const [past, setPast] = useState([]);
  const [starting, setStarting] = useState(!game);
  const [engine, setEngine] = useState('auto');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(null);
  const [preview, setPreview] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [open, setOpen] = useState(() => {
    const first = game?.nodes.find(node => node.foundation && (!node.answer || node.review));
    return first ? { [first.id]: true } : {};
  });
  const [error, setError] = useState('');
  const [aspect, setAspect] = useState('Game');
  const [zoom, setZoom] = useState(null);
  const [batch, setBatch] = useState(null);
  const [paused, setPaused] = useState(null);
  const [notice, setNotice] = useState('');
  const request = useRef(null);
  const [prior] = useState(() => load('purple-plan-v1'));
  const current = starting ? null : game;
  const buildRequest = useMemo(() => current?.baseline && compilePayload(current, rulesFor(current)), [current]);
  const sizes = useMemo(() => buildRequest && compareInputs(current, buildRequest), [buildRequest, current]);
  const [tool,setTool] = useState(null);
  const [switching,setSwitching] = useState(null);
  const [experiment,setExperiment] = useState(null);
  const trial = experiment && experiment.project === current && !publishing && aspect === 'Game' ? experiment : null;
  const view = trial ? trial.versions[trial.index] : candidate ?? current;
  const active = current ? activeDecisions(current) : [];
  useEffect(() => () => request.current?.abort(), []);

  const history = current?.history.filter(entry => aspectOf(entry) === aspect) ?? [];
  function switchAspect(name) {
    setTool(null); setSwitching(null); setExperiment(null);
    setAspect(name);
    setZoom(null);
    setMessage('');
    setNotice('');
  }

  function jump(node) {
    switchAspect(aspectOf(node));
    focusBranch(node.id);
  }

  const path = lineage(active, zoom);
  const focused = path.at(-1);
  const resumeRoot = paused && active.find(node => node.id === paused.root);
  const canResume = resumeRoot && (!paused.critical || active.some(node => node.id === paused.critical && node.answer && !node.review));

  function toggleBranch(node, expanded) {
    if (expanded) setSwitching(null);
    setOpen(old => expanded
      ? { ...old, ...Object.fromEntries(descendants(active, node.id).map(child => [child.id, false])) }
      : { ...old, [node.id]: true });
  }

  function focusBranch(id) {
    setZoom(id); setSwitching(null); if (!pending) setExperiment(null);
    if (!batch) setNotice('');
    if (id) setOpen(old => ({ ...old, [id]: true }));
    requestAnimationFrame(() => document.getElementById(id ? 'row-' + id : 'game-title')?.focus());
  }

  function saveStudy(id, study) {
    const next = { ...game, studies: { ...game.studies, [id]: study } };
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setError('Storage full. This comparison will only last until reload.'); }
    setGame(next);
    setTool({id,name:"compare"});
  }

  function gather(node) {
    develop({ type: 'study', id: node.id, question: node.question, options: node.options,
      message: 'Compare alternatives', previous: current.studies?.[node.id] && {
        title: current.studies[node.id].plan.title, metric: current.studies[node.id].plan.metric,
        results: current.studies[node.id].results,
      } });
  }

  function finish(keepBatch = false) {
    if (!keepBatch) setBatch(null);
    setCandidate(null);
    setPreview(null);
    setPending(null);
  }

  function accept(next, action = pending) {
    setError('');
    const risks = active.filter(node => {
      const answer = next.nodes.find(item => item.id === node.id)?.answer;
      return !starting && action?.type !== 'discard' && node.id !== action?.id && node.risk === 'critical' && answer && answer !== node.answer;
    });
    if (risks.length && !window.confirm('Apply these critical decisions?\n\n' + risks.map(node =>
      node.question + ' → ' + next.nodes.find(item => item.id === node.id).answer).join('\n'))) {
      finish();
      return;
    }
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setError('Browser storage full. Download your game before leaving.'); }
    if (game && (!batch || batch.steps === 0)) setPast(items => [...items.slice(-15), game]);
    if (action?.type === 'aspect') {
      switchAspect(action.aspect);
      const first = next.nodes.find(node => node.aspect === action.aspect);
      if (first) setOpen({ [first.id]: true });
    } else if (action?.type === 'foundations' || starting) {
      switchAspect('Game');
      setPaused(null);
      const first = next.nodes.find(n=>!n.answer) ?? next.nodes[0];
      setOpen({ [first.id]: true });
      setZoom(null);
    }
    else if (action?.id) {
      const target = active.find(node => node.id === action.id);
      const follow = target?.foundation && action.answer && next.nodes.find(node => node.foundation && (!node.answer || node.review));
      if (!follow && next.nodes.length > game.nodes.length && (action.type==='deepen' || action.answer)) {
        setTool(null);
        const child = next.nodes[game.nodes.length];
        setOpen(old=>({...old,[child.id]:true}));
        requestAnimationFrame(()=>document.getElementById('row-'+child.id)?.focus());
      }
      if (follow) {
        setZoom(null);
        setOpen({ [follow.id]: true });
        requestAnimationFrame(() => document.getElementById('row-' + follow.id)?.focus());
      } else setOpen(old => ({ ...old, [action.id]: true }));
    }
    setTool(null); setSwitching(null); setExperiment(null);
    setGame(next);
    if (['chat', 'start'].includes(action?.type)) setMessage('');
    setStarting(false);
    if (batch) setBatch({ ...batch, steps: batch.steps + 1 });
    finish(!!batch);
  }

  async function develop(action) {
    if (pending) return;
    if (buildRequest && action.type !== 'compile') {
      setError('Compile or undo your pending choices before using another AI tool.');
      finish();
      return;
    }
    if (!action.trial) setExperiment(null);
    action = { aspect: starting || action.type === 'convert' ? 'Game' : aspect, ...action };
    const project = current ?? { id: crypto.randomUUID(), brief: action.message, nodes: [], history: [], modules: [] };
    if (action.aspect === 'Game' && action.type !== 'compile') action.release = rulesFor(project);
    const evidence = project.studies?.[action.id];
    if (evidence?.results && !['study','compile'].includes(action.type)) {
      action = { ...action, evidence: { metric: evidence.plan.metric, method: evidence.plan.method,
        limitation: evidence.plan.limitation, results: evidence.results } };
    }
    const branch = action.id && action.answer ? activeDecisions(project, action.id + '/' + action.answer) : [];
    const controller = new AbortController();
    request.current = controller;
    setPending(action);
    if (action.type !== 'delegate') setNotice('');
    setSwitching(null);
    setError('');
    try {
      const response = await aiFetch({
        method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action.type === 'compile' ? buildRequest : { kind: 'studio',
          engine: action.engine ?? (current ? current.engine ?? 'canvas' : engine), brief: project.brief, modules: project.modules, action,
          decisions: decisionContext([...new Set([...active, ...branch])]),
          history: project.history.filter(entry => aspectOf(entry) === action.aspect).slice(-3) }),
      });
      if (!response.ok) throw new Error(({
        401: 'OpenAI rejected the key. Run npm run key:setup.', 402: 'OpenAI credit exhausted.',
        413: 'This project exceeds the current model input budget.', 429: 'Local AI budget reached.',
        503: 'Allow Keychain access or run npm run key:setup.',
      })[response.status] ?? 'Generation failed. Try again.');
      const { graph } = await readPlan(response.body, setPreview, event =>
        setUsage(old => recordUsage(old, event, action.type)));
      if (controller.signal.aborted) return;
      if (action.type === 'study') {
        if (!graph.plan || graph.comparisons.length !== action.options.length) throw new Error('Incomplete comparison. Try again.');
        saveStudy(action.id, graph);
        finish();
        return;
      }
      const next = revise(project, graph, action);
      if (action.type==='deepen' && next.nodes.length===project.nodes.length) throw new Error('No new question arrived. Try naming a more specific detail.');
      if (action.trial) {
        if (next.modules === project.modules || JSON.stringify(next.modules)===JSON.stringify(project.modules)) throw new Error('This answer produced no playable difference. Try another option.');
        setExperiment(old=>old && {...old,versions:{...old.versions,[old.index]:next}});
        finish();
      } else if (next.modules !== project.modules) setCandidate(next);
      else accept(next, action);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err.message);
      finish();
    }
  }

  useEffect(() => {
    if (!batch || pending || !current) return;
    const { critical, action, done } = nextDelegated(active, batch.root);
    const target = critical?.id ?? action?.id;
    if (target) {
      const parents = lineage(active, target);
      setOpen(old => ({ ...old, ...Object.fromEntries(parents.map(item => [item.id, true])) }));
      requestAnimationFrame(() => document.getElementById('row-' + target)?.scrollIntoView({ block: 'center' }));
    }
    if (critical || done || batch.steps >= 6) {
      setBatch(null);
      setPaused(done ? null : { root: batch.root, critical: critical?.id });
      setNotice(critical?.review ? 'A linked decision changed. Review this answer before continuing.' : critical ? 'Your call · ' + critical.question + ' This decision is hard to reverse.'
        : done ? 'All open choices in this branch are resolved.' : 'Six decisions completed. Review the branch before continuing.');
      if (critical) focusBranch(critical.id);
      return;
    }
    develop(action);
  }, [batch, pending]);

  function delegate(node) {
    setPaused(null);
    focusBranch(node.id);
    setNotice('');
    setError('');
    setBatch({ root: node.id, steps: 0 });
  }

  function experimentFor(node) {
    setTool(null);
    const versions = {};
    node.options.forEach(({name},i)=>{
      const local = name===node.answer ? current : editStarter(current,node,name);
      if (local) versions[i]=local;
    });
    const index = Math.max(0,node.options.findIndex(o=>o.name===node.answer));
    setExperiment({project:current,node,index,versions});
    setSwitching(null);
    requestAnimationFrame(()=>document.querySelector('.trial button[aria-pressed=true]')?.focus());
  }

  function select(node, answer, confirmed=false) {
    if (!answer || pending || (!node.review && node.answer === answer)) return;
    if (!confirmed && node.answer && node.answer!==answer) {
      setSwitching({id:node.id,answer});
      requestAnimationFrame(()=>document.querySelector('.impact')?.scrollIntoView({block:'nearest'}));
      return;
    }
    setSwitching(null);
    const tested = trial?.node.id===node.id && trial.versions[node.options.findIndex(o=>o.name===answer)];
    if (tested && tested!==current) {
      setPending({type:'choose',id:node.id,answer});
      setExperiment(null);
      setCandidate(tested);
      return;
    }
    const edited = editStarter(game,node,answer);
    if (edited) { accept(edited,{id:node.id,answer}); return; }
    const action = { type: 'choose', id: node.id, answer, message: node.question + ' → ' + answer };
    if (aspect === 'Game' && !game.starter && (!immediate || buildRequest)) {
      accept(stageChoice(game, action), action);
    } else develop(action);
  }

  const stage = pending?.type === 'compile' ? 'Compiling changes…' : pending?.type === 'artefact' ? 'Drafting artefact…' : pending?.type === 'study' ? 'Comparing trade-offs…' : candidate ? 'Checking the first frame…' : preview?.building ? 'Building the game…'
    : batch ? 'Delegating · ' + (batch.steps + 1) + ' of up to 6…'
    : pending?.trial ? 'Preparing experiment…' : pending?.type === 'choose' ? 'Applying your choice…' : 'Mapping decisions…';
  function stop() { request.current?.abort(); finish(); }
  function progress() {
    return <div className="incoming revision-progress">
      <div className="revision-line">
        <span role="status"><LoaderCircle aria-hidden="true" /> {stage}</span>
        {pending.id && pending.type !== 'compile' && <button type="button" className="quiet" onClick={stop}>Stop</button>}
      </div>
      {!!preview?.commitments?.length && <p>From your brief · {preview.commitments.join(' · ')}</p>}
      <ul aria-live="polite">{preview?.nodes.map((node, i) => <li key={i}><strong>{node.question}</strong>
        <ul>{node.options.map((name, j) => <li key={j}>{name}</li>)}</ul></li>)}</ul>
    </div>;
  }

  function tree(parent = null) {
    const rows = !parent && focused ? [focused] : active.filter(node => node.parent === parent && aspectOf(node) === aspect);
    return <ul>{rows.map(node => {
      const changing = pending?.type !== 'compile' && pending?.id === node.id && !pending.trial;
      const expanded = changing || !!open[node.id];
      const Arrow = expanded ? ChevronDown : ChevronRight;
      const applying = changing && pending.answer && !pending.trial;
      const currentTool = tool?.id===node.id ? tool.name : null;
      const selected = applying || node.answer || (node.risk === 'reversible' ? node.options[0].name : null);
      const branch = node.id + '/' + node.answer;
      const paused = current.nodes.filter(n=>n.parent?.startsWith(node.id+'/') && n.parent!==branch);
      const count = active.filter(child => child.parent === branch).length;
      return <li key={node.id} onKeyDown={event=>{
        if (event.key!=='Escape' || !(currentTool || switching?.id===node.id)) return;
        event.stopPropagation();
        setSwitching(null); setTool(null);
        document.getElementById('row-'+node.id)?.focus();
      }}>
        <div className="studio-row">
        <button className="studio-bullet" title="Focus this branch" aria-label={'Zoom into ' + node.question}
          onClick={() => focusBranch(node.id)}><span /></button>
        <button className="plan-row" id={'row-' + node.id} aria-expanded={expanded}
          onClick={() => toggleBranch(node, expanded)}
          onKeyDown={event => {
            if ((event.metaKey || event.altKey) && ['Period', 'Comma'].includes(event.code)) {
              event.preventDefault();
              focusBranch(event.code === 'Period' ? node.id : path.at(-2)?.id ?? null);
              return;
            }
            const rows = [...document.querySelectorAll('.plan-row')];
            const index = rows.indexOf(event.currentTarget);
            if (['ArrowUp', 'ArrowDown'].includes(event.key)) {
              event.preventDefault();
              rows[index + (event.key === 'ArrowUp' ? -1 : 1)]?.focus();
            }
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              if (expanded !== (event.key === 'ArrowRight')) toggleBranch(node, expanded);
              else if (expanded) event.currentTarget.parentElement.nextElementSibling.querySelector('.option')?.focus();
              else if (node === focused) focusBranch(path.at(-2)?.id ?? null);
              else document.getElementById('row-' + node.parent?.split('/')[0])?.focus();
            }
          }}>
          <Arrow /><span>{node.foundation && <small className="foundation">{node.foundation}</small>}<strong>{node.question}</strong>{selected && ' · ' + selected}</span>
          {node.review && !changing ? <small className="needs-you">Review</small> : changing ? <small className="needs-you">Updating…</small> : <small className={selected ? '' : 'needs-you'}>{node.answer ? node.fromBrief===node.answer ? 'Brief' : count ? count + ' more' : node.delegated ? 'Delegated' : 'Chosen' : selected ? 'AI default' : 'Your call'}</small>}
        </button>
        <Actions node={node} game={aspect==='Game'} disabled={!!pending || !!buildRequest} tool={expanded && currentTool}
          toggle={name=>{
            setOpen(old=>({...old,[node.id]:true}));
            setTool(expanded && currentTool===name?null:{id:node.id,name});
          }} delegate={()=>delegate(node)} test={()=>experimentFor(node)}/>
        </div>
        {changing && progress()}
        {expanded && !applying && <div className="plan-branch">
          {!pending && switching?.id===node.id && <Consequences project={current} node={node} answer={switching.answer}
            apply={()=>select(node,switching.answer,true)} cancel={()=>setSwitching(null)}/>}
          {currentTool==='depth' && <form className="own-choice deepen" onSubmit={event=>{
            event.preventDefault();
            const detail=event.currentTarget.elements.detail.value.trim();
            develop({type:'deepen',id:node.id,message:detail || 'Find another decision under '+node.question+' → '+selected});
          }}>
            <input autoFocus name="detail" aria-label={'Go deeper into '+node.question} maxLength={400} placeholder="What should we decide next?" disabled={!!pending}/>
            <button className="quiet" disabled={!!pending}>Explore further</button>
          </form>}
          {currentTool==='links' && <Connections expanded item={node} project={current} jump={jump} busy={!!pending} save={accept} />}
          {currentTool==='compare' && !current.studies?.[node.id] && <Tradeoffs project={current} node={node}/>}
          {currentTool==='compare' && (current.studies?.[node.id] ?
            <Study node={node} study={current.studies[node.id]} record={study=>saveStudy(node.id,study)}
              refresh={()=>gather(node)} disabled={!!pending}/> :
            <button className="quiet" disabled={!!pending} onClick={()=>gather(node)}>Compare costs and simulate with AI</button>)}
          {node.review && <p role="status">A linked decision changed. Pick an option to confirm or revise this choice.</p>}
          {!node.answer && !currentTool && <p><Sparkles /> {node.rationale}</p>}
          <div className="option-list detailed"  aria-busy={changing} onKeyDown={event => {
            const options = [...event.currentTarget.querySelectorAll('button')];
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault();
              options[options.indexOf(event.target) + (event.key === 'ArrowUp' ? -1 : 1)]?.focus();
            } else if (event.key === 'ArrowLeft' || event.key === 'Escape') {
              document.getElementById('row-' + node.id)?.focus();
            }
          }}>
            {node.options.map((option, i) => <button className={changing && pending.answer === option.name ? 'option updating' : 'option'} key={i} disabled={!!pending}
              aria-pressed={selected === option.name} onClick={() => select(node, option.name)}>
              {changing && pending.answer === option.name ? <LoaderCircle aria-hidden="true" /> : <span className="radio" />}<span className="option-text"><strong>{option.name}</strong>{currentTool!=='compare' && <small>{option.tradeoff}</small>}</span>
            </button>)}
          </div>
          <form key={node.answer} className="own-choice" onSubmit={event => {
            event.preventDefault();
            select(node, event.currentTarget.elements.custom.value.trim());
          }}>
            <input name="custom" aria-label={'Custom answer for ' + node.question} placeholder="Your own option…" maxLength={400} disabled={!!pending} required />
            <button className="quiet" disabled={!!pending}>Try it</button>
          </form>
          {!!paused.length && <details className="paused"><summary>{paused.length} paused by earlier choices</summary>
            {paused.map(n=><p key={n.id}>{n.parent.slice(node.id.length+1)} · {n.question} {n.answer}</p>)}</details>}
          {!!count && tree(branch)}
        </div>}
      </li>;
    })}</ul>;
  }

  return <>
    <header className="topbar studio-bar"><img width="108" alt="purple." src="./brand/purple-wordmark.svg" />
      <div className="toolbar"><Settings />
        {previous && <a className="quiet" href="#game">{previous}</a>}
        <a className="quiet" href="#little-worlds">Little Worlds</a>
        {current && <button className="quiet" disabled={!!pending} onClick={() => { setExperiment(null); setPublishing(false); setStarting(true); setMessage(''); setError(''); }}>New game</button>}
      </div>
    </header>
    <main className={starting && !pending ? 'planner plan-start studio' : 'workspace studio'}>
      <section>
        <h1 id="game-title" tabIndex={-1}>{current?.title ?? preview?.title ?? 'What game are you imagining?'}</h1>
        {starting && !pending && <p>Describe a game, shape the rules and publish a playable web page.</p>}
        {current && <nav className="studio-tabs" aria-label="Workspace">
          <button aria-pressed={!publishing} disabled={!!pending} onClick={()=>setPublishing(false)}><Gamepad2/>Design</button>
          <button aria-pressed={publishing} disabled={!!pending || !!buildRequest} onClick={()=>{setPublishing(true); setExperiment(null)}}><Rocket/>Publish</button>
          <button className="quiet" disabled={!!pending || !past.length} onClick={() => {
            const prior = past.at(-1);
            try { localStorage.setItem(key, JSON.stringify(prior)); } catch { setError('Storage full. Undo lasts until reload.'); }
            if (!aspects(prior).includes(aspect)) switchAspect('Game');
            setExperiment(null); setTool(null); setSwitching(null); setGame(prior); setPaused(null); setNotice(''); setZoom(null); setPast(past.slice(0, -1));
          }}><Undo2 /> Undo</button>
          <button className="quiet" onClick={() => saveFile('project.json', JSON.stringify(current, null, 2), 'application/json')}>Export project</button>
        </nav>}
        {current && !publishing && !current.starter && aspect === 'Game' && <div className="compile-bar">
          <label><input type="checkbox" checked={immediate && !buildRequest} disabled={!!pending || !!buildRequest || !!batch}
            onChange={event => setImmediate(event.target.checked)}/> Ask AI after each choice</label>
          {!immediate && !buildRequest && <small>Choose locally, then compile together.</small>}
          {(!immediate || buildRequest) && <button className="primary" disabled={!buildRequest || !!pending || !!batch}
            onClick={() => develop(buildRequest.action)}>Compile{buildRequest && ' · ' + buildRequest.decisions.length}</button>}
          {buildRequest && <button className="quiet" disabled={!!pending} onClick={() => {
            setZoom(null);
            accept(discardDraft(current), {type:'discard'});
          }}>Discard changes</button>}
          {sizes && <small>Compile or discard to resume AI tools and publishing.</small>}
          {sizes && <details><summary>OpenAI input · {sizes.input.toLocaleString()} bytes vs {sizes.full.toLocaleString()} with full graph and chat</summary>
            <p>Decision changes use {sizes.delta} bytes vs {sizes.graph} for all active decisions. Both totals include {sizes.code.toLocaleString()} bytes of game modules, plus the brief and release settings. Excludes instructions and schema. Bytes measure size, not price.</p>
            {buildRequest.decisions.map(item => <p key={item.id}>{item.question} {item.previous && item.previous + ' → '}{item.answer ?? 'Inactive'}</p>)}
          </details>}
        </div>}
        <Usage rows={usage} update={setUsage}/>
        {error && <p role="alert">{error}</p>}
        {publishing && current ? <Publish game={current} save={accept} html={source} download={saveFile} integrate={()=>{
          setPublishing(false); switchAspect('Game');
          setMessage('Connect this game to my release settings. Implement a finish event, scoring and checkpoints for the selected fields. Explain when each field is saved and restored.');
        }}/> : <>
        {current && <ProjectTools project={current} aspect={aspect} select={switchAspect} develop={develop}
          busy={!!pending || !!batch || !!buildRequest} save={accept} download={saveFile} jump={jump} />}
        {current && !focused && !!history.length && <details><summary>{aspect} chat · {history.length}</summary>
          {history.map((item, i) => <div key={i}><strong>{item.request}</strong><p>{item.reply}</p></div>)}</details>}
        {current && !focused && !pending && <p>{history.at(-1)?.reply}</p>}
        <details className="composer" key={current?.id ?? current?.title ?? 'start'} open={starting || !!message || (pending?.type==='chat')}>
          {current && <summary>Direct a change with AI</summary>}
          {!current && <summary hidden/>}
        <form className="game-chat" onSubmit={event => {
          event.preventDefault();
          if (!message.trim() || pending) return;
          if (starting && game && !window.confirm('Replace this game once the new version runs? Download your current game first to keep a copy.')) return;
          develop({ type: starting ? 'start' : 'chat', message: message.trim() });
        }}>
          {starting && <fieldset className="aspect-switch">
            <legend className="visually-hidden">Renderer</legend>
            {Object.entries({ auto: 'Auto', canvas: '2D Canvas', three: '3D Three.js' }).map(([id, title]) =>
              <label key={id}><input type="radio" className="visually-hidden" checked={engine === id}
                disabled={!!pending} onChange={() => setEngine(id)} name="engine" /><span>{title}</span></label>)}
          </fieldset>}
          <textarea autoFocus={starting} aria-label={starting ? 'Game idea' : aspect + ' chat'} rows={starting ? 4 : focused ? 1 : 2} disabled={!!pending}
            value={message} maxLength={2000} onChange={event => setMessage(event.target.value)}
            placeholder={starting ? 'What should it feel like to play?' : aspect === 'Game' ? 'Ask a question or change the game…' : 'Discuss ' + aspect + '…'}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault(); event.currentTarget.form.requestSubmit();
              }
            }} />
          <div className="plan-actions">
            <small>{!localServer && 'Use your own key. '}OpenAI receives your brief, game code, decisions and recent chat.</small>
            {pending ? <button type="button" className="secondary" onClick={stop}>Stop</button>
              : <button className="primary" disabled={!!buildRequest || !message.trim()}><Send />{starting ? 'Start game' : 'Send'}</button>}
          </div>
        </form>
        </details>
        {starting && !pending && <>
          <button className="starter" onClick={() => {
            if (game && !confirm('Replace the saved game with Starfall? Export your project first to keep a copy.')) return;
            accept(starfall(),{type:'start'});
          }}><span className="orbit" aria-hidden="true">✦</span><span><strong>Remix Starfall</strong><small>Three waves · Scores and saves · No key needed</small></span><ChevronRight/></button>
          {game && <button className="quiet" onClick={() => { setStarting(false); setMessage(''); }}>Resume {game.title}</button>}
          {previousBrief && <button className="quiet" onClick={() => setMessage(previousBrief)}>Use brief from {previous}</button>}
          {prior && prior.brief !== previousBrief && <button className="quiet" onClick={() => setMessage(prior.brief)}>Use brief from {prior.title}</button>}
          {prior && <a className="quiet" href="#plans">Previous graph</a>}
        </>}
        {pending && (!pending.id || pending.type === 'compile') && progress()}
        {pending?.type === 'compile' && <button className="quiet" onClick={stop}>Stop compilation</button>}
        {current && <>
          {focused && <nav className="outline-path studio-path" aria-label="Decision path">
            <button className="quiet" onClick={() => focusBranch(null)}>All decisions</button>
            {path.map(item => <span className="outline-crumb" key={item.id}><ChevronRight />
              <button className="quiet" aria-current={item === focused ? 'page' : undefined} onClick={() => focusBranch(item.id)}>{item.question}</button>
            </span>)}
          </nav>}
          {notice && <p className="branch-notice" role="status">{notice}</p>}
          {canResume && aspectOf(resumeRoot) === aspect && !pending && !buildRequest && <button className="quiet" onClick={() => delegate(resumeRoot)}>
            <GitBranch /> Resume delegation · {resumeRoot.question}
          </button>}
          {tree()}
        </>}
        </>}
      </section>
      {(!starting || pending) && <section className="preview panel">
        <div className="panel-heading"><h2>{trial?'Play experiment':publishing?'Release preview':buildRequest?'Last build':'Live preview'}</h2>
          {current && !pending && !publishing && !trial && !buildRequest && <select aria-label="Renderer" className="renderer" value={current.engine ?? 'canvas'}
            onChange={event => {
              const next = event.target.value;
              if (window.confirm('Rebuild the game for this renderer? Purple will keep your decisions and replace the game code after a successful first frame.')) {
                develop({ type: 'convert', engine: next, message: 'Convert the entire game to ' + (next === 'three' ? '3D Three.js' : '2D Canvas') });
              }
            }}><option value="canvas">2D Canvas</option><option value="three">3D Three.js</option></select>}
          {pending && !pending.trial && <small className="revision-line"><LoaderCircle aria-hidden="true" /> {stage}</small>}
        </div>
        {pending?.trial && progress()}
        {trial && <TrialControls trial={trial} useVersion={()=>{
          setOpen(old=>({...old,[trial.node.id]:true}));
          select(trial.node,trial.node.options[trial.index].name);
        }} busy={!!pending} close={()=>{setExperiment(null);setError('')}}
          select={index=>{setExperiment({...trial,index});setError('')}}
          build={()=>{
            const answer=trial.node.options[trial.index].name;
            develop({type:'choose',trial:true,id:trial.node.id,answer,message:trial.node.question+' → '+answer});
          }}/>}
        {view ? <Player publishing={publishing} onSource={setSource} key={trial?'trial-'+trial.index:view.build ?? 0} game={view} result={state => {
          if (state === 'ready' && candidate) accept(candidate);
          if (state !== 'ready') {
            if (trial) setExperiment(null);
            setError(state === 'no-webgl' ? 'This browser needs WebGL 2 for 3D games.' : state === 'unavailable'
              ? 'Three.js could not load. Reload to retry.' : 'The game could not run. Try a different revision or undo.');
            finish();
          }
        }} /> : trial ? null : <p>Preparing a playable browser game from your brief…</p>}
      </section>}
    </main>
  </>;
}
