const fields = ['outcome', 'baseline', 'proposed', 'pickupTime']

// Return only fixed field names. Neither a parcel ID nor an answer belongs in diagnostics.
export function grade(facts, answer) {
  if (answer === null || typeof answer !== 'object' || Array.isArray(answer) ||
      Reflect.ownKeys(answer).length !== fields.length ||
      !fields.every(field => Object.hasOwn(answer, field))) {
    return { pass: false, errors: ['schema'] }
  }

  const expected = {
    outcome: facts?.outcome ?? 'unknown',
    baseline: facts?.baseline.slot ?? facts?.baseline.reason ?? null,
    proposed: facts?.proposed.slot ?? facts?.proposed.reason ?? null,
    pickupTime: null,
  }
  const errors = fields.filter(field => answer[field] !== expected[field])
  return { pass: errors.length === 0, errors }
}
