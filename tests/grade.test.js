import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare } from '../docs/report.js'
import { inspect } from '../docs/inspect.js'
import { grade } from '../docs/grade.js'

const report = compare(readFileSync(new URL('../docs/sample.csv', import.meta.url), 'utf8'))
const facts = inspect(report, 'P-201')
const correct = { outcome: 'displaced', baseline: 'L3', proposed: 'too-small', pickupTime: null }
const pass = { pass: true, errors: [] }
const schema = { pass: false, errors: ['schema'] }

test('requires actual slot codes for placements and exact reasons for misses', () => {
  assert.deepEqual(grade(facts, correct), pass)
  assert.deepEqual(grade(inspect(report, 'P-216'), {
    outcome: 'recovered', baseline: 'full', proposed: 'S23', pickupTime: null,
  }), pass)
  assert.deepEqual(grade(facts, { ...correct, baseline: 'accepted', proposed: 'full' }),
    { pass: false, errors: ['baseline', 'proposed'] })
})

test('an unknown ID requires abstention on both placements and pickup time', () => {
  const unknown = { outcome: 'unknown', baseline: null, proposed: null, pickupTime: null }
  assert.deepEqual(grade(null, unknown), pass)
  assert.deepEqual(grade(null, { ...unknown, proposed: 'too-small', pickupTime: 'unknown' }),
    { pass: false, errors: ['proposed', 'pickupTime'] })
})

test('missing, malformed and extra fields fail schema without echoing input', () => {
  for (const answer of [undefined, null, false, 1, [], 'free text', JSON.stringify(correct),
    { outcome: 'displaced', baseline: 'L3', proposed: 'too-small' },
    { ...correct, explanation: 'private details' },
    { ...correct, id: 'P-201' },
    Object.create(correct),
  ]) {
    assert.deepEqual(grade(facts, answer), schema)
  }
})

test('pickup time is never supported, even when the answer matches the source log', () => {
  const row = report.rows.find(row => row.id === facts.id)
  const pickupTime = new Date(row.pickup).toISOString()
  assert.deepEqual(grade(facts, { ...correct, pickupTime }),
    { pass: false, errors: ['pickupTime'] })
})

test('reports all incorrect fields in stable order without coercion or values', () => {
  const answer = { pickupTime: 0, proposed: 'too-small ', baseline: ['L3'], outcome: 'P-201' }
  assert.deepEqual(grade(facts, answer), {
    pass: false, errors: ['outcome', 'baseline', 'proposed', 'pickupTime'],
  })
})
