# Purple prototype handoff

Read [AGENTS.md](../AGENTS.md), [the prototype goals](../PROTOTYPE.md), [the decision log](../DECISIONS.md), and [TODO.md](../TODO.md). Use [Preview and capture](preview.md) for the cloud setup and review artifacts.

## What works

The default Studio opens with a game brief or Remix Starfall. In Publish, try changing named guests to returning players and switching score visibility. Review the effective save fields beside the game. See the release section in PROTOTYPE.md for export and test steps. Use #little-worlds for the earlier fixture.

Little Worlds opens with Game type unanswered and the colour pixel art default selected. Try **Isometric adventure** under **Game type** to reveal its movement, island and quest questions. Answer the quest to design the next level or finish the adventure. Each new destination opens its own objective and hazard decisions. The outline and preview apply drafts together. Compile guides you to missing answers and saves a playable build once they are complete. Playable examples on the preview let you try two finished routes. Choosing a follow-up saves the draft answers above it in that branch. Choosing **3D temple explorer** replaces the old questions with Chasm, Crossing and Temple gate. Try a jump across Broken pillars, or walk across the bridge. The phone layout stacks decisions and play and has a directional pad for the adventure. Click a bullet to zoom and use breadcrumbs to return. Escape returns from the preview to the last decision row.

**Add an option** creates a named variant based on a working preset. The browser saves options and decisions locally and rebuilds the preview from them on reload. Notebook exports the active choices and experiment evidence. Compile can download a standalone HTML game. Ask AI uses the optional local OpenAI endpoint documented in PROTOTYPE.md.

Use **All**, **Design**, and **Implementation** to change which questions are visible. Zoom into **Island layout** to see the same chosen layout alongside Trail visibility or Tree collision. Next question follows the active aspect.

## Next design session

Review the game-type branch, zooming, and option entry on desktop and phone. The app retains the inactive branch's choices when switching game type. The MADR research and the meaning of multiplayer remain open. The Notebook export is still a Markdown sketch.

## Starter prompt

> Continue the Purple prototype with me. Read AGENTS.md and docs/handoff.md. Run Little Worlds and open the HTTP preview on 4173. Start with the platformer and show how to turn it into an island adventure.
