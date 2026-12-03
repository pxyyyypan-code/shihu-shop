import { cp, mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const expectedRemote = 'https://github.com/pxyyyypan-code/shihu-shop.git';
function run(command, args, cwd = root, capture = false) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr || result.status}`);
  return capture ? result.stdout.trim() : '';
}
function git(args, cwd = root, capture = false) {
  const connection = ['-c', 'http.version=HTTP/1.1', '-c', 'http.postBuffer=524288000'];
  if (process.platform === 'win32') connection.push('-c', 'http.sslBackend=openssl');
  return run('git', [...connection, '-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', ...args], cwd, capture);
}
const remote = git(['remote', 'get-url', 'origin'], root, true);
if (remote !== expectedRemote) throw new Error('Unexpected origin; check the publishing repository before continuing.');
run(process.execPath, ['tools/run-tests.mjs']);
const sourceCommit = git(['rev-parse', '--short', 'HEAD'], root, true);
await mkdir(path.join(root, 'work'), { recursive: true });
const stage = await mkdtemp(path.join(root, 'work', 'pages-'));
git(['init', '-b', 'gh-pages'], stage);
git(['remote', 'add', 'origin', remote], stage);
// Reuse the source objects locally so the first Pages push need not upload the same assets again.
git(['fetch', '--depth=1', root, 'main'], stage);
git(['config', 'user.name', git(['config', 'user.name'], root, true)], stage);
git(['config', 'user.email', git(['config', 'user.email'], root, true)], stage);
if (git(['ls-remote', '--heads', 'origin', 'gh-pages'], stage, true)) {
  git(['fetch', '--depth=1', 'origin', 'gh-pages'], stage);
  git(['reset', '--mixed', 'FETCH_HEAD'], stage);
}
for (const directory of ['src', 'assets']) {
  await cp(path.join(root, directory), path.join(stage, directory), { recursive: true });
}
for (const file of await readdir(root)) {
  if (file === 'index.html' || file.endsWith('.css')) {
    await cp(path.join(root, file), path.join(stage, file));
  }
}
await writeFile(path.join(stage, '.nojekyll'), '');
git(['add', '-A'], stage);
if (git(['status', '--porcelain'], stage, true)) {
  git(['commit', '-m', `Publish game from ${sourceCommit}`], stage);
  git(['push', '-u', 'origin', 'gh-pages'], stage);
} else {
  console.log('The published game already matches the current files.');
}
console.log('Pages source: https://pxyyyypan-code.github.io/shihu-shop/ (allow deployment to finish)');
