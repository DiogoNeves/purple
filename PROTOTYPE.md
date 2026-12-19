# Prototype goals

Purple is a way to make and test decisions while developing a project. Use this prototype to discover how that decision flow should work.

- Explore the core primitives with Diogo as the flow takes shape. Move quickly enough to replace the implementation when a different approach helps test the idea.
- Show where the flow helps someone iterate faster. Explore how the same flow could make multiplayer easier once Diogo has defined what multiplayer means for Purple.
- Keep development work and a playable game visible together on a computer. Preserve both in a usable stacked layout on a phone.
- Work with one or two fictional projects. Start with Little Worlds, a small game with a canvas platformer and two Three.js adventures. Use the game to expose a decision's consequence through play.
- Record short videos of specific flows once the interactions are clear. Start with compare → experiment → choose → compile and identify which additional flows are worth showing as the primitives evolve.
- Develop with Codex on local and cloud machines. Keep setup reproducible, the preview easy to reach, and changes easy to review through screenshots or clips.
- Make the project open source with a short, visual README. Review the public structure with Diogo as the project evolves.
- Test whether human-readable files can carry the decision model. Begin with Markdown export and revise or drop the format if it slows down the usability work.

## Start a browser game

Open the local development app at http://127.0.0.1:4173/ and describe a game. There is no genre picker. By default GPT-6.1 Terra streams the first design questions and writes a playable prototype. A reversible answer can start as an AI default. A critical decision stays open even when the prototype needs a provisional rule to run.

Start with **Vision**, **Scope** and **Implementation**. The first playable draft is a hypothesis. On older projects use **Define vision, scope and implementation** to add this interview without rebuilding. An answer can change how the next question is asked.

**Connections** shows what a decision depends on and which choices it influences. Follow a link across branches, or add a dependency yourself. Review flags preserve earlier answers when assumptions change. Pick the same answer to confirm it or choose a different one.

Use **+ Aspect** to open another line of questions, such as Marketing. **+ Artefact** creates a Markdown draft in the selected aspect. Save edits before switching aspects. Download individual drafts or export the entire project including dependencies and drafts. Only the Game aspect changes playable code.

For generated games, choose several answers locally. **Compile** sends the net changes since the last accepted build, including retired and restored answers, with the brief, engine, release settings and current code. It omits chat and unchanged decisions. The preview keeps running the last build while you choose. Inspect the input size before compiling. The comparison uses UTF-8 JSON bytes, excluding instructions and schema. Actual token counts appear when OpenAI reports them. Failed attempts may still cost money. Retry or **Discard changes** even after a reload.

Turn on **Ask AI after each choice** for an adaptive interview with immediate revisions. This mode, chat and planning tools send active decisions, the brief, current game modules, requested change and recent chat to OpenAI. Starfall keeps its local preset behaviour. New questions appear beneath the choice that prompted them. **Explore further** asks for another layer. Use chat for cross-cutting changes. **Undo revision** keeps up to 16 prior snapshots in this session. The browser saves one current studio game locally. **Export project** downloads its decisions, history and code as JSON. **Download HTML** saves the playable build.

Click a bullet to focus a decision. Use the path to return, or use Command/Alt with period and comma on a row. **Delegate branch** follows reversible defaults, including newly opened questions. It pauses for a human at an unanswered critical decision. **Resume delegation** returns to the original branch. Review after six steps per batch. Each step can cost an AI request. Undo restores the state before that batch.

**Trade-offs & test** requests an option comparison and a proposed simulation. Inspect its assumptions and code before running it. Local trials use the same seeds for each option. Results inform the next choice and expire when the game changes. A tie can mean the test missed a difference.

Choose Auto, 2D Canvas or 3D Three.js. Switching renderers rebuilds the game code while keeping decisions. Three.js requires WebGL2 and uses the bundled core library. Generated games use a 960 × 600 canvas with keyboard and pointer input. The player needs OffscreenCanvas support. Each request has a 68,000-byte input limit and 8,000 output tokens and reserves three of the same 100 local review slots when using the local server key. The app checks that the first frame runs. Playtest the rules and controls after each change.

### Compiler configuration

Set the public environment variable `VITE_COMPILER_MODEL` in the shell before starting the development server or building the static app. Use an OpenAI model ID available to your account that supports Responses streaming and strict JSON schemas. Never put a key in this variable. It applies to Start game, Compile and renderer conversions. Other requests retain the interview model. No automatic paid retry occurs.

Open [Studio usage](docs/studio-usage.png) after a request to see build and other request counts and cumulative tokens across projects in this tab. Enter USD prices per million tokens for each returned model to estimate the total. Cached input is deducted from regular input. Only rates for used categories are required. Reload and Undo preserve the meter. Closing the tab ends the session. Estimates exclude calls without usage reports, including some interrupted requests. Check provider billing for actual spend.

