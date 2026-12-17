# Preview and capture

## Codex Cloud

Create a private [Codex Cloud environment](https://learn.chatgpt.com/docs/environments/cloud-environments) named **Purple Prototype** and select **DiogoNeves/purple-prototype**. Use Node 24, the version in `.nvmrc`. The app requires no credentials or environment variables.

Use this as the install script from the repository checkout:

```sh
bash scripts/setup-cloud.sh
```

The script installs the locked npm dependencies, Chromium and its Linux dependencies, then builds the app.

Use the following instructions for startup:

> From the Purple repository, start `npm run dev -- --host 0.0.0.0` in the private cloud environment. Verify that `http://127.0.0.1:4173/#little-worlds` returns the Little Worlds page. Configure the private HTTP Preview for port **4173** and surface its link. If a forwarded hostname triggers Vite's host check, allow that exact hostname with `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS`.

For a first smoke check, run `PREVIEW_URL=http://localhost:4173 npm run capture`. The capture exercises keyboard focus, zooming, creation of a preset-based option, switching game type, compiling the adventure, collecting a gem, and trying the phone controls.

Ask for a capture of the interaction you want to inspect. For the starting flow, run:

```sh
npm run capture
```

The command starts a temporary Vite server on 4173 and saves screenshots, a WebM and a sample Notebook export in `captures/`. If the dev server is already running, use `PREVIEW_URL=http://localhost:4173 npm run capture`. Locally install Chromium with `npx playwright install chromium` if necessary. The recordings are silent. Share the capture as an artifact rather than adding every iteration to Git.

## GitHub Pages

When publishing the repository, select **GitHub Actions** under **Settings → Pages → Build and deployment → Source**. The Pages workflow builds and publishes `dist/` on pushes to `main`. The deployment job reports the live URL. Use this link for a stable phone and desktop demo.

The static build can also be deployed to another host by serving `dist/`.
