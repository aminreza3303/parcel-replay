import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const run = (...args) => spawnSync(process.execPath, ['cli.js', 'docs/sample.csv', ...args], {
  cwd: fileURLToPath(new URL('../', import.meta.url)), encoding: 'utf8'
})

test('one-parcel queries report the selected hardware policy without leaking other IDs', () => {
  const before = run('--parcel=P-201')
  const after = run('--parcel=P-201', '--min-large=6')
  for (const result of [before, after]) {
    assert.equal(result.status, 0)
    assert.deepEqual(result.stdout.match(/P-\d+/g), ['P-201'])
  }
  assert.equal(JSON.parse(before.stdout).proposed.reason, 'too-small')
  assert.equal(JSON.parse(after.stdout).proposed.slot, 'L9')
})

test('bad requests never fall back to a bulk audit', () => {
  for (const args of [['--parcel=unknown'], ['--parcel='], ['--parcel=P-201', '--audit'],
    ['--parcel=P-201', '--parcel=P-216'], ['--min-large=2.5']]) {
    const result = run(...args)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
  }
})

test('summary and full audit remain separate output formats', () => {
  assert.equal(JSON.parse(run().stdout).net, 14)
  assert.equal(run('8', 'SML', '--min-large=6', '--audit').stdout.trim().split('\n').length, 267)
})
