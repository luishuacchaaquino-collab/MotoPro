const { copyFileSync, cpSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const output = resolve(root, 'motopro-dist');
mkdirSync(output, { recursive: true });
for (const file of ['index.html', 'login.html']) {
  copyFileSync(resolve(root, file), resolve(output, file));
}
for (const folder of ['css', 'js', 'views']) {
  cpSync(resolve(root, folder), resolve(output, folder), { recursive: true });
}
