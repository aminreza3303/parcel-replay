import { readFileSync } from 'node:fs'
import { compare, audit } from './docs/report.js'

try {
  const args = process.argv.slice(2)
  const details = args.at(-1) === '--audit'
  if (details) args.pop()
  const minimum = args.at(-1)?.startsWith('--min-large=') ? args.pop().slice(12) : '0'
  if (!args.length || args.length > 3 || !/^\d+$/.test(minimum)) {
    throw new Error('Usage: node cli.js file.csv [columns] [pattern] [--min-large=N] [--audit]')
  }
  const [path, columns = '8', pattern = 'SML'] = args
  const result = compare(readFileSync(path, 'utf8'), Number(columns), pattern, Number(minimum))
  process.stdout.write(details ? audit(result) : JSON.stringify(result.summary, null, 2) + '\n')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