Run `node scripts/compiler.test.mjs` for a reproducible size comparison. With the local app on port 4173 and Playwright Chromium installed, run `node scripts/compile-check.mjs` for a mocked browser check.

## Earlier preset projects

The earlier preset builder at #classic opens with a playable starter. Describe a platformer, an isometric adventure or a 3D temple explorer. **Start game** streams playable decisions into the preview. **Download draft** saves a standalone HTML file at any time. **Compile** reviews consequential choices and saves a build. Open #little-worlds for the preset demo.

Use game chat to ask a question or propose several changes together. The local server sends the message, up to four recent turns, current choices and available option names to OpenAI. The response can select existing presets, including custom variants. Changes are drafts. Use **Stop** during generation or **Undo chat changes** before making another edit. Game requests share the 100-attempt ledger with reviews and previous projects. Each allows up to 16,000 input bytes and 1,800 output tokens.

The browser stores one generated game separately from Little Worlds. **Projects** lets you start again. If an earlier decision graph exists, reuse its brief or open the original graph separately.

## Previous decision graphs

In the previous graph view, describe the software you want to build and press **Generate decisions** or ⌘/Ctrl+Enter. GPT-6.1 Terra receives the brief and proposes three decisions. Reversible choices start with an editable AI default. **Your call** means a human must select an option. Each option has its own follow-up. Switching back restores earlier answers. **Generate follow-ups** sends the brief and the selected path to extend that branch. Each generation shares the review counter and allows 12,000 input bytes and 4,000 output tokens.

One generated project is stored in this browser alongside the separate Little Worlds demo. **Notebook** downloads the active decisions as Markdown. The playable compiler and measured experiments currently apply only to Little Worlds. Choose **Little Worlds** to open the demo or **Projects** to return.

## Little Worlds starting loop

Start by picking **Game type**. Colour pixels is the editable art default. Once a game exists, its baseline controls and rendering rules appear as selected defaults. Progression, quests and destinations need explicit answers. Trying an answer immediately compiles the active decision graph into the running game. The two art directions are colour pixels and pocket monochrome.

Try **3D temple explorer**. Switch **Chasm** to Lava chamber, then choose **Broken pillars** under Crossing. Hold ↑ and jump with Space from the centre of each platform. Collect the sun seal and enter the gate. **Twin seals** adds a side terrace on the right of the second pillar. The landing experiment compares forward jump takeoffs. On a phone hold the up arrow and tap Jump with a second finger.

Try **Isometric adventure**, lay out the island and give the explorer a quest. The quest opens **Beyond level 1**. Choose a frost pass or amber ruins to build the next level, then decide its objective and hazards. Each gate can lead to another level or finish the journey. To author a destination, add an option to a gate decision, name it, choose its biome and place its exit on the map. The marked trail routes to that tile.

Use **Add an option** in Trade-offs to name a variant and choose its playable preset. Double jump is available as a preset under Core mechanic. The outline and preview apply drafts together. **Choose option** also saves any draft answers above that question in its branch, which the card lists before you choose. **Use chosen decisions** clears the drafts. **Run experiment** compares options against the current draft, reports failures and saves the results to the Notebook. **Compile** opens the first missing decision or saves the active choices and trials as a playable build. **Play last build** reopens that snapshot after further edits or a reload. **Playable examples** opens either finished game independently of your decisions. The browser saves choices and added options locally. **Notebook** exports the active chosen branch. **Download playable HTML** exports a self-contained game. Choosing or compiling a high-cost change or one that displaces existing decisions requires approval.

Click a bullet to zoom into a section or question. Click a question row to expand or collapse its options and follow-ups. Collapsing a question closes its descendants too. Hover over the left guide below an expanded parent or Tab to its controls to expand or collapse all its descendants in the current aspect. Click or tap anywhere on the guide to expand all descendants, or collapse them if they are all expanded. On touch screens the controls stay visible beside the guide. Use breadcrumbs to return to a parent.

Use **All**, **Design**, or **Implementation** to change which questions the outline shows. Zoom into **Island layout** and switch aspects to compare **Trail visibility** with **Tree collision**, with the chosen layout in view. **Next question** looks for an unanswered decision in the active aspect. The Notebook and game build use the whole project.

## Experiments and AI review

The platformer probes takeoff and release timing with the same jump and collision code as the preview. The island experiment blocks one tile at a time to test route redundancy. These probes measure specific failure modes. They cannot measure enjoyment or establish player preference. The Notebook keeps up to 20 recent comparisons in this browser.

