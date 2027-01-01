import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import config from '../cloudflare.config.ts';

const worker = 'zudo-led-lamp-docs';
const repository = 'Takazudo/zudo-led-lamp';
const sha = process.env.GITHUB_SHA;

export function checkRemote(deployment, version, count) {
  assert.equal(deployment.versions.length, 1, 'Traffic split');
  assert.equal(deployment.versions[0].percentage, 100);
  assert.equal(deployment.versions[0].version_id, version.id, 'Unpublished version');
  // Only the operator-confirmed, untouched dashboard template may lack a SHA.
  if (deployment.id === 'a9ff0ffe-562b-4e6a-86fb-7f3f5f682f2e') {
    assert.equal(count, 1);
    assert.equal(deployment.source, 'dash_template');
    assert.equal(version.id, '26bc173c-a108-471c-ba58-d870c103d007');
    assert.equal(version.number, 1);
    assert.equal(version.metadata.source, 'dash');
    return null;
  }
  assert.equal(deployment.source, 'cf_cli');
  assert.equal(version.metadata.source, 'cf_cli');
  assert.equal(deployment.annotations?.['workers/triggered_by'], 'deployment');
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
    assert(response.ok, 'Worker lookup failed for ' + path + ' HTTP ' + response.status);
    const data = await response.json();
    assert(data.success);
    return data.result;
  };
  const latest = async () => {
    const [{ deployments }, { items }] = await Promise.all([api('/deployments'), api('/versions')]);
    assert(deployments[0]?.id && items[0]?.id);
    return { deployment: deployments[0], version: items[0], count: deployments.length };
  };
  const { deployment, version, count } = await latest();
  const previous = checkRemote(deployment, version, count);
  assert.notEqual(previous, sha, 'Already deployed');
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  if (previous !== null) git('merge-base', '--is-ancestor', previous, sha);
  checkMain(git('rev-parse', 'HEAD'), sha);
  checkMain(readFileSync('doc/dist/revision.txt', 'utf8').trim(), sha);
  checkMain(git('ls-remote', '--exit-code', 'https://github.com/' + repository + '.git',
    'refs/heads/main').split('\t')[0], sha);
  execFileSync('pnpm', ['exec', 'cf', 'deploy', '--prebuilt', '--no-provision',
    '--message', worker + ' ' + sha], { stdio: 'inherit' });
  const after = await latest();
  assert.notEqual(after.deployment.id, deployment.id);
  assert.equal(checkRemote(after.deployment, after.version, after.count), sha);
  console.log(worker, after.deployment.id, after.version.id, sha);
}

if (import.meta.main) await deploy();
