// Run in separate processes to ensure that the page builds reproducibly.
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const file=name=>fileURLToPath(new URL('../'+name,import.meta.url));
function run(name){
  const child=spawnSync(process.execPath,[file(name)],{stdio:'inherit',windowsHide:true});
  if(child.error) throw child.error;
  if(child.status!==0) process.exit(child.status||1);
}
run('scripts/build.mjs');
const initial=readFileSync(file('dist/index.html'));
run('scripts/build.mjs');
assert.ok(initial.equals(readFileSync(file('dist/index.html'))),'Non-deterministic build');
run('tests/data.mjs');
console.log('PASS - repeat build and data tests');
