function placement(run, index) {
  const doors = run.mix.join('')
  const { slot, occupied } = run.events[index]
  const freeBefore = { S: 0, M: 0, L: 0 }
  // The snapshot includes pickups and earlier arrivals at the same instant.
  // Undo only this parcel's placement, including upgrades into larger doors.
  occupied.forEach((previous, i) => {
    if (previous === null || i === slot) freeBefore[doors[i]]++
  })

  if (slot >= 0) return { slot: doors[slot] + (slot + 1), freeBefore, reason: 'accepted' }
  const hasSpace = freeBefore.S + freeBefore.M + freeBefore.L > 0
  return { slot: null, freeBefore, reason: hasSpace ? 'too-small' : 'full' }
}

// Return only the requested parcel's facts. Occupant identities stay in the report.
export function inspect(report, id) {
  const index = report.rows.findIndex(row => row.id === id)
  if (index < 0) return null
  return {
    id,
    size: report.rows[index].size,
    period: index < report.split ? 'training' : 'validation',
    outcome: report.changes[index],
    baseline: placement(report.baseline, index),
    proposed: placement(report.proposed, index),
  }
}
