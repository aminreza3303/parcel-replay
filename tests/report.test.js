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
