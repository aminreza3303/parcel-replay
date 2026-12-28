import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCSV } from '../docs/data.js'

const header = 'id,size,arrival,pickup\n'
const start = '2024-02-29T07:00:00Z'
const end = '2024-02-29T20:00:00Z'
const row = (id, size = 'S', arrival = start, pickup = end) =>
  [id, size, arrival, pickup].join(',') + '\n'

test('handles BOM, CRLF, whitespace and lower-case sizes, preserving order across ties', () => {
  const csv = header + row('later', 'L', '2024-02-29T11:00:00Z') + row(' P_2 ', ' m ') + row('P-1')
  const rows = parseCSV('\uFEFF' + csv.replaceAll('\n', '\r\n'))
  assert.deepEqual(rows.map(r => r.id), ['P_2', 'P-1', 'later'])
  assert.deepEqual(rows[0], { id: 'P_2', size: 'M', arrival: Date.parse(start), pickup: Date.parse(end) })
})

test('rejects invalid times including rollover dates, local timestamps and zero dwell', () => {
  for (const invalid of ['2025-02-29T09:00:00Z', '2024-02-28T24:00:00Z', start.slice(0,-1), 'not-a-time']) {
    assert.throws(() => parseCSV(header + row('a') + row('b', 'L', invalid)), /Line 3.*arrival/)
  }
  assert.throws(() => parseCSV(header + row('a') + row('b', 'M', end, start)), /Line 3.*pickup/)
  assert.throws(() => parseCSV(header + row('a') + row('b', 'M', end, end)), /Line 3.*pickup/)
})

test('reports source lines for malformed data before sorting', () => {
  assert.throws(() => parseCSV('bad header'), /header/)
  for (const invalid of [row('a '), row(''), row('a'.repeat(41)), row('=SUM()'), row('b','XL'), 'a,b,c\n']) {
    assert.throws(() => parseCSV(header + row('a') + invalid), /Line 3/)
  }
})

test('enforces both row limits', () => {
  assert.throws(() => parseCSV(header + row('a')), /2000/)
  const full = header + Array.from({length: 2000}, (_, i) => row(i)).join('')
  assert.equal(parseCSV(full).length, 2000)
  assert.throws(() => parseCSV(full + row('extra')), /2000/)
})

test('bundled synthetic week matches the import contract', () => {
  const sample = readFileSync(new URL('../docs/sample.csv', import.meta.url), 'utf8')
  const rows = parseCSV(sample)
  assert.equal(rows.length, 266)
  assert.equal(new Set(rows.map(r => Math.floor(r.arrival / 86400000))).size, 7)
})
