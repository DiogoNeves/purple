import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createServer } from 'vite';
import { chromium, devices } from 'playwright';

const output = process.env.CAPTURE_DIR ?? 'captures';
const baseURL = process.env.PREVIEW_URL ?? 'http://localhost:4173/';
await mkdir(output, { recursive: true });
const server = process.env.PREVIEW_URL ? null : await createServer({
  server: { host: '127.0.0.1', port: 4173, strictPort: true },
});

const focusIsOn = locator => locator.evaluate(element => element === document.activeElement);
const choiceRow = (page, question) => page.locator('.question').filter({ hasText: question });
const toolButton = (page, question, tool) => page.getByRole('group', { name: `${question} tools` }).getByRole('button', { name: tool, exact: true });
const compare = page => page.getByRole('group', { name: 'Compare options' });

async function choose(page, question, option) {
  await toolButton(page, question, 'Trade-offs').click();
  await compare(page).getByRole('button', { name: option }).click();
  await page.getByRole('button', { name: 'Choose option', exact: true }).click();
  await page.getByRole('button', { name: 'Close details' }).click();
}

async function open(page) {
  await page.goto(new URL('#little-worlds', baseURL).href);
  await page.getByRole('heading', { name: 'Little Worlds' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
}

try {
  await server?.listen();
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const context = await browser.newContext({
      viewport: { width: 1512, height: 960 },
      recordVideo: { dir: output, size: { width: 1280, height: 812 } },
    });
    const page = await context.newPage();
    const video = page.video();
    page.on('dialog', dialog => dialog.accept());
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await open(page);
    const preview = page.getByRole('region', { name: 'Live preview' });
    assert.equal(await preview.getByRole('button', { name: 'Back to decisions' }).count(), 0);
    assert.doesNotMatch(await preview.innerText(), /Side-view platformer|Run and jump/);
    assert.equal(await page.locator('.decision-card').count(), 0);
    await page.screenshot({ path: `${output}/decisions.png` });

    assert.equal(await choiceRow(page, 'Core mechanic').count(), 0);
    assert.equal(await page.getByText('Target platform').count(), 0);
    await toolButton(page, 'Game type', 'Trade-offs').click();
    assert.equal(await compare(page).locator('[aria-pressed=true]').count(), 0);
    await compare(page).getByRole('button', { name: /Side-view platformer/ }).click();
    await page.getByRole('button', { name: 'Choose option', exact: true }).click();
    await page.getByRole('button', { name: 'Close details' }).click();
    const gameType = choiceRow(page, 'Game type');
    await gameType.press('ArrowDown');
    const mechanic = choiceRow(page, 'Core mechanic');
    assert.equal(await focusIsOn(mechanic), true);
    await page.keyboard.press('Control+Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    const dash = page.locator('#mechanic-options').getByRole('button', { name: 'Run, jump and dash' });
    assert.equal(await focusIsOn(dash), true);
    await page.keyboard.press('Enter');
    assert.equal(await dash.getAttribute('aria-pressed'), 'true');
    await preview.getByText('Previewing drafts', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Dash', exact: true }).waitFor();

    await page.getByRole('button', { name: 'Play with keyboard' }).press('Enter');
    await page.getByText('Keyboard in game · Esc for decisions', { exact: true }).waitFor();
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(280);
    await page.keyboard.press('Space');
    await page.keyboard.up('ArrowRight');
    await page.screenshot({ path: `${output}/keyboard-play.png` });
    await page.keyboard.press('Escape');
    assert.equal(await focusIsOn(mechanic), true);
    await page.keyboard.press('ArrowDown');
    assert.equal(await focusIsOn(choiceRow(page, 'Level design')), true);
    assert.equal(await page.getByText('Keyboard in game · Esc for decisions', { exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Use chosen decisions' }).click();
    await page.getByRole('button', { name: 'Dash', exact: true }).waitFor({ state: 'detached' });

    await page.getByRole('button', { name: 'Zoom into Gameplay' }).click();
    await page.getByRole('heading', { name: 'Gameplay', exact: true }).waitFor();
    assert.equal(await gameType.count(), 1);
    await mechanic.press('Alt+Period');
    await page.getByRole('heading', { name: 'Core mechanic', exact: true }).waitFor();
    await page.keyboard.press('Alt+Comma');
    await page.getByRole('heading', { name: 'Game type', exact: true }).waitFor();
    assert.equal(await focusIsOn(mechanic), true);
    await page.getByRole('navigation', { name: 'Outline breadcrumbs' }).getByRole('button', { name: 'Little Worlds' }).click();
    await gameType.waitFor();

    await toolButton(page, 'Core mechanic', 'Trade-offs').press('Enter');
    await page.getByRole('button', { name: 'Add an option', exact: true }).press('Enter');
    await page.getByLabel('Option name').fill('Spring boots');
    await page.getByLabel('Notes').fill('A second jump with a new name.');
    await page.getByLabel('Playable preset').selectOption({ label: 'Double jump' });
    await page.getByRole('button', { name: 'Add option', exact: true }).press('Enter');
    const boots = compare(page).getByRole('button', { name: /Spring boots/ });
    assert.equal(await focusIsOn(boots), true);
    await page.getByText(/Jump again in mid-air/).waitFor();
    const bootsCanvas = await page.locator('canvas').elementHandle();
    await page.getByRole('button', { name: 'Choose option', exact: true }).press('Enter');
    assert.equal(await page.locator('canvas').evaluate((canvas, original) => canvas === original, bootsCanvas), true);
    await page.keyboard.press('Escape');

    await toolButton(page, 'Game type', 'Trade-offs').click();
    await compare(page).getByRole('button', { name: /Isometric adventure/ }).click();
    await page.getByRole('button', { name: 'Up', exact: true }).waitFor();
    assert.match(await gameType.innerText(), /Isometric adventure \(trial\)/);
    assert.equal(await mechanic.count(), 0);
    const gameFollowUps = page.getByRole('list', { name: 'Game type follow-ups' });
    assert.equal(await choiceRow(gameFollowUps, 'Island layout').count(), 1);
    assert.equal(await page.getByRole('button', { name: 'Jump', exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Close details' }).click();
    await page.getByRole('button', { name: 'Zoom into Island layout' }).click();
    await page.getByRole('button', { name: 'Use chosen decisions' }).click();
    await page.getByRole('heading', { name: 'Game type', exact: true }).waitFor();
    assert.match(await mechanic.innerText(), /Spring boots/);
    await toolButton(page, 'Game type', 'Trade-offs').click();
    await compare(page).getByRole('button', { name: /Isometric adventure/ }).click();
    await page.getByRole('button', { name: 'Close details' }).click();
    await page.getByRole('button', { name: 'Next question' }).press('Enter');
    assert.equal(await focusIsOn(choiceRow(page, 'Island layout')), true);
    await choiceRow(page, 'Movement').click();
    await page.locator('#adventure-movement-options').getByRole('button', { name: 'Walk and sprint' }).press('Enter');
    await page.getByRole('button', { name: 'Sprint', exact: true }).waitFor();
    const movement = choiceRow(page, 'Movement');
    assert.match(await movement.innerText(), /Walk and sprint \(trial\)/);
    const bridge = choiceRow(page, 'Bridge width');
    assert.equal(await bridge.count(), 0);
    await toolButton(page, 'Island layout', 'Trade-offs').click();
    await compare(page).getByRole('button', { name: /River crossing/ }).click();
    const mapFollowUps = page.getByRole('list', { name: 'Island layout follow-ups' });
    await choiceRow(mapFollowUps, 'Bridge width').waitFor();
    await toolButton(page, 'Bridge width', 'Experiment').click();
    await page.getByRole('button', { name: 'Run experiment' }).click();
    await page.getByText('Wide bridge had the lowest failure rate in this test.').waitFor();
    await page.locator('.evidence').getByText(/Counterexample/).waitFor();
    await toolButton(page, 'Bridge width', 'Trade-offs').click();
    await compare(page).getByRole('button', { name: /Narrow bridge/ }).click();
    await page.getByText('Also chooses Isometric adventure and River crossing.').waitFor();
    await bridge.filter({ hasText: 'Narrow bridge (trial)' }).waitFor();
    assert.doesNotMatch(await preview.innerText(), /Isometric adventure|Walk and sprint|River crossing|Narrow bridge/);
    await page.getByRole('button', { name: 'Close details' }).click();
    await page.getByRole('navigation', { name: 'Outline breadcrumbs' }).getByRole('button', { name: 'Little Worlds' }).click();
    await page.screenshot({ path: `${output}/compound-trial.png` });
    const trialCanvas = await page.locator('canvas').elementHandle();
    await choose(page, 'Bridge width', /Narrow bridge/);
    assert.match(await movement.innerText(), /Walk and sprint \(trial\)/);
    await preview.getByText('Previewing drafts', { exact: true }).waitFor();
    assert.equal(await page.locator('canvas').evaluate((canvas, original) => canvas === original, trialCanvas), true);
    assert.doesNotMatch(await gameType.innerText(), /trial/);
    await choose(page, 'Movement', /Walk and sprint/);
    assert.equal(await preview.getByText('Previewing drafts', { exact: true }).count(), 0);
    await choose(page, 'Island layout', /Woodland clearing/);
    assert.equal(await bridge.count(), 0);
    await choose(page, 'Island layout', /River crossing/);
    assert.match(await bridge.innerText(), /Narrow bridge/);
    await choose(page, 'Quest', /Find the three gems/);
    await choose(page, 'Gem order', /Follow the glow/);
    await choose(page, 'Beyond level 1', /End the journey/);
    await page.getByRole('heading', { name: 'Live preview' }).waitFor();
    await page.getByRole('button', { name: 'Sprint', exact: true }).waitFor();
    await page.locator('canvas').waitFor({ state: 'visible' });
    await preview.getByText(/glowing gems in order/).waitFor();
    await page.getByRole('button', { name: 'Play with keyboard' }).press('Enter');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowDown');
    await page.getByText('1 / 3 gems', { exact: true }).waitFor({ timeout: 5000 });
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowDown');
    await page.screenshot({ path: `${output}/adventure.png` });
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Notebook', exact: true }).press('Enter');
    const dialog = page.getByRole('dialog');
    await dialog.getByText(/Chosen option: Find the three gems/).waitFor();
    await dialog.getByText(/Chosen option: Narrow bridge/).waitFor();
    await dialog.getByText(/Experiment — Bridge width/).waitFor();
    const downloadEvent = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download Markdown' }).click();
    const download = await downloadEvent;
    assert.equal(download.suggestedFilename(), 'little-worlds.md');
    await download.saveAs(`${output}/little-worlds.md`);
    await page.keyboard.press('Escape');
    await page.clock.install();
    await page.reload();
    await page.getByRole('heading', { name: 'Live preview' }).waitFor();
    await page.getByRole('button', { name: 'Sprint', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Play with keyboard' }).press('Enter');
    async function walk(first, second, tiles) {
      await page.keyboard.down(first);
      await page.keyboard.down(second);
      await page.clock.runFor(Math.round(tiles * 1000 / 2.75));
      await page.keyboard.up(first);
      await page.keyboard.up(second);
    }
    await walk('ArrowRight', 'ArrowDown', 2);
    await walk('ArrowRight', 'ArrowUp', 5);
    await page.getByText('2 / 3 gems', { exact: true }).waitFor();
    await walk('ArrowLeft', 'ArrowDown', 2);
    await walk('ArrowRight', 'ArrowDown', 3);
    await walk('ArrowLeft', 'ArrowDown', 1);
    await page.getByText('All gems found. The gate is open!', { exact: true }).waitFor();
    await walk('ArrowRight', 'ArrowUp', 4);
    await walk('ArrowRight', 'ArrowDown', 1);
    await page.getByText('You reached the gate!', { exact: true }).waitFor();
    await page.keyboard.press('Escape');

    const canvasBeforeSwitch = await page.locator('canvas').elementHandle();
    const aspect = name => page.getByRole('radio', { name, exact: true });
    const switchAspect = name => page.locator('.aspect-switch').getByText(name, { exact: true }).click();
    await page.getByRole('button', { name: 'Zoom into Island layout' }).click();
    await switchAspect('Design');
    await page.getByRole('heading', { name: 'Island layout', exact: true }).waitFor();
    assert.match(await choiceRow(page, 'Island layout').innerText(), /River crossing/);
    assert.equal(await choiceRow(page, 'Trail visibility').count(), 1);
    assert.equal(await choiceRow(page, 'Tree collision').count(), 0);
    assert.equal(await page.locator('canvas').evaluate((canvas, original) => canvas === original, canvasBeforeSwitch), true);
    await page.getByText('You reached the gate!', { exact: true }).waitFor();
    await choose(page, 'Trail visibility', /Explore freely/);
    assert.match(await choiceRow(page, 'Trail visibility').innerText(), /Explore freely/);
    await page.getByRole('button', { name: 'Zoom into Trail visibility' }).click();
    await page.getByRole('heading', { name: 'Trail visibility', exact: true }).waitFor();
    await aspect('Design').press('ArrowRight');
    assert.equal(await aspect('Implementation').isChecked(), true);
    await page.getByRole('heading', { name: 'Island layout', exact: true }).waitFor();
    assert.equal(await choiceRow(page, 'Trail visibility').count(), 0);
    assert.equal(await choiceRow(page, 'Quest').count(), 0);
    await page.getByRole('button', { name: 'Next question' }).press('Enter');
    await page.getByText('No open questions in this view.').waitFor();
    await choose(page, 'Tree collision', /Trunk only/);
    await page.screenshot({ path: `${output}/implementation.png` });
    await switchAspect('Design');
    assert.match(await choiceRow(page, 'Trail visibility').innerText(), /Explore freely/);
    await page.screenshot({ path: `${output}/design.png` });
    await switchAspect('All');
    assert.match(await choiceRow(page, 'Tree collision').innerText(), /Trunk only/);
    await page.getByRole('navigation', { name: 'Outline breadcrumbs' }).getByRole('button', { name: 'Little Worlds' }).click();

    await choose(page, 'Art style', /Pocket monochrome/);
    await page.locator('.pocket canvas').waitFor();
    await toolButton(page, 'Beyond level 1', 'Trade-offs').click();
    await page.getByRole('button', { name: 'Add an option', exact: true }).click();
    await page.getByLabel('Option name').fill('Glasswater Pass');
    await page.getByLabel('Playable preset').selectOption({ label: 'Frost pass' });
    await page.getByRole('radio', { name: 'Column 7, row 2', exact: true }).check();
    await page.getByRole('button', { name: 'Add option', exact: true }).click();
    await page.getByRole('button', { name: 'Choose option', exact: true }).click();
    await page.getByRole('button', { name: 'Close details' }).click();
    await page.getByText('Level 2 · Glasswater Pass').waitFor();
    await choose(page, 'Level 2 objective', /Reach the gate/);
    await choose(page, 'Level 2 hazard', /Quiet passage/);
    await choose(page, 'Beyond level 2', /Amber ruins/);
    await choose(page, 'Level 3 objective', /Reach the gate/);
    await choose(page, 'Beyond level 3', /End the journey/);
    const questRow = choiceRow(page, 'Quest');
    const finalLevel = choiceRow(page, 'Beyond level 3');
    const firstDestination = choiceRow(page, 'Beyond level 1');
    const destination = choiceRow(page, 'Beyond level 2');
    const questOptions = page.locator('#adventure-goal-options');
    const questActions = page.getByRole('group', { name: 'Quest branch actions', exact: true });
    const expandAll = questActions.getByRole('button', { name: 'Expand all' });
    const collapseAll = questActions.getByRole('button', { name: 'Collapse all' });
    const optionsTop = () => questOptions.evaluate(options => options.offsetTop);
    await questRow.hover();
    const restingTop = await optionsTop();
    assert.equal(await questActions.evaluate(actions => getComputedStyle(actions).opacity), '0');
    const optionGuide = questOptions.locator('.branch-guide');
    const controlsHeight = (await questActions.boundingBox()).height;
    for (const y of [controlsHeight + 12, (await optionGuide.boundingBox()).height - 4]) {
      await optionGuide.hover({ position: { x: 8, y } });
      assert.equal(await questActions.evaluate(actions => getComputedStyle(actions).opacity), '1');
    }
    const guideBottom = (await optionGuide.boundingBox()).height - 4;
    await optionGuide.click({ position: { x: 8, y: guideBottom } });
    assert.equal(await page.locator('#exit-3-options').isVisible(), true);
    await optionGuide.click({ position: { x: 8, y: guideBottom } });
    assert.equal(await firstDestination.getAttribute('aria-expanded'), 'false');
    assert.equal(await optionsTop(), restingTop);
    const guide = await questActions.boundingBox();
    const options = await questOptions.boundingBox();
    const followUps = page.locator('#adventure-goal-children');
    const nextRail = await followUps.boundingBox();
    assert.equal(nextRail.x, options.x);
    assert.equal(nextRail.y, options.y + options.height);
    const optionBorder = await questOptions.evaluate(panel => parseFloat(getComputedStyle(panel).borderLeftWidth));
    assert.equal(await followUps.evaluate(list => parseFloat(getComputedStyle(list).borderLeftWidth)), optionBorder);
    assert.equal(guide.y, options.y);
    assert.equal(guide.x + guide.width / 2, options.x + optionBorder / 2);
    const gameActions = page.getByRole('group', { name: 'Game type branch actions' });
    assert.equal(await gameActions.evaluate(actions => getComputedStyle(actions).opacity), '0');
    await expandAll.click();
    assert.match(await finalLevel.innerText(), /End the journey/);
    assert.equal(await page.locator('#exit-3-options').isVisible(), true);
    await page.screenshot({ path: `${output}/outline-actions.png` });

    await questRow.click();
    assert.equal(await questOptions.isVisible(), false);
    assert.equal(await firstDestination.isVisible(), false);
    await questRow.press('ArrowRight');
    assert.equal(await questOptions.isVisible(), true);
    assert.equal(await firstDestination.isVisible(), true);
    assert.equal(await firstDestination.getAttribute('aria-expanded'), 'false');
    await firstDestination.press('ArrowRight');
    await choiceRow(page, 'Level 2 objective').press('ArrowRight');
    assert.equal(await destination.getAttribute('aria-expanded'), 'false');
    await destination.press('ArrowRight');
    assert.equal(await page.locator('#quest-3-options').isVisible(), false);
    await collapseAll.press('Enter');
    assert.equal(await questOptions.isVisible(), true);
    assert.equal(await firstDestination.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('#game-type-options').isVisible(), true);
    assert.equal(await page.locator('#adventure-map-options').isVisible(), true);
    await expandAll.press('Enter');
    assert.equal(await page.locator('#exit-3-options').isVisible(), true);

    await choose(page, 'Quest', /Reach the gate/);
    await page.reload();
    await page.getByText('Level 1 · Home island').waitFor();
    await page.getByRole('button', { name: 'Play with keyboard' }).press('Enter');
    async function route(east, north, finalStep = 1) {
      for (const [direction, distance] of [[east, 2], [north, 3], [east, 3], [north, 3], [east, finalStep]]) {
        if (distance) await walk(...direction, distance);
      }
    }
    const east = ['ArrowRight', 'ArrowDown'];
    const west = ['ArrowLeft', 'ArrowUp'];
    const north = ['ArrowRight', 'ArrowUp'];
    const south = ['ArrowLeft', 'ArrowDown'];
    await route(east, north);
    await page.getByText('Level 2 · Glasswater Pass').waitFor();
    await route(west, north, 0);
    await page.getByText('Level 3 · Amber ruins').waitFor();
    await page.clock.runFor(450);
    await page.screenshot({ path: `${output}/third-level.png` });
    await route(east, south);
    await page.getByText('Adventure complete!').waitFor();
    await page.getByRole('button', { name: 'Restart', exact: true }).click();
    await page.getByText('Level 1 · Home island').waitFor();

    await choose(page, 'Level 2 hazard', /Patrolling wisp/);
    await page.getByRole('button', { name: 'Play with keyboard' }).press('Enter');
    await page.getByText('Level 2 · Glasswater Pass').waitFor();
    await walk(...west, 2);
    await walk(...north, 3);
    await page.clock.runFor(6000);
    await page.getByText('The wisp sent you back to the entrance.').waitFor();
    await page.keyboard.press('Escape');

    await choose(page, 'Game type', /Side-view platformer/);
    assert.match(await mechanic.innerText(), /Spring boots/);
    await page.getByText(/Jump again in mid-air/).waitFor();
    assert.match(await choiceRow(page, 'Level design').innerText(), /Gentle climb.*default/);
    assert.match(await choiceRow(page, 'Camera').innerText(), /Fixed view.*default/);
    await choiceRow(page, 'Camera').click();
    await page.locator('#platformer-camera-option-1').click();
    await choiceRow(page, 'Camera').filter({ hasText: 'Side-scrolling (trial)' }).waitFor();
    const compile = page.getByRole('button', { name: 'Compile', exact: true });
    await compile.click();
    await page.getByText('Choose Progression to compile this game.').waitFor();
    assert.equal(await page.locator('#progression-options [aria-pressed=true]').count(), 0);
    await page.locator('#progression-option-1').click();
    await choiceRow(page, 'Star power').waitFor();
    await compile.click();
    await page.getByText('Choose Star power to compile this game.').waitFor();
    await page.locator('#star-power-option-1').click();
    await compile.click();
    const built = page.getByRole('dialog', { name: 'Little Worlds' });
    await built.getByRole('button', { name: 'Play with keyboard' }).click();
    await page.clock.runFor(100);
    async function traverse(direction, distance, jump = true) {
      await page.keyboard.down(direction);
      if (jump) await page.keyboard.press('Space');
      await page.clock.runFor(Math.round(distance / 4.8 * 1000));
      await page.keyboard.up(direction);
      await page.clock.runFor(1250);
    }
    // This strip is away from the explorer, pickups and beacon in the first two jumps.
    const leftEdge = () => built.locator('canvas').evaluate(canvas =>
      Array.from(canvas.getContext('2d').getImageData(0, canvas.height - 60, 40, 60).data));
    const startEdge = await leftEdge();
    await traverse('ArrowRight', 2.55);
    await traverse('ArrowRight', 2.2);
    assert.notDeepEqual(await leftEdge(), startEdge);
    await page.screenshot({ path: `${output}/side-scrolling.png` });
    await traverse('ArrowRight', 2.46);
    await traverse('ArrowRight', .7, false);
    await built.getByText('Lantern lit. Carry the flame back to the campfire!').waitFor();
    for (const distance of [2.83, 2.2, 2.85]) await traverse('ArrowLeft', distance);
    await built.getByText('The flame is home. Trail complete!').waitFor();
    assert.deepEqual(await leftEdge(), startEdge);
    await page.screenshot({ path: `${output}/compiled-game.png` });
    await built.getByRole('button', { name: 'Return to decisions' }).click();
    await choose(page, 'Progression', /Reach the beacon/);
    await page.reload();
    await page.getByRole('button', { name: 'Play last build' }).click();
    await built.getByText(/Collect the stars/).waitFor();
    await built.getByText('Build decisions').click();
    await built.getByText('Carry the flame home', { exact: true }).waitFor();
    await built.getByText('Side-scrolling', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await choose(page, 'Game type', /3D temple explorer/);
    assert.equal(await choiceRow(page, 'Level design').count(), 0);
    await choose(page, 'Chasm', /Lava chamber/);
    await choose(page, 'Crossing', /Broken pillars/);
    await compile.click();
    await built.getByRole('button', { name: 'Play with keyboard' }).click();
    await page.clock.runFor(100);
    await page.keyboard.down('ArrowUp');
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Space');
      await page.clock.runFor(960);
    }
    await page.keyboard.up('ArrowUp');
    await built.getByText('You entered the sun gate!').waitFor();
    await page.screenshot({ path: `${output}/temple.png` });
    assert.deepEqual(errors, []);
    await context.close();
    await video.saveAs(`${output}/decision-flow.webm`);
    await video.delete();

    const phone = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    const mobile = await phone.newPage();
    mobile.on('dialog', dialog => dialog.accept());
    await open(mobile);
    const noOverflow = () => mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    assert.equal(await noOverflow(), true);
    await mobile.getByText('Implementation', { exact: true }).tap();
    assert.equal(await choiceRow(mobile, 'Fall recovery').count(), 0);
    assert.equal(await choiceRow(mobile, 'Core mechanic').count(), 0);
    await mobile.getByRole('button', { name: 'Zoom into Game type' }).tap();
    await mobile.getByRole('heading', { name: 'Game type', exact: true }).waitFor();
    await toolButton(mobile, 'Game type', 'Trade-offs').tap();
    await compare(mobile).getByRole('button', { name: /Isometric adventure/ }).tap();
    await mobile.getByRole('button', { name: 'Up', exact: true }).waitFor();
    assert.equal(await choiceRow(mobile, 'Tree collision').count(), 0);
    assert.equal(await choiceRow(mobile, 'Fall recovery').count(), 0);
    await mobile.getByRole('button', { name: 'Choose option', exact: true }).tap();
    await mobile.getByRole('button', { name: 'Close details' }).tap();
    assert.equal(await choiceRow(mobile, 'Tree collision').count(), 0);
    assert.equal(await choiceRow(mobile, 'Fall recovery').count(), 0);
    const mobileCanvas = mobile.locator('canvas');
    await mobileCanvas.waitFor({ state: 'visible' });
    const up = mobile.getByRole('button', { name: 'Up', exact: true });
    await up.scrollIntoViewIfNeeded();
    const beforeTouch = await mobileCanvas.screenshot();
    await up.scrollIntoViewIfNeeded();
    const bounds = await up.boundingBox();
    const touch = await phone.newCDPSession(mobile);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }],
    });
    await mobile.waitForTimeout(450);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.notDeepEqual(await mobileCanvas.screenshot(), beforeTouch);
    assert.equal(await noOverflow(), true);
    await mobile.screenshot({ path: `${output}/phone.png`, fullPage: true });
    assert.equal(await mobile.getByRole('button', { name: 'Back to decisions' }).count(), 0);
    await mobile.getByRole('button', { name: 'Play with keyboard' }).press('Enter');
    await mobile.keyboard.press('Escape');
    assert.equal(await focusIsOn(choiceRow(mobile, 'Game type')), true);
    await mobile.setViewportSize({ width: 320, height: 640 });
    await mobile.getByText('All', { exact: true }).tap();
    await choose(mobile, 'Island layout', /River crossing/);
    assert.equal(await choiceRow(mobile, 'Bridge width').isVisible(), true);
    await choose(mobile, 'Quest', /Reach the gate/);
    await choose(mobile, 'Beyond level 1', /Frost pass/);
    await choose(mobile, 'Level 2 objective', /Reach the gate/);
    await toolButton(mobile, 'Beyond level 2', 'Trade-offs').tap();
    await mobile.getByRole('button', { name: 'Add an option', exact: true }).tap();
    await mobile.getByLabel('Playable preset').selectOption({ label: 'Amber ruins' });
    await mobile.getByRole('radio', { name: 'Column 7, row 2', exact: true }).check();
    assert.equal(await noOverflow(), true);
    await phone.close();
  } finally {
    await browser.close();
  }
} finally {
  await server?.close();
}
