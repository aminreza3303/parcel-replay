import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const implicit = 'docs/eval/implicit.json'
const trial = 'docs/eval/trial.json'
const run = (...args) => spawnSync(process.execPath, ['scripts/compare.js', ...args], {
  cwd: root, encoding: 'utf8'
})

function fixture(t, text) {
  const dir = mkdtempSync(join(tmpdir(), 'parcel-compare-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'private-path.json')
  writeFileSync(file, text)
  return file
}

test('the first file is the baseline and only regressions block a valid run', () => {
  for (const [a, b, status, before, after, stableFail] of [
    [implicit, trial, 0, 8, 9, 0],
    [trial, implicit, 1, 9, 8, 0],
    [implicit, implicit, 0, 8, 8, 1]
  ]) {
    const result = run(a, b)
    assert.equal(result.status, status)
    assert.equal(result.stderr, '')
    const report = JSON.parse(result.stdout)
    assert.deepEqual([report.before, report.after, report.stableFail], [before, after, stableFail])
  }
})

test('a regression exits 1 even when a simultaneous improvement keeps the score flat', t => {
  const candidate = JSON.parse(readFileSync(join(root, trial), 'utf8'))
  candidate['P-201/6'].pickupTime = 'private-answer'
  const result = run(implicit, fixture(t, JSON.stringify(candidate)))
  assert.equal(result.status, 1)
  assert.equal(result.stderr, '')
  assert.doesNotMatch(result.stdout, /private-answer/)
  const { before, after, improved, regressed, rows } = JSON.parse(result.stdout)
  assert.deepEqual([before, after, improved, regressed], [8, 8, 1, 1])
  assert.deepEqual(rows.find(row => row.change === 'regressed'), {
    key: 'P-201/6', change: 'regressed', errorsA: [], errorsB: ['pickupTime']
  })
})

test('usage, read, parse and batch errors exit 2 without exposing paths or input', t => {
  const malformed = fixture(t, 'private-answer')
  const unknown = fixture(t, '{"private-key":{}}')
  for (const args of [
    [], [trial], [trial, trial, trial], [trial, malformed + '.missing'],
    [malformed, trial], [trial, unknown], [fixture(t, '[]'), trial]
  ]) {
    const result = run(...args)
    assert.equal(result.status, 2)
    assert.equal(result.stdout, '')
    assert.doesNotMatch(result.stderr, /private-|parcel-compare-/)
    assert.ok(JSON.parse(result.stderr).error)
  }
})
