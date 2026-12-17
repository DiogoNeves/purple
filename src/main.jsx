import { Settings } from './settings';
import '@fontsource/crimson-pro/latin-600.css';
import './style.css';
import { BrowserOutput, GameChat, GameHome, gameKey } from './game-chat';
import { Studio } from './studio';
import { Planner } from './planner';
import { createRoot } from 'react-dom/client';
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, Check, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, FlaskConical, Hammer,
  Minus, Plus, Scale, Sparkles, Undo2, Workflow, X,
} from 'lucide-react';
import { aspects, buildProject, demoMechanic, exampleGames, snapshotBuild, matchesAspect, notebookText, resolveBuild } from './decisions';
import { gate, gateTiles, size, start } from './island';
import { compileProject, reviewRisk, verdict } from './analysis';
import { Evidence } from './evidence';
import { downloadGame } from './download';
import cover from './little-worlds.jpg';

const Game = lazy(() => import('./game'));
const gameplay = { id: 'gameplay', title: 'Gameplay' };
const sections = [gameplay];
const demoKey = 'purple-little-worlds-v1';
const listFormat = new Intl.ListFormat('en-GB');
const tools = [
  { label: 'Trade-offs', icon: Scale },
  { label: 'Experiment', icon: FlaskConical },
  { label: 'Ask AI', icon: Sparkles },
];

function readProject(storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
    const answers = saved.choices ?? {};
    // Older projects could answer platformer questions before choosing a game type.
    if (answers['game-type'] === undefined && ['mechanic', 'level', 'progression', 'fall-recovery'].some(id => id in answers)) answers['game-type'] = 0;
    if (answers.level === undefined && 'fall-recovery' in answers) answers.level = 0;
    if (answers['adventure-map'] === undefined && ['adventure-trail', 'adventure-collision'].some(id => id in answers)) answers['adventure-map'] = 0;
    if (!saved.version && answers.progression !== undefined && answers['star-power'] === undefined) {
      const legacy = buildProject({ ...answers, 'game-type': 0 }, saved.additions ?? {});
      if (resolveBuild(legacy.questions, legacy.choices).progression === 1) answers['star-power'] = 0;
    }
    // Version 3 inserts the temple before any user-defined game types.
    if ((saved.version ?? 0) < 3) {
      for (const selection of [answers, saved.drafts]) {
        if (selection?.['game-type'] >= 2) selection['game-type']++;
      }
    }
    return saved;
  } catch {
    return {};
  }
}

const outlineRows = () => [...document.querySelectorAll('#decisions .outline-row')].filter(row => !row.closest('[hidden]'));

function inAspect(item, aspect, questions) {
  return matchesAspect(item, aspect) ||
    questions.some(child => child.parent === item.id && inAspect(child, aspect, questions));
}

function ancestorsOf(item, questions) {
  const parent = questions.find(question => question.id === item?.parent);
  return parent ? [...ancestorsOf(parent, questions), parent] : [];
}

function moveOutlineFocus(event, buttons) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const index = buttons.indexOf(event.target);
  if (index < 0) return;
  const destinations = {
    ArrowUp: index - 1,
    ArrowDown: index + 1,
    Home: 0,
    End: buttons.length - 1,
  };
  if (!Object.hasOwn(destinations, event.key)) return;
  event.preventDefault();
  buttons[destinations[event.key]]?.focus();
}

function OptionList({ question, selected, onSelect, details = false }) {
  return <div className={details ? 'option-list detailed' : 'option-list'} role="group" aria-label={details ? 'Compare options' : 'Decision options'}
    onKeyDown={event => moveOutlineFocus(event, [...event.currentTarget.querySelectorAll('button')])}>
    {question.options.map((option, index) =>
      <button key={option.name} id={`${question.id}-option-${index}`} type="button" className="option" aria-pressed={index === selected} onClick={() => onSelect(index)}>
        <span className="radio" aria-hidden="true" />
        <span className="option-text"><strong>{option.name}</strong>{details && <small>{option.summary}</small>}</span>
        {details && index === question.defaultIndex && <span className="suggested">Default</span>}
      </button>,
    )}
  </div>;
}

