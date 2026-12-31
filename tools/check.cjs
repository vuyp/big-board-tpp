'use strict';
// Run without the game. Parse modules as CommonJS but do not execute the loader.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const folder = path.resolve(__dirname, '..', 'big-board');
const manifest = require(path.join(folder, 'manifest.json'));
const index = fs.readFileSync(path.join(folder, 'payload.sha256'), 'utf8');
const files = new Set(index.trim().split('\n').map(line => line.slice(66)));
const scripts = [...files].filter(f => f.endsWith('.js'));
let links = 0;
for (const script of scripts) {
  const source = fs.readFileSync(path.join(folder, script), 'utf8');
  new vm.Script('(function (exports, require, module, __filename, __dirname) {\n' + source + '\n})', {filename:script});
  for (const [, request] of source.matchAll(/\brequire\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    const key = path.posix.normalize(path.posix.join(path.posix.dirname(script), request));
    const candidates = [key, key+'.js', key+'.json', key+'/index.js'];
    assert(candidates.some(c => files.has(c)), script + ' missing ' + request);
    links++;
  }
}
console.log(scripts.length, 'scripts and', links, 'case-sensitive imports checked');
const {stops} = require(path.join(folder, 'src/views'));
const refs = require(path.join(folder, 'src/reference')).archive();
const midterms = refs.frame(2026);
assert.equal(midterms.groups.get('usHouse').length, 435);
assert.equal(new Set(stops.map(view => view.key)).size, stops.length);
assert(stops.length >= 44);
const plan = require(path.join(folder, 'src/rundown')).planner();
const tape = require(path.join(folder, 'src/night26')).ledger(midterms, false, true);
const kinds = new Set();
let type = 'usSenate';
for (let t = 0; t <= 36000; t += 300) {
  const frame = tape.frame(t);
  const shot = plan.next({frame, type, watch:[], races:frame.groups.get(type)});
  assert(shot && frame.groups.has(shot.type), 'Unknown race at ' + t);
  if (shot.county) {
    const race = frame.races.find(r => r.id === shot.id);
    assert(frame.counties(race).some(r => r.id === shot.county && r.total), 'Unreported county');
  }
  type = shot.type;
  kinds.add(shot.kind);
}
for (const kind of ['national','race','county','projection']) assert(kinds.has(kind));
console.log(manifest.version.string, '2026 archive, studio guide and replay passed');

require('./elections.cjs');
require('./reporting.cjs');
require('./specials.cjs');
require('./maps.cjs');
