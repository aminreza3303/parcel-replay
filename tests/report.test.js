import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare, audit, patterns } from '../docs/report.js'

const csv = readFileSync(new URL('../docs/sample.csv', import.meta.url), 'utf8')
test('the published example reconciles with individual decisions', () => {
  const r = compare(csv)
  const { candidates, training, validation, both, neither, recovered, displaced, net } = r.summary
  assert.deepEqual([candidates, training, validation, both, neither, recovered, displaced, net],
    [217, 186, 80, 58, 2, 17, 3, 14])
  assert.equal(r.baseline.mix.join('').length, 24)
  assert.equal(r.proposed.mix.join('').length, 32)
  const lines = audit(r).trim().split('\n')
  assert.equal(lines.length, 267)
  const held = lines.filter(l => l.includes(',validation,'))
  assert.equal(held.length, validation)
  assert.equal(held.filter(l => l.endsWith(',displaced')).length, 3)
  assert.equal(held.filter(l => l.endsWith(',recovered')).length, 17)
})
test('all stack presets pack the same six units', () => {
  for (const pattern of patterns) {
    const r = compare(csv, 1, pattern)
    assert.equal(r.baseline.mix[0], pattern)
    assert.equal([...pattern].reduce((sum, s) => sum + ' SML'.indexOf(s), 0), 6)
  }
  assert.throws(() => compare(csv, 11))
  assert.throws(() => compare(csv, 2, 'XL'))
})

test('the published trade-off is a shortage of large doors, not total capacity', () => {
  const { rows, split, changes, proposed } = compare(csv)
  const losses = rows.filter((_, i) => i >= split && changes[i] === 'displaced')
  assert.deepEqual(losses.map(row => row.size), ['L', 'L', 'L'])

  const i = rows.findIndex(row => row.id === 'P-201')
  assert.ok(i >= split)
  assert.equal(changes[i], 'displaced')
  const doors = [...proposed.mix.join('')]
  const { occupied } = proposed.events[i]
  assert.equal(occupied.filter(index => index === null).length, 14)
  assert.equal(doors.filter(size => size === 'L').length, 4)
  assert.ok(doors.every((size, slot) => size !== 'L' || occupied[slot] !== null))
})

test('P-216 takes a small door when the current bank is full', () => {
  const { rows, split, changes, baseline, proposed } = compare(csv)
  const i = rows.findIndex(row => row.id === 'P-216')
  assert.ok(i >= split)
  assert.equal(changes[i], 'recovered')
  assert.ok(!baseline.events[i].occupied.includes(null))
  const { slot, occupied } = proposed.events[i]
  assert.equal(proposed.mix.join('')[slot], 'S')
  assert.equal(occupied[slot], i)
})

test('requiring six large doors keeps P-201 and changes the trade-off', () => {
  const { rows, summary, changes, baseline } = compare(csv, 8, 'SML', 6)
  assert.deepEqual(baseline, compare(csv).baseline)
  assert.equal(summary.candidates, 91)
  assert.equal(summary.proposed.join('').match(/L/g).length, 6)
  assert.equal(changes[rows.findIndex(r => r.id === 'P-201')], 'both')
  assert.deepEqual([summary.recovered, summary.displaced, summary.net], [10, 1, 9])
})

test('the floor can exceed the current large count but must fit the bank', () => {
  const { summary } = compare(csv, 2, 'MMM', 4)
  assert.equal(summary.candidates, 1)
  assert.deepEqual(summary.proposed, ['LL', 'LL'])
  for (const invalid of [-1, 1.5, 5, NaN, '3']) {
    assert.throws(() => compare(csv, 2, 'SML', invalid), /Minimum large doors/)
  }
})