function GateMap({ biome, selected, onSelect }) {
  const available = new Set(gateTiles(biome).map(tile => tile.join(',')));
  return <fieldset className="gate-map">
    <legend>Place the exit</legend>
    <div className="tile-map">
      {Array.from({ length: size * size }, (_, index) => {
        const x = index % size;
        const z = Math.floor(index / size);
        const key = `${x},${z}`;
        if (!available.has(key)) {
          const entrance = x === start[0] && z === start[1];
          return <span key={key} className={biome === 1 && x === 4 ? 'stream' : 'landmark'}
            title={entrance ? 'Entrance' : undefined}>{entrance ? '↗' : ''}</span>;
        }
        return <input key={key} type="radio" name="exit-tile" aria-label={`Column ${x + 1}, row ${z + 1}`}
          checked={x === selected[0] && z === selected[1]} onChange={() => onSelect([x, z])} />;
      })}
    </div>
    <small>↗ Entrance · ◆ Exit</small>
  </fieldset>;
}

function AddOptionForm({ item, onAdd, onClose }) {
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [base, setBase] = useState('0');
  const presets = item.id === 'mechanic' && !item.options.some(option => option.name === demoMechanic.name) ? [...item.options, demoMechanic] : item.options;
  const preset = presets[Number(base)];
  const recipe = preset === demoMechanic ? 3 : preset.recipe ?? Number(base);
  const destination = item.id.startsWith('exit-') && recipe > 0;
  const [gatePosition, setGatePosition] = useState(null);
  const selectedGate = gatePosition ?? preset.gate ?? gate;
  const duplicate = item.options.some(option => option.name.toLowerCase() === name.trim().toLowerCase());

  return <form className="option-form" onSubmit={event => {
    event.preventDefault();
    if (!name.trim() || duplicate) return;
    onAdd({ ...preset, name: name.trim(), summary: summary.trim() || preset.summary, recipe, ...(destination && { gate: selectedGate }) });
  }}>
    <label>Option name<input autoFocus required maxLength={48} value={name} onChange={event => setName(event.target.value)} /></label>
    <label>Notes <span>(optional)</span><input maxLength={160} value={summary} onChange={event => setSummary(event.target.value)} /></label>
    <label>Playable preset<select value={base} onChange={event => { setBase(event.target.value); setGatePosition(null); }}>
      {presets.map((preset, index) => <option key={index} value={index}>{preset.name}</option>)}
    </select></label>
    {destination && <GateMap biome={recipe} selected={selectedGate} onSelect={setGatePosition} />}
    {duplicate && <p role="status">An option with that name already exists.</p>}
    <div className="actions">
      <button className="primary" disabled={!name.trim() || duplicate}>Add option</button>
      <button className="secondary" type="button" onClick={onClose}>Cancel</button>
    </div>
  </form>;
}

function Notebook({ name, questions, choices, answers, experiments, onClose }) {
  const dialog = useRef(null);
  const evidence = experiments.map(({ title, results, context }) => {
    const rows = results.map(row => {
      const score = row.trials ? row.failed + ' failures in ' + row.trials + ' checks' : 'No gameplay checks';
      return '- ' + row.name + ' — ' + score + (row.counterexample ? ' (' + row.counterexample + ')' : '');
    });
    const methods = [...new Set(results.map(row => row.method).filter(Boolean))];
    return ['## Experiment — ' + title, context, ...methods, verdict(results), ...rows].join('\n');
  });
  const markdown = [notebookText(questions, choices, answers, name), ...evidence].join('\n\n');
  useEffect(() => { dialog.current.showModal(); }, []);
  function download() {
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name === 'Little Worlds' ? 'little-worlds.md' : 'decisions.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <dialog ref={dialog} aria-labelledby="notebook-title" onClose={onClose}>
    <header><h2 id="notebook-title">Notebook</h2><button className="icon-button" aria-label="Close notebook" onClick={() => dialog.current.close()}><X /></button></header>
    <pre>{markdown}</pre>
    <button className="secondary" onClick={download}><BookOpen /> Download Markdown</button>
  </dialog>;
}

function CompiledGame({ release, onClose }) {
  const [download, setDownload] = useState('');
  async function exportGame() {
    setDownload('Preparing…');
    try {
      await downloadGame(release.recipes, release.name);
      setDownload('');
    } catch {
      setDownload('Download failed. Try again');
    }
  }
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} aria-labelledby="build-title" className="compiled-game" onClose={onClose}>
    <header><h2 id="build-title">{release.name ?? 'Compiled game'}</h2><button className="quiet" onClick={() => dialog.current.close()}>Return to decisions</button></header>
    {release.description && <p>{release.description}</p>}
    <Suspense fallback={<p role="status">Loading game…</p>}><Game decisions={release.recipes} initialLevel={1} /></Suspense>
    <button className="secondary" disabled={download === 'Preparing…'} onClick={exportGame}>{download || 'Download playable HTML'}</button>
    {release.decisions && <details className="build-decisions"><summary>Build decisions</summary>
      <dl>{release.decisions.map(({ id, title, answer }) => <div key={id}><dt>{title}</dt><dd>{answer}</dd></div>)}</dl>
    </details>}
  </dialog>;
}

