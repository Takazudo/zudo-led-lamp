import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import config from '../cloudflare.config.ts';

const worker = 'zudo-led-lamp-docs';
const repository = 'Takazudo/zudo-led-lamp';
const sha = process.env.GITHUB_SHA;

export function checkRemote(deployment, version) {
  assert.equal(deployment.versions.length, 1, 'Traffic split');
  assert.equal(deployment.versions[0].percentage, 100);
  assert.equal(deployment.versions[0].version_id, version.id, 'Unpublished version');
  assert.equal(deployment.source, 'api');
  const message = version.annotations?.['workers/message'] ?? '';
  assert.match(message, /^zudo-led-lamp-docs [a-f0-9]{40}$/, 'Unknown deployment');
  return message.split(' ')[1];
}

export function checkMain(head, expected) {
  assert.match(expected, /^[a-f0-9]{40}$/);
  assert.equal(head, expected, 'Stale main revision');
}

async function deploy() {
  assert.equal(process.env.GITHUB_REPOSITORY, repository);
  assert.equal(process.env.GITHUB_EVENT_NAME, 'push');
  assert.equal(process.env.GITHUB_REF, 'refs/heads/main');
  assert.equal(config.worker.name, worker);
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  assert(/^[a-f0-9]{32}$/.test(account) && process.env.CLOUDFLARE_API_TOKEN);
  const api = async path => {
    const response = await fetch(
      'https://api.cloudflare.com/client/v4/accounts/' + account + '/workers/scripts/' + worker + path,
      { headers: { Authorization: 'Bearer ' + process.env.CLOUDFLARE_API_TOKEN },
        redirect: 'error', signal: AbortSignal.timeout(15000) },
    );
    assert(response.ok, 'Worker lookup failed');
    const data = await response.json();
    assert(data.success);
    return data.result;
  };
  const latest = async () => {
    const [{ deployments }, { items }] = await Promise.all([api('/deployments'), api('/versions')]);
    assert(deployments[0]?.id && items[0]?.id);
    return { deployment: deployments[0], version: items[0] };
  };
  const { deployment, version } = await latest();
  const previous = checkRemote(deployment, version);
  assert.notEqual(previous, sha, 'Already deployed');
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  git('merge-base', '--is-ancestor', previous, sha);
  checkMain(git('rev-parse', 'HEAD'), sha);
  checkMain(readFileSync('doc/dist/revision.txt', 'utf8').trim(), sha);
  checkMain(git('ls-remote', '--exit-code', 'https://github.com/' + repository + '.git',
    'refs/heads/main').split('\t')[0], sha);
  execFileSync('pnpm', ['exec', 'cf', 'deploy', '--prebuilt', '--no-provision',
    '--message', worker + ' ' + sha], { stdio: 'inherit' });
  const after = await latest();
  assert.notEqual(after.deployment.id, deployment.id);
  assert.equal(checkRemote(after.deployment, after.version), sha);
}

if (import.meta.main) await deploy();
