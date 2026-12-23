import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pipoca } from './src/pipoca.js';
const test = process.argv.includes('--test'), out = test ? '.test' : '.';
mkdirSync(out, { recursive: true });
await build({
  entryPoints: { app: 'src/main.js' }, bundle: true, minify: !test, format: 'esm', target: 'es2022', outdir: out,
  loader: { '.woff2': 'file' }, assetNames: '[name]', logLevel: 'info',
  define: {
    __DEBUG__: String(test),
    __BROKERS__: JSON.stringify(test ? ['ws://127.0.0.1:8899'] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt']),
  },
});
// versão no endereço: o celular não fica preso no arquivo antigo depois de uma atualização
const v = createHash('sha256').update(readFileSync(out + '/app.js')).update(readFileSync(out + '/app.css')).digest('hex').slice(0, 8);
writeFileSync(out + '/index.html', readFileSync('src/index.html', 'utf8').replace('"app.css"', `"app.css?v=${v}"`).replace('"app.js"', `"app.js?v=${v}"`));
writeFileSync(out + '/icon.svg', pipoca.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
writeFileSync(out + '/.nojekyll', '');
// Cópia em docs/: o link funciona com o Pages apontado para a raiz ou para /docs.
if (!test) {
  mkdirSync('docs', { recursive: true });
  for (const f of ['index.html', 'app.js', 'app.css', 'baloo-2-latin-wght-normal.woff2', 'icon.svg', '.nojekyll']) copyFileSync(f, 'docs/' + f);
}
