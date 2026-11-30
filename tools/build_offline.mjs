// Packs three.js and every game module into one classic script, skg.bundle.js,
// so index.html works from file:// with no server and no internet.
// Usage (from the project folder): npm install && npm run build
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
await build({
  entryPoints: [join(root, 'main.js')],
  outfile: join(root, 'skg.bundle.js'),
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  legalComments: 'eof',
  logLevel: 'info',
});
