import { readFileSync } from 'node:fs'
import { compare, audit } from './docs/report.js'
import { inspect } from './docs/inspect.js'

const usage = 'Usage: node cli.js file.csv [columns] [pattern] [--min-large=N] [--audit | --parcel=ID]'

try {
  const args = []
  let minimum, id, details = false
  for (const arg of process.argv.slice(2)) {
    if (!arg.startsWith('--')) args.push(arg)
    else if (arg === '--audit' && !details) details = true
    else if (/^--min-large=\d+$/.test(arg) && minimum === undefined) minimum = Number(arg.split('=')[1])
    else if (/^--parcel=[A-Za-z0-9_-]{1,40}$/.test(arg) && id === undefined) id = arg.split('=')[1]
    else throw new Error(usage)
  }
  if (!args.length || args.length > 3 || (details && id)) throw new Error(usage)
  const [path, columns = '8', pattern = 'SML'] = args
  const result = compare(readFileSync(path, 'utf8'), Number(columns), pattern, minimum)
  if (details) {
    process.stdout.write(audit(result))
  } else {
    const data = id ? inspect(result, id) : result.summary
    if (!data) throw new Error('Parcel ID not found in this log.')
    process.stdout.write(JSON.stringify(data, null, 2) + '\n')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
