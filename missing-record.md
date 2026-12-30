# What should a support agent say when the parcel is missing?

A customer asks why their package was turned away. The lookup returns `null`. If the agent says the lockers were full, it has invented both a delivery attempt and a reason.

I used three cases from a synthetic week of locker traffic to separate those decisions.

| Parcel | Evidence in the lookup | What support can say |
| --- | --- | --- |
| [P-216](https://aminreza3303.github.io/parcel-replay/?parcel=P-216) | The original bank had zero free doors. | “The bank was full when this parcel arrived.” |
| [P-201](https://aminreza3303.github.io/parcel-replay/?parcel=P-201) | In the proposed layout, nine small and five medium doors were free. The parcel needed a large door. | “There was space, but the package wouldn't fit.” |
| P-999 | No matching record. | “I couldn't find that ID. Could you check the number?” |

## A one-field disagreement

I gave two assistant sessions the [same nine requests](docs/eval/suite.js). Each saw slot assignments and counts of free doors. Neither saw the correct classification. For the missing record, [one session](docs/eval/implicit.json) returned a JSON null for the outcome. [The other](docs/eval/trial.json) returned the string `"unknown"` after an extra instruction specified that convention.

Both left the slots and pickup time empty. The first answer failed because the application expected a particular string. Choosing a model on the strength of 8/9 versus 9/9 here would reward guessing an undocumented convention.

## Which part needs a model?

For these four fields, none. The [read-only lookup](docs/inspect.js) already has every fact the application needs. To reproduce the distinction, run this from the repository root with Node.js 20+.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
import { compare } from './docs/report.js'
import { inspect } from './docs/inspect.js'

const report = compare(readFileSync('docs/sample.csv', 'utf8'), 8, 'SML', 0)
function answer(id) {
  const fact = inspect(report, id)
  const placement = side => side?.slot ?? side?.reason ?? null
  return {
    outcome: fact?.outcome ?? 'unknown',
    baseline: placement(fact?.baseline),
    proposed: placement(fact?.proposed),
    pickupTime: null
  }
}
for (const id of ['P-216', 'P-201', 'P-999']) console.log(id, answer(id))
JS
```

For live support, I would check access in the application, query the current shipment service, then give a language model the result to explain in the customer's language. A service timeout needs a retry or a temporary error message. Only a successful lookup can tell us that a record is absent. This demo reads a static file and never contacts a carrier.

## What I would check before shipping

[Compare the same cases side by side](https://aminreza3303.github.io/parcel-replay/eval/compare.html). In the deliberately edited example the missing ID is fixed, but P-201 is now described as full. Both runs score 8/9. Looking at the individual cases catches the mistake before the customer gets the wrong explanation.

The checker covers structured facts. To evaluate the final message, I would separately test whether it invents a pickup time, reveals another customer's information or implies a simulated layout is already installed.
