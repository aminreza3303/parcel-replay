const header = 'id,size,arrival,pickup'
const utc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

function timestamp(value, field, line) {
  const ms = Date.parse(value)
  // Date.parse silently rolls some invalid dates into the next month.
  if (!utc.test(value) || !Number.isFinite(ms) ||
      new Date(ms).toISOString() !== value.replace('Z', '.000Z')) {
    throw new Error('Line ' + line + ': use a valid ' + field + ' time in UTC (YYYY-MM-DDTHH:mm:ssZ).')
  }
  return ms
}

// Simple, unquoted fields. Preserve file order for simultaneous arrivals.
export function parseCSV(text) {
  const lines = text.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/)
  if (lines.shift() !== header) throw new Error('Expected CSV header ' + header + '.')
  if (lines.length < 2 || lines.length > 2000) {
    throw new Error('Include 2 to 2000 parcels, one per line.')
  }

  const seen = new Set()
  const rows = lines.map((record, i) => {
    const line = i + 2
    const fields = record.split(',').map(value => value.trim())
    if (fields.length !== 4) throw new Error('Line ' + line + ': expected four fields.')
    const [id, rawSize, start, end] = fields
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id)) {
      throw new Error('Line ' + line + ': use 1–40 letters (A–Z, a–z), digits, hyphens or underscores for the ID.')
    }
    if (seen.has(id)) throw new Error('Line ' + line + ': duplicate parcel ID.')
    seen.add(id)
    const size = rawSize.toUpperCase()
    if (!/^[SML]$/.test(size)) throw new Error('Line ' + line + ': size must be S, M or L.')
    const arrival = timestamp(start, 'arrival', line)
    const pickup = timestamp(end, 'pickup', line)
    if (pickup <= arrival) throw new Error('Line ' + line + ': pickup must follow arrival.')
    return { id, size, arrival, pickup }
  })
  return rows.sort((a, b) => a.arrival - b.arrival)
}
