import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { icon } from './game/ui-icons.mjs';

const markup = readFileSync(new URL('./game/index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('./game/app.mjs', import.meta.url), 'utf8');
const names = new Set([
  ...Array.from(markup.matchAll(/data-icon="(\w+)"/g), m => m[1]),
  ...Array.from(app.matchAll(/\bicon\('([^']+)'\)/g), m => m[1]),
]);

test('Every control and dialogue icon has a pixel sprite and leaves labelling to its button', () => {
  assert(names.has('settings') && names.has('check'));
  for (const name of names) {
    const sprite = icon(name);
    assert.match(sprite, /^<svg .*shape-rendering="crispEdges".*aria-hidden="true"/, name);
    assert.match(sprite, /<path fill="currentColor"/, name);
    assert(!sprite.includes('undefined'), name);
  }
});

test('Icon runs align to whole pixels and stay inside their view box', () => {
  for (const name of names) {
    const sprite = icon(name);
    const [, w, h] = sprite.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
    const paths = [...sprite.matchAll(/ d="([^"]+)"/g)];
    assert(paths.length > 0, name);
    for (const [, path] of paths) {
      const runs = [...path.matchAll(/M(\d+) (\d+)h(\d+)v1H(\d+)z/g)];
      assert.equal(runs.map(r => r[0]).join(''), path, name);
      for (const run of runs) {
        const [, x, y, length, left] = run.map(Number);
        assert(x === left && length > 0 && x + length <= w && y < h, name);
      }
    }
  }
});
