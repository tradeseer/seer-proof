# Seer Proof

**Can you tell when a financial agent's worst trade disappears?**

Seer Proof is an offline verifier for financial agent decisions. It lets you replay a signed record, challenge a rewritten decision and measure how much the omission changes the result.

[![Reproduce](https://github.com/tradeseer/seer-proof/actions/workflows/reproduce.yml/badge.svg)](https://github.com/tradeseer/seer-proof/actions/workflows/reproduce.yml)
[Terminal demos](docs/demos/) · [Notebook](research/replication.ipynb) · [Data](research/data/) · [Protocol](docs/witnessing.md) · [Benchmarks](#how-much-does-verification-cost) · [Changes](CHANGELOG.md)

## Catch a rewrite

A financial agent loses **4.2500 USD** across two synthetic trades. The operator replaces the losing entry with a timeout, signs the history again and supplies a new checkpoint. The same verifier now reports a **2.8735 USD profit**.

<p align="center">
  <img src="docs/demos/witness.gif" width="558" alt="Four local observers register. Each decision gets a three-signature certificate. At message 02 the same receipt matches the original long and contradicts the replacement timeout. All four observers refuse the rewrite.">
</p>

Both records pass the base check when the operator supplies the reference hashes. **Three receipts saved before the rewrite expose the difference.**

Use Node.js 22.13 or later. CI tests Node 22 and 24. After cloning, the demo runs offline without dependencies or credentials.

```sh
git clone https://github.com/tradeseer/seer-proof.git
cd seer-proof
node research/witness-demo.mjs --live
```

Watch message `02`. The sender retains three signatures on the second entry. The receipt matches the original `LONG` and contradicts the reissued `TIMEOUT`. All four observers refuse to seal the rewrite.

[Open the GIF](docs/demos/witness.gif) · [Run the dispute step by step](docs/witnessing.md#try-a-concrete-dispute) · [Record it yourself](docs/demos/)

<details>
<summary>Trade breakdown and JSON output, checked in CI</summary>

| USD | Original | Reissued |
| --- | ---: | ---: |
| Trade 1 | +2.8735 | +2.8735 |
| Trade 2 | −7.1235 | Timeout |
| **Net** | **−4.2500** | **+2.8735** |

Omit `--live` for machine-readable output. The transcript starts at zero and records an entry and a review per trade. Index 2 is the second entry.

```sh
node research/witness-demo.mjs
```

The demo uses fresh keys and takes about nine seconds locally. Node may print a SQLite warning on stderr. One USD equals 1,000,000 microUSD.

```json
{
  "workers": 4,
  "uniqueKeys": 4,
  "decisions": 4,
  "originalMicroUSD": "-4250000",
  "operatorOnlyWithSubstitutedPinsMicroUSD": "2873500",
  "deliveryChallenge": "CONTRADICTION",
  "disputedIndex": 2,
  "unsealed": "NO_SEAL_QUORUM",
  "refusedFork": 4,
  "threeOfFour": "WITNESSED_PAPER",
  "twoOfFour": "REJECTED",
  "scope": "synthetic, single host"
}
```

[Read the demo](research/witness-demo.mjs) · [Check the transcript](research/check-docs.mjs)

</details>

> [!IMPORTANT]
> A receipt covers a decision someone observed. A hidden account or an entire unregistered run can leave no trace. The demo runs four processes on **one host**. Independent custody, live trading performance and zero-knowledge proofs remain outside this experiment. [Read the trust assumptions](SECURITY.md).

## How much can one omission change?

Now take a separate experiment with **12 opportunities** registered in advance. Each scheduled opportunity occupies one slot, even if the agent passes or times out. Removing the third slot, worth −7.1235 USD, turns **−6.0935 into +1.0300 USD**.

![Of 4,095 possible subsets, 1,192 are profitable. The complete result is negative and omitting slot three flips its sign.](docs/figures/histogram.svg)

[All 4,095 subsets](research/data/masks.csv) · [Deletion bounds](research/data/sensitivity.csv) · [Plot source](research/plots.mjs)

<details>
<summary>Watch the verifier reject a missing trade and check all 4,095 subsets</summary>

<p align="center">
  <img src="docs/demos/omissions.gif" width="558" alt="Omitting slot 3 turns a loss into a profit. The verifier rejects the shortened record. Only the full record passes out of 4,095 selections.">
</p>

```sh
node research/omissions.mjs --omit 3
node research/omissions.mjs --summary
```

Choose any slot from 1 to 12. The first command shows the selected total, then checks the shortened record against the original registration. The second runs the full enumeration. Run `node research/omissions.mjs` for JSON.

[Open the GIF](docs/demos/omissions.gif) · [Recording script](docs/demos/omissions.tape)

</details>

* **Delete rows.** Of 4,095 nonempty subsets, 1,192 show a profit. Three flat slots give each profitable trade set eight representations, leaving 149 distinct profitable trade sets. The registered count rejects all 4,094 shortened records.
* **Rewrite rows.** A second, fully signed 12-slot history keeps the count and registration intact. It reports **+7.9205 USD** with its own checkpoint. A verifier holding the original checkpoint rejects it.

[Inspect the exact results](examples/omissions.json) · [Follow the enumeration](research/omissions.mjs) · [Recompute in Python](research/replication.ipynb)

## Did the exits help?

**Yes, by 5.9900 USD, even though the strategy lost money.** On the same 12 slots, the financial agent takes nine positions, passes twice and misses one entry. We replay the same entries at the same size and direction. One path follows the scripted exits. The other waits for each terminal quote. Both cross the spread and account for funding and fees.

![Cumulative net P&L for the agent and same-entry hold comparator, with four exit effects below](docs/figures/paths.svg)

[Paired path CSV](research/data/path.csv) · [Execution arithmetic](src/economics.mjs) · [Financial methods](docs/methods.md)

Exiting early in slot 1 saved 7.9980 USD. Closing a short in slot 6 cost 8.0060 USD relative to waiting through a recovery. Those two decisions almost cancel. The exits in slots 7 and 11 account for the rest.

| Policy | Net USD | What changes |
| --- | ---: | --- |
| Financial agent | −6.0935 | Scripted entry, side and management |
| Same entries held to horizon | −12.0835 | Exit timing |
| Long every opportunity | −30.4495 | Participation, side and timing |
| Short every opportunity | +27.5985 | Opposite unconditional benchmark |

Relative to always going long, the agent gained 24.3560 USD. Relative to always going short, it trailed by 33.6920 USD.

### Where did the difference come from?

Let $A$ be the financial agent's net cash flow, $H$ its signed entries held to horizon, $L^*$ a long on its active slots and $L$ an unconditional long. Add and subtract the two intermediate policies.

```math
\sum_i(A_i-L_i)=
\underbrace{\sum_i(L_i^*-L_i)}_{\text{participation}}
+\underbrace{\sum_i(H_i-L_i^*)}_{\text{direction}}
+\underbrace{\sum_i(A_i-H_i)}_{\text{management}}.
```

On this tape, $2.3700+15.9960+5.9900=24.3560$ USD. This decomposition holds the price tape fixed and assumes independent slots without market impact or shared capital constraints. [See the cash flows](examples/report.json).

### Which decisions change the conclusion?

Dropping slot 3 turns the net result positive. Dropping slot 1 turns the contribution from exits negative.

<details>
<summary>Find both sign changes with JavaScript</summary>

Run this in a POSIX shell at the repository root. The [base verifier](src/verify.mjs) checks the fixture against its reference hashes. We then subtract one slot at a time in integer microdollars.

```sh
node --input-type=module <<'JS'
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
JS
```

```text
agent 3 1030000
management 1 -2008000
```

Slot labels here start at one. Both results are in microUSD.

</details>

For a fixed additive score $x_i$, sort the observations and subtract the $k$ smallest or largest from the full sum $T$. The maximum and minimum obtainable after exactly $k$ omissions are

```math
T_{\max}(k)=T-\sum_{j=1}^k x_{(j)},\qquad
T_{\min}(k)=T-\sum_{j=n-k+1}^n x_{(j)}.
```

[The frontier algorithm](research/sensitivity.mjs) computes every bound in $O(n\log n)$ time. The [notebook](research/replication.ipynb) independently checks the bounds against exhaustive enumeration. These bounds describe the best and worst selections possible at each deletion count.

## Why three receipts?

An observer signs a decision commitment when it arrives. Later, the verifier compares the retained certificate with the operator's disclosure. The sender can challenge a single conflicting entry even if the observers never seal the full report.

A witnessed score requires three matching journals and timely decisions. A signed pass counts. A missed entry deadline or a missed review on an active position yields `WITHHELD`. The 12-slot experiment includes both kinds of timeout. The base verifier computes a paper result for it, but it does not qualify for a witnessed score.

[Step through the protocol](docs/witnessing.md) · [Challenge code](witness/challenge.mjs) · [Journal storage](witness/store.mjs)

Two quorums of $q$ observers from a roster of $n$ share at least $2q-n$ members. If at most $f$ observers sign conflicting messages, the overlap must contain at least one honest observer. The second inequality leaves enough votes when $f$ observers stay silent.

```math
2q-n>f,\qquad q\le n-f.
```

![Quorum matrix for two through eight observers. Green cells require an honest intersection and tolerate one silent observer](docs/figures/quorum.svg)

[All 35 cells](research/data/cells.csv) · [Bit-mask enumerator](research/quorum.mjs) · [Closed-form cross-check](docs/experiments.md#quorum-intersection)

With four observers and at most one faulty key, two votes allow conflicting certificates in 54 of 180 configurations. Three votes allow zero in 80. Requiring all four would let one silent observer block progress. These counts enumerate possible configurations. They say nothing about how often an observer fails.

## How much does verification cost?

**839.53 ms for 1,024 slots** with three journals, compared with **352.95 ms** for the base replay. These are medians from 11 repetitions per mode on one Apple M3 Pro running Node.js v22.23.4.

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

The three-journal check took **2.38×** as long at 1,024 slots. Fitting log median time against log slot count gives slopes of 0.990 for base replay and 0.973 for witnessed replay across nine sizes. The timer excludes signing, transport, disk access, ingestion, process startup and proof generation. [Inspect the measurement protocol](docs/experiments.md#verification-benchmark).

```sh
node research/benchmark.mjs > my-run.json
```

## What would a private proof have to enforce?

A future proof must bind the same ordered evidence to coverage, economics and the released statistic. Even a correct proof can certify a biased sample if the operator chooses which decisions enter it.

![Signed bit widths of seven financial arithmetic bounds compared with 64-bit and 80-bit representations](docs/figures/bits.svg)

[Integer bounds](research/data/bounds.csv) · [Range analysis](research/ranges.mjs) · [ZK design study](docs/zk.md)

At the allowed input limits, the fee numerator and a conservative intermediate sum each require **75 signed bits**. A field implementation must bound carries and remainders explicitly. For example, the fee on an executed leg is rounded up in integer microdollars.

```js
const legFee = (units, priceMicroUSD, feeBps) =>
  (units * priceMicroUSD * feeBps + 9999n) / 10000n

legFee(1n, 100010000n, 5n) // 50005n
```

The corresponding constraint is $qpb+9999=10000c+r$ with $0\le r\lt 10000$, nonnegative bounded $c$ and injective integer encoding. The [design study](docs/zk.md) compares recursive folding, polynomial commitments, lookup arguments, transparent trace proofs and zkVM receipts. No circuit or privacy guarantee ships in this release.

## Reproduce the research

Run from the checkout. The first four checks use Node.js. The independent cash-flow calculation uses Python 3.10+.

```sh
node --test test/*.test.mjs
node research/reproduce.mjs
node research/figures.mjs
node research/check-docs.mjs
python3 research/oracle.py
```

The [replication notebook](research/replication.ipynb) uses the Python standard library inside Jupyter. The [experiment guide](docs/experiments.md) explains how to regenerate six CSVs and five plots, and how to measure verification on your hardware.

## Where to go next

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
