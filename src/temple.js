import * as THREE from 'three';
import { gravity, lift, speed, sealLocations, supported, templeRoute } from './temple-route';

const gold = 0xffbc47;
const dark = 0x25213e;

function explorer() {
  const body = new THREE.Group();
  const cube = new THREE.BoxGeometry();
  function part(parent, color, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(cube, new THREE.MeshLambertMaterial({ color }));
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
  }
  const limbs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * .31, 1.22, 0);
    part(arm, 0x5652a4, 0, -.16, 0, .17, .34, .28);
    part(arm, 0xba603e, 0, -.41, 0, .16, .18, .2);
    part(arm, 0xffba75, 0, -.55, 0, .16, .14, .19);
    const leg = new THREE.Group();
    leg.position.set(side * .125, .7, 0);
    part(leg, 0x34304d, 0, -.23, 0, .21, .45, .25);
    part(leg, 0x502634, 0, -.55, -.04, .22, .3, .34);
    part(leg, 0xba6536, 0, -.44, 0, .23, .06, .3);
    body.add(arm, leg);
    limbs.push({ arm, leg, side });
  }
  part(body, 0x534398, 0, .98, 0, .5, .58, .32);
  part(body, 0x713327, 0, .76, 0, .54, .09, .36);
  part(body, 0x954525, 0, 1, .23, .41, .43, .19);
  part(body, 0xde8042, 0, 1.11, .28, .44, .16, .16);
  part(body, gold, 0, 1.04, .37, .09, .12, .04);
  part(body, 0xffb376, 0, 1.51, 0, .45, .44, .44);
  part(body, 0x38202d, 0, 1.55, .15, .5, .41, .24);
  for (const x of [-.12, .12]) part(body, dark, x, 1.53, -.225, .055, .08, .03);
  part(body, 0xb32642, 0, 1.81, .01, .53, .24, .54);
  part(body, 0xe4473e, 0, 1.71, -.12, .62, .11, .82);
  part(body, 0xffad32, 0, 1.34, 0, .58, .14, .48);
  const scarf = new THREE.Group();
  scarf.position.set(-.18, 1.34, .2);
  part(scarf, 0xff8b1a, -.08, -.38, 0, .17, .78, .055);
  part(scarf, gold, -.08, -.69, 0, .18, .065, .06);
  body.add(scarf);
  return { body, pose(time, running, airborne) {
    const stride = running ? Math.sin(time * 13) : 0;
    scarf.rotation.x = -.52 - (running ? .7 : 0) + Math.sin(time * 9) * .14;
    for (const { arm, leg, side } of limbs) {
      leg.rotation.x = side * (airborne ? .66 : stride * .72);
      arm.rotation.x = airborne ? 1.8 : -side * stride * .85;
      arm.rotation.z = side * (airborne ? .96 : .1);
    }
  } };
}

