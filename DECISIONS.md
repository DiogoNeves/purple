# Decisions

One short record per consequential choice. Use a numbered heading, status and date, followed by context, decision and consequences. This is a compact adaptation of [Markdown Architectural Decision Records](https://adr.github.io/madr/). Link superseding decisions when a choice changes. See the [MADR research reference](docs/madr.md) for the full template and its possible use in the Notebook.

## 0001 — Start with a disposable browser prototype

**Accepted · 2026-12-07**

**Context** — The prototype needs to answer usability questions, run on phones and computers, and be easy to replace.

**Decision** — Use a static Vite app, React for the decision screen, and a separate three.js game module. Begin with the Little Worlds fixture and scripted experiments. Keep the game and outline visible together on desktop.

**Consequences** — One build runs on a static host and a fresh checkout can run with no secrets. The mock supports comparing, trying, choosing and applying fixture options. Multiplayer, real AI, and the final application architecture stay open.

## 0002 — Make reviews reproducible and the public repo approachable

**Accepted · 2026-12-07**

**Context** — Diogo wants to develop with Codex and review changes on both phone and computer.

**Decision** — Use Codex HTTP Previews for in-progress cloud work, a browser capture command for review clips, and GitHub Pages as the first public host. Apply the MIT license, as used by [Hermes Agent](https://github.com/NousResearch/hermes-agent/blob/main/LICENSE) and [OpenClaw](https://github.com/openclaw/openclaw/blob/main/LICENSE). Keep the README short and visual, and revisit the repo structure with Diogo as the flow changes.

**Consequences** — Development requires Node and npm. Captures also need Chromium. GitHub Pages serves a shared static demo once the repo and workflow are enabled. In-progress previews depend on the task environment.

## 0003 — Explore Markdown at the edge

**Proposed · 2026-12-07**

**Context** — Decisions should be readable and diffable outside Purple. The primitives and their relationships are still evolving.

**Decision** — Start with fixture data in code and expose selected decisions through a Markdown Notebook and download. Treat the exported headings and trade-off bullets as a format sketch.

**Consequences** — The demo can change quickly. Import, disk writes, stable IDs in the file format, and round-tripping can wait until the experience needs them.

## 0004 — Offer two game preview sizing modes

**Proposed · 2026-12-09**

**Context** — The game-first layout gives the current iteration a resizable pane beside the decision workspace. Some games can reframe as the pane changes shape. Others need a fixed aspect ratio to preserve the intended view.

**Decision** — Let the user switch between **Fit to frame**, which preserves the game's intended aspect ratio, and **Fill pane**, which lets a compatible game reframe to the available space. The divider controls how much space the preview gets. The sizing mode controls how the game uses that space.

**Consequences** — Fit to frame can leave margins around the game. Fill pane depends on the game adapting its framing. Keep any extra space clear for now and revisit other panels when there is a use for them. The per-game default is still open.

## 0005 — Show decision details on request

**Accepted · 2026-12-10**

**Context** — A standing details panel competes with the outline and the game for attention. The default workspace should feel clean and calm.

**Decision** — Put icon buttons for Trade-offs, Experiment and Ask AI on each question row. Open one dismissible card below its question and keep the game in its own preview. Preserve the draft selection when the card closes.

**Consequences** — Opening details takes an action, and an open card takes space in the outline. The game stays beside the outline on desktop and stacks below it on phones, with links between decisions and play.

On the keyboard, arrow keys navigate questions and options, and Tab reaches the row tools. Opening a card with the keyboard moves focus into it. Escape closes it and returns focus to the tool.

## 0006 — Compile two game perspectives from a zoomable outline

**Accepted · 2026-12-10**

**Context** — The first demo needs to show how a choice changes both future questions and the game people play.

**Decision** — Start with the side-view platformer. Choosing the isometric adventure opens a different set of follow-up questions. Keep both sets of choices so switching game type is reversible. Named options extend the outline using playable presets. Experiments apply a draft to the preview, while Compile saves a build from the chosen options. Save the options, choices and compiled build in the browser.

**Consequences** — The two builds have different controls, level layouts and goals. Presets keep each option playable within the fixture. A bullet zooms into its branch and breadcrumbs return to the parent. The game signals when it has keyboard focus and Escape returns to the decision row.

## 0007 — Show different questions by aspect

**Accepted · 2026-12-10**

**Context** — Design and implementation questions can apply to the same part of the game. A zoomed branch needs to support both perspectives.

**Decision** — Offer All, Design and Implementation as views of one outline. Keep shared decisions and parents of visible follow-ups in view. Preserve zoom where its subject remains visible and move to the closest visible parent otherwise. Scope Next question to the active aspect.

**Consequences** — The views share choices and drafts. The compiled game and Notebook still draw from the whole active project. Trail visibility and tree collision demonstrate the two perspectives within Island layout.

## 0008 — Keep the game preview live

**Accepted · 2026-12-10**

**Context** — The game needs to show the consequences of a decision while the user is considering it.

**Decision** — Derive the preview from the chosen decisions and overlay the most recently selected draft as a temporary trial. Show which draft is under trial and let the user return to the chosen decisions. Restore the latest choices on reload. Compile now restarts the chosen build.

**Consequences** — A change that affects the game starts a new run. Saving the draft already running preserves that run. Aspect changes also preserve the run. On phones, choosing an option leaves focus in the outline.

## 0009 — Open follow-up questions when an option is chosen

**Accepted · 2026-12-10**

**Context** — Changing the type of game changes what the player needs to decide. The relationship should be visible in the outline and work beyond the first decision.

**Decision** — Nest follow-ups under the decisions they depend on. Choosing a game type opens its gameplay questions. Choosing River crossing opens Bridge width. Drafts still update the live preview immediately. The outline changes when the option is chosen.

**Consequences** — The Notebook and chosen build use only the active branch. Choices and custom options are kept when a branch closes and restored when it reopens. Custom options open the same follow-ups as their playable preset.

## 0010 — Try several decisions together

**Accepted · 2026-12-10**

**Context** — Trying Isometric adventure left the platformer questions visible. Trying a second answer replaced the first trial and could switch the game back.

**Decision** — Use the same draft choices to derive the outline and the live game. Show follow-ups immediately and combine active drafts. Choosing a follow-up also saves the draft answers above it in its branch. The card names those answers before saving.

**Consequences** — Drafts in other branches wait until their branch is active again. Returning to the chosen decisions clears all drafts. The Notebook exports the chosen branch.

## 0011 — Build the adventure through open questions

**Accepted · 2026-12-10**

Start with game type and art style unanswered. Trying an answer runs a short, simulated working transition, reveals relevant questions and updates the playable build. Reduced-motion mode skips the wait and animation.

Each adventure gate can end the game or lead to a destination with its own objective and optional hazard. A custom destination carries its author’s name and exit placement into the game. The marked trail follows the authored exit. Decisions persist in the browser. Editing a later level opens it in the preview. Restart takes the player back to the first island.

## 0012 — Compile the active decisions into a playable build

**Accepted · 2026-12-10**

The outline shows the baseline behaviour the renderer already uses, including movement, art and platform layout. Story and progression choices stay open. Compile directs the user to missing answers and preserves their trials. Once all active questions have answers, Compile accepts the active trials and saves the resolved game in browser storage. The compiled game opens at level one and can be replayed independently of later edits.

## 0013 — Expand each decision with its options

**Accepted · 2026-12-10**

One disclosure per question shows its options and direct follow-ups together. Collapsing a child leaves the parent’s options in view. A parent remembers which children were expanded when it reopens. Trade-offs shows the same choices with their descriptions.

## 0014 — Let the platformer camera scroll

**Accepted · 2026-12-11**

The platformer’s Camera decision offers Fixed view as the default and Side-scrolling as a trial or build choice. Side-scrolling follows the explorer horizontally within the route’s bounds and frames the platforms closer. Both modes play the same route, so the camera can be compared with the same jumps and objectives.

## 0015 — Close descendants when a decision collapses

**Accepted · 2026-12-11**

Supersedes the reopening behaviour in 0013. Collapsing a node also collapses its descendants. Reopening it shows the node’s options and the direct child rows. Expand all and Collapse all act on the current aspect and zoom. The controls appear on hover or keyboard focus and stay visible on touch screens.

## 0016 — Put bulk controls beneath their parent node

**Accepted · 2026-12-11**

Moves the bulk controls introduced in 0015 beneath each expanded parent. Expand all and Collapse all act on that parent’s descendants in the current aspect. The parent stays open so its choices and direct child rows remain visible.

## 0017 — Overlay bulk controls on the branch guide

**Accepted · 2026-12-11**

The bulk controls from 0016 appear on the left guide of an expanded branch. They overlay the gutter so revealing or hiding them leaves the options in place. Keyboard focus reveals them, and they stay visible on touch screens.

## 0018 — Toggle the branch from its guide

**Accepted · 2026-12-11**

Clicking or tapping anywhere along the guide expands the descendants. Clicking it again when they are all expanded collapses them. The parent stays open and its explicit expand and collapse controls remain available beside the guide.

## 0019 — Compile the active game and test its assumptions

**Accepted · 2026-12-12**

Little Worlds compiles decisions locally into the running preview. Package the resolved rules with the same player for a standalone HTML download. The compiler supports the two game runtimes and their defined options. This keeps local builds reproducible and limits the designs the compiler can express.

Run deterministic jump and connectivity experiments against alternative branches. Record the inputs and failure examples in the Notebook. Show ties and incomparable tests explicitly. Ask for human approval when an option has high reversal cost or displaces existing choices. An optional loopback-only OpenAI reviewer can challenge the results on request. Its suggestions have no authority to change the project.

## 0020 — Generate a decision tree from a project brief

**Accepted · 2026-12-12**

Start local projects with a brief. GPT-6.1 Terra proposes options and classifies reversal risk. Purple selects the recommended option for reversible decisions and waits for the user on critical ones. These classifications are model judgments and users can override defaults.

Generate one layer of consequences for both alternatives up front. Keep answers and later extensions keyed to the selected path. This makes switching branches instant and preserves previous work. Sibling branches remain independent. Further generation sends only the brief and the ancestor path and shares the persistent 100-attempt allowance with AI reviews. Keep the game compiler and static demo separate until generated decisions can drive a runtime.

## 0021 — Stream browser game drafts into a running player

**Accepted · 2026-12-12**

Start with a playable browser game and an HTML draft before the first decision. Let Terra select multiple options in one request from a catalogue derived from the game compiler. Apply streamed choices to a temporary preview. Save drafts only on completion and keep consequential approvals in the existing decision flow. A stopped stream leaves the saved game unchanged.

This reuses the platformer and isometric runtimes, including keyboard controls, experiments and exports. A custom option uses an existing playable preset. New mechanics still need implementation. Keep earlier project graphs separately and offer to reuse their brief.

## 0022 — Let the brief define mechanics and questions

**Accepted · 2026-12-12**

The preset catalogue restricted every game to two genres. New local projects start from a brief and generate a playable first version before requiring answers. Each explicit answer can introduce child questions. Keep answers keyed to their parent branch. Let chat revise multiple parts of the game. Ask before applying incidental changes to critical choices. Preserve the previous preset project separately.

Terra returns JavaScript modules for a fixed canvas, keyboard and pointer interface. Revisions replace modules by ID. Run source in a dedicated worker inside an opaque sandboxed iframe, block network requests through the player policy and terminate stalled frames. Check the first frame before saving a generated revision. This checks startup only. Mechanics, playability and branch consistency still need testing. Generation takes longer than selecting a preset, resets play state on code changes and is limited by the per-request context and shared trial budget.

## 0023 — Separate visitor keys from development credentials

**Accepted · 2026-12-12**

The production application calls OpenAI directly with the visitor’s own key. Only loopback development builds can use the local server key. A saved browser credential overrides the local server and fails closed when locked. Keep credentials outside project records, generated players, prompts and exports.

Encrypt browser keys with AES-GCM and a passphrase-derived key. Store the encrypted value locally and keep unlocked credentials in tab memory. Same-origin code, extensions and compromised devices remain risks. Use Keychain for local development. Scan staged files locally, Git history in CI and public output during builds.

## 0024 — Let the brief choose the renderer

A fixed Canvas API limited the games a brief could express. Auto lets the model choose Canvas or Three.js. The author can specify a renderer or explicitly rebuild an existing project. The player loads the bundled Three.js core only for 3D and embeds it in downloaded games. This adds weight to 3D exports and requires worker WebGL2 support. A successful first frame still needs playtesting.

## 0025 — Delegate a focused branch and question its defaults

Deep projects need a way to narrow attention and hand off reversible choices. Bullets focus a subtree and breadcrumbs preserve the path. Purple checks the active branch after every revision and pauses at any open critical choice. Delegation accepts only the recommended reversible answer and rejects edits to other answers. Risk classification depends on model judgment. Six revisions per batch bound automatic spending and share one undo point.

The model can propose trade-offs and a falsifiable test from the current game. The user can inspect the simulation and run 100 paired trials per option in an isolated worker. Show the assumptions, threshold, means and pass counts. A model can omit the very difference being tested, so flag ties and offer a different metric. These results describe the simulation only.

## 0026 — Start with the creator’s intent and follow dependencies

**Accepted · 2026-12-13**

Jump timing and camera choices appeared before the player promise or first release had been discussed. Start the interview with vision, scope and implementation. Open one question at a time and ask the model to challenge an assumption, recommend a path and explain what could change that recommendation. Keep the first playable version provisional. Existing projects can add these questions explicitly.

Use the parent answer for outline placement. Store other dependencies by decision ID with a reason. A change can sharpen open questions, but chosen answers and linked drafts stay visible for review. Traverse dependencies once per change, including cycles. Delegation pauses for review. The model can miss links, so the creator can also add or remove them in Connections.

## 0027 — Work on other aspects alongside the game

**Accepted · 2026-12-13**

An audience decision can shape both the game and its launch. A named aspect has its own outline and chat history with access to the same brief, game code and active decisions. Planning requests cannot replace the playable modules. Store editable Markdown artefacts with their aspect and source links in the project. Save drafts locally and export them individually. This supports text work such as store copy and playtest plans. The creator still needs to check claims and update drafts after a change.

## 0028 — Switch to a third-person temple from Game type

**Accepted · 2026-12-16**

The platformer’s restart rule is a small detail. Changing its parent Game type should replace that whole line of questions and produce a different playable experience in the same project.

Add a third Little Worlds preset using the browser’s Three.js runtime. Chasm changes the setting, Crossing changes the playable surfaces and Temple gate can open a side route for a second seal. The existing keyboard, touch, compilation and offline export paths run the same game. Saved custom game types move one slot in version 3 so their existing selections survive.

The fixed chase camera and a short course make the jumps reproducible. This preset supports its authored choices only. Its experiment tests landing positions and cannot judge route finding or the difficulty of collecting the seals.

## 0029 — Let release decisions shape the playable game

**Accepted · 2026-12-17**

A game can have a short first run and still need persistent decisions about the next one. Keep a Publish view alongside Design. The creator chooses solo, guests or returning players, score visibility, ranking and the integer fields carried across checkpoints. Show the effective choices beside a temporary preview. Keep inactive settings in the project. A focused follow-up can request a specific detail without changing game code.

Ship a static HTML file for local play. Shared scores or cross-device profiles require a separate Node export with a persistent file. The host owns identity and storage. Game code stays inside a sandboxed worker and receives only selected checkpoint values. Scores are self-reported and suitable for casual games. A private player code trades recovery and moderation features for a small deployment with no mail service. No game export needs a model key.

## 0030 — Show the consequences of a decision before applying it

**Accepted · 2026-12-17**

A detailed game brief can already contain settled decisions. Show explicit excerpts as editable answers and start the interview on the first unresolved question. Show a pending answer immediately and stream its follow-ups in place. Keep the saved project unchanged until generation and first-frame checks succeed.

Offer branch tools on hover, keyboard focus and touch. Preview the impact on known branches and linked drafts before switching. Play variants from the same saved project. Keep trial builds in memory and adopt the selected build only on request. Starfall can do this locally. A generated alternative can cost one model request and starts a new run. The preview cannot predict new dependencies the next generation may introduce.

Keep release choices on compact rows where they fit. Preserve touch targets and wrap controls on small screens.

## 0031 — Select the build model separately

Keep the existing interview model for interactive decisions. Allow the operator to set VITE_COMPILER_MODEL for the first playable build, renderer conversions and explicit compilation. This public model ID must support OpenAI Responses streaming and strict structured output. The server ignores client model overrides. Preserve the existing fallback and output ceiling until quality and cost have been measured.

## 0032 — Batch generated game choices against the last working build

Keep the graph and linked review flags in the browser. Capture the active Game answers before the first local edit. Diff by decision ID, including branch removals and restorations. Preserve the baseline through reload and failed first frames. Accepting a compile clears it. Keep the full-context interview available for adaptive questions and dependency analysis. A delta can miss a constraint that the current code does not express.

Send the existing modules because requests are stateless and code fragments share scope. Compare the serialized input against the same request with active decisions and recent chat. Show provider-reported tokens separately. The graph may be a small share of total cost when code or generated output dominates.

## 0033 — Measure Studio costs across attempts

Keep the brief, engine and code ahead of the decision changes so repeated prefixes can benefit from provider caching. A changed module can invalidate the rest of the prefix. Show actual cached tokens and count reported attempts even when generation stops early or the player rejects the result. Store aggregates and user-entered rates per returned model in tab session storage, outside project undo and export. Unreported charges and nonstandard pricing remain visible only through the provider.
