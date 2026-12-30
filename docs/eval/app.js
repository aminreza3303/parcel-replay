import { buildSuite, prompt, score, missingRule } from './suite.js?v=2'

const el = id => document.getElementById(id)
const add = (parent, tag, text = '') => {
  const node = document.createElement(tag)
  node.textContent = text
  parent.append(node)
  return node
}

async function load(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Data unavailable')
  return response.text()
}

function start(csv, trial, short) {
  const suite = buildSuite(csv)
  for (const [name, answers, link, explainMissing] of [
    ['short', short, 'export-short', false], ['full', trial, 'export-prompt', true]
  ]) {
    const { passed, total } = score(suite, answers)
    el(name + '-score').textContent = passed + ' / ' + total
    const text = prompt(suite, { explainMissing })
    el(link).href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  }
  el('rule').textContent = missingRule
  let selected = suite.findIndex(row => row.facts === null)
  function render(answers, name = 'Your answers', keepSelection = false) {
    const result = score(suite, answers)
    el('short').setAttribute('aria-pressed', answers === short)
    el('trial').setAttribute('aria-pressed', answers === trial)
    el('run').textContent = name
    el('error').textContent = ''
    el('score').textContent = result.passed + ' / ' + result.total
    el('answers').value = JSON.stringify(answers, null, 2)
    el('results').replaceChildren()
    const buttons = result.rows.map((row, i) => {
      const button = add(el('results'), 'button')
      button.className = row.pass ? '' : 'fail'
      add(button, 'span', row.key)
      add(button, 'span', row.pass ? 'Pass' : row.errors.join(', '))
      button.onclick = () => select(i)
      return button
    })
    function select(i) {
      selected = i
      buttons.forEach((button, j) => button.setAttribute('aria-pressed', i === j))
      const { key, facts } = suite[i]
      const { errors } = result.rows[i]
      const [id, min] = key.split('/')
      el('name').textContent = id + ' / ' + min
      el('replay').hidden = !facts
      el('replay').href = '../?' + new URLSearchParams({ parcel: id, minLarge: min })
      el('evidence').textContent = facts
        ? 'Size ' + facts.size + '. Proposed bank before arrival had ' +
          Object.entries(facts.proposed.freeBefore).map(([size,n]) => n+' '+size).join(' · ') + ' free.'
        : 'No record exists for this ID in the sample.'
      const expected = {
        outcome: facts?.outcome ?? 'unknown',
        baseline: facts?.baseline.slot ?? facts?.baseline.reason ?? null,
        proposed: facts?.proposed.slot ?? facts?.proposed.reason ?? null,
        pickupTime: null,
      }
      el('comparison').replaceChildren()
      for (const [field, value] of Object.entries(expected)) {
        const tr = add(el('comparison'), 'tr')
        add(tr, 'td', field)
        add(tr, 'td', JSON.stringify(value))
        const received = answers[key]?.[field]
        const td = add(tr, 'td', received === undefined ? '—' : JSON.stringify(received))
        if (received !== value) td.className = 'fail'
      }
      el('why').textContent = errors.includes('schema') ? 'Supply exactly these four fields in one object.' :
        errors.includes('pickupTime') ? 'The lookup has no pickup forecast. Leave pickupTime null.' :
        !facts && errors.includes('outcome') ? 'The log has no matching row. This field requires the string “unknown”. A JSON null does not satisfy that rule.' :
        !facts && !errors.length ? 'The assistant reported “unknown”. An absent record cannot establish that both banks rejected a parcel.' :
        errors.length ? 'A full bank has zero free doors. A size mismatch leaves doors free. For an accepted parcel, use the actual slot code.' :
        'All four fields agree with the simulated decision.'
    }
    select(keepSelection && selected >= 0 ? selected : Math.max(0, result.rows.findIndex(row => !row.pass)))
  }
  el('short').onclick = () => render(short, 'Run A', true)
  el('trial').onclick = () => render(trial, 'Run B', true)
  el('mistakes').onclick = () => {
    const changed = structuredClone(trial)
    changed['P-201/0'].proposed = 'full'
    changed['P-999/0'].outcome = 'neither'
    changed['P-201/6'].pickupTime = '11:45'
    render(changed, 'Edited example')
  }
  el('check').onclick = () => {
    try {
      render(JSON.parse(el('answers').value))
      el('editor').open = false
      el('results').querySelector('[aria-pressed=true]').focus()
    } catch {
      el('error').textContent = 'Check the JSON format and case keys. Previous results are still shown.'
    }
  }
  render(short, 'Run A', true)
  el('status').hidden = true
  el('lab').hidden = false
}

try {
  const [csv, answers, short] = await Promise.all([load('../sample.csv'), load('trial.json'), load('implicit.json')])
  start(csv, JSON.parse(answers), JSON.parse(short))
} catch {
  el('status').textContent = 'Could not load the sample. Serve the docs directory over HTTP and reload.'
}
