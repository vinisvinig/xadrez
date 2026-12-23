import { build } from 'esbuild';
import { copyFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pipoca } from './src/pipoca.js';
const test = process.argv.includes('--test'), out = test ? '.test' : 'docs';
mkdirSync(out, { recursive: true });
await build({
  entryPoints: { app: 'src/main.js' }, bundle: true, minify: !test, format: 'esm', target: 'es2022', outdir: out,
  loader: { '.woff2': 'file' }, assetNames: '[name]', logLevel: 'info',
  define: {
    __DEBUG__: String(test),
    __BROKERS__: JSON.stringify(test ? ['ws://127.0.0.1:8899'] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt']),
  },
});
copyFileSync('src/index.html', out + '/index.html');
writeFileSync(out + '/icon.svg', pipoca.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
writeFileSync(out + '/.nojekyll', '');
