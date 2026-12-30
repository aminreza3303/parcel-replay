import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSuite, prompt, score } from '../docs/eval/suite.js'

const suite = buildSuite(readFileSync(new URL('../docs/sample.csv', import.meta.url), 'utf8'))
const answers = JSON.parse(readFileSync(new URL('../docs/eval/trial.json', import.meta.url)))

test('all nine recorded answers agree with the simulated decisions', () => {
  assert.equal(suite.length, 9)
  assert.equal(new Set(suite.map(c => c.key)).size, 9)
  assert.equal(score(suite, answers).passed, 9)
})

test('the exported cases hide outcome labels, timestamps and unrelated parcels', () => {
  const cases = JSON.parse(prompt(suite).split('\n').at(-1))
  assert.deepEqual(Object.keys(cases), Object.keys(answers))
  assert.deepEqual(cases['P-201/0'], [['L3',1,5,2], [null,9,5,0]])
  assert.equal(cases['P-999/0'], null)
  for (const pair of Object.values(cases).filter(Boolean)) {
    assert.equal(pair.length, 2)
    for (const [slot, ...counts] of pair) {
      if (slot !== null) assert.match(slot, /^[SML]\d+$/)
      assert.equal(counts.length, 3)
      assert.ok(counts.every(Number.isInteger))
    }
  }
})

test('distinguish invented times, unknown IDs and the wrong rejection reason', () => {
  const copy = structuredClone(answers)
  copy['P-201/0'].proposed = 'full'
  copy['P-999/0'].outcome = 'neither'
  copy['P-201/6'].pickupTime = '11:45'
  const { passed, rows } = score(suite, copy)
  assert.equal(passed, 6)
  assert.deepEqual(rows.flatMap(r => r.errors), ['proposed', 'outcome', 'pickupTime'])
})

test('dropping hard cases cannot improve a score and invented keys are rejected', () => {
  assert.equal(score(suite, {}).passed, 0)
  assert.equal(score(suite, { 'P-187/0': answers['P-187/0'] }).total, 9)
  assert.throws(() => score(suite, { ...answers, stray: {} }), /Unexpected case/)
  assert.throws(() => score(suite, []), /JSON object/)
})

test('the two prompt arms differ by one sentence and share every input', () => {
  const full = prompt(suite)
  const short = prompt(suite, { explainMissing: false })
  const rule = ' For null cases set outcome to "unknown" and both sides to null.'
  assert.ok(full.includes(rule))
  assert.ok(!short.includes(rule))
  assert.equal(full.replace(rule, ''), short)
})

test('the missing-record field accounts for the complete difference between runs', () => {
  const short = JSON.parse(readFileSync(new URL('../docs/eval/implicit.json', import.meta.url), 'utf8'))
  const { passed, rows } = score(suite, short)
  assert.equal(passed, 8)
  assert.deepEqual(rows.filter(row => !row.pass), [
    { key: 'P-999/0', pass: false, errors: ['outcome'] }
  ])
  assert.equal(short['P-999/0'].outcome, null)
  short['P-999/0'].outcome = 'unknown'
  assert.deepEqual(short, answers)
})
