# Financial methods | What changes the result?

## Predeclared estimand

For this fixed, synthetic, non-overlapping cohort, how much net cash flow changes if each entered position is held until the same terminal observation? This is a finite-sample policy contrast. We also evaluate participation and direction. The cohort has no portfolio compounding or capital reuse across slots. No percentage return is implied.

### Net liquidation value per opportunity

Let $q$ denote units and $s$ equal $+1$ for a long and $-1$ for a short. The entry price $p_0$ is ask for a long and bid for a short. The exit price $p_t$ is bid for a long and ask for a short. The exit index $t$ is either intermediate or terminal. The market observer supplies funding cash amounts per unit with positive sign for a payment by longs. Interest over the first interval is $f_A$ and over the second is $f_B$.

```math
c(p)=\left\lceil q p b / 10^4 \right\rceil,\qquad
Y(s,t)=s q \left[p_t-p_0-f_A-\mathbf{1}_{t=\mathrm{end}}f_B\right]-c(p_0)-c(p_t).
```

$b$ is a fee in basis points. The rounding unit is one microdollar per executed leg. The spread is already in the crossing prices. A flat position earns zero. The reference engine uses arbitrary precision integers. The [Python oracle](../research/oracle.py) computes signed cash flows using rational arithmetic.

Slot numbers here match [the path data](../research/data/path.csv) and start at one. The verifier's JSON field `i` starts at zero.

In slot 1 the long crosses at 100.01, exits at 102.99 and pays 0.005 funding plus 0.101500 fees. Net is +2.873500 USD. A terminal exit at 94.99 would produce −5.124500 USD, so the early close contributes +7.998000 USD. In slot 6 an early short exit costs 8.006000 USD relative to waiting through a recovery. Both remain in the cohort.

## Exact decomposition

For each slot, let $A$ denote the actual scripted paper policy, $H$ its signed entry held to terminal, $L^*$ a terminal long only on the same active slots, and $L$ an unconditional terminal long. Then

```math
\sum_i(A_i-L_i) =
\underbrace{\sum_i(L_i^*-L_i)}_{\text{participation}}
+\underbrace{\sum_i(H_i-L_i^*)}_{\text{direction}}
+\underbrace{\sum_i(A_i-H_i)}_{\text{management}}.
```

| Term | USD | Interpretation conditional on this reference order |
| --- | ---: | --- |
| Participation | +2.3700 | Remove inactive slots from always long |
| Direction | +15.9960 | Change chosen long exposures to the agent's selected side |
| Management | +5.9900 | Replace horizon closes with selected early closes |
| Total relative to always long | +24.3560 | Sum of all three terms |
| Total relative to always short | −33.6920 | Reveals strong benchmark dependence |

The identity telescopes by construction. Reordering interventions or changing the benchmark changes attribution. Participation pools voluntary passes and technical timeouts. Neither missing response counts as an intentional judgment. The unconditional baselines have more time in market. The same-entry hold comparator isolates exit timing under the stipulated execution model. It still changes exposure duration.

The report counts positive, negative and exactly flat trades separately. Boundary drawdown is $\max_{0\leq j\leq k\leq n}(S_j-S_k)$, where $S_0=0$ and $S_k$ is cumulative net cash at slot boundaries. Intraperiod excursion, liquidation, latency distributions, queue position, cross-impact, shared margin, partial fills and collateral yield are outside the model. The liquidity test requires visible size at the top of book. It cannot establish an actual fill.

## Selective disclosure sensitivity

Let $x_i$ be a separable slot score such as net cash or management effect. Write $T=\sum x_i$ and sort $x_{(1)}\le\ldots\le x_{(n)}$. For exactly $k\lt n$ arbitrary deletions, the extrema of the remaining sum are

```math
\left[T-\sum_{j=n-k+1}^n x_{(j)},\quad T-\sum_{j=1}^k x_{(j)}\right].
```

The upper endpoint removes the $k$ smallest observations. Exchanging any selected deletion for a smaller retained observation can only increase the retained sum. The lower endpoint follows by negation. These bounds are tight. Interior values may be unattainable. Sorting dominates at $O(n\log n)$, followed by two linear prefix sums. The [test suite](../test/economics.test.mjs) checks every deletion count against exhaustive enumeration.

| Removed | Net P&L range in USD | Management effect range in USD |
| ---: | ---: | ---: |
| 0 | −6.0935 to −6.0935 | +5.9900 to +5.9900 |
| 1 | −9.9725 to +1.0300 | −2.0080 to +13.9960 |
| 2 | −12.8460 to +4.1545 | −7.0075 to +13.9960 |

This models post-hoc suppression from a known complete table. It cannot recover unseen history. If the number of unobserved slots is bounded by $m$ and each missing score is in $[a,b]$, a different partial-identification bound on the full total is $[T+m\min(0,a),T+m\max(0,b)]$. Without trustworthy bounds on both missingness and payoff magnitude, a positive published score has no finite worst-case guarantee. A stateful portfolio requires replaying the full path after each intervention.

## Interpretation limits

12 scripted opportunities are a deterministic counterexample. There is no stochastic sampling design, p-value, annualization, live forecast or out-of-sample alpha estimate. The 1,192 profitable subsets count ways of selectively showing data. They are dependent and do not estimate the probability of reporting fraud. The omission loop rejects trimmed bundles at the row-count gate. Separate tests target equal-length substitution, timing, semantic validity, authentication and equivocation.

Proving the accounting does not prove that the financial agent authored a decision, read a news article or would have changed its behavior without that article. See the [prospective design](plan.md) for what would be required.
