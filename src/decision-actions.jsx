import { FlaskConical, GitBranch, ListTree, Network, Scale } from 'lucide-react';
import { switchImpact } from './studio-model';

export function Actions({ node, game, disabled, tool, toggle, delegate, test }) {
  const control = (name, Icon, action, active) => <button type="button" title={name}
    aria-label={name + ' · ' + node.question} aria-expanded={active} disabled={disabled}
    onClick={action}><Icon/></button>;
  return <div className="row-actions" role="group" aria-label="Decision tools">
    {node.answer && control('Go deeper',ListTree,()=>toggle('depth'),tool==='depth')}
    {control('Trade-offs',Scale,()=>toggle('compare'),tool==='compare')}
    {game && control('Play experiment',FlaskConical,test)}
    {control('Delegate branch',GitBranch,delegate)}
    {control('Connections',Network,()=>toggle('links'),tool==='links')}
  </div>;
}

export function Tradeoffs({ project, node }) {
  return <section className="impact" aria-label="Trade-offs">
    <strong>Trade-offs</strong>
    {node.options.map(option=>{
      const impact = switchImpact(project,node,option.name);
      const costs = [
        impact.paused.length && impact.paused.length+' paused',
        impact.restored.length && impact.restored.length+' restored',
        impact.review.length && impact.review.length+' to review',
        impact.drafts.length && impact.drafts.length+' linked drafts',
      ].filter(Boolean);
      return <p key={option.name}><b>{option.name}</b> · {option.tradeoff}
        <br/><small>{node.answer===option.name ? 'Current answer' : costs.join(' · ') ||
          (node.risk==='critical'?'Hard to reverse':'No linked choices affected')}</small></p>;
    })}
  </section>;
}

export function Consequences({ project, node, answer, apply, cancel }) {
  const impact=switchImpact(project,node,answer);
  return <div className="impact" role="group" aria-label="Before switching">
    <strong>Switch to {answer}?</strong>
    {!impact.paused.length && !impact.restored.length && !impact.review.length && !impact.drafts.length &&
      <p>No linked work will be paused or marked for review.</p>}
    {Object.entries({paused:'Paused until you switch back',restored:'Restored',review:'Review',drafts:'Check drafts',kept:'Still applies'}).map(([key,label])=>
      impact[key].length>0 && <p key={key}><b>{label}</b> · {impact[key].map(item=>item.title || item.question + (item.answer?' '+item.answer:'')).join(' · ')}</p>)}
    <div className="branch-tools"><button autoFocus className="secondary" onClick={apply}>Switch answer</button>
      <button className="quiet" onClick={cancel}>Cancel</button></div>
  </div>;
}

export function TrialControls({ trial, select, close, busy, build, useVersion }) {
  return <div className="trial">
    <strong>{trial.node.question}</strong>
    <div className="branch-tools">
      {trial.node.options.map((option,i)=><button className="secondary" key={i} aria-pressed={trial.index===i}
        disabled={busy} onClick={()=>select(i)}>{String.fromCharCode(65+i)} · {option.name}</button>)}
      {trial.versions[trial.index] && trial.versions[trial.index]!==trial.project &&
        <button className="secondary" disabled={busy} onClick={useVersion}>Use this version</button>}
      <button className="quiet" disabled={busy} onClick={close}>End experiment</button>
    </div>
    <small>{trial.node.options[trial.index].tradeoff} Your saved game stays unchanged.</small>
    {!trial.versions[trial.index] && !busy && <button className="primary" onClick={build}>Build this version · 1 AI request</button>}
  </div>;
}
