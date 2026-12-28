import { readFileSync } from 'node:fs'
import { compare, audit } from './docs/report.js'

try {
  const args = process.argv.slice(2)
  const details = args.at(-1) === '--audit'
  if (details) args.pop()
  if (!args.length || args.length > 3) {
    throw new Error('Usage: node cli.js file.csv [columns] [pattern] [--audit]')
  }
  const [path, columns = '8', pattern = 'SML'] = args
  const result = compare(readFileSync(path, 'utf8'), Number(columns), pattern)
  process.stdout.write(details ? audit(result) : JSON.stringify(result.summary, null, 2) + '\n')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
