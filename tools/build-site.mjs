import { cp, mkdir, readdir, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const output = new URL('_site/', root);
await mkdir(output, { recursive: true });
for (const directory of ['src', 'assets']) {
  await cp(new URL(directory, root), new URL(directory, output), { recursive: true });
}
for (const file of await readdir(root)) {
  if (file === 'index.html' || file.endsWith('.css')) {
    await cp(new URL(file, root), new URL(file, output));
  }
}
await writeFile(new URL('.nojekyll', output), '');
console.log('Prepared _site: game HTML, styles, code and assets.');
