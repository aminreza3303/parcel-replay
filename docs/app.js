import { inspect } from './inspect.js'
import { compare, audit, patterns } from './report.js'

const el = id => document.getElementById(id)
let sample, csv, report, index
for (let i = 1; i <= 10; i++) el('columns').add(new Option(i, i))
el('columns').value = 8
function updateMinimum(value) {
  const max = Number(el('columns').value) * 2
  const menu = el('min-large')
  menu.replaceChildren()
  for (let n = 0; n <= max; n++) menu.add(new Option(n, n))
  menu.value = Math.min(value, max)
}
const initial = new URLSearchParams(location.search).get('minLarge')
updateMinimum(/^\d+$/.test(initial) && Number(initial) <= 16 ? Number(initial) : 0)
for (const pattern of patterns) el('pattern').add(new Option(pattern, pattern))

function elevation({ mix, events }, i) {
  const { occupied, slot } = events[i]
  const w = 48, unit = 27, width = w * mix.length
  const x0 = (500 - width) / 2 - 6
  let doors = '', n = 0
  for (const [col, stack] of mix.entries()) {
    let y = 12
    const x = x0 + col * w
    for (const size of stack) {
      const h = unit * { S: 1, M: 2, L: 3 }[size]
      const parcel = report.rows[occupied[n]]
      const state = n === slot ? 'selected' : parcel ? 'busy' : ''
      const label = parcel ? parcel.id : 'Empty'
      doors += `<g><title>Door ${n+1} · ${size} · ${label}</title>
        <rect class="door ${state}" x="${x+1}" y="${y+1}" width="46" height="${h-2}" rx="2"/>
        <text x="${x+7}" y="${y+17}">${size}</text>
        <rect x="${x+36}" y="${y+h/2-4}" width="4" height="9" rx="1" fill="#142744"/>
        <path d="M${x+7} ${y+h-8}h12 m-12 3h12" stroke="#152641" opacity="${h>27 ? .4 : 0}"/></g>`
      y += h
      n++
    }
  }
  return `<svg class="bank" viewBox="0 0 500 185" role="img" aria-label="${occupied.filter(x=>x!==null).length} of ${n} doors occupied">
    <g fill="#243752"><rect x="${x0-2}" y="10" width="${width+4}" height="168"/>
    <path d="M${x0-2} 10l13 -8h${width+4}l-13 8" fill="#acbed6"/>
    <path d="M${x0+width+2} 10l13 -8v168l-13 8" fill="#526781"/>
    <path d="M${x0+3} 177v5h12v-5 M${x0+width-15} 177v5h12v-5"/></g>
    ${doors}</svg>`
}

function bank(id, title, run, accepted, { slot, freeBefore, reason }) {
  const { mix } = run
  const sizes = mix.join('')
  const counts = ['S','M','L'].map(size => [...sizes].filter(s => s === size).length + size).join(' · ')
  const outcome = slot ? `Placed in door ${slot.slice(1)} · size ${slot[0]}`
    : reason === 'full' ? 'Missed · all doors full' : 'Missed · no free door fits'
  const { S, M, L } = freeBefore
  // Only validated sizes and restricted parcel IDs reach the SVG markup.
  el(id).innerHTML = `<div class="row"><div><h2>${title}</h2><p>${counts}</p></div>
    <div class="score">${accepted} / ${report.summary.validation}<small>accepted</small></div></div>
    ${elevation(run, index)}<p class="outcome ${!slot?'miss':''}">${outcome}</p>
    <p class="capacity">Free before arrival · ${S}S · ${M}M · ${L}L</p>`
}

function select(i) {
  index = i
  const { rows, summary: s, split, baseline, proposed } = report
  const row = rows[i]
  const facts = inspect(report, row.id)
  bank('current', 'Current layout', baseline, s.both+s.displaced, facts.baseline)
  bank('proposal', 'Proposed layout', proposed, s.both+s.recovered, facts.proposed)
  el('time').textContent = new Date(row.arrival).toISOString().replace('T',' · ').replace('.000Z',' UTC')
  el('parcel').textContent = row.id + ' · Size ' + row.size
  el('slider').value = i
  el('prev').disabled = i === split
  el('next').disabled = i === rows.length-1
  el('position').textContent = `Arrival ${i-split+1} of ${s.validation}`
}

