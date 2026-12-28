import { analyze } from './engine.js'
import { parseCSV } from './data.js'

export const patterns = ['SML', 'SSSSSS', 'SSSSM', 'SSMM', 'SSSL', 'MMM', 'LL']

// Preserve both sides of the change. Net gain alone hides displaced parcels.
export function compare(csv, columns = 8, pattern = 'SML') {
  if (!Number.isInteger(columns) || columns < 1 || columns > 10 || !patterns.includes(pattern)) {
    throw new Error('Choose 1–10 columns and a valid six-unit pattern.')
  }
  const rows = parseCSV(csv)
  const result = analyze(rows, columns, pattern)
  const { baseline, proposed, split, candidates } = result
  const totals = { recovered: 0, displaced: 0, both: 0, neither: 0 }
  const changes = rows.map((row, i) => {
    const before = baseline.events[i].slot
    const after = proposed.events[i].slot
    const status = before < 0 ? (after < 0 ? 'neither' : 'recovered') : (after < 0 ? 'displaced' : 'both')
    if (i >= split) totals[status]++
    return status
  })
  const summary = {
    columns, candidates, training: split, validation: rows.length - split,
    validationStart: new Date(rows[split].arrival).toISOString(),
    baseline: baseline.mix, proposed: proposed.mix,
    ...totals, net: totals.recovered - totals.displaced
  }
  return { rows, ...result, changes, summary }
}

export function audit({ rows, split, baseline, proposed, changes }) {
  const slotName = (run, i) => {
    const slot = run.events[i].slot
    return slot < 0 ? 'miss' : run.mix.join('')[slot] + (slot + 1)
  }
  return [
    'id,size,arrival,pickup,period,current,proposed,outcome',
    ...rows.map(({ id, size, arrival, pickup }, i) => [
      // Avoid spreadsheet formulas, even for IDs that start with a hyphen.
      /^[=+@-]/.test(id) ? "'" + id : id, size,
      new Date(arrival).toISOString(), new Date(pickup).toISOString(),
      i < split ? 'training' : 'validation', slotName(baseline, i),
      slotName(proposed, i), changes[i]
    ].join(','))
  ].join('\n') + '\n'
}
