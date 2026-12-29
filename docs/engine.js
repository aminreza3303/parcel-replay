// All partitions of a six-unit column, ignoring the order of its doors.
export const patterns = ['SML', 'SSMM', 'SSSL', 'SSSSM', 'MMM', 'LL', 'SSSSSS']
const sizes = ['S', 'M', 'L']

function counts(mix) {
  const doors = mix.join('')
  return sizes.map(size => doors.split(size).length - 1)
}

export function layouts(columns) {
  if (!Number.isInteger(columns) || columns < 1 || columns > 10) {
    throw new Error('Choose 1 to 10 columns.')
  }
  // Placement depends only on door counts. Merge equivalent states at
  // each depth so we never have to enumerate 7 ** columns arrangements.
  let level = [[]]
  for (let i = 0; i < columns; i++) {
    const next = new Map()
    for (const mix of level) {
      for (const pattern of patterns) {
        const candidate = [...mix, pattern]
        const key = counts(candidate).join(',')
        if (!next.has(key)) next.set(key, candidate)
      }
    }
    level = [...next.values()]
  }
  return level
}

// Sort pickups once per history. During training we only need the number
// of free doors per size. Physical door IDs matter only for the replay.
function history(rows) {
  return {
    rows,
    requests: rows.map(row => sizes.indexOf(row.size)),
    pickups: rows.map((_, i) => i).sort((a, b) => rows[a].pickup - rows[b].pickup),
  }
}

function simulate({ rows, requests, pickups }, free, mix, events) {
  const assigned = new Int8Array(rows.length).fill(-1)
  const doors = events && [...mix.join('')]
  const occupied = events && Array(doors.length).fill(null)
  let accepted = 0
  let cursor = 0
  for (let i = 0; i < rows.length; i++) {
    while (cursor < pickups.length && rows[pickups[cursor]].pickup <= rows[i].arrival) {
      const prior = pickups[cursor++]
      if (assigned[prior] < 0) continue
      free[assigned[prior]]++
      if (events) occupied[events[prior].slot] = null
    }
    let size = requests[i]
    while (size < sizes.length && free[size] === 0) size++
    let slot = -1
    if (size < sizes.length) {
      assigned[i] = size
      free[size]--
      accepted++
      if (events) {
        slot = doors.findIndex((door, j) => door === sizes[size] && occupied[j] === null)
        occupied[slot] = i
      }
    }
    if (events) events.push({ slot, occupied: occupied.slice() })
  }
  return accepted
}

export function replay(rows, mix) {
  const events = []
  simulate(history(rows), counts(mix), mix, events)
  return events
}

function splitIndex(rows) {
  let split
  let best = Infinity
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].arrival === rows[i - 1].arrival) continue
    const distance = Math.abs(10 * i - 7 * rows.length)
    if (distance < best) {
      best = distance
      split = i
    }
  }
  if (!split) throw new Error('Include at least two different arrival times.')
  return split
}

export function analyze(rows, columns = 8, pattern = 'SML', minLarge = 0) {
  if (!patterns.includes(pattern)) throw new Error('Choose a valid six-unit column pattern.')
  const mixes = layouts(columns)
  if (!Number.isInteger(minLarge) || minLarge < 0 || minLarge > columns * 2) {
    throw new Error('Minimum large doors must be an integer from 0 to ' + columns * 2 + '.')
  }
  // Apply the hardware constraint before scoring. The installed bank stays fixed.
  const options = minLarge ? mixes.filter(mix => counts(mix)[2] >= minLarge) : mixes
  const split = splitIndex(rows)
  const train = history(rows.slice(0, split))
  const current = Array(columns).fill(pattern)
  const target = counts(current)
  let chosen = current
  let best = -1
  let leastChange = Infinity
  for (const mix of options) {
    const accepted = simulate(train, counts(mix))
    if (accepted < best) continue
    const change = counts(mix).reduce((sum, n, i) => sum + Math.abs(n - target[i]), 0)
    if (accepted > best || change < leastChange) {
      best = accepted
      leastChange = change
      chosen = change === 0 ? current : mix
    }
  }
  // Replaying from the beginning keeps training parcels in their doors
  // until pickup, even when that happens during the evaluation period.
  return {
    baseline: { mix: current, events: replay(rows, current) },
    proposed: { mix: chosen, events: replay(rows, chosen) },
    split,
    candidates: options.length,
  }
}
