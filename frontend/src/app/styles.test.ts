import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const read = (file: string) => readFileSync(file, 'utf8');

test('whatever the first screen shows is styled by the sheets that come with it', () => {
  // A button once was invisible until the part its sheet belonged to had been opened.
  const seen = new Set<string>();
  let sheets = '';
  // The city is loaded by main.tsx with import(), which this walk does not follow: it starts from the city itself too.
  for (const todo = ['frontend/src/app/main.tsx', 'frontend/src/app/city.tsx']; todo.length; ) {
    const file = todo.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const [, from] of read(file).matchAll(/^(?:import|export)\s+(?:[^'"]*from\s+)?['"](\.[^'"]+)['"]/gm)) {
      const path = join(dirname(file), from);
      if (path.endsWith('.css')) sheets += read(path);
      else if (path.startsWith('frontend/src/') && existsSync(path)) todo.push(path);
    }
  }
  const names = [...seen].flatMap(file => [...read(file).matchAll(/className="([^"]+)"/g)].flatMap(([, list]) => list.split(' ')));
  assert.ok(names.length > 30);
  for (const name of names) assert.match(sheets, new RegExp(`\\.${name}\\b`), `.${name} has no style yet when the page opens`);
});