function BranchActions({ title, onFold }) {
  return <div className="branch-actions" role="group" aria-label={`${title} branch actions`}>
    <button className="icon-button" aria-label="Expand all" title="Expand all" onClick={() => onFold(false)}><ChevronsUpDown /></button>
    <button className="icon-button" aria-label="Collapse all" title="Collapse all" onClick={() => onFold(true)}><ChevronsDownUp /></button>
  </div>;
}

function BranchGuide({ title, onToggle, listItem = false }) {
  const control = <button type="button" aria-label={`Toggle ${title} descendants`} tabIndex={-1} onClick={onToggle} />;
  return listItem
    ? <li className="branch-guide" role="presentation">{control}</li>
    : <span className="branch-guide">{control}</span>;
}

function App({ storageKey }) {
  const [saved] = useState(() => readProject(storageKey));
  const generated = storageKey === gameKey;
  const name = saved.name || 'Little Worlds';
  const [history, setHistory] = useState(saved.history ?? []);
  const [stream, setStream] = useState(null);
  const [undo, setUndo] = useState(null);
  const [focused, setFocused] = useState('game-type');
  const [zoom, setZoom] = useState(null);
  const [aspect, setAspect] = useState('all');
  const [folded, setFolded] = useState({});
  const [answers, setChoices] = useState(saved.choices ?? {});
  const [additions, setAdditions] = useState(saved.additions ?? {});
  const [editing, setEditing] = useState(false);
  const [lastEdit, setLastEdit] = useState('');
  const [drafts, setDrafts] = useState(saved.drafts ?? {});
  const [tool, setTool] = useState(null);
  const [release, setRelease] = useState(saved.release ?? null);
  const [playing, setPlaying] = useState(null);
  const [experiments, setExperiments] = useState(saved.experiments ?? []);
  const [notebook, setNotebook] = useState(false);
  const [status, setStatus] = useState('');
  const preview = useRef(null);
  const lastOutlineControl = useRef(null);
  const activeTool = useRef(null);
  const pendingFocus = useRef(null);
  const { questions: chosenQuestions, choices } = useMemo(() => buildProject(answers, additions), [answers, additions]);
  const trialAnswers = { ...answers, ...drafts, ...stream };
  const project = compileProject(trialAnswers, additions);
  const { questions, choices: previewChoices } = project;
  const riskFor = item => reviewRisk(item, project, { choices }, additions);
  const visibleQuestions = questions.filter(item => inAspect(item, aspect, questions));

  const hasActiveDrafts = questions.some(item => Object.hasOwn(drafts, item.id));
  const recipeKey = JSON.stringify(project.recipes);
  const recipes = useMemo(() => JSON.parse(recipeKey), [recipeKey]);
  const levelEdit = /^(exit|quest|hazard|gem-order)-(\d+)$/.exec(lastEdit);
  let previewLevel = 1;
  if (levelEdit && Object.hasOwn(recipes, lastEdit)) {
    previewLevel = Number(levelEdit[2]);
    if (levelEdit[1] === 'exit' && recipes[lastEdit] > 0) previewLevel++;
  }
  const question = questions.find(({ id }) => id === focused);

  const zoomedQuestion = questions.find(item => item.id === zoom);
  const zoomedSection = sections.find(item => item.id === zoom);
  const currentSection = zoomedSection ?? gameplay;
  const ancestors = ancestorsOf(zoomedQuestion, questions);
  const breadcrumbs = zoomedQuestion ? [gameplay, ...ancestors] : [];

  useLayoutEffect(() => {
    if (zoom && !zoomedSection && !zoomedQuestion) {
      setZoom(gameplay.id);
      pendingFocus.current = 'outline-title';
    }
  }, [zoom, zoomedSection, zoomedQuestion]);

  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    document.getElementById(pendingFocus.current)?.focus();
    pendingFocus.current = null;
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ version: 3, choices: answers, additions, release, experiments, ...(generated && { name, history, drafts }) }));
    } catch {
      // The current project can still be played when browser storage is unavailable.
    }
  }, [answers, additions, release, experiments, history, drafts]);

  function addChoice(item, option) {
    pendingFocus.current = `${item.id}-option-${item.options.length}`;
    setAdditions(previous => ({ ...previous, [item.id]: [...(previous[item.id] ?? []), option] }));
    updateDraft(item.id, item.options.length);
    setEditing(false);
  }

  function inspect(next) {
    setFocused(next.id);
    setFolded(previous => ({ ...previous, [next.id]: false }));
    setTool(null);
    setEditing(false);
    setStatus('');
  }

  function dismissTool() {
    activeTool.current?.focus();
    setTool(null);
    setEditing(false);
    setStatus('');
  }

  function toggleTool(item, label, fromKeyboard) {
    if (item.id === focused && tool === label) {
      dismissTool();
      return;
    }
    if (fromKeyboard) pendingFocus.current = `${item.id}-details`;
    setFolded(previous => ({ ...previous, [item.id]: false }));
    setFocused(item.id);
    setTool(label);
    setEditing(false);
    setStatus('');
  }

  function updateDraft(id, index) {
    setDrafts(previous => {
      const next = { ...previous };
      const item = questions.find(question => question.id === id);
      if (index === (answers[id] ?? item.defaultIndex)) delete next[id];
      else next[id] = index;
      return next;
    });
    setLastEdit(id);
    setStatus('');
  }

  function approve(items) {
    const concerns = items.flatMap(item => {
      const risk = riskFor(item);
      return risk ? [item.title + ' → ' + item.options[previewChoices[item.id]].name + '\n' + risk] : [];
    });
    return !concerns.length || window.confirm('Approve these consequential changes?\n\n' + concerns.join('\n\n'));
  }

  function draftedAncestors(item) {
    return ancestorsOf(item, questions).filter(parent => Object.hasOwn(drafts, parent.id));
  }

  function setChoice(item, selected) {
    const parents = draftedAncestors(item);
    if (!approve([...parents, item])) return;
    const confirmed = Object.fromEntries(parents.map(parent => [parent.id, drafts[parent.id]]));
    confirmed[item.id] = selected;
    setChoices(previous => ({ ...previous, ...confirmed }));
    setDrafts(previous => {
      const next = { ...previous };
      for (const id of Object.keys(confirmed)) delete next[id];
      return next;
    });
    const names = parents.map(parent => parent.options[confirmed[parent.id]].name);
    setStatus(`Chosen: ${listFormat.format([...names, item.options[selected].name])}.`);
  }

  function useChosenDecisions() {
    const remainsVisible = item => chosenQuestions.some(chosen => chosen.id === item?.id && inAspect(chosen, aspect, chosenQuestions));
    if (zoomedQuestion && !remainsVisible(zoomedQuestion)) {
      setZoom(ancestors.findLast(remainsVisible)?.id ?? gameplay.id);
    }
    if (!remainsVisible(question)) {
      setFocused(null);
      setTool(null);
      setEditing(false);
    }
    setLastEdit('');
    setDrafts({});
    setStatus('');
  }

  function returnToOutline() {
    const previous = lastOutlineControl.current;
    const visible = previous?.isConnected && previous.getClientRects().length;
    const row = visible && previous.closest('.decision')?.querySelector('.question');
    const target = row || (visible && previous.matches('.outline-row')
      ? previous
      : outlineRows()[0]);
    (target ?? document.getElementById('decisions')).focus();
  }

  function revealQuestion(next, active = questions) {
    pendingFocus.current = `${next.id}-question`;
    if (!inAspect(next, aspect, active)) setAspect('all');
    if (zoomedQuestion && zoom !== next.id && !ancestorsOf(next, active).some(parent => parent.id === zoom)) setZoom(gameplay.id);
    setFolded(previous => {
      const unfolded = { ...previous, [gameplay.id]: false };
      for (const parent of ancestorsOf(next, active)) unfolded[parent.id] = false;
      return unfolded;
    });
    inspect(next);
  }

  function nextQuestion() {
    const currentIndex = questions.indexOf(question);
    const ordered = [...questions.slice(currentIndex + 1), ...questions.slice(0, currentIndex + 1)];
    const next = ordered.find(item => matchesAspect(item, aspect) && previewChoices[item.id] === undefined);
    if (next) revealQuestion(next);
    else {
      setFocused(null);
      setTool(null);
      setStatus('No open questions in this view.');
    }
  }

  function compile() {
    const { missing } = project;
    if (missing.length) {
      revealQuestion(missing[0], project.questions);
      setStatus(`Choose ${listFormat.format(missing.map(item => item.title))} to compile this game.`);
      return;
    }
    if (!approve(questions.filter(item => Object.hasOwn(drafts, item.id)))) return;
    const accepted = { ...answers };
    for (const item of project.questions) {
      if (Object.hasOwn(drafts, item.id)) accepted[item.id] = drafts[item.id];
    }
    setChoices(accepted);
    setDrafts({});
    setStatus('');
    const build = { ...snapshotBuild(project), name };
    setRelease(build);
    setPlaying(build);
  }

  function selectAspect(next) {
    setAspect(next);
    setStatus('');
    if (question && !inAspect(question, next, questions)) {
      setTool(null);
      setEditing(false);
    }
    if (zoomedQuestion && !inAspect(zoomedQuestion, next, questions)) {
      const parent = ancestors.findLast(item => inAspect(item, next, questions));
      setZoom(parent?.id ?? gameplay.id);
    }
  }

  function changeZoom(next, returnId) {
    setZoom(next);
    setTool(null);
    setEditing(false);
    setStatus('');
    pendingFocus.current = returnId ?? 'outline-title';
    if (next && questions.some(item => item.id === next)) {
      setFolded(previous => ({ ...previous, [next]: false }));
    }
  }

  function handleZoomKey(event, id) {
    if ((event.altKey || event.metaKey) && !event.ctrlKey && !event.shiftKey && event.code === 'Period') {
      event.preventDefault();
      changeZoom(id);
      return true;
    }
    return false;
  }

  function setBranchFolded(ids, collapse, fallbackFocus = null) {
    setFolded(previous => {
      const next = { ...previous };
      for (const id of ids) next[id] = collapse;
      return next;
    });
    if (collapse && ids.includes(focused)) {
      setFocused(fallbackFocus);
      setTool(null);
      setEditing(false);
    }
  }

  function questionBranch(items, root) {
    return items.filter(item => !root || item.id === root ||
      ancestorsOf(item, questions).some(parent => parent.id === root)).map(item => item.id);
  }

  function collapseQuestion(id) {
    setBranchFolded(questionBranch(questions, id), true, id);
  }

  function toggleDescendants(ids, parent) {
    const allExpanded = ids.every(id => !(folded[id] ?? !visibleQuestions.some(item => item.parent === id)));
    setBranchFolded(ids, allExpanded, parent);
  }

  function handleQuestionKey(event, item, open) {
    if (handleZoomKey(event, item.id)) return;
    if (event.altKey || event.shiftKey) return;
    const command = event.ctrlKey || event.metaKey;
    const toggle = event.ctrlKey && !event.metaKey && event.key === ' ';
    const expand = command ? event.key === 'ArrowDown' : event.key === 'ArrowRight';
    const collapse = command ? event.key === 'ArrowUp' : event.key === 'ArrowLeft';
    if (toggle || expand || collapse) {
      event.preventDefault();
      if (collapse || (toggle && open)) {
        if (open) collapseQuestion(item.id);
      } else if (!open) {
        inspect(item);
      } else if (!command) {
        const selected = previewChoices[item.id] ?? 0;
        document.getElementById(`${item.id}-option-${selected}`)?.focus();
      }
      return;
    }
    moveOutlineFocus(event, outlineRows());
  }

  function renderQuestion(item) {
    const active = item.id === focused ? tool : null;
    const followUps = visibleQuestions.filter(question => question.parent === item.id);
    const open = !(folded[item.id] ?? (followUps.length === 0));
    const descendants = () => questionBranch(visibleQuestions, item.id).filter(id => id !== item.id);
    const toggleGuide = () => toggleDescendants(descendants(), item.id);
    const isDraft = Object.hasOwn(drafts, item.id);
    const answer = item.options[previewChoices[item.id]];
    const chosen = answer && !isDraft;
    const selected = previewChoices[item.id];
    const option = item.options[selected ?? 0];
    const Arrow = open ? ChevronDown : ChevronRight;
    const cardId = `${item.id}-details`;
    const questionId = `${item.id}-question`;
    const optionsId = `${item.id}-options`;
    function record(results) {
      const context = questions.filter(question => question.id !== item.id)
        .map(question => question.options[previewChoices[question.id]]?.name).filter(Boolean).join(' · ');
      const entry = { title: item.title, context, results };
      setExperiments(previous => [entry, ...previous.filter(old =>
        old.title !== entry.title || old.context !== context)].slice(0, 20));
    }
    const risk = isDraft ? riskFor(item) : '';
    const parentTrials = active === 'Trade-offs'
      ? draftedAncestors(item).map(parent => parent.options[drafts[parent.id]].name)
      : [];
    return <li key={item.id} className="decision" onKeyDown={event => {
      if (event.defaultPrevented || event.target.closest('.decision') !== event.currentTarget) return;
      if (event.key === 'Escape' && active && editing) {
        event.preventDefault();
        setEditing(false);
        pendingFocus.current = `${item.id}-add-option`;
      } else if (event.key === 'Escape' && active) {
        event.preventDefault();
        dismissTool();
      } else if (open && (event.key === 'Escape' || event.key === 'ArrowLeft') &&
          !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
          event.target.closest('.nested')) {
        event.preventDefault();
        document.getElementById(questionId)?.focus();
        if (event.key === 'Escape') collapseQuestion(item.id);
      }
    }}>
      <div className="node-header">
        <div className="decision-row">
          {zoom !== item.id && <button className={chosen ? 'zoom-bullet chosen-bullet' : 'zoom-bullet'}
            aria-label={`Zoom into ${item.title}`} onClick={() => changeZoom(item.id)}>{chosen && <Check />}</button>}
          <button id={questionId} className="question outline-row" aria-expanded={open}
            aria-controls={open ? `${active === 'Trade-offs' ? cardId : optionsId}${followUps.length ? ` ${item.id}-children` : ''}` : undefined}
            aria-describedby="outline-keys" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home End Control+Space"
            onKeyDown={event => handleQuestionKey(event, item, open)}
            onClick={() => open ? collapseQuestion(item.id) : inspect(item)}>
            <Arrow className="caret" />
            <span><strong>{item.title}</strong>{answer && <span className="answer"> · {answer.name}{isDraft ? ' (trial)' : item.defaultIndex === selected && answers[item.id] === undefined ? ' (default)' : ''}</span>}</span>
          </button>
          <div className="decision-tools" role="group" aria-label={`${item.title} tools`}>
            {tools.map(({ label, icon: Icon }) => <button key={label}
              ref={active === label ? activeTool : null}
              className="icon-button" aria-label={label} title={label}
              aria-expanded={active === label} aria-controls={active === label ? cardId : undefined}
              onClick={event => toggleTool(item, label, event.detail === 0)}><Icon /></button>)}
          </div>
        </div>
        {open && followUps.length > 0 && <BranchActions title={item.title} onFold={collapse =>
          setBranchFolded(descendants(), collapse, item.id)} />}
      </div>

      {open && active !== 'Trade-offs' && <div className="nested" id={optionsId}>
        {followUps.length > 0 && <BranchGuide title={item.title} onToggle={toggleGuide} />}
        <div className="question-meta"><span>{item.stage}</span>{item.critical && !chosen && <span>Critical</span>}</div>
        {risk && !active && <p className="status">Review before choosing · {risk}</p>}
        {status && !active && item.id === focused && <p className="status" role="status">{status}</p>}
        <OptionList question={item} selected={selected} onSelect={index => updateDraft(item.id, index)} />
        <button className="next" aria-label={`Add an option for ${item.title}`} onClick={() => { toggleTool(item, 'Trade-offs', false); setEditing(true); }}><Plus /> Add an option</button>
      </div>}
      {active && <section className="decision-card panel" id={cardId} aria-labelledby={`${cardId}-title`} tabIndex={-1}>
        <div className="panel-heading">
          <h2 id={`${cardId}-title`}>{active}</h2>
          <button className="icon-button" aria-label="Close details" onClick={dismissTool}><X /></button>
        </div>
        {risk && <p className="status">Review before choosing · {risk}</p>}
        {active === 'Trade-offs' && <>
          <p className="prompt">{item.prompt}</p>
          <OptionList details question={item} selected={selected} onSelect={index => updateDraft(item.id, index)} />
          {editing
            ? <AddOptionForm item={item} onAdd={option => addChoice(item, option)} onClose={() => {
              pendingFocus.current = `${item.id}-add-option`;
              setEditing(false);
            }} />
            : <button id={`${item.id}-add-option`} className="next add-option" onClick={() => setEditing(true)}><Plus /> Add an option</button>}
          {selected !== undefined && <dl className="trade-offs">
            <div><dt><span className="gain"><Plus /></span>Gains</dt><dd>{option.gains}</dd></div>
            <div><dt><span className="cost"><Minus /></span>Costs</dt><dd>{option.costs}</dd></div>
            <div><dt><span><Undo2 /></span>Hard to undo</dt><dd>{option.undo}</dd></div>
          </dl>}
          {parentTrials.length > 0 && <p className="prompt">Also chooses {listFormat.format(parentTrials)}.</p>}
          <div className="actions">
            <button className="primary" disabled={selected === undefined} onClick={() => setChoice(item, selected)}><Check /> Choose option</button>
            <button className="secondary" disabled={selected === undefined} onClick={() => toggleTool(item, 'Experiment', true)}><FlaskConical /> Compare in experiment</button>
          </div>
        </>}
        {(active === 'Experiment' || active === 'Ask AI') &&
          <Evidence key={JSON.stringify([active, trialAnswers, additions])} item={item}
            answers={trialAnswers} additions={additions} risk={risk} selected={selected} onRecord={record} ask={active === 'Ask AI'} />}
        {status && <p className="status" role="status">{status}</p>}
      </section>}
      {followUps.length > 0 && <ul hidden={!open} id={`${item.id}-children`} className="decision-branch follow-ups" aria-label={`${item.title} follow-ups`} role="list">
        <BranchGuide title={item.title} onToggle={toggleGuide} listItem />
        {followUps.map(renderQuestion)}
      </ul>}
    </li>;
  }

  function applyChat(patch, title, turn) {
    setHistory(previous => [...previous, turn]);
    if (!Object.keys(patch).length) return;
    const after = { ...drafts, ...patch };
    setUndo({ before: drafts, after });
    setDrafts(after);
    setLastEdit('');
    setZoom(null);
    setAspect('all');
    setFolded({});
    setTool(null);
    setEditing(false);
  }

  return <>
    <header className="topbar">
      <div className="breadcrumbs"><a className="brand" href="#new-game"><Workflow /> Projects</a><span className="slash">/</span><span>{name}</span></div>
      <div className="toolbar"><Settings />
        <button className="quiet" aria-label="Notebook" onClick={() => setNotebook(true)}><BookOpen /><span>Notebook</span></button>
        <button className="primary compile" title="Build and play the current decisions" onClick={compile}><Hammer /> Compile</button>
      </div>
    </header>
    <main className="workspace">
      <section id="decisions" aria-label="Decision outline" className="outline" tabIndex={-1}
        onKeyDown={event => {
          if (!zoom || event.defaultPrevented || event.ctrlKey || event.shiftKey) return;
          if ((event.altKey || event.metaKey) && event.code === 'Comma') {
            event.preventDefault();
            changeZoom(breadcrumbs.at(-1)?.id ?? null, `${zoom}-${zoomedQuestion ? 'question' : 'section'}`);
          }
        }}
        onFocusCapture={event => {
          if (!event.target.closest('.preview-link, .aspect-switch')) lastOutlineControl.current = event.target;
        }}>
        {zoom && <nav className="outline-path" aria-label="Outline breadcrumbs">
          <button className="quiet" onClick={() => changeZoom(null, `${currentSection.id}-section`)}>{name}</button>
          {breadcrumbs.map((item, index) => <span key={item.id} className="outline-crumb">
            <ChevronRight /><button className="quiet" onClick={() => {
              const child = breadcrumbs[index + 1] ?? zoomedQuestion;
              changeZoom(item.id, `${child.id}-question`);
            }}>{item.title}</button>
          </span>)}
        </nav>}
        <div className={zoom ? 'project zoomed-project' : 'project'}>
          {!zoom && !generated && <img src={cover} alt="" width="136" height="132" />}
          <div><h1 id="outline-title" tabIndex={-1}>{zoomedQuestion?.title ?? zoomedSection?.title ?? name}</h1>
            {!zoom && !generated && <p>Build a small game, one decision at a time.</p>}
            {zoomedQuestion && <p>{zoomedQuestion.prompt}</p>}
          </div>
        </div>
        <>
          <GameChat initial={false} current={previewChoices} history={history} additions={additions}
            onStream={setStream} onDone={applyChat} />
          {undo && drafts === undo.after && !stream &&
            <button className="quiet" onClick={() => { setDrafts(undo.before); setUndo(null); setHistory(items => [...items, { message: 'Undo', reply: 'Restored the previous settings.', changes: [] }]); }}><Undo2 /> Undo chat changes</button>}
        </>
        <div inert={!!stream}>
        <fieldset className="aspect-switch">
          <legend className="visually-hidden">Aspect</legend>
          {aspects.map(({ id, title }) => <label key={id}>
            <input className="visually-hidden" type="radio" name="aspect" value={id} checked={aspect === id} onChange={() => selectAspect(id)} />
            <span>{title}</span>
          </label>)}
        </fieldset>
        <button className="quiet preview-link" onClick={() => preview.current?.focus()}>Game preview <ChevronDown /></button>
        <p id="outline-keys" className="visually-hidden">Use Up and Down to move through the outline, Right to expand and Left to collapse. Use Command or Alt plus period to zoom in.</p>
        <ul className="decision-list" role="list">
          {sections.filter(section => !zoom || section.id === currentSection.id).map(section => {
            const branchOpen = Boolean(zoom) || !folded[section.id];
            const SectionCaret = branchOpen ? ChevronDown : ChevronRight;
            const updateBranch = open => {
              const ids = open ? [section.id] : [section.id, ...questions.map(item => item.id)];
              setBranchFolded(ids, !open);
            };
            return <li key={section.id} className="outline-section">
              {!zoom && <div className="node-header">
                <div className="section-row">
                  <button className="zoom-bullet" aria-label={`Zoom into ${section.title}`} onClick={() => changeZoom(section.id)} />
                  <button className="section-title outline-row" id={`${section.id}-section`} aria-expanded={branchOpen}
                    aria-describedby="outline-keys" onClick={() => updateBranch(!branchOpen)} onKeyDown={event => {
                      if (handleZoomKey(event, section.id)) return;
                      if (!event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey &&
                          (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
                        event.preventDefault();
                        updateBranch(event.key === 'ArrowRight');
                        return;
                      }
                      moveOutlineFocus(event, outlineRows());
                    }}><SectionCaret /> {section.title}</button>
                </div>
                {branchOpen && <BranchActions title={section.title} onFold={collapse =>
                  setBranchFolded(questionBranch(visibleQuestions), collapse)} />}
              </div>}
              {branchOpen && <ul className={zoom ? 'decision-branch zoomed-branch' : 'decision-branch'} role="list">
                {!zoom && <BranchGuide title={section.title} onToggle={() => toggleDescendants(questionBranch(visibleQuestions))} listItem />}
                {visibleQuestions.filter(item => zoomedQuestion ? item.id === zoomedQuestion.id :
                  !item.parent && section === gameplay).map(renderQuestion)}
              </ul>}
            </li>;
          })}
        </ul>
        <button className="next" onClick={nextQuestion}><Plus /> Next question</button>
        {!tool && (!question || (folded[focused] ?? !visibleQuestions.some(item => item.parent === focused))) && status && <p className="status" role="status">{status}</p>}
        </div>
      </section>

      <section id="preview" className="preview panel" aria-labelledby="preview-title" ref={preview} tabIndex={-1}
        onKeyDown={event => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          returnToOutline();
        }}>
        <div className="panel-heading"><h2 id="preview-title">Live preview</h2>
          {release && <button className="quiet" onClick={() => setPlaying(release)}>Play last build</button>}
        </div>
        {generated && <BrowserOutput recipes={recipes} name={name} />}
        {hasActiveDrafts && <div className="preview-trial">
          <span role="status">Previewing drafts</span>
          {(!generated || choices['game-type'] !== undefined) && <button className="quiet" disabled={!!stream} onClick={() => {
            useChosenDecisions();
            preview.current?.focus({ preventScroll: true });
          }}>Use chosen decisions</button>}
        </div>}
        {previewChoices['game-type'] === undefined
          ? <div className="empty-game">Choose a game type to start building.</div>
          : <Suspense fallback={<p role="status">Loading game…</p>}>
            <Game key={`${previewLevel}:${recipeKey}`} decisions={recipes} initialLevel={previewLevel} />
          </Suspense>}
        <details className="examples"><summary>Playable examples</summary>
          {exampleGames.map(game => <button key={game.name} className="secondary" onClick={() => setPlaying(game)}>{game.name}</button>)}
        </details>
      </section>
    </main>
    {playing && <CompiledGame release={playing} onClose={() => setPlaying(null)} />}
    {notebook && <Notebook name={name} experiments={experiments} questions={chosenQuestions} choices={choices} answers={answers} onClose={() => setNotebook(false)} />}
  </>;
}

const root = createRoot(document.getElementById('root'));
function renderProject() {
  const demo = location.hash === '#little-worlds';
  const savedGame = readProject(gameKey);
  const previous = savedGame.name;
  document.title = demo ? 'Purple — Little Worlds' : 'Purple — Browser games';
  if (demo) root.render(<App key={demoKey} storageKey={demoKey} />);
  else if (location.hash === '#plans') root.render(<Planner />);
  else if (previous && location.hash === '#game') root.render(<App key={gameKey} storageKey={gameKey} />);
  else if (location.hash === '#classic') root.render(<GameHome previous={previous} />);
  else root.render(<Studio previous={previous} previousBrief={savedGame.history?.[0]?.message} />);
}
window.addEventListener('hashchange', renderProject);
renderProject();
