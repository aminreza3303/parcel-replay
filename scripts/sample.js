// Fictional station, seven days, three delivery waves per day.
// Run "node scripts/sample.js" to recreate docs/sample.csv.
import { writeFileSync } from 'node:fs'

let seed = 42
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 2 ** 32
}

const iso = ms => new Date(ms).toISOString().replace('.000Z', 'Z')
const dailyVolume = [36, 39, 35, 42, 41, 38, 35]
const parcels = []
for (const [day, count] of dailyVolume.entries()) {
  for (let i = 0; i < count; i++) {
    const wave = random()
    const hour = wave < 0.45 ? 8 : wave < 0.8 ? 13 : 17
    const arrival = Date.UTC(2026, 5, 1 + day, hour, Math.floor(120 * random()))
    const draw = random()
    const size = draw < 0.60 ? 'S' : draw < 0.88 ? 'M' : 'L'
    // Most pickups take 1–19 hours. One in five takes 20–40 hours.
    const hours = random() < 0.8 ? 1 + 18 * random() : 20 + 20 * random()
    parcels.push({ arrival, size, pickup: arrival + Math.round(60 * hours) * 60000 })
  }
}

parcels.sort((a, b) => a.arrival - b.arrival)
const lines = parcels.map(({ arrival, size, pickup }, i) =>
  ['P-' + String(i + 1).padStart(3, '0'), size, iso(arrival), iso(pickup)].join(','))
writeFileSync(new URL('../docs/sample.csv', import.meta.url), 'id,size,arrival,pickup\n' + lines.join('\n') + '\n')
