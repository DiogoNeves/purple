export function recordUsage(rows, { model = 'Unknown model', usage }, action) {
  const input = usage?.input_tokens;
  const output = usage?.output_tokens;
  const cached = usage?.input_tokens_details?.cached_tokens ?? 0;
  if (![input, output, cached].every(n => Number.isSafeInteger(n) && n >= 0) || cached > input) return rows;
  const previous = rows.find(row => row.model === model) ??
    { model, calls: 0, builds: 0, input: 0, cached: 0, output: 0, rates: {} };
  const build = ['start','compile','convert'].includes(action);
  return [{ ...previous, calls: previous.calls + 1, builds: previous.builds + Number(build),
    input: previous.input + input, cached: previous.cached + cached, output: previous.output + output,
    last: { input, cached, output, action } }, ...rows.filter(row => row.model !== model)];
}

export function estimate({ input, cached, output, rates }) {
  let total = 0;
  for (const [key, count] of Object.entries({ input: input - cached, cached, output })) {
    if (!count) continue;
    const rate = rates[key];
    if (!rate?.trim() || !Number.isFinite(Number(rate)) || Number(rate) < 0) return;
    total += count * Number(rate);
  }
  return total / 1e6;
}
