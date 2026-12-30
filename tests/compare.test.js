import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSuite } from '../docs/eval/suite.js'
import { compareRuns } from '../docs/eval/compare.js'

const suite = buildSuite(readFileSync(new URL('../docs/sample.csv', import.meta.url), 'utf8'))
const answers = JSON.parse(readFileSync(new URL('../docs/eval/trial.json', import.meta.url)))
const implicit = JSON.parse(readFileSync(new URL('../docs/eval/implicit.json', import.meta.url)))

test('the recorded runs improve only the missing parcel outcome', () => {
  const { rows, ...counts } = compareRuns(suite, implicit, answers)
  assert.deepEqual(counts, {
    before: 8, after: 9, total: 9, improved: 1, regressed: 0, stablePass: 8, stableFail: 0
  })
  assert.deepEqual(rows.filter(row => row.change !== 'stablePass'), [
    { key: 'P-999/0', change: 'improved', errorsA: ['outcome'], errorsB: [] }
  ])
})

test('equal totals can hide both a fix and a regression across policies', () => {
  const pair = suite.filter(({ key }) => key.startsWith('P-201/'))
  const a = {
    'P-201/0': { ...answers['P-201/0'], proposed: 'full' },
    'P-201/6': answers['P-201/6']
  }
  const b = {
    'P-201/6': { ...answers['P-201/6'], pickupTime: '11:45' },
    'P-201/0': answers['P-201/0']
  }
  assert.deepEqual(compareRuns(pair, a, b), {
    before: 1, after: 1, total: 2, improved: 1, regressed: 1, stablePass: 0, stableFail: 0,
    rows: [
      { key: 'P-201/0', change: 'improved', errorsA: ['proposed'], errorsB: [] },
      { key: 'P-201/6', change: 'regressed', errorsA: [], errorsB: ['pickupTime'] }
    ]
  })
})

test('both runs retain the same case keys and missing answers fail on either side', () => {
  const a = { 'P-201/0': answers['P-201/0'] }
  const b = { 'P-216/0': answers['P-216/0'] }
  const result = compareRuns(suite, a, b)
  assert.deepEqual(result.rows.map(row => row.key), suite.map(row => row.key))
  assert.equal(result.stableFail, 7)
  assert.deepEqual(result.rows.slice(0, 3), [
    { key: 'P-201/0', change: 'regressed', errorsA: [], errorsB: ['schema'] },
    { key: 'P-216/0', change: 'improved', errorsA: ['schema'], errorsB: [] },
    { key: 'P-209/0', change: 'stableFail', errorsA: ['schema'], errorsB: ['schema'] }
  ])
})

test('unknown case keys and malformed batches are rejected on either side', () => {
  for (const [invalid, message] of [[{ stray: {} }, /Unexpected case/], [null, /JSON object/], [[], /JSON object/]]) {
    assert.throws(() => compareRuns(suite, invalid, answers), message)
    assert.throws(() => compareRuns(suite, answers, invalid), message)
  }
})

test('two failed answers keep their separate field and schema errors', () => {
  const unknown = suite.filter(({ key }) => key === 'P-999/0')
  const malformed = { 'P-999/0': 'invalid answer' }
  const incorrect = { 'P-999/0': implicit['P-999/0'] }
  const { rows } = compareRuns(unknown, malformed, incorrect)
  assert.deepEqual(rows, [
    { key: 'P-999/0', change: 'stableFail', errorsA: ['schema'], errorsB: ['outcome'] }
  ])
})
