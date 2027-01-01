import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { pages, places, sitemap, slug, view } from './pages.ts';

test('every landmark has a page of its own with a picture and a way into the city', () => {
  const all = pages();
  assert.equal(all.length, places.length + 1);
  assert.equal(new Set(all.map(p => p.path)).size, all.length);
  for (const l of places) {
    assert.match(slug(l.name), /^[a-z0-9-]+$/);
    assert.match(view(l), /^-?\d+(,-?\d+){4}$/);
    assert.ok(existsSync(new URL(`../../public/places/${slug(l.name)}.jpg`, import.meta.url)), l.name);
  }
  assert.equal(sitemap(['/', '/a/']).match(/<loc>/g)!.length, 2);
});

test('a page tells where its facts come from and that the museum is closed', () => {
  const page = (name: string) => pages().find(p => p.path === `/places/${slug(name)}/`)!.html;
  assert.match(page('Государственный музей истории Темуридов'), /Закрыт на реконструкцию с 25 февраля 2026 года.*Источники: <a href="https:\/\/en\.wikipedia\.org/s);
  assert.doesNotMatch(page('Музей Олимпийской славы'), /Закрыт/);
});

test('quotes in names do not break the markup', () => {
  for (const { html } of pages()) assert.ok(!/content="[^"]*"[^ >]/.test(html));
});
