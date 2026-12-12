// Numeric results only. Never run the generated model in the application window.
function simulate(model, count, trials) {
  const results = [];
  for (let option = 0; option < count; option++) {
    const values = [];
    for (let trial = 0; trial < trials; trial++) {
      let seed = trial + 1;
      const random = () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const value = model(option, trial, random);
      if (!Number.isFinite(value)) throw new Error();
      values.push(value);
    }
    results.push(values);
  }
  self.postMessage(results);
}

function shell(code) {
  const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  worker.onmessage = event => parent.postMessage(event.data, '*');
  worker.onerror = () => parent.postMessage(null, '*');
}

export function experimentPage(code, count) {
  const source = `"use strict";(${simulate.toString()})(function(option,trial,random){\n${code}\n},${count},100);`;
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; connect-src 'none'; base-uri 'none'"><script>(${shell.toString()})(${JSON.stringify(source).replaceAll('<','\\u003c')})</script>`;
}

export function summarize(data, count, plan) {
  if (!Array.isArray(data) || data.length !== count) return null;
  const rows = [];
  for (const values of data) {
    if (!Array.isArray(values) || values.length !== 100 || !values.every(Number.isFinite)) return null;
    const passed = values.filter(value => plan.direction === 'atLeast' ? value >= plan.threshold : value <= plan.threshold).length;
    const mean = values.reduce((sum, value) => sum + value / values.length, 0);
    if (!Number.isFinite(mean)) return null;
    rows.push({ mean, passed });
  }
  const identical = data.every(values => values.every((value, index) => value === data[0][index]));
  return { rows, identical };
}
