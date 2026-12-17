// Game source runs only in a worker inside an opaque sandbox. The host owns
// the frame clock and terminates a worker that stops returning frames.
function workerHost(create, engine) {
  let render;
  self.onmessage = ({ data }) => {
    if (data.canvas) {
      const canvas = data.canvas;
      const ctx = (data.hud || canvas).getContext('2d');
      const W = canvas.width, H = canvas.height;
      const keys = new Set(), pressed = new Set();
      const pointer = { x: 0, y: 0, dx: 0, dy: 0, wheel: 0, down: false, clicked: false };
      let renderer, scene, camera;
      if (engine) {
        if (!canvas.getContext('webgl2', { antialias: true, alpha: false })) {
          self.postMessage('no-webgl');
          return;
        }
        renderer = new engine.WebGLRenderer({ canvas, antialias: true });
        renderer.setSize(W, H, false);
        scene = new engine.Scene();
        camera = new engine.PerspectiveCamera(55, W / H, 0.1, 1000);
        camera.position.set(0, 5, 10);
        camera.lookAt(0, 0, 0);
      }
      const session = {
        resume: data.resume,
        save: value => self.postMessage({type:'save',value}),
        finish: (score,win=false) => self.postMessage({type:'finish',score,win}),
      };
      const tick = create(canvas, ctx, W, H, keys, pressed, pointer, session, engine, scene, camera, renderer);
      render = input => {
        keys.clear();
        pressed.clear();
        for (const key of input.keys) keys.add(key);
        for (const key of input.pressed) pressed.add(key);
        Object.assign(pointer, input.pointer);
        if (engine) ctx.clearRect(0, 0, W, H);
        ctx.save();
        tick(input.dt);
        ctx.restore();
        if (engine) renderer.render(scene, camera);
        self.postMessage('paint');
      };
    } else render(data);
  };
}

function stage(source, resume) {
  const canvas = document.querySelector('canvas');
  const keys = new Set(), pressed = new Set();
  const pointer = { x: 0, y: 0, dx: 0, dy: 0, wheel: 0, down: false, clicked: false };
  let worker, timer, last, failed = false;
  function notify(state) {
    if (parent !== window) parent.postMessage(state, '*');
  }
  function fail(reason = 'failed') {
    failed = true;
    worker?.terminate();
    clearTimeout(timer);
    document.querySelector('output').textContent = 'This version could not run.';
    notify(reason);
  }
  function draw(now) {
    if (failed) return;
    worker.postMessage({ dt: last ? Math.min((now - last) / 1000, .05) : .016,
      keys: [...keys], pressed: [...pressed], pointer });
    last = now;
    pressed.clear();
    pointer.clicked = false;
    pointer.dx = pointer.dy = pointer.wheel = 0;
    timer = setTimeout(fail, 5000);
  }
  try {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onerror = event => { event.preventDefault(); fail(); };
    worker.onmessage = event => {
      if (event.data === 'no-webgl') return fail('no-webgl');
      if (['save','finish'].includes(event.data?.type)) notify(event.data);
      if (event.data !== 'paint') return;
      clearTimeout(timer);
      if (!canvas.dataset.ready) {
        canvas.dataset.ready = 'true';
        notify('ready');
      }
      requestAnimationFrame(draw);
    };
    const surface = canvas.transferControlToOffscreen();
    const hud = document.querySelector('#hud')?.transferControlToOffscreen();
    worker.postMessage({ canvas: surface, hud, resume }, hud ? [surface, hud] : [surface]);
    draw(performance.now());
  } catch { fail(); }
  window.onkeydown = event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.code === 'Tab') return;
    event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  };
  window.onkeyup = event => keys.delete(event.code);
  window.onblur = () => { keys.clear(); pressed.clear(); pointer.down = false; };
  function move(event) {
    const bounds = canvas.getBoundingClientRect();
    if (pointer.down) {
      pointer.dx += event.movementX * 960 / bounds.width;
      pointer.dy += event.movementY * 600 / bounds.height;
    }
    pointer.x = (event.clientX - bounds.left) * 960 / bounds.width;
    pointer.y = (event.clientY - bounds.top) * 600 / bounds.height;
  }
  canvas.onwheel = event => {
    if (document.activeElement !== canvas) return;
    event.preventDefault();
    pointer.wheel += event.deltaY;
  };
  canvas.onpointermove = move;
  canvas.onpointerdown = event => {
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);
    pointer.down = pointer.clicked = true;
    move(event);
  };
  canvas.onpointerup = canvas.onpointercancel = () => { pointer.down = false; };
}

let threeSource;
export function loadThree() {
  threeSource ??= fetch('./three-runtime.js').then(async response => {
    if (!response.ok) throw new Error('Three.js unavailable');
    return response.text();
  }).catch(error => { threeSource = null; throw error; });
  return threeSource;
}

export function playerDocument(modules, engine = '') {
  const code = modules.map(item => item.code).join('\n;\n');
  const params = engine ? ',purpleRun,THREE,scene,camera,renderer' : ',purpleRun';
  const worker = `"use strict";
${engine}
;(${workerHost.toString()})(function(canvas,ctx,W,H,keys,pressed,pointer${params}){
${code}
;return frame;
},${engine ? 'THREE' : 'null'});`;
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<style>body{margin:0;background:#181626;display:grid;place-items:center;height:100dvh}canvas{grid-area:1/1;width:min(100vw,160dvh);aspect-ratio:8/5;outline:none;touch-action:none}#hud{pointer-events:none}output{position:absolute;color:white;font:16px system-ui;pointer-events:none}</style>
<canvas tabindex="0" width="960" height="600"></canvas>${engine ? '<canvas id="hud" width="960" height="600"></canvas>' : ''}<output></output>
<script>(${stage.toString()})(${JSON.stringify(worker).replaceAll('<','\\u003c')},/*resume*/{})</script>`;
  return html;
}
