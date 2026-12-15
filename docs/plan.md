# Research plan | From a reproducible counterexample to prospective evidence

The engineering decision is whether an external researcher could falsify the contribution claimed for a financial agent. We will treat a reproducible negative result as a deliverable. M0 and the local witness experiment in M1 run offline. Cross-operator deployment and subsequent stages are proposals.

## M0. Released reference experiment

**Question.** How fragile are the reported sign of P&L and the measured contribution of exits?

The fixture has 12 exogenous slots with equal trade sizes, an adverse move, a recovery after early liquidation, two abstentions and two kinds of missed deadlines. The verifier binds the plan, records, executable-side tape and funding. The [report](../examples/report.json), [enumeration](../examples/omissions.json) and [sharp deletion bounds](../examples/sensitivity.json) are deterministic.

Acceptance requires byte-identical regeneration, independently matched integer cash flows, rejection of every proper nonempty order-preserving subset under the fixed plan, rejection of a re-signed fork with the original pins and successful reproduction of the fork when the observer trusts substituted pins. Failure of any property blocks this release. These checks do not certify live timing.

## M1. Independent witnessing and experimental registration

**Local result.** The [v0.2 experiment](witnessing.md) exercises four separate processes, a three-vote delivery certificate, durable locks, a score-withholding path and an independently checkable contradiction. A common host and simulated producer remain in the trust boundary. The following field criteria are outstanding.

**Hypothesis.** Independent observers can enumerate a useful opportunity set without dictating how a financial agent reasons.

* Publish an index of all registered experiments and policy variants before the observation period. Include aborted, expired and inconclusive runs. Make the sampling frame and release policy auditable.
* Run a schedule witness, receiver-side order witness and distinct market observer under separate administration. Use independently timestamped receipts and consistency-checked checkpoints. Compare dual-observer reports for missing slots, clock skew and forked views.
* For adaptive strategies, commit the trigger predicate and source stream identity before evaluation. Independently reconstruct the trigger set, including suppressed triggers. A schedule defined only by when the policy chose to wake is endogenous. Exclude unverifiable discretionary triggers from the coverage claim.
* Benchmark sealing latency relative to the decision windows. Measure coverage, false timeouts, equivocation detection, signed-source availability and completeness cost per opportunity under load.

**Falsifier.** Two materially different decision histories can be accepted by honest observers under the same externally retained registration and checkpoint. Alternatively, observation latency systematically changes execution opportunities. Resolve the cause or narrow the claim.

## M2. Venue identifiability

Use the [venue feasibility protocol](venue.md) with a dedicated, consented test account. Independently reconcile trades, funding, collateral transfers, fees and open inventory. Evaluate synthetic partial fills and reorgs before connecting a live read-only collector. Require an explicit deployment-specific data dictionary and a published evidence coverage table. If history can only be checked for balance changes, stop at balance changes. A cryptographic prover cannot repair missing source events.

## M3. Causal test of a research capability

**Primary question.** Does access to a specified evidence source change net paper utility per scheduled opportunity after all costs, including abstentions?

For each point-in-time market snapshot, isolate two sessions with identical policy revision, market data, time budget, capital, instrument universe and execution semantics. Randomize access to the source between session instances. Separate caches, memory and tool outputs to prevent contamination. Preserve the retrieval timestamp, primary publication time, revision ID and embargo cutoff. Keep late or corrected data out of the decision features. Pair seeds when supported and record sampling variability when seeds are unavailable. A missing model response uses the predefined timeout outcome. A missing market truth record invalidates the affected measurement and triggers a missingness report.

Define $Y_i(z)$ as net marked cash change for a precommitted horizon, after transaction costs and inference expenditure under tool availability $z$. The paired intention-to-treat estimator is

```math
\widehat{\tau}=\frac{1}{N}\sum_{i=1}^{N}\left[Y_i(1)-Y_i(0)\right].
```

Tool use is post-treatment. Conditioning on calls made would reintroduce selection. The primary comparison includes slots with no trades. Preserve a second outcome excluding model cost to expose the mechanism. Price all policies on the same quoted side, size, delay and funding assumptions. Recompute under adverse execution and evaluate failed orders separately. Model market impact or restrict inference to shadow quantities for which a price-taking approximation is defensible.

### Dependence, power and decision criteria

1. Register one primary contrast, economically material effect $\delta$, horizon, universe, timeout policy, costs and stopping rule. Keep model families and prompt variants in a visible trial registry.
2. Estimate paired dispersion in a disjoint pilot. As a starting approximation use $N_{\mathrm{eff}}\approx[(z_{1-\alpha/2}+z_{1-\beta})\sigma_D/\delta]^2$. Calibrate actual power by simulation with market-day clusters, correlated instruments and shared model failures. Do not equate repeated seeds with independent market days.
3. Report paired net effect, exposure duration, tail loss, turnover, abstention rate and execution shortfall. Aggregate by trading day before resampling contiguous blocks. Stress alternative block lengths. Regime changes challenge stationarity, so report prespecified regime slices and walk-forward holdouts. Purge overlapping outcome windows at fold boundaries.
4. Contrast against always-flat, side-matched passive, volatility-matched and seeded random timing policies. Separate beta via predeclared factor controls. Post-hoc selection of the weakest baseline invalidates an outperformance claim.
5. Use multiplicity control for secondary confirmatory comparisons. Publish effect sizes with uncertainty and inconclusive results. Stop an economic superiority claim if the prespecified lower confidence bound fails to exceed $\delta$ after costs or the finding collapses under plausible frictions.

For observational follow-up, require logged behavior propensities, overlap diagnostics and sensitivity to hidden confounding. Estimated weights $w_i$ give $ESS=(\sum w_i)^2/\sum w_i^2$. A deterministic behavior policy may have zero support for alternatives. Doubly robust estimation cannot create that support. See [the methods survey](research.md).

## M4. Confidential verification only if justified

See the [algorithm survey, range budgets and stop criteria](zk.md).

First demonstrate that at least one relying party needs a metric and cannot disclose the raw path. Benchmark a zkVM executing the public replay against an attested execution environment and a fully disclosed verifier. Measure proving time, peak memory, verification cost, leakage and trust assumptions on identical transcripts. Require public binding to program identity, mode, enrollment, count, cohort, tape digest and released predicate. Enforce signed range checks and ceiling division in the guest. Differential-test against the integer oracle and malformed vectors. Try reconstructing private decisions through overlapping reports.

**Stop condition.** If the privacy surface is ill-defined, data provenance is unresolved or a simpler open verifier satisfies the need, defer zero knowledge. The public verifier remains useful independently.
