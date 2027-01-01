import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../docs/stadium/', import.meta.url));

// A module missing from the list still loads, but only after the ones before it have arrived.
function modulesOf(file, found = new Set()) {
  for (const [, to] of readFileSync(file, 'utf8').matchAll(/^(?:import|export) [^;]*? from '(\.[^']+)';/gm)) {
    const next = normalize(join(dirname(file), to));
    if (!found.has(next)) modulesOf(next, found.add(next));
  }
  return found;
}

for (const page of ['index.html', 'seoul/index.html', 'suwon/index.html', 'jeonju/index.html', 'daegu/index.html', 'incheon/index.html', 'ulsan/index.html']) {
  test(`stadium/${page} fetches all its modules at once`, () => {
    const html = readFileSync(join(root, page), 'utf8');
    const folder = dirname(join(root, page));
    const listed = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(([, href]) => normalize(join(folder, href)));
    const entry = join(folder, html.match(/<script type="module" src="([^"]+)">/)[1]);
    const names = (list) => [...list].map((f) => relative(root, f)).sort();
    assert.deepEqual(names(listed), names(modulesOf(entry)));
  });
}