export function playTemple(container, renderer, input, decisions, setMessage) {
  const lava = decisions['temple-chasm'] === 1;
  const route = templeRoute(decisions);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 1, .08, 90);
  const sky = lava ? 0xff9161 : 0xffe4ac;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 12, 44);
  const sun = new THREE.DirectionalLight(0xffe2a6, 2.35);
  sun.position.set(-6, 10, 4);
  scene.add(sun, new THREE.HemisphereLight(0xfff1dd, lava ? 0xff4c26 : 0x6bb9ca, 1.55));

  // Batch the masonry and foliage so the phone preview needs few draw calls.
  const blocks = [];
  function block(color, x, y, z, w, h, d, tilt = 0) {
    const matrix = new THREE.Matrix4().makeRotationZ(tilt);
    matrix.scale(new THREE.Vector3(w, h, d));
    matrix.setPosition(x, y, z);
    blocks.push({ matrix, color });
  }
  const stone = lava ? 0x50374d : 0x476773;
  const trim = lava ? 0xc27751 : 0xdaa86a;
  const pool = lava ? 0xff5015 : 0x0da7ab;
  const glow = new THREE.PointLight(lava ? 0xff6c1c : 0x66ffff, 22, 9);
  scene.add(glow);
  const tile = lava ? [0x835352, 0x995d52, 0x704355] : [0xb99871, 0xb08967, 0xbfa17d];
  let seed = 34;
  const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  block(pool, 0, -2.75, -10, 60, .5, 60);
  for (let i = 0; i < 380; i++) {
    block(lava ? 0xffc139 : 0x7ff5d6, rand() * 22 - 11, -2.49, 5 - rand() * 28, .25 + rand(), .018, .06 + .12 * rand());
  }
  for (const [x, z, w, d] of route) {
    block(stone, x, -1.58, z, w - .22, 2.78, d - .22);
    block(trim, x, -.43, z, w, .12, d);
    const cols = Math.ceil(w), rows = Math.ceil(d);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      block(tile[Math.floor(rand() * 3)], x - w / 2 + (i + .5) * w / cols, -.1,
        z - d / 2 + (j + .5) * d / rows, w / cols - .014, .2, d / rows - .014);
    }
    for (const side of [-1, 1]) block(gold, x + side * (w / 2 - .14), .009, z, .08, .02, d);
  }

  function pillar(x, z, h) {
    block(stone, x, h / 2 - 1.5, z, 1.18, h + 3, 1.18);
    for (const y of [-.1, .25, h - .57, h]) block(trim, x, y, z, 1.55, .22, 1.55);
    block(dark, x, h - .28, z, 1.35, .33, 1.35);
    for (let y = 1; y < h - 1; y += 1.4) {
      block(dark, x, y, z + .59, .63, .63, .06, Math.PI / 4);
      block(gold, x, y, z + .64, .35, .35, .06, Math.PI / 4);
    }
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < 28; i++) {
      const h = 3 + rand() * 14;
      block(stone, side * (10 + rand() * 6), h / 2 - 3, 5 - i * 1.5, 4, h, 4);
    }
    for (let i = 0; i < 5; i++) {
      const z = 1 - i * 5;
      const x = side * (i === 2 ? 6.7 : 5);
      const h = [4, 6, 3, 7, 8][i];
      pillar(x, z, h);
      if (!lava) {
        for (let k = 0; k < 12; k++) {
          const length = .6 + rand() * 2;
          block(k % 2 ? 0x18665b : 0x59a755, x + rand() * 1.7 - .85, h + .3 - length / 2, z + .84, .18, length, .14);
        }
      }
      block(lava ? 0xff7b22 : 0x57dfdf, side * 8.8, 1, z, 1.7, 7, 1.7);
      for (let j = 0; j < 7; j++) {
        block(lava ? 0xffbe32 : 0x9ff9df, side * (8.1 + rand()), 1, z + .86, .05, 7, .05);
      }
    }
    pillar(side * 2.55, -17.7, 5.5);
    for (let j = 0; j < 5; j++) block(stone, side * 6, j * 1.35, -21 - j, 7, 1.34, 5);
  }
  for (let i = 0; i < 10; i++) block(stone, 0, i * 1.4, -29, 23 - i * 2, 1.4, 8);
  block(trim, 0, 5.6, -17.7, 7.6, .6, 2);
  block(dark, 0, 5.99, -17.7, 8, .23, 2.3);
  block(gold, 0, 6.16, -17.7, 8.4, .14, 2.6);
  block(dark, 0, 2.6, -18.5, 4, 5.4, .4);
  const masonry = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), blocks.length);
  blocks.forEach(({ matrix, color }, index) => {
    masonry.setMatrixAt(index, matrix);
    masonry.setColorAt(index, new THREE.Color(color));
  });
  scene.add(masonry);

  function ornament(geometry, color, x, y, z) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  const portal = ornament(new THREE.CircleGeometry(1.8, 32), 0x322343, 0, 2, -17.15);
  for (const radius of [1.83, 2.07]) ornament(new THREE.TorusGeometry(radius, .065, 6, 40), gold, 0, 2, -17);
  const seals = sealLocations.slice(0, decisions['temple-seals'] === 1 ? 2 : 1).map(([x, z]) => {
    const gem = ornament(new THREE.OctahedronGeometry(.48), 0xffcb25, x, 1.22, z);
    const halo = ornament(new THREE.TorusGeometry(.66, .039, 5, 20), 0xfff2aa, x, 1.22, z);
    return { gem, halo };
  });
  // A single cloud of rising embers or sunlit dust above the crossing.
  const dust = new THREE.BufferGeometry();
  const motes = new Float32Array(240 * 3);
  for (let i = 0; i < motes.length; i += 3) {
    motes[i] = (rand() - .5) * 15;
    motes[i + 1] = rand() * 8 - 2.5;
    motes[i + 2] = 2 - rand() * 21;
  }
  dust.setAttribute('position', new THREE.BufferAttribute(motes, 3));
  scene.add(new THREE.Points(dust, new THREE.PointsMaterial({
    color: lava ? 0xffc455 : 0xfff5bd, size: .065, transparent: true, opacity: .8,
  })));
  const player = explorer();
  const shadow = ornament(new THREE.CircleGeometry(.39, 16), 0x30233b, 0, .026, 0);
  shadow.rotation.x = -Math.PI / 2;
  scene.add(player.body);
  const keys = input.current;
  let jumpUntil = -1;
  let x = 0, y = 0, z = 0, vy = 0, grounded = true, won = false, frame, previous;
  function animate(time) {
    const dt = Math.min(.032, (time - (previous ?? time)) / 1000);
    previous = time;
    const dx = Number(keys.has('right')) - Number(keys.has('left'));
    const dz = Number(keys.has('down')) - Number(keys.has('up'));
    const moving = !won && Boolean(dx || dz);
    if (!won) {
      if (keys.delete('jump')) jumpUntil = time + 120;
      if (time <= jumpUntil && grounded) {
        vy = lift;
        jumpUntil = -1;
      }
      const stride = speed * dt / (Math.hypot(dx, dz) || 1);
      x += dx * stride;
      z = Math.max(-16.8, z + dz * stride);
      if (moving) player.body.rotation.y = Math.atan2(-dx, -dz);
      const nextY = y + vy * dt - gravity * dt * dt / 2;
      vy -= gravity * dt;
      grounded = y >= 0 && nextY <= 0 && supported(route, x, z);
      y = grounded ? 0 : nextY;
      if (grounded) vy = 0;
      if (y < -2.5) {
        x = y = z = vy = 0;
        grounded = true;
        player.body.rotation.y = 0;
        setMessage('Back at the entrance. Collected seals stay with you.');
      }
      for (const { gem, halo } of seals) {
        if (gem.visible && y >= 0 && Math.hypot(gem.position.x - x, gem.position.z - z) < .88) {
          gem.visible = halo.visible = false;
          const open = seals.every(seal => !seal.gem.visible);
          if (open) portal.material.color.setHex(0xfff2a3);
          setMessage(open ? 'The sun gate is open!' : 'One seal left.');
        }
      }
      if (grounded && z < -15.8 && Math.abs(x) < 1.6) {
        won = seals.every(seal => !seal.gem.visible);
        setMessage(won ? 'You entered the sun gate!' : 'Collect the missing seal to open the gate.');
      }
    }
    for (const { gem, halo } of seals) {
      gem.rotation.y = time * .003;
      halo.position.y = gem.position.y = 1.21 + .13 * Math.sin(time * .004);
    }
    player.pose(time / 1000, moving, !grounded);
    player.body.position.set(x, y, z);
    shadow.visible = supported(route, x, z);
    shadow.position.set(x, .026, z);
    glow.position.set(x - 2.2, 1, z - 2);
    for (let i = 1; i < motes.length; i += 3) {
      motes[i] += dt * (lava ? 1.4 : .45);
      if (motes[i] > 5.5) motes[i] -= 8;
    }
    dust.attributes.position.needsUpdate = true;
    camera.position.set(x * .88 + .94, 4.1 + Math.max(0, y) * .6, z + 5.05);
    camera.lookAt(x, .85 + Math.max(0, y) * .24, z - 3.4);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(animate);
  }
  function resize() {
    camera.aspect = container.clientWidth / (container.clientHeight || 1);
    camera.updateProjectionMatrix();
    renderer.setSize(800, Math.round(800 / (camera.aspect || 1)), false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  frame = requestAnimationFrame(animate);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    masonry.dispose();
    scene.traverse(object => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
  };
}
