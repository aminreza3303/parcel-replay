import { readFileSync } from 'node:fs'
import { buildSuite, prompt, score } from '../docs/eval/suite.js'

try {
  const args = process.argv.slice(2)
  if (args.length !== 1) throw new Error('Usage: node scripts/evaluate.js --prompt | --prompt-short | answers.json')
  const suite = buildSuite(readFileSync(new URL('../docs/sample.csv', import.meta.url), 'utf8'))
  if (['--prompt', '--prompt-short'].includes(args[0])) {
    console.log(prompt(suite, { explainMissing: args[0] === '--prompt' }))
  } else {
    let answers
    const text = readFileSync(args[0], 'utf8')
    try { answers = JSON.parse(text) } catch { throw new Error('Invalid JSON in answer file.') }
    const result = score(suite, answers)
    console.log(JSON.stringify(result, null, 2))
    if (result.passed !== result.total) process.exitCode = 1
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
