import { useEffect, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { experimentPage, summarize } from './experiment';

export function Study({ node, study, record, refresh, disabled }) {
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const frame = useRef(null);
  const { plan, comparisons, results } = study;
  useEffect(() => {
    if (!running) return;
    function end(rows) {
      setRunning(false);
      setFailed(!rows);
      if (rows) record({ ...study, results: rows });
    }
    const timeout = setTimeout(() => end(null), 4000);
    function receive(event) {
      if (event.source !== frame.current?.contentWindow) return;
      end(summarize(event.data, node.options.length, plan));
    }
    window.addEventListener('message', receive);
    frame.current.srcdoc = experimentPage(plan.code, node.options.length);
    return () => { clearTimeout(timeout); window.removeEventListener('message', receive); };
  }, [running]);
  return <section className="study" aria-label="Decision evidence">
    <h3>Trade-offs</h3>
    {node.options.map((option, index) => <div key={index}>
      <strong>{option.name}</strong>
      <p>{comparisons[index].benefit} {comparisons[index].cost}</p>
      <small>Reversal · {comparisons[index].reversal}</small>
    </div>)}
    <h3>{plan.title}</h3>
    <small>AI-proposed simulation · No player data</small>
    <p>{plan.hypothesis}</p>
    <p>{plan.method}</p>
    <strong>Pass · {plan.metric} {plan.direction === 'atLeast' ? '≥' : '≤'} {plan.threshold} {plan.unit}</strong>
    <p>100 paired trials per option in a simulation. {plan.limitation}</p>
    <details><summary>Inspect simulation</summary><pre>{plan.code}</pre></details>
    {running && <iframe title="Isolated simulation" hidden sandbox="allow-scripts" ref={frame} />}
    {results && <div role="status">
      {results.rows.map(({ mean, passed }, index) =>
        <p key={index}><strong>{node.options[index].name}</strong> · {passed}/100 passed · mean {Number(mean.toPrecision(4))} {plan.unit}</p>)}
      <p>{new Set(results.rows.map(row => row.passed)).size === 1
        ? 'The pass counts are tied. Try another test before deciding.'
        : 'Compare the pass counts against the costs above. This simulation cannot establish player preference.'}</p>
    </div>}
    {failed && <p role="alert">The simulation did not produce valid measurements. Try another plan.</p>}
    <div className="key-actions">
      <button className="secondary" disabled={disabled || running} onClick={() => setRunning(true)}>
        <FlaskConical /> {running ? 'Simulating…' : results ? 'Run again' : 'Run experiment'}
      </button>
      <button className="quiet" disabled={disabled || running} onClick={refresh}>{results?.identical ? 'Try a different metric' : 'Another plan'}</button>
    </div>
  </section>;
}
