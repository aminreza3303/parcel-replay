import { score } from './suite.js'

function classify(passA, passB) {
  if (passA === passB) return passA ? 'stablePass' : 'stableFail'
  return passB ? 'improved' : 'regressed'
}

export function compareRuns(suite, a, b) {
  const first = score(suite, a)
  const second = score(suite, b)
  const counts = { improved: 0, regressed: 0, stablePass: 0, stableFail: 0 }

  // Both scores follow suite order, even when an answer is missing.
  const rows = first.rows.map(({ key, pass, errors }, index) => {
    const next = second.rows[index]
    const change = classify(pass, next.pass)
    counts[change]++
    return { key, change, errorsA: errors, errorsB: next.errors }
  })
  return { before: first.passed, after: second.passed, total: first.total, ...counts, rows }
}
