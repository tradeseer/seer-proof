# Seer Proof

[![Reproduce](https://github.com/tradeseer/seer-proof/actions/workflows/reproduce.yml/badge.svg)](https://github.com/tradeseer/seer-proof/actions/workflows/reproduce.yml)
[Research notebook](research/replication.ipynb) · [Raw data](research/data/) · [Protocol](docs/witnessing.md) · [Benchmark](docs/experiments.md) · [MIT](LICENSE)

**Can an operator erase a losing decision from a financial agent's track record?**

Seer Proof is an open research project on selective disclosure, cryptographic witnessing and counterfactual execution. It records the decisions a financial agent was expected to make, including passes and missed deadlines. It then asks how much of the reported outcome survives independent replay.

In our 12-slot synthetic experiment, the complete result is **−$6.0935**. Remove the third slot and it becomes **+$1.0300**. Every remaining number is genuine within the simulation. The misleading result comes entirely from what disappeared.

![Histogram of all 4,095 nonempty subsets, with the original result and the result after omitting slot three marked](docs/figures/histogram.svg)

[Download all 4,095 subsets](research/data/masks.csv) · [Deletion bounds](research/data/sensitivity.csv) · [Plot source](research/plots.mjs)

Of the 4,095 possible reports, **1,192 are profitable**. Those correspond to 149 distinct profitable trade sets because appending a flat slot changes membership without changing P&L. Only the original cohort passes the fixed-registration replay. The exhaustive deletion test stops at the cardinality check. The harder case is a fully re-signed replacement.

> **Research scope.** All trading data is synthetic. The compute measurements are real local runs. Witnesses in the demo share one physical host. The project makes no claim of live trading performance, independent institutional custody, zero-knowledge execution or persistent financial skill.

## Run the experiments

Node.js 22.13+ on the tested 22 and 24 lines. No package install, credentials, wallet or network service required after cloning. The SQLite runtime may emit an experimental API warning.

```sh
git clone https://github.com/tradeseer/seer-proof.git
cd seer-proof

node research/witness-demo.mjs    # Four processes, fresh keys, deliberate substitution
node research/omissions.mjs       # Exhaustive deletion and fork experiment
node research/quorum.mjs          # Intersect quorum pairs under observer faults
node research/reproduce.mjs       # Regenerate six reference artifacts in memory
node research/figures.mjs         # Check five plots and six CSVs byte for byte
node --test test/*.test.mjs       # Protocol, economics and research tests
python3 research/oracle.py        # Optional independent cash-flow calculation
```

For an interactive replication, run [the Python notebook](research/replication.ipynb) in Jupyter with Python 3.10+. Its analysis uses only the standard library. The [experiment guide](docs/experiments.md) covers the raw data, formulas, timing harness and regeneration commands.

## 1. Which decisions added value?

The financial agent takes nine positions, passes twice and misses one scheduled entry. We hold entry price, size, direction and the price tape fixed. One path accepts the agent's exit decisions. The other holds each position to the terminal quote. Both cross the spread and pay signed funding and per-leg fees.

![Cumulative net P&L for the agent and same-entry hold comparator, with four exit effects below](docs/figures/paths.svg)

[Paired path CSV](research/data/path.csv) · [Execution arithmetic](src/economics.mjs) · [Financial methods](docs/methods.md)

The first exit saved $7.9980. The sixth slot closed a short before a recovery, costing $8.0060 relative to waiting. Their effects almost cancel. Across all four early exits, the financial agent saved **$5.9900** while still losing money overall.

| Policy | Net USD | What changes |
| --- | ---: | --- |
| Financial agent | −6.0935 | Scripted entry, side and management |
| Same entries held to horizon | −12.0835 | Exit timing |
| Long every opportunity | −30.4495 | Participation, side and timing |
| Short every opportunity | +27.5985 | Opposite unconditional benchmark |

With $A$ the financial agent, $H$ its signed entries held to horizon, $L^*$ a long only on its active slots and $L$ an unconditional long, the exact accounting identity is

$$
\sum_i(A_i-L_i)=
\underbrace{\sum_i(L_i^*-L_i)}_{\text{participation}}
+\underbrace{\sum_i(H_i-L_i^*)}_{\text{direction}}
+\underbrace{\sum_i(A_i-H_i)}_{\text{management}}.
$$

For this tape, $2.3700+15.9960+5.9900=24.3560$ USD above the unconditional long. Against an unconditional short, the financial agent trails by $33.6920$ USD. A change of benchmark reverses the relative conclusion. The attribution assumes independent slots without market impact or shared capital constraints.

### Recompute the most influential omissions

Run this from the checkout. The verifier authenticates the synthetic fixture against its reference pins. The analysis then removes one slot at a time using integer microdollars.

```js
// node --input-type=module
import { readFileSync } from 'node:fs'
import { verifyEpoch } from './src/verify.mjs'

const run = verifyEpoch(readFileSync('examples/epoch.json'),
                        readFileSync('examples/pins.json'))

for (const metric of ['agent', 'management']) {
  const full = BigInt(run.net[metric])
  for (const slot of run.slots) {
    const remaining = full - BigInt(slot[metric])
    if (full * remaining < 0n) {
      console.log(metric, slot.i + 1, remaining.toString())
    }
  }
}
```

```text
agent 3 1030000
management 1 -2008000
```

For a fixed additive score $x_i$, sort the observations and subtract the $k$ smallest or largest from the full sum $T$. The maximum and minimum obtainable after exactly $k$ omissions are

$$
T_{\max}(k)=T-\sum_{j=1}^k x_{(j)},\qquad
T_{\min}(k)=T-\sum_{j=n-k+1}^n x_{(j)}.
$$

[The frontier algorithm](research/sensitivity.mjs) computes every bound in $O(n\log n)$ time. The [notebook](research/replication.ipynb) independently checks the bounds against exhaustive enumeration. These are selection extrema, not confidence intervals.

## 2. Can a signed history still be misleading?

Yes. In the base experiment the publisher can issue a second internally consistent history worth **+$7.9205** under the same registration. It passes when the verifier accepts the replacement checkpoint. A verifier that retained the original checkpoint rejects it.

The **witness experiment** uses a separate two-slot fixture. Four observer processes maintain their own SQLite journals and Ed25519 keys. The sender retains a three-signature delivery certificate before the publisher opens the result.

```mermaid
sequenceDiagram
    participant A as Financial agent
    participant W as Four observers
    participant P as Publisher
    participant V as Verifier
    A->>W: Signed commitment at decision time
    W-->>A: Durable receipts from distinct keys
    A->>V: Retained delivery certificate
    P->>V: Proposed opening and replacement pins
    V->>V: Compare the certified and disclosed envelopes
    W-->>V: Independent journals for full audit
```

| Adversarial case | Observed outcome |
| --- | --- |
| Original two-slot transcript | −$4.2500, three complete journals accepted |
| Replace the losing entry with a timeout | +$2.8735 under publisher-supplied base pins |
| Challenge the replacement | `CONTRADICTION` at zero-based index 2 |
| Ask the observers to seal it | All four refuse |
| Submit just two journals | `QUORUM` rejection |
| Genuine active deadline missed | `WITHHELD`, no numeric score |

The base verifier computes paper outcomes even for timeouts under its recorded fallback rules. The witness overlay applies stricter publication criteria. A signed pass counts as a decision. A missed active deadline prevents release of a witnessed score.

[Reproduce the dispute](docs/witnessing.md) · [Direct challenge](witness/challenge.mjs) · [Observer store](witness/store.mjs) · [Security assumptions](SECURITY.md)

### Why three of four?

Two size-$q$ quorums among $n$ registered observers share at least $2q-n$ identities. With at most $f$ equivocating keys, safety requires an honest overlap. Progress despite $f$ silent observers additionally requires enough remaining votes.

$$
2q-n>f,\qquad q\le n-f.
$$

![Quorum matrix for two through eight observers. Green cells require an honest intersection and tolerate one silent observer](docs/figures/quorum.svg)

[All 35 cells](research/data/cells.csv) · [Bit-mask enumerator](research/quorum.mjs) · [Closed-form cross-check](docs/experiments.md#quorum-intersection)

For four observers and at most one faulty key, two votes allow 54 conflicting cases out of 180. Three votes allow zero out of 80. Four votes stall when one observer is silent. The counts enumerate logical configurations. They do not predict incident frequency.

**What remains invisible?** An action that bypasses every observer, a hidden account or an entirely unregistered run. The relying party must obtain the roster independently. A publisher that controls the host could control every local process.

## 3. Compute and scaling

We measured both verification paths on the same pre-signed inputs. Each slot contains an active entry and review. The witnessed path verifies three complete journals in addition to the base transcript. The harness includes canonical decoding, signature verification, reconciliation and cash-flow replay.

![Log-log verifier scaling plot showing median base and witnessed times with p10 and p90 whiskers](docs/figures/compute.svg)

[198 raw measurements](research/data/benchmark.json) · [Timing summary](research/data/timings.csv) · [Benchmark source](research/benchmark.mjs)

| Slots | Base median | Witnessed median | Witnessed signatures | Witnessed input |
| ---: | ---: | ---: | ---: | ---: |
| 4 | 1.44 ms | 3.81 ms | 48 | 13,640 B |
| 16 | 5.21 ms | 13.11 ms | 168 | 44,568 B |
| 64 | 20.65 ms | 49.80 ms | 648 | 168,711 B |
| 256 | 83.83 ms | 198.60 ms | 2,568 | 666,820 B |
| 1,024 | 352.95 ms | 839.53 ms | 10,248 | 2,665,617 B |

At 1,024 slots the three-journal audit took **2.38×** the base median. The measured log-log slopes were 0.990 and 0.973 across nine input sizes. This is a single Apple M3 Pro run with Node v22.23.4. Signing, transport, disk access, ingestion, process startup and proof generation are excluded. [See the measurement protocol](docs/experiments.md#verification-benchmark).

```sh
node research/benchmark.mjs > my-run.json
```

## 4. What would a private proof have to enforce?

A future proof must bind the same ordered evidence to coverage, economics and the released statistic. Even a correct proof can certify a biased cohort when its inputs come from an incomplete source.

![Signed bit widths of seven financial arithmetic bounds compared with 64-bit and 80-bit representations](docs/figures/bits.svg)

[Integer bounds](research/data/bounds.csv) · [Range analysis](research/ranges.mjs) · [ZK design study](docs/zk.md)

At the allowed input limits, the fee numerator and a conservative intermediate sum each require **75 signed bits**. A field implementation must bound carries and remainders explicitly. For example, the fee on an executed leg is rounded up in integer microdollars.

```js
const legFee = (units, priceMicroUSD, feeBps) =>
  (units * priceMicroUSD * feeBps + 9999n) / 10000n

legFee(1n, 100010000n, 5n) // 50005n
```

The corresponding constraint is $qpb+9999=10000c+r$ with $0\le r<10000$, nonnegative bounded $c$ and injective integer encoding. The [design study](docs/zk.md) compares recursive folding, polynomial commitments, lookup arguments, transparent trace proofs and zkVM receipts. No circuit or privacy guarantee ships in this release.

## Explore the project

| Path | Contents |
| --- | --- |
| [Experiment guide](docs/experiments.md) | Data dictionary, quantitative replication and benchmark design |
| [Research survey](docs/research.md) | Prior work in cryptography, financial econometrics and ML |
| [Base protocol](docs/protocol.md) | Encoding, signatures, state transitions and trust anchors |
| [Independent witnessing](docs/witnessing.md) | Certificates, challenge semantics and persistent observer state |
| [Financial methods](docs/methods.md) | Cash flows, attribution, sensitivity and interpretation |
| [Threat model](SECURITY.md) | Omission, collusion, rollback and withheld evidence |
| [Venue study](docs/venue.md) | Whether public rollup data identifies every execution |
| [Research plan](docs/plan.md) | Prospective experiments and falsification criteria |
| [Contributing](CONTRIBUTING.md) | Submit a synthetic counterexample or an independent verifier |

[MIT license](LICENSE) · [Source](src/) · [Test vectors](examples/) · [Research code](research/)
