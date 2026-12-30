import { buildSuite } from './suite.js'
import { compareRuns } from './compare.js'

const el = id => document.getElementById(id)
const labels = { regressed: 'Regressed', improved: 'Fixed', stableFail: 'Both fail', stablePass: 'Both pass' }
const counts = { regressed: 'regressed', improved: 'fixed', stableFail: 'still failing', stablePass: 'still passing' }
const order = Object.keys(labels)

function append(parent, tag, text) {
  const node = document.createElement(tag)
  node.textContent = text
  parent.append(node)
  return node
}

function show(result, source) {
  const summary = el('summary')
  summary.replaceChildren()
  append(summary, 'strong', result.before + '/' + result.total + ' → ' + result.after + '/' + result.total)
  for (const change of order) {
    append(summary, 'span', result[change] + ' ' + counts[change]).className = change
  }
  el('source').textContent = source
  el('cases').replaceChildren()
  const rows = result.rows.sort((a, b) => order.indexOf(a.change) - order.indexOf(b.change))
  for (const { key, change, errorsA, errorsB } of rows) {
    const row = el('cases').insertRow()
    row.className = change
    const [parcel, minLarge] = key.split('/')
    const cell = row.insertCell()
    if (parcel === 'P-999') cell.textContent = key
    else append(cell, 'a', key).href = '../?' + new URLSearchParams({ parcel, minLarge })
    row.insertCell().textContent = labels[change]
    for (const errors of [errorsA, errorsB]) {
      row.insertCell().textContent = errors.join(', ') || 'Pass'
    }
  }
  el('report').hidden = false
}

function start(csv, a, b) {
  const suite = buildSuite(csv)
  const edited = structuredClone(b)
  edited['P-201/0'].proposed = 'full'

  function select(mode) {
    for (const name of ['edited', 'recorded']) el(name).setAttribute('aria-pressed', mode === name)
    el('custom').setAttribute('aria-expanded', mode === 'custom')
    el('editor').hidden = mode !== 'custom'
    el('error').textContent = ''
    if (mode === 'custom') {
      el('report').hidden = true
      el('source').textContent = ''
      el('a').focus()
    } else if (mode === 'edited') {
      show(compareRuns(suite, a, edited), 'Edited example. We changed one answer in B to say the bank was full. P-201 had free doors, but none fit the parcel.')
    } else {
      show(compareRuns(suite, a, b), 'Recorded runs. Prompt B specified how to handle a missing record. Only P-999 changed from fail to pass.')
    }
  }

  for (const mode of ['recorded', 'edited', 'custom']) el(mode).onclick = () => select(mode)
  for (const id of ['a','b']) el(id).oninput = () => {
    el('report').hidden = true
    el('source').textContent = ''
    el('error').textContent = ''
  }
  el('check').onclick = () => {
    const answers = []
    for (const id of ['a','b']) {
      try {
        answers.push(JSON.parse(el(id).value))
      } catch {
        el('error').textContent = 'Enter valid JSON for run ' + id.toUpperCase() + '.'
        el(id).focus()
        return
      }
    }
    try {
      show(compareRuns(suite, ...answers), 'Your runs. Missing cases count as failures.')
      el('error').textContent = ''
      el('summary').focus()
    } catch {
      el('error').textContent = 'Use JSON objects with only the case keys from the prompts.'
    }
  }
  select('edited')
  el('status').hidden = true
  el('lab').hidden = false
}

async function load(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Sample unavailable')
  return response.text()
}

try {
  const [csv, a, b] = await Promise.all(['../sample.csv', 'implicit.json', 'trial.json'].map(load))
  start(csv, JSON.parse(a), JSON.parse(b))
} catch {
  el('status').textContent = 'Could not load the sample. Serve the docs directory over HTTP and reload.'
}
