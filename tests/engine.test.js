import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, layouts, replay } from '../docs/engine.js'

const parcel = (size, arrival, pickup = 100) => ({ size, arrival, pickup })

test('every mix fits exactly, with one representative per feasible count triple', () => {
  for (const n of [1, 2, 8, 10]) {
    const mixes = layouts(n)
    const found = new Set()
    for (const mix of mixes) {
      assert.equal(mix.length, n)
      for (const column of mix) {
        const height = [...column].reduce((sum, s) => sum + { S: 1, M: 2, L: 3 }[s], 0)
        assert.equal(height, 6)
      }
      found.add([...mix.join('')].sort().join(''))
    }
    assert.equal(mixes.length, found.size)
    for (let l = 0; l <= 2 * n; l++) {
      for (let m = 0; 3 * l + 2 * m <= 6 * n; m++) {
        const s = 6 * n - 3 * l - 2 * m
        assert.ok(found.has('L'.repeat(l) + 'M'.repeat(m) + 'S'.repeat(s)))
      }
    }
  }
})

test('allocate smallest eligible door, release before same-time arrivals, preserve history', () => {
  const rows = [
    parcel('S', 1, 4), parcel('S', 2, 3), parcel('M', 3, 4),
    parcel('L', 3, 4), parcel('L', 3, 4), parcel('S', 4),
  ]
  const events = replay(rows, ['LL', 'SML'])
  assert.deepEqual(events.map(e => e.slot), [2, 3, 3, 0, 1, 2])
  assert.deepEqual(events[1].occupied, [null, null, 0, 1, null])
  assert.deepEqual(events[5].occupied, [null, null, 5, null, null])
})

test('declined parcels never occupy a smaller door or join a queue', () => {
  assert.deepEqual(replay([parcel('L', 1, 4), parcel('L', 2, 3), parcel('L', 3), parcel('M', 4)], ['SML']), [
    { slot: 2, occupied: [null, null, 0] },
    { slot: -1, occupied: [null, null, 0] },
    { slot: -1, occupied: [null, null, 0] },
    { slot: 1, occupied: [null, 3, null] },
  ])
})

test('split at the nearest timestamp boundary and prefer the earlier of equal distances', () => {
  const rows = [1, 2, 2, 3, 4, 5, 6, 6, 7, 8].map(t => parcel('S', t))
  assert.equal(analyze(rows, 1).split, 6)
  assert.throws(() => analyze([parcel('M', 1), parcel('M', 1)]), /arrival times/)
})

test('keep the original layout on a tie and carry occupancy across the split', () => {
  const result = analyze([parcel('L', 1), parcel('L', 2)], 1)
  assert.deepEqual(result.proposed, result.baseline)
  assert.equal(result.proposed.events[result.split].slot, -1)
})

test('optimize only on training data even when the validation result is worse', () => {
  const train = Array.from({ length: 7 }, (_, i) => parcel('S', i, 7))
  for (const size of ['L', 'S']) {
    const rows = [...train, ...[7, 8, 9].map(t => parcel(size, t))]
    const { proposed, baseline, split } = analyze(rows, 1)
    assert.equal(split, 7)
    assert.deepEqual(proposed.mix, ['SSSSSS'])
    if (size === 'L') {
      assert.equal(proposed.events[split].slot, -1)
      assert.equal(baseline.events[split].slot, 2)
    }
  }
})

test('reject invalid cabinet dimensions', () => {
  for (const n of [0, 1.5, 11]) assert.throws(() => layouts(n), /columns/)
  assert.throws(() => analyze([], 1, 'SM'), /pattern/)
})
