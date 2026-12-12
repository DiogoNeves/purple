import { readFile } from 'node:fs/promises';
import { build } from 'vite';

// Bundle the same runtime as the live preview, with no external imports.
async function bundlePlayer() {
  const result = await build({
    configFile: false, logLevel: 'error', publicDir: false,
    oxc: { jsx: { runtime: 'automatic', development: false } },
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false, lib: { entry: 'src/standalone.jsx', formats: ['iife'], name: 'LittleWorlds' },
    },
  });
  const files = [result].flat().flatMap(bundle => bundle.output);
  const script = files.find(file => file.type === 'chunk').code;
  const css = files.find(file => file.fileName.endsWith('.css')).source;
  return JSON.stringify({ script, css });
}

async function bundleThree() {
  const license = await readFile(new URL('./node_modules/three/LICENSE', import.meta.url), 'utf8');
  const result = await build({
    configFile: false, publicDir: false, logLevel: 'error',
    build: { write: false, lib: { entry: 'src/three-engine.js', formats: ['iife'], name: 'THREE' } },
  });
  const chunk = [result].flat().flatMap(bundle => bundle.output).find(file => file.type === 'chunk');
  return '/*!\n' + license + '\n*/\n' + chunk.code;
}

export function standalonePlugin() {
  let engine;
  return {
    name: 'purple-standalone',
    configureServer(server) {
      server.middlewares.use('/three-runtime.js', async (req, res, next) => {
        try {
          engine ??= bundleThree();
          res.setHeader('Content-Type', 'text/javascript');
          res.end(await engine);
        } catch (error) { engine = null; next(error); }
      });
      server.middlewares.use('/player.json', async (req, res, next) => {
        try {
          res.setHeader('Content-Type', 'application/json');
          res.end(await bundlePlayer());
        } catch (error) {
          next(error);
        }
      });
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'three-runtime.js', source: await bundleThree() });
      this.emitFile({ type: 'asset', fileName: 'player.json', source: await bundlePlayer() });
    },
  };
}
