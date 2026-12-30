import { readFileSync } from 'node:fs'
import { buildSuite } from '../docs/eval/suite.js'
import { compareRuns } from '../docs/eval/compare.js'

const args = process.argv.slice(2)
if (args.length !== 2) {
  console.error(JSON.stringify({ error: 'Usage: node scripts/compare.js baseline.json candidate.json' }))
  process.exitCode = 2
} else {
  let error = 'Could not load the evaluation suite.'
  try {
    const suite = buildSuite(readFileSync(new URL('../docs/sample.csv', import.meta.url), 'utf8'))
    error = 'Could not read the baseline as JSON.'
    const baseline = JSON.parse(readFileSync(args[0], 'utf8'))
    error = 'Could not read the candidate as JSON.'
    const candidate = JSON.parse(readFileSync(args[1], 'utf8'))
    error = 'Expected JSON objects keyed by cases from the exported prompt.'
    const result = compareRuns(suite, baseline, candidate)
    console.log(JSON.stringify(result, null, 2))
    if (result.regressed) process.exitCode = 1
  } catch {
    // Parser and filesystem errors can contain private answer text or paths.
    console.error(JSON.stringify({ error }))
    process.exitCode = 2
  }
}
