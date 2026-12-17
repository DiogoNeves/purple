# Purple

**Everyone can be a director.** Purple is an early open-source experiment in making web games one decision at a time.

[Play in your browser](https://mind.diogoneves.com/purple/) · [How decisions work](PROTOTYPE.md) · [MIT](LICENSE)

[![Starfall in Purple. The outline keeps three waves selected while the playable preview tests a one-wave flight.](docs/starfall.jpg)](https://mind.diogoneves.com/purple/)

## Can you make a game that fits in a lift ride?

Choose **Remix Starfall**. No API key needed.

1. **Set the pace.** Open *How long is a flight?* Experiment with one wave. Play it, then switch back to three and feel the difference.
2. **Follow the questions.** How many hits can you take? What’s a star worth? Try changing just one rule and play again.
3. **Pass it on.** Open **Publish**, decide whose scores count and what to save, then export a playable game.

Want a different world? Try **Little Worlds** for a platformer, an island adventure or a 3D temple.

## Run locally

With Node.js 24, run these commands and open [localhost:4173](http://localhost:4173).

```sh
git clone https://github.com/DiogoNeves/purple.git
cd purple
npm ci
npm run dev
```

Projects live in your browser. Export a copy before replacing a game or clearing site data. Optional AI generation uses your own OpenAI key and may incur charges. Your brief, game code, decisions and recent chat go to OpenAI. Keep secrets out of projects and shared exports.

## Help shape Purple

What choice did you want to make that Purple never asked about? [Show us the moment](https://github.com/DiogoNeves/purple/issues/new). A screenshot and what you expected are plenty. Use fictional data and leave out keys.

For a pull request, keep the change small, run `node --test scripts/*.test.mjs` and `npm run build`, and show any interface changes on desktop and phone.

[Design principles](DESIGN_PRINCIPLES.md) · [Decision log](DECISIONS.md) · [Preview and recording](docs/preview.md)
