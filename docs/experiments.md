# Reproducing the figures

The repository contains three experiments with separate denominators. The selection experiment uses the original twelve synthetic slots. The witness demo runs a different two-slot disclosure dispute. The benchmark repeats a full-activity workload at nine sizes. Never average those populations together.

## Data lineage

| Artifact | Unit of observation | Source |
| --- | --- | --- |
| [masks.csv](../research/data/masks.csv) | One nonempty subset of opportunity indices | Authenticated [base epoch](../examples/epoch.json) |
| [sensitivity.csv](../research/data/sensitivity.csv) | One deletion count | Sorted bounds and exact subset counts |
| [path.csv](../research/data/path.csv) | One scheduled slot, indexed from one | Cash after settlement under two exit policies |
| [cells.csv](../research/data/cells.csv) | One roster and threshold pair | Ordered quorum pairs with zero or one faulty observer |
| [bounds.csv](../research/data/bounds.csv) | One integer expression | Absolute upper bounds from the plan limits |
| [benchmark.json](../research/data/benchmark.json) | Eleven paired wall and CPU measurements per input size | A recorded offline run, with runtime metadata |
| [timings.csv](../research/data/timings.csv) | One input size and verification mode | Nearest-rank quantiles of the recorded run |

The [analysis module](../research/analysis.mjs) verifies the signed synthetic fixture before deriving the plots. Monetary quantities are signed integer strings in microUSD. Conversion to fractional dollars happens at the display boundary. In a mask, bit 0 corresponds to the first slot, which is labeled 1 on the chart. The witness demo numbers individual messages from zero and uses two messages per opportunity.

```sh
node research/figures.mjs           # Compare to versioned CSV and SVG artifacts
node research/figures.mjs --write   # Intentionally regenerate them after a change
node --test test/research.test.mjs
```

The renderer is self-contained SVG. Continuous integration recomputes deterministic assets using the checked-in timing samples. A fresh timing run is expected to vary. It cannot be used as a byte-for-byte regression expectation.

## Selective disclosure

[Figure 1](figures/histogram.svg) partitions the net cash values of all nonempty subsets into half-dollar intervals $[b,b+0.5)$. Seven exactly flat records are excluded from the bars and counted separately. The bar heights count 2,896 negative and 1,192 positive subsets. Three slots have no exposure, so each nonempty selection of trades can be accompanied by $2^3$ combinations of those flat slots. The 1,192 profitable masks therefore represent 149 distinct profitable trade selections. Selection probabilities depend on the assumed sampling mechanism.

A useful invariant for fixed deletion count $k$ is that each slot appears in exactly $\binom{n-1}{k}$ remaining sets. Therefore, for additive slot cash flows $x_i$,

```math
\frac{1}{\binom{n}{k}}\sum_{|S|=n-k}\sum_{i\in S}x_i =
\frac{n-k}{n}\sum_i x_i.
```

This describes uniform random selection conditional on $k$. An adversary can instead target the upper envelope by deleting the worst slots. At $k=1$ the mean retained sum is about −5.59 USD while the maximum is +1.03 USD.

| Omitted slots | Reports | Profitable | Positive share | Best net USD |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 1 | 0 | 0.00% | −6.0935 |
| 1 | 12 | 1 | 8.33% | +1.0300 |
| 3 | 220 | 39 | 17.73% | +6.2805 |
| 6 | 924 | 275 | 29.76% | +9.5210 |
| 9 | 220 | 83 | 37.73% | +8.6385 |
| 11 | 12 | 4 | 33.33% | +3.8790 |

The [Python notebook](../research/replication.ipynb) computes all sums by the recurrence $V(m)=V(m\setminus b)+x_{\log_2 b}$, where $b$ is the least significant set bit and $m\setminus b$ denotes clearing it. The implementation uses integer bit operations, so no floating logarithm enters the indexing. The JavaScript version instead scans each selection explicitly. Both agree on all 4,095 outcomes and all paired exit effects.

[Figure 2](figures/paths.svg) shows the cumulative cash paths after settlement. The lower bars are individual differences. Early exits in slots 1, 6, 7 and 11 contribute +7.9980, −8.0060, +4.9995 and +0.9985 USD. Removing slot 1 reverses the sign of the aggregate management effect. Removing slot 3 reverses net P&L. These are different conclusions with different influential observations. A portfolio with path-dependent reinvestment would require a new simulation after each omission.

## Quorum intersection

[Figure 3](figures/quorum.svg) counts pairs of quorums whose intersection contains no honest observer. Let $A,B$ be an ordered pair of subsets with $q$ of the $n$ keys each and let $F$ denote a fault set of size $b$. With $r=|A\cap B|$, a contradiction is combinatorially possible if $A\cap B\subseteq F$. Choose $A$, choose its $r$ shared members, choose the remaining members of $B$ from outside $A$, then choose the extra faults.

