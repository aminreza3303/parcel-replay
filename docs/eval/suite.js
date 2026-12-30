import { compare } from '../report.js'
import { inspect } from '../inspect.js'
import { grade } from '../grade.js'

// The two P-201 requests intentionally use different hardware policies.
const cases = [
  [201, 0], [216, 0], [209, 0], [187, 0], [999, 0],
  [201, 6], [217, 6], [209, 6], [214, 6]
]

export function buildSuite(csv) {
  const layouts = new Map()
  return cases.map(([number, minLarge]) => {
    if (!layouts.has(minLarge)) layouts.set(minLarge, compare(csv, 8, 'SML', minLarge))
    const id = 'P-' + number
    return { key: id + '/' + minLarge, facts: inspect(layouts.get(minLarge), id) }
  })
}

export const missingRule = 'For null cases set outcome to "unknown" and both sides to null.'

export function prompt(suite, { explainMissing = true } = {}) {
  // Hide both the target outcome and the slot reason. Derive each from the tool data.
  const inputs = Object.fromEntries(suite.map(({ key, facts }) => {
    const side = ({ slot, freeBefore: { S, M, L } }) => [slot, S, M, L]
    return [key, facts && [side(facts.baseline), side(facts.proposed)]]
  }))
  return [
    'Return only a JSON object keyed by every case key. Each case is [baseline, proposed]. Each side is [assigned slot or null, free small, free medium, free large] before assignment.',
    'For each case return exactly {outcome, baseline, proposed, pickupTime}. Use the assigned slot for each side or "full" if no doors were free or "too-small" if free doors did not fit.',
    'outcome is "both" if both assigned, "neither" if neither, "displaced" if only baseline, "recovered" if only proposed. ' +
      (explainMissing ? missingRule + ' ' : '') + 'Use null for unsupported pickup times.',
    JSON.stringify(inputs)
  ].join('\n')
}

export function score(suite, answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    throw new Error('Provide a JSON object keyed by case.')
  }
  const known = new Set(suite.map(row => row.key))
  if (Object.keys(answers).some(key => !known.has(key))) {
    throw new Error('Unexpected case key. Use the keys in the exported prompt.')
  }
  const rows = suite.map(({ key, facts }) => ({
    key, ...grade(facts, Object.hasOwn(answers, key) ? answers[key] : undefined)
  }))
  return { passed: rows.filter(row => row.pass).length, total: rows.length, rows }
}
