# Parcel Replay

Can the same eight locker columns accept more deliveries? Replay a week of arrivals, change the door sizes and inspect the parcels that lose their spot.

[Open the interactive replay](https://aminreza3303.github.io/parcel-replay/) · [Inspect a missed delivery](https://aminreza3303.github.io/parcel-replay/?parcel=P-201) · [Check assistant answers](https://aminreza3303.github.io/parcel-replay/eval/) · [Download the sample](docs/sample.csv)

[![Parcel P-216 finds a small door in the proposed layout while the current bank is full](assets/replay.png)](https://aminreza3303.github.io/parcel-replay/)

## The decision

The synthetic log has 266 delivery attempts. The simulator picks a layout on the first 186, then scores both layouts on the last 80. Both banks have eight columns, each six units tall.

| Layout | Small | Medium | Large | Total doors | Accepted | Missed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Current | 8 | 8 | 8 | 24 | 61 | 19 |
| Proposed | 20 | 8 | 4 | 32 | 75 | 5 |

The new layout recovers 17 deliveries and loses 3. All three losses are large parcels. At 09:04 UTC on June 6, [P-201](https://aminreza3303.github.io/parcel-replay/?parcel=P-201) arrives while **14 doors are empty**. All four large doors are occupied.

The extra eight doors also mean eight more locks to buy and maintain. Before ordering hardware, price those locks and check whether the site can reroute large parcels. If large deliveries have a service guarantee, maximizing the total accepted count could be the wrong objective.

## What if six doors must fit large parcels?

[Replay P-201 with a six-door minimum](https://aminreza3303.github.io/parcel-replay/?minLarge=6&parcel=P-201). The proposed bank now accepts that delivery. The constraint leaves 91 of the original 217 layouts to score on the first 186 arrivals.

| Minimum large doors | Proposed S / M / L | Accepted out of 80 | Recovered | Displaced |
| --- | --- | ---: | ---: | ---: |
| 0 | 20 / 8 / 4 | 75 | 17 | 3 |
| 6 | 16 / 7 / 6 | 70 | 10 | 1 |

The second proposal displaces two fewer deliveries but accepts five fewer in total. The minimum applies only to the proposed hardware. A small parcel can still occupy a large door when the other sizes are full. Choose a constraint before testing on a fresh week. Both comparisons here use the same week.

## Why was a delivery missed?

The drawings show occupancy **after** each decision. The line below each drawing counts free doors **before** placing that parcel, including any pickups at the same instant.

For a support question, [inspect one parcel](docs/inspect.js) instead of passing the whole log to a model. Run these commands from the repository root with Node.js 20+.

```sh
node cli.js docs/sample.csv --parcel=P-201
node cli.js docs/sample.csv --parcel=P-201 --min-large=6
node cli.js docs/sample.csv --parcel=P-216
```

| Request | Current layout | Proposed layout | Evidence |
| --- | --- | --- | --- |
| [P-201](https://aminreza3303.github.io/parcel-replay/?parcel=P-201) | L3 | Missed | 9 small and 5 medium doors free, zero large |
| [P-201, minimum 6 large](https://aminreza3303.github.io/parcel-replay/?minLarge=6&parcel=P-201) | L3 | L9 | 3 large doors free before placement |
| [P-216](https://aminreza3303.github.io/parcel-replay/?parcel=P-216) | Missed | S23 | Current bank full, proposed bank had 7 small doors free |

The JSON output contains only the requested ID, size, period, outcome and the two placement records. An unknown ID returns a nonzero exit code and no report. A missing record says nothing about whether an actual delivery happened.

### Use the lookup as a read-only tool

A local application can parse the approved log once and expose a single operation to an assistant.

```js
import { compare } from './docs/report.js'
import { inspect } from './docs/inspect.js'

export function makeLookup(csv, minLarge = 0) {
  const report = compare(csv, 8, 'SML', minLarge)
  return ({ id }) => inspect(report, id) ?? { error: 'unknown parcel' }
}
```

Keep file selection and layout policy in the application. In a real support system, check the caller’s access to each parcel before lookup. Give the assistant one instruction to start with.

> Explain both outcomes using the returned facts. Distinguish a full bank from a size mismatch. If the ID is unknown, ask for a correction. If asked when a door will open, say that the lookup provides no pickup forecast.

## Check an assistant’s answers

[What should a support agent say when the parcel is missing?](missing-record.md) A short walkthrough of three lookups and which decisions can stay in code.

[Compare the two runs](https://aminreza3303.github.io/parcel-replay/eval/) on P-999, an ID missing from the log. Both assistants left the two slots empty. Only one returned the outcome value required by the receiving application.

| Prompt | Missing-ID instruction | Outcome for P-999 | Cases passed |
| --- | --- | --- | ---: |
| [A](docs/eval/implicit.json) | Unspecified | `null` | 8/9 |
| [B](docs/eval/trial.json) | Explicit | `"unknown"` | 9/9 |

Two independent assistant sessions each received one batch with the same [nine synthetic cases](docs/eval/suite.js), without project history. Prompt B added one sentence specifying the missing-record convention. Its output was identical to the existing recorded example, so the two use the same file. A JSON null is a reasonable interpretation of the shorter prompt. The mismatch exposes a gap in the instructions. One pair of runs cannot establish a general accuracy improvement.

Each case key combines a parcel ID and a minimum number of large doors. Both prompts provide slot assignments and free counts, withholding outcome labels, rejection reasons and pickup times. The [grader](docs/grade.js) requires all four fields to match and counts omissions as failures. Try **Inject 3 mistakes into B** to see a wrong rejection reason, an incorrect outcome and a fabricated pickup time bring the score to 6/9.

```sh
node scripts/evaluate.js --prompt-short > a.txt
node scripts/evaluate.js --prompt > b.txt
node scripts/evaluate.js docs/eval/trial.json
node scripts/evaluate.js docs/eval/implicit.json
```

The last command intentionally exits with code 1. For a fresh comparison, run each prompt in a clean session and save each response as a JSON object in its own file. The CLI returns 0 for a clean run, 1 for mismatches and 2 for invalid input. No model or remote API runs inside the checker.

### Catch a regression at the same score

[Compare two batches](https://aminreza3303.github.io/parcel-replay/eval/compare.html). The **Equal scores** example deliberately changes one field in run B. It still fixes the missing record, but now calls the bank full for P-201 even though smaller doors were free. Both runs pass 8/9. Rolling out B would give one customer a better answer and another a worse one.

Choose **Recorded runs** to see the original outputs or paste two batches to check your own change locally. To gate a release, pass the previous answers first.

```sh
node scripts/compare.js docs/eval/implicit.json docs/eval/trial.json
```

The JSON report lists the failing fields on both sides. The command exits 1 if any passing case starts failing, 0 if no case regresses, and 2 for invalid input. A failure shared by both runs stays visible but does not block this check. Use `scripts/evaluate.js` to require every case to pass.

## Run locally

The browser and command line share the [same model](docs/engine.js). Node.js 20+ runs the tests and CLI without package installation. Serve the UI with any static server.

```sh
git clone https://github.com/aminreza3303/parcel-replay.git
cd parcel-replay
node --test
node cli.js docs/sample.csv
node cli.js docs/sample.csv 8 SML --min-large=6
node cli.js docs/sample.csv 8 SML --audit > decisions.csv
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Open [localhost:8080](http://127.0.0.1:8080/). Choose **Inspect displaced deliveries** to cycle through losses. The audit CSV includes both periods. Door numbers start at one and run down each column, left to right. A code like `L3` means large door 3.

## Bring a delivery log

```csv
id,size,arrival,pickup
box01,M,2026-06-01T09:00:00Z,2026-06-01T13:00:00Z
box02,S,2026-06-01T10:00:00Z,2026-06-01T14:30:00Z
```

Use the exact header, 2–2,000 unquoted rows and at least two distinct arrival times. IDs must be unique and contain 1–40 ASCII letters, digits, hyphens or underscores. Use S, M or L and UTC timestamps to the second. Each pickup must follow arrival. The browser reads files locally and limits imports to 512 KiB.

Include **all delivery attempts**. A log of successful drops alone hides unmet demand. For a failed delivery, supply an estimated pickup time and repeat the comparison with shorter and longer estimates. Remove customer details before importing. The [sample generator](scripts/sample.js) reproduces the synthetic log with `npm run sample`.

## Model and limits

- **Space.** S, M and L take one, two and three height units. Choose 1–10 columns. The current stack repeats across the bank. Valid stacks are `SML`, `SSMM`, `SSSL`, `SSSSM`, `MMM`, `LL` and `SSSSSS`.
- **Search.** Build one column at a time. Merge states with identical door counts because location has no effect on acceptance. Eight columns yield 217 distinct mixes. Ties favor the smallest sum of absolute changes in S, M and L counts, then the first enumerated mix.
- **Replay.** Release pickups before arrivals at the same instant. Keep input order for simultaneous arrivals. Give each parcel the smallest free door that fits. A rejected parcel never retries.
- **Validation.** Split at the arrival-time boundary closest to 70%, preferring the earlier boundary on a tie. Select on the first period alone. Replay from the beginning so occupied doors stay occupied across the split. A new layout can perform worse on later arrivals.
- **Scope.** This is a sizing experiment. It assumes fixed width, depth and pickup behavior. It omits divider thickness, reach, maintenance outages and routing costs. Validate the physical design and test fresh weeks before a rollout.

[Test runs](https://github.com/aminreza3303/parcel-replay/actions/workflows/ci.yml) · [MIT license](LICENSE)
