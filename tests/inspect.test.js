import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare } from '../docs/report.js'
import { inspect } from '../docs/inspect.js'

const csv = readFileSync(new URL('../docs/sample.csv', import.meta.url), 'utf8')
const report = compare(csv)

test('P-201 misses because none of the 14 free doors fit a large parcel', () => {
  assert.deepEqual(inspect(report, 'P-201'), {
    id: 'P-201', size: 'L', period: 'validation', outcome: 'displaced',
    baseline: { slot: 'L3', freeBefore: { S: 1, M: 5, L: 2 }, reason: 'accepted' },
    proposed: { slot: null, freeBefore: { S: 9, M: 5, L: 0 }, reason: 'too-small' },
  })
})

test('P-216 finds S23 in the new bank when the original bank is full', () => {
  assert.deepEqual(inspect(report, 'P-216'), {
    id: 'P-216', size: 'S', period: 'validation', outcome: 'recovered',
    baseline: { slot: null, freeBefore: { S: 0, M: 0, L: 0 }, reason: 'full' },
    proposed: { slot: 'S23', freeBefore: { S: 7, M: 2, L: 0 }, reason: 'accepted' },
  })
})

test('requiring six large doors keeps P-201 without changing the baseline', () => {
  const result = inspect(compare(csv, 8, 'SML', 6), 'P-201')
  assert.equal(result.outcome, 'both')
  assert.deepEqual(result.baseline, inspect(report, 'P-201').baseline)
  assert.deepEqual(result.proposed, {
    slot: 'L9', freeBefore: { S: 6, M: 3, L: 3 }, reason: 'accepted',
  })
})

test('a pickup frees its door for only the first of two simultaneous arrivals', () => {
  const run = compare(`id,size,arrival,pickup
earlier,L,2026-01-01T08:00:00Z,2026-01-01T09:00:00Z
first,L,2026-01-01T09:00:00Z,2026-01-01T11:00:00Z
second,L,2026-01-01T09:00:00Z,2026-01-01T12:00:00Z`, 1)
  assert.equal(inspect(run, 'earlier').period, 'training')
  const first = inspect(run, 'first')
  assert.deepEqual(first.baseline, {
    slot: 'L3', freeBefore: { S: 1, M: 1, L: 1 }, reason: 'accepted',
  })
  assert.doesNotMatch(JSON.stringify(first), /earlier|second/)
  assert.deepEqual(inspect(run, 'second').baseline, {
    slot: null, freeBefore: { S: 1, M: 1, L: 0 }, reason: 'too-small',
  })
})

test('a small parcel using a larger door restores the actual door size in the counts', () => {
  const run = compare(`id,size,arrival,pickup
one,S,2026-01-01T08:00:00Z,2026-01-01T10:00:00Z
two,S,2026-01-01T09:00:00Z,2026-01-01T11:00:00Z`, 1, 'LL')
  assert.deepEqual(inspect(run, 'two').baseline, {
    slot: 'L2', freeBefore: { S: 0, M: 0, L: 1 }, reason: 'accepted',
  })
})

test('unknown and partial IDs return no facts', () => {
  assert.equal(inspect(report, 'P-20'), null)
  assert.equal(inspect(report, 'p-201'), null)
})
