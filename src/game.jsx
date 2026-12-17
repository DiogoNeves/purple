import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import * as THREE from 'three';
import { platformerArt } from './platformer-art';
import { playTemple } from './temple';
import { playAdventure } from './adventure';

import { routes, stepJump, runSpeed, jumpSpeed, dashLength } from './physics';

const platformerKeys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ' ': 'jump', Shift: 'dash' };
const adventureKeys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Shift: 'sprint' };
const heldActions = new Set(['left', 'right', 'up', 'down', 'sprint']);

export default function Game({ decisions, initialLevel }) {
  const surface = useRef(null);
  const input = useRef(new Set());
  const [message, setMessage] = useState('');
  const [restart, setRestart] = useState(0);
  const [keyboardActive, setKeyboardActive] = useState(false);
  const [level, setLevel] = useState(initialLevel);
  const adventure = decisions['game-type'] === 1;
  const temple = decisions['game-type'] === 2;
  const canSprint = decisions['adventure-movement'] === 1;
  const canDash = decisions.mechanic === 1;
  const canDoubleJump = decisions.mechanic === 3;
  const useCheckpoint = decisions['fall-recovery'] === 1;
  const exploration = decisions.mechanic === 2;
  const starsMode = decisions.progression === 1;
  const layout = routes[decisions.level ?? 0];

  useEffect(() => {
    const container = surface.current;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', 'Little Worlds game');
    canvas.classList.add('pixel-game');
    if (adventure || temple) {
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
      } catch {
        const frame = requestAnimationFrame(() => setMessage('WebGL 2 is required for this preview.'));
        return () => cancelAnimationFrame(frame);
      }
      container.append(canvas);
      const stop = temple ? playTemple(container, renderer, input, decisions, setMessage) : playAdventure(container, renderer, input, decisions, setMessage, level, () => {
        input.current.clear();
        setMessage('');
        setLevel(previous => previous + 1);
      });
      return () => {
        stop();
        renderer.domElement.remove();
        renderer.dispose();
        renderer.forceContextLoss();
        input.current.clear();
      };
    }

    container.append(canvas);
    const art = platformerArt(canvas, layout, decisions['platformer-camera'] === 1);
    const [goalX, goalY] = layout.at(-1);
    const stars = starsMode || exploration ? layout.slice(-3).map(([x, y]) => ({ x: x - 0.28, y: y + 0.48, visible: true })) : [];
    let facing = 1;
    let x = -4.35;
    let y = layout[0][1];
    let spawnX = x;
    let spawnY = y;
    let dy = 0;
    let grounded = true;
    let finished = false;
    let carryingFlame = false;
    let dashAvailable = true;
    let airJumpUnlocked = canDoubleJump;
    let airJumpAvailable = airJumpUnlocked;
    let previousTime = 0;
    let frame;

    function animate(time) {
      const dt = Math.min((time - previousTime) / 1000, 0.032);
      previousTime = time;
      const controls = input.current;
      const move = Number(controls.has('right')) - Number(controls.has('left'));
      if (!finished) {
        x += move * runSpeed * dt;
        if (controls.delete('jump') && (grounded || airJumpAvailable)) {
          dy = jumpSpeed;
          if (!grounded) airJumpAvailable = false;
          grounded = false;
        }
        if (controls.delete('dash') && canDash && dashAvailable && move) {
          x += move * dashLength;
          dashAvailable = false;
        }
        const next = stepJump(layout, x, y, dy, dt);
        y = next.y;
        dy = next.velocity;
        grounded = Boolean(next.platform);
        if (grounded) {
          dashAvailable = true;
          airJumpAvailable = airJumpUnlocked;
          if (useCheckpoint && next.platform !== layout[0]) {
            [spawnX, spawnY] = next.platform;
          }
        }
        if (y < -3.4 || Math.abs(x) > 6.5) {
          x = spawnX;
          y = spawnY;
          dy = 0;
          grounded = true;
          dashAvailable = true;
          airJumpAvailable = airJumpUnlocked;
        }
        for (const star of stars) {
          if (star.visible && Math.abs(x - star.x) < 0.34 && Math.abs(y + 0.26 - star.y) < 0.45) {
            star.visible = false;
            const count = stars.filter(object => !object.visible).length;
            if (exploration && !airJumpUnlocked) {
              airJumpUnlocked = true;
              airJumpAvailable = true;
              setMessage('Star found! Jump again in mid-air to reach higher ledges.');
            } else setMessage(`${count} / ${stars.length} stars`);
          }
        }
        const hasEnding = decisions.progression === 0 || (starsMode && decisions['star-power'] !== undefined);
        if (carryingFlame && Math.abs(x + 4.35) < 0.46 && grounded && Math.abs(y - layout[0][1]) < 0.1) {
          finished = true;
          setMessage('The flame is home. Trail complete!');
        }
        if (hasEnding && !carryingFlame && Math.abs(x - goalX - 0.38) < 0.38 && y >= goalY - 0.05 && y < goalY + 0.9 && (!starsMode || stars.every(star => !star.visible))) {
          if (decisions['star-power'] === 1) {
            carryingFlame = true;
            setMessage('Lantern lit. Carry the flame back to the campfire!');
          } else {
            finished = true;
            setMessage('You reached the beacon!');
          }
        }
      }
      if (move) facing = Math.sign(move);
      art.draw(x, y, move, facing, grounded, time, stars, decisions.progression === undefined ? null : goalX, goalY, carryingFlame);
      frame = requestAnimationFrame(animate);
    }

    function resize() {
      art.resize(container.clientWidth / container.clientHeight || 1.6);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    frame = requestAnimationFrame(animate);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas.remove();
      input.current.clear();
    };
  }, [level, adventure, temple, canDash, canDoubleJump, decisions, exploration, layout, restart, starsMode, useCheckpoint]);

  function keyboard(event, down) {
    const action = temple && event.key === ' ' ? 'jump' : (adventure || temple ? adventureKeys : platformerKeys)[event.key];
    if (!action || event.target !== surface.current) return;
    if (!down && heldActions.has(action)) input.current.delete(action);
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (down && !event.repeat) input.current.add(action);
  }

  function touchButton(label, action, Icon) {
    const release = () => {
      if (heldActions.has(action)) input.current.delete(action);
    };
    return <button key={action} className="secondary" aria-label={label} data-action={action} onPointerDown={event => {
      event.currentTarget.setPointerCapture(event.pointerId);
      input.current.add(action);
    }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onClick={event => {
        if (event.detail !== 0) return;
        input.current.add(action);
        setTimeout(release, 120);
      }}>{Icon ? <Icon aria-hidden="true" /> : label}</button>;
  }

  const quest = level === 1 ? decisions['adventure-goal'] : decisions[`quest-${level}`];
  const journey = decisions['exit-1'] > 0;
  return <div className={decisions.art === 1 ? 'game pocket' : 'game'}>
    {journey && <p className="level-title" role="status">Level {level} · {level === 1 ? 'Home island' : decisions[`exit-${level - 1}-name`]}</p>}
    <div className={`game-surface${keyboardActive ? ' keyboard-active' : ''}`} ref={surface} tabIndex={0}
      role="group" aria-label="Game preview. Focus to use keyboard controls. Press Escape to return to decisions."
      onClick={() => surface.current.focus()} onFocus={() => setKeyboardActive(true)}
      onKeyDown={event => keyboard(event, true)} onKeyUp={event => keyboard(event, false)} onBlur={() => {
        input.current.clear();
        setKeyboardActive(false);
      }} />
    <div className="game-keyboard">
      <button className="quiet" onClick={() => surface.current.focus()}>Play with keyboard</button>
      <span role="status">{keyboardActive ? 'Keyboard in game · Esc for decisions' : ''}</span>
    </div>
    {temple
      ? <p className="controls-hint">Arrow keys to run, Space to jump. Collect {decisions['temple-seals'] === 1 ? 'both seals, including the one on the right,' : 'the sun seal'} and enter the gate.</p>
      : adventure
      ? <p className="controls-hint">Arrow keys to walk{canSprint && ', hold Shift to sprint'}. {quest === undefined ? 'Explore the terrain.' : quest === 1 ? (decisions[`gem-order-${level}`] === 1 ? 'Follow the glowing gems in order to open the gate.' : 'Find three gems to open the gate.') : decisions['adventure-trail'] === 1 ? 'Find the gate.' : 'Follow the trail to the gate.'}</p>
      : <p className="controls-hint">Arrow keys to move, Space to jump{canDash && ', Shift to dash'}.{canDoubleJump && ' Jump again in mid-air.'}{exploration && ' Find a star to unlock an air jump.'}{starsMode && ' Collect the stars.'}{decisions.progression === undefined && ' Choose Progression to add a goal.'}</p>}
    <div className="game-controls">
      {adventure || temple ? <div className="direction-pad" role="group" aria-label="Walk">
        {touchButton('Up', 'up', ArrowUp)}
        {touchButton('Left', 'left', ArrowLeft)}
        {touchButton('Down', 'down', ArrowDown)}
        {touchButton('Right', 'right', ArrowRight)}
      </div> : <>{touchButton('Left', 'left')}{touchButton('Right', 'right')}</>}
      {adventure
        ? canSprint && touchButton('Sprint', 'sprint')
        : <>{touchButton('Jump', 'jump')}{canDash && touchButton('Dash', 'dash')}</>}
      <button className="secondary" onClick={() => {
        input.current.clear();
        setMessage('');
        setLevel(1);
        setRestart(value => value + 1);
      }}>Restart</button>
    </div>
    {message && <p role="status">{message}</p>}
  </div>;
}