For optional AI review on macOS, run `npm run key:setup` in Terminal and paste the key at the hidden prompt. Allow Keychain access when prompted. Setup reads the saved value back and checks it against your input. This verifies storage only. Repeat to rotate it. Purple reads the `Purple.OpenAI` Keychain entry when you ask for a review. Choose Allow when macOS prompts. With no saved entry, Purple uses the server environment variable `OPENAI_API_KEY`. To start the server, run `npm run dev -- --host 127.0.0.1`. Open `http://127.0.0.1:4173/`. **Ask AI → Challenge these options** sends the question, options including custom notes, proposed answer, reversal risk and local results to OpenAI. The local server uses `gpt-6.1-terra` with up to 32,000 input bytes and 1,200 output tokens per review. It reserves one of 100 attempts before each request, including failures. The ignored `.purple-reviews/` directory keeps this limit across restarts of the same checkout. The public build requires a visitor-supplied key for AI. The local experiments and standalone export work without one.

## Browser keys

Open **Settings** to encrypt a personal OpenAI key with a passphrase. The browser stores ciphertext, salt and nonce. Enter the passphrase after a reload to unlock the current tab. **Remove key** deletes the browser copy. Revoke exposed keys at OpenAI. Use a trusted device and a separate, limited key. Scripts with access to this origin or browser extensions could capture the key while it is in use. A local server with Keychain is preferable for private development.

Browser requests go directly to OpenAI and use the visitor’s account. The development server’s shared attempt limit applies only to its own key. A locked browser key blocks AI calls until unlocked or removed. The public build contains no development proxy client.

Enable the local commit and pre-push checks with `git config --local core.hooksPath .githooks`. Run `node scripts/check-secrets.mjs --history --dist` after building. Add `--keychain` on macOS to compare against the actual saved key locally. The scan checks known patterns and cannot detect every encoding or prevent someone bypassing a hook.

## Keyboard controls

- **Tab** and **Shift+Tab** move through the workspace. **Enter** or **Space** activates the focused button.
- On a question, **↑/↓** move between visible questions and **Home/End** jump to the first or last. **→/←** expand and collapse options. **Ctrl+Space** toggles expansion, and **⌘/Ctrl+↓/↑** expands or collapses.
- Press **→** again on an expanded question to enter its options. **↑/↓** move through options, **Enter** selects a draft, and **←** returns to the question.
- Open a tool with **Enter** to move into its card. **Esc** dismisses the card and returns focus to the tool. It also closes expanded options when focus is inside them.
- **⌘/Alt+.** zooms into the current outline row and **⌘/Alt+,** returns to its parent.
- Use **Play with keyboard** or focus the game surface to play. The preview shows when the game owns the keyboard. **Esc** returns focus to your decision row. On phones, use the touch controls.

## Publish a web game

Start with **Remix Starfall** to try a complete game without AI. Choose a flight length, then change the shields and star reward for a three-wave flight. Select **Publish**. Try **Named guests**, keep wave and score, and uncheck shields. Play through one wave, use Menu and continue under the same name. The preview uses temporary data and simulates online choices. A change to release settings restarts the playtest.

For generated games, type a specific follow-up under an answered decision. In Publish, add named numeric fields. Use the prepared Game chat request to connect missing support. The checks look for code references and cannot establish game semantics. Test the actual export. Game code reads purpleRun.resume, calls purpleRun.save with selected nonnegative integer fields at checkpoints and calls purpleRun.finish(score, won) once at the end. A completed run clears its checkpoint.

- Solo and local guests can download index.html and deploy to static hosting. Browser saves are per origin and project. A guest name on a shared device is not authentication.
- Shared rankings or returning players download game.mjs. Run with Node 24 using `node game.mjs`. The server defaults to 127.0.0.1 port 3000. Use PORT, HOST and SCORES_FILE for deployment. Use a dedicated HTTPS origin, a single process and a private persistent disk. Keep the data file outside public folders and Git. Changing game identity or scoring policy can require another file.
- Returning players keep a private random code. Anyone with that code can access the profile. There is no email recovery. The server stores a hash, display name, best result and latest allowed checkpoint. Rankings trust the client. The sample host limits profiles to 1,000 and writes to 60 requests per minute per connecting address. Review abuse controls, retention and backups before wider use.

Run `npm run build`, `node --test scripts/*.test.mjs` and `node scripts/release-check.mjs` with Playwright Chromium installed. The last check uses loopback and temporary data.

## Try an alternative

New game briefs can produce editable answers marked **Brief**. The model proposes them and Purple checks that the text occurs in the brief. Check the interpretation, especially when you mention several alternatives.

Hover over a question or tab into it to reveal Go deeper, Trade-offs, Play experiment, Delegate branch and Connections. Touch layouts expose the controls directly. Go deeper appears after answering. Use Escape to dismiss a tool. Trade-offs previews the effects on existing choices. A separate AI action can propose a simulation.

In Remix Starfall, open Play experiment on flight length. Switch between A and B in the preview. End experiment leaves the saved design unchanged. Use this version previews any affected choices before switching. Generated games build alternatives on request. Trial builds are temporary and each switch restarts play.