function load(input, name) {
  try {
    const columns = Number(el('columns').value)
    const next = compare(input, columns, el('pattern').value, Number(el('min-large').value))
    const { summary:s, split, changes, rows } = next
    csv = input
    report = next
    el('source').textContent = name + ' · ' + rows.length + ' arrivals'
    el('reset').hidden = input === sample && s.minLarge === 0 && columns === 8 && el('pattern').value === 'SML'
    const gain = Math.abs(s.net)
    el('headline').textContent = gain
      ? `${gain} ${s.net>0?'more':'fewer'} ${gain===1?'parcel':'parcels'} in the same space.`
      : 'Both layouts accept the same number of parcels.'
    el('explain').textContent = `The proposed layout recovered ${s.recovered} deliveries and displaced ${s.displaced} across the last ${s.validation} arrivals.`
    el('impact').textContent = `At ${columns} ${columns===1?'column':'columns'} and six height units each, the door count goes from ${s.baseline.join('').length} to ${s.proposed.join('').length}. Both layouts accepted ${s.both} parcels and missed ${s.neither} in common. Export the log to check individual decisions.`
    el('method').textContent = `We tested ${s.candidates} door mixes on the first ${split} arrivals and picked the one that accepted the most. The totals above cover only the remaining ${s.validation}. Each layout keeps its uncollected parcels at the split.`
    el('slider').min = split
    el('slider').max = rows.length-1
    el('lost').hidden = s.displaced === 0
    el('change').disabled = s.recovered+s.displaced < 1
    const first = changes.indexOf('recovered', split)
    select(first < 0 ? split : first)
    el('result').hidden = false
    el('error').hidden = true
  } catch (error) {
    showError(error)
  }
}
function showError(error) {
  el('error').textContent = error.message + (report ? ' Previous results remain on screen.' : '')
  el('error').hidden = false
}
let name = 'Synthetic week'
el('slider').oninput = event => select(Number(event.target.value))
el('next').onclick = () => select(index+1)
el('prev').onclick = () => select(index-1)
function stepChange(outcomes) {
  const { split, changes } = report
  for (let offset = 1; offset <= changes.length-split; offset++) {
    const i = split + (index-split+offset) % (changes.length-split)
    if (outcomes.includes(changes[i])) return select(i)
  }
}
el('change').onclick = () => stepChange(['recovered','displaced'])
el('lost').onclick = () => {
  stepChange(['displaced'])
  el('slider').focus()
  document.querySelector('.paper').scrollIntoView({ block: 'center' })
}
el('columns').onchange = () => {
  updateMinimum(Number(el('min-large').value))
  if (csv) load(csv, name)
}
el('min-large').onchange = el('pattern').onchange = () => { if (csv) load(csv, name) }
el('import').onclick = () => el('file').click()
el('file').onchange = async event => {
  const file = event.target.files[0]
  if (!file) return
  event.target.value = ''
  try {
    if (file.size > 512 * 1024) throw new Error('CSV must be under 512 KiB.')
    const input = await file.text()
    load(input, file.name)
    if (csv === input) name = file.name
  } catch (error) { showError(error) }
}
el('reset').onclick = () => {
  el('columns').value = 8
  el('pattern').value = 'SML'
  updateMinimum(0)
  name = 'Synthetic week'
  if (sample) load(sample, name)
  else location.reload()
}
el('export').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([audit(report)], {type:'text/csv'}))
  a.download = 'parcel-audit.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
try {
  const response = await fetch('sample.csv')
  if (!response.ok) throw new Error('Sample unavailable. Load a CSV to start.')
  sample = await response.text()
  if (!report) {
    load(sample, name)
    const parcel = new URLSearchParams(location.search).get('parcel')
    const i = report?.rows.findIndex(row => row.id === parcel)
    if (report && i >= report.split) select(i)
  }
} catch (error) { if (!report) showError(error) }
