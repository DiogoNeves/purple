import { estimate } from './usage.js';

function tokens({ input, cached, output }) {
  return `${input.toLocaleString()} input (${cached.toLocaleString()} cached) · ${output.toLocaleString()} output tokens`;
}

export function Usage({ rows, update }) {
  if (!rows.length) return null;
  const costs = rows.map(estimate);
  const priced = costs.every(cost => cost !== undefined);
  const calls = rows.reduce((sum, row) => sum + row.calls, 0);
  return <details className="studio-usage">
    <summary>Studio usage · {calls} reported {calls === 1 ? 'request' : 'requests'} · {priced
      ? '≈ $' + costs.reduce((a,b) => a+b, 0).toFixed(5) : 'Estimate cost'}</summary>
    <p>Last request · {rows[0].last.action} · {rows[0].model} · {tokens(rows[0].last)}</p>
    <p>All Studio projects in this tab, including retries. Calls without usage reports may still incur charges. Enter your USD rates per million tokens.</p>
    {rows.map((row, i) => <fieldset key={row.model}>
      <legend>{row.model}{costs[i] !== undefined && ' · ≈ $' + costs[i].toFixed(5)}</legend>
      <p>{row.builds} build requests · {row.calls - row.builds} other requests · {tokens(row)}</p>
      {['input','cached','output'].map(key => <label key={key}>{key === 'input' ? 'Uncached input' : key === 'cached' ? 'Cached input' : 'Output'}
        <input type="number" min="0" step="any" value={row.rates[key] ?? ''} onChange={event => {
          const value = event.target.value;
          update(old => old.map(item => item.model === row.model ?
            { ...item, rates: { ...item.rates, [key]: value } } : item));
        }}/>
      </label>)}
    </fieldset>)}
  </details>;
}
