import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { relative, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import config from '../cloudflare.config.ts';

const origin = 'https://zudo-led-lamp.zudolab.dev';
const dist = 'doc/dist';
const output = '.cloudflare/output/v1/workers/default';
const file = path => readFileSync(join(dist, path));
const json = path => JSON.parse(readFileSync(path));
function files(root) {
  return readdirSync(root, { recursive: true, withFileTypes: true }).flatMap(entry => {
    assert(entry.isFile() || entry.isDirectory(), entry.name);
    return entry.isFile() ? [relative(root, join(entry.parentPath, entry.name))] : [];
  }).sort();
}

assert.deepEqual(config.worker, {
  name: 'zudo-led-lamp-docs', compatibilityDate: '2027-01-01',
  observability: { enabled: true },
  workersDev: false, previewUrls: false,
  assets: { htmlHandling: 'auto-trailing-slash', notFoundHandling: '404-page' },
});
assert.deepEqual(json(output + '/worker.config.json'), config.worker);
const paths = files(dist);
assert.deepEqual(files('.cloudflare/output'), [
  'v1/config.json', 'v1/workers/default/worker.config.json',
  ...paths.map(path => 'v1/workers/default/assets/' + path),
].sort());
const fixed = [
  'index.html', 'docs/project/index.html', '404.html', 'revision.txt',
  'robots.txt', 'llms.txt', 'llms-full.txt', '__zfb/routes.json', 'search-index.json',
  'theme-packs/index.json', 'theme-packs/graphite/meta.json', 'theme-packs/graphite/pack.css',
];
for (const path of fixed) assert(paths.includes(path), path);
for (const path of paths) {
  assert(fixed.includes(path) || /^assets\/(?:styles|islands)[\w.-]*\.(?:css|m?js|wasm)$/.test(path), path);
  assert(file(path).length > 0 && file(path).equals(readFileSync(join(output, 'assets', path))), path);
}
assert.match(process.env.GITHUB_SHA, /^[a-f0-9]{40}$/);
assert.equal(file('revision.txt').toString(), process.env.GITHUB_SHA + '\n');
assert.match(file('404.html').toString(), /<title>Page Not Found/);
const page = file('docs/project/index.html').toString();
assert(page.includes(origin + '/docs/project'));
const assets = [...page.matchAll(/(?:src|href)=["']?\/(assets\/[\w.-]+)/g)].map(match => match[1]);
for (const ext of ['.js', '.css']) assert(assets.some(path => path.endsWith(ext)));
for (const path of assets) assert(paths.includes(path), path);
console.log('Verified', paths.length, 'static files');

if (process.argv.includes('--live')) {
  const probes = [
    ['/', 'index.html'], ['/docs/project/', 'docs/project/index.html'],
    ['/missing-' + process.env.GITHUB_SHA + '/', '404.html', 404],
    ...['revision.txt', 'theme-packs/graphite/pack.css', ...assets].map(path => ['/' + path, path]),
  ];
  for (const delay of [0, 2, 4, 8, 16, 32]) {
    await sleep(delay * 1000);
    try {
      for (const [url, path, status = 200] of probes) {
        const response = await fetch(origin + url, { redirect: 'error', signal: AbortSignal.timeout(12000) });
        assert.equal(response.status, status, url);
        assert(file(path).equals(Buffer.from(await response.arrayBuffer())), url);
        console.log(status, origin + url, file(path).length, "bytes matched");
      }
      console.log('Live revision verified', process.env.GITHUB_SHA);
      break;
    } catch (error) {
      if (delay === 32) throw error;
      console.warn(error.message);
    }
  }
}
