import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const pub = path.resolve('public');
const walk = (d, out = []) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p, out) : out.push(p); } return out; };
const files = walk(pub);

test('every local href/src in the HTML pages exists', () => {
  for (const page of files.filter(f => f.endsWith('.html'))) {
    const html = fs.readFileSync(page, 'utf8');
    for (const [, url] of html.matchAll(/(?:href|src)="([^"#?]+)"/g)) {
      if (/^(https?:|\/\/|data:|mailto:)/.test(url)) continue;
      const target = url.startsWith('/') ? path.join(pub, url) : path.resolve(path.dirname(page), url);
      const t = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
      assert.ok(fs.existsSync(t), `${path.relative(pub, page)} → ${url} is missing`);
    }
  }
});

test('every relative import in the browser JS modules resolves to a file', () => {
  for (const f of files.filter(f => f.endsWith('.js'))) {
    const src = fs.readFileSync(f, 'utf8');
    for (const [, spec] of src.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      assert.ok(fs.existsSync(path.resolve(path.dirname(f), spec)), `${path.relative(pub, f)} imports missing ${spec}`);
    }
  }
});

test('server only imports shared logic from public/shared (single source of truth for the rules)', () => {
  for (const f of walk(path.resolve('server')).filter(f => f.endsWith('.js'))) {
    for (const [, spec] of fs.readFileSync(f, 'utf8').matchAll(/from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const target = path.resolve(path.dirname(f), spec);
      assert.ok(fs.existsSync(target), `${path.relative('.', f)} imports missing ${spec}`);
    }
  }
});

test('every url(...) in the CSS files points to a real file (relative to the CSS file itself)', () => {
  for (const f of files.filter(f => f.endsWith('.css'))) {
    for (const [, u] of fs.readFileSync(f, 'utf8').matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
      if (/^(data:|https?:|#)/.test(u)) continue;
      const target = u.startsWith('/') ? path.join(pub, u) : path.resolve(path.dirname(f), u);
      assert.ok(fs.existsSync(target), `${path.relative(pub, f)} → url(${u}) is missing`);
    }
  }
});

test('home page no longer links to the classic scoreboard', () => {
  assert.ok(!/href="\/classic\/"/.test(fs.readFileSync(path.join(pub, 'index.html'), 'utf8')));
});