```math
C(n,q,f)=\binom{n}{q}
\sum_{b=0}^{f}\sum_{r=0}^{\min(q,b)}
\binom{q}{r}\binom{n-q}{q-r}\binom{n-r}{b-r}.
```

Terms with more requested members than available are zero. The full denominator is $\binom{n}{q}^2\sum_{b=0}^{f}\binom{n}{b}$. With a single possible fault the numerator simplifies to

```math
C(n,q,1)=\binom{n}{q}
\left[(n+1)\binom{n-q}{q}+q\binom{n-q}{q-1}\right].
```

For $n=4,q=2$ the two terms contribute 30 and 24, respectively. For $n=4,q=3$ both vanish. The [finite enumerator](../research/quorum.mjs) exhausts all masks up to eight voters in this sweep. The tests compare the closed form against each of 35 roster and threshold pairs. The implementation of the actual observer protocol remains fixed at three of four.

## Verification benchmark

[Figure 4](figures/compute.svg) measures in-memory verification on Apple M3 Pro, macOS arm64, Node v22.23.4, OpenSSL 3.5.9. Input sizes double from 4 to 1,024 slots. Each slot contains an entry and an active review. Direction alternates. Every third slot exits early, starting with the first. Prices cycle through the synthetic tape. All verification inputs are signed before timing. The generator creates fresh observer keys in memory and serializes three complete synthetic journals. No live agent, SQLite write, network transport, proving backend or remote observer participates.

* **Base.** Decode the canonical epoch and pins, validate the fixed schedule, verify financial agent and base witness signatures, authenticate market and terminal signatures, then replay.
* **Witnessed.** Additionally decode the roster and three journals, verify their enrollment, decision and terminal signatures, and reconcile each signed event digest.
* **Timing.** Check both outputs for equality, then perform two untimed warm-up pairs per size and eleven measured pairs. Alternate execution order AB and BA. Use `process.hrtime.bigint()` for elapsed nanoseconds and `process.cpuUsage()` for process user plus system microseconds. The latter can include concurrent runtime activity. The sample includes normal garbage collection and scheduling noise.
* **Statistics.** Sort the eleven samples and use rank $\lceil pN\rceil$ with one-based indexing. The whiskers are observations 2 and 10. The median is observation 6. These are empirical quantiles, not confidence intervals. The raw sample order is preserved.

For $n$ fully active slots, the base path checks $4n+2$ signatures. A complete journal adds $2n+2$ signatures. The three-journal audit checks $10n+8$. Missing decisions would change the base count.

| Mode at 1,024 slots | p10 wall | Median wall | p90 wall | Median CPU | Input bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Base | 337.50 ms | 352.95 ms | 370.92 ms | 359.53 ms | 1,193,009 |
| Three journals | 801.74 ms | 839.53 ms | 876.55 ms | 836.95 ms | 2,665,617 |

At this size, the median wall-clock difference is 486.58 ms. It includes parsing, digest matching and signature checks. This experiment cannot isolate an Ed25519 primitive's latency. The notebook fits ordinary least squares to the log median versus log size separately for each mode, weighting each input size equally. The slopes are descriptive of this one run. The nine points come from the same process, on ascending sizes. Thermal history, operating system scheduling and runtime optimization remain uncontrolled.

### Run locally

```sh
node research/benchmark.mjs > my-run.json
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
import { timing } from './research/analysis.mjs'
const raw = JSON.parse(readFileSync('my-run.json'))
console.table(timing(raw).map(r => ({
  slots: r.slots, mode: r.mode,
  milliseconds: (r.medianNs / 1e6).toFixed(2),
  inputKiB: (r.bytes / 1024).toFixed(1)
})))
JS
```

Record the runtime and CPU alongside results before comparing machines. A future benchmark should randomize problem sizes across fresh processes and isolate validation, crypto and replay using a profiler.

## Arithmetic envelope

[Figure 5](figures/bits.svg) plots $1+\operatorname{bitlength}(B)$ for conservative absolute bounds $B$. The chart's right-hand column subtracts that width from 80. The gold marker at 64 bits illustrates why a single signed machine word can fail. The [range derivation](zk.md) bounds specific integers and leaves finite-field soundness, limb carries, range constraints and privacy analysis to a future implementation.

## Reproducibility limits

The research data has no historical user records. Public fixture key material is intentionally reproducible. Witness demo keys and timestamps vary. The benchmark records machine-specific observations. The plots and tabular analysis are deterministic functions of the stored artifacts. The notebook checks financial arithmetic and counting identities. Cryptographic acceptance is handled by the separate verifiers.
