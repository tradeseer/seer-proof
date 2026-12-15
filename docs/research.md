# Research survey | Verifiability and attribution for financial agents

Snapshot of sources reviewed on 15 December 2026. This is a targeted technical survey, not a systematic review or patent clearance. We searched for counterexamples to originality in cryptographic audit trails, private portfolio attestations, trading benchmarks, causal evaluation, and live venue data availability. We prioritized protocol specifications, implementations, preprints and primary research. Product pages describe vendor claims. We did not independently test those services. Preprints are evidence of an idea in circulation and can change.

## 1. Claims that already have direct prior art

| Prior art | Existing direction | Implication |
| --- | --- | --- |
| [Chinco, Proving You Can Pick Stocks Without Revealing How](https://www.alexchinco.com/proving-you-can-without-revealing-how.pdf) | Simulation-based reasoning and encrypted verification of stock selection | Private financial skill claims have an existing formal literature. Define exactly which information a score leaks. |
| [Horizen Labs Verifiable PnL](https://agent-registry.horizenlabs.io/verifiable-pnl/) | Provider advertises ZK performance credentials for trading agents | A private P&L badge is an occupied product category. No inference here about their denominator guarantees. |
| [AuditZK](https://www.auditzk.com/track-record) | Broker-connected confidential computation and signed results | Compare trusted computing base, source authorization, and period boundaries before investing in a prover. |
| [Verithra public verifier](https://github.com/nicholasmacaskill/verithra-public) | Describes confidential metrics and prospective shadow testing | Combining paper testing and attestations alone offers limited differentiation. |
| [VeritasChain Protocol](https://github.com/veritaschain/vcp-spec) and [trading PoC](https://github.com/veritaschain/vcp-rta-reference) | Trading evidence, anchoring and verification | Prefer interoperable evidence envelopes where possible. Separate compliance with a format from sufficiency for attribution. |
| [TensorSwing verifier](https://tensorswing.ai/proof) | Describes pre-outcome sealed sets, timestamping, audit sampling and abstentions | Closest overlap with precommitting the denominator. This release adds a two-stage execution contrast and a deletion sensitivity experiment. |
| [Notch specification](https://www.notch.finance/notch-protocol-paper.pdf) | Commit-reveal prediction market scoring with oracle resolution | A calibrated directional forecast and the economics of an executed position are separate estimands. |

**Implication.** Building a new generic log, token or score registry would duplicate substantial work. The research question for this repository is whether explicitly accounting for nonparticipation, failed responses and post-entry interventions changes conclusions about a financial agent. A pre-existing verifier that supports these experiments would be a reason to upstream the methods and retire the custom envelope.

## 2. Provenance, omission and time

* [Kamimura, On the Incompleteness of Cryptographically Verifiable Audit Logs Under Omission Adversaries](https://prtimes.jp/a/?c=173766&f=d173766-39-14e7cbdb74daf2e7d066e1d73a8c4fed.pdf&r=39) examines the unobservable-event problem. A verifier given only a publisher-selected log has no external enumeration of what should exist. Our counterexample in [SECURITY](../SECURITY.md) applies that observation to slot receipts.
* [Dagher et al., Provisions](https://crypto.stanford.edu/~dabo/pubs/abstracts/provisions.html) addresses private solvency. The analogous question here is who authenticates the population of positions and liabilities. Inclusion for a particular customer and complete population coverage require different evidence.
* [Notarized Agents](https://arxiv.org/abs/2606.04193) places attestation at the service receiving an action. A market gateway is a plausible observation point. It has no direct knowledge of a policy's untransmitted intents.
* [Proof of Execution](https://arxiv.org/abs/2607.05397) separates a contract, execution events and replay state. We similarly specify the schedule and transition function. Our current observer cannot attest the interpreter that produced a decision.
* [Certificate Transparency v2, RFC 9162](https://www.rfc-editor.org/rfc/rfc9162.html) specifies inclusion and consistency proofs. [C2SP log witnesses](https://github.com/C2SP/C2SP/blob/main/tlog-witness.md) describe checkpoint cosigning. A future cohort registry needs observer continuity and split-view detection. A Merkle path to an isolated root gives neither.
* [RFC 3161](https://www.rfc-editor.org/rfc/rfc3161.html) provides a model for third-party timestamp tokens. Time attestation of a commitment can constrain backdating. It cannot certify the date on which a publisher first learned a result.
* [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785.html) and [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032.html) inform encoding and authentication. The reference wire profile restricts JSON to eliminate cross-language numeric and Unicode edge cases. No interoperability certification is claimed.

## 3. What can be proved privately?

[DECO](https://arxiv.org/abs/1909.00938) studies origin and context integrity for TLS-derived assertions. [TLSNotary verification](https://tlsnotary.org/docs/protocol/verification/) illustrates authenticated transcript commitments and selective opening. A genuine response for page one remains consistent with a caller withholding page two. To argue coverage, bind the endpoint, scope, request parameters, pagination direction, continuation tokens, error behavior, snapshot identifier and terminal predicate. Prove that the service actually exposes all events required by the estimand.

[zkLLM](https://arxiv.org/abs/2404.16109) considers proving inference. [RISC Zero receipts](https://dev.risczero.com/api/3.0/zkvm/receipts) illustrate binding public output to a program image. [ERC-8004](https://eips.ethereum.org/EIPS/eip-8004) exposes validation hooks for agent systems. These occupy different layers. Verifying a scoring program, authenticating the financial agent's inference, verifying completeness of its market inputs and assigning economic value to its tool calls are four distinct problems.

A private aggregation research target takes public input $x=(I,C,\mathrm{programID},n,\mathrm{metricID},\mathrm{claim})$ and private witness $w=(P,R,T,\mathrm{signatures})$. It proves that the archived commitments open, every index is valid, arithmetic is range constrained, and the agreed claim follows from replay. This would require a separately defined privacy profile. With public openings and published keys our present fixture intentionally offers zero confidentiality. Even in a private profile repeated overlapping interval queries can difference out individual trades. Restrict releases to fixed nonoverlapping epochs and evaluate reconstruction risk before promising confidentiality.

## 4. Measuring agent behavior

| Study or specification | Consequence for the design |
| --- | --- |
| [LiveTradeBench](https://arxiv.org/abs/2511.03628) | Preserve temporal ordering of information and actions. Account for evolving positions when leaving the isolated one-slot model. |
| [Agent Market Arena](https://arxiv.org/abs/2510.11695) | Continuous multi-market evaluation makes shared trading calendars, execution conventions and data lineage critical. |
| [Wang, LLM Trading Agents Earn Beta, Not Alpha](https://arxiv.org/abs/2611.19530) | Reports seed dispersion and factor exposure in its setting. Include repeat runs, market regimes and signed exposure controls before interpreting returns. |
| [Akepanidtaworn et al., Selling Fast and Buying Slow](https://www.nber.org/papers/w29076) | Entry and exit performance may differ. The institutional-investor study motivates testing exit decisions separately. Its results cannot be transferred directly to financial agents. |
| [GIPS handbook for firms](https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/) | Account for transaction costs and external flows when extending to managed portfolios. This repository reports synthetic net cash only and claims no GIPS compliance. |

### Estimation under selection

[Dudík, Langford and Li](https://arxiv.org/abs/1103.4601) combine reward modeling and propensity weighting in contextual bandits. [Jiang and Li](https://proceedings.mlr.press/v48/jiang16.html) extend doubly robust estimation to sequential off-policy value. Under sequential interventions, trajectory weights can explode. If a historical policy never allowed a particular intervention on some histories, those trajectories cannot be identified nonparametrically from the log. Guessing propensities from a model's explanation is invalid. With explicit randomization, measure overlap, adherence and effective sample size.

[Hernán and Robins](https://www.hsph.harvard.edu/miguel-hernan/wp-content/uploads/sites/1268/2024/01/hernanrobins_WhatIf_2jan24.pdf) provide the causal identification framework. Our paired paper comparison assumes that replacing an exit leaves the subsequent tape unchanged. This becomes untenable with impact, binding capital constraints, liquidation and adaptive follow-up decisions. Identifying the marginal benefit of research requires prospective intervention on tool access.

[Politis and Romano](https://www.tandfonline.com/doi/abs/10.1080/01621459.1994.10476870) motivate resampling dependent observations by blocks under stationarity assumptions. [Bailey and López de Prado](https://davidhbailey.com/dhbpapers/deflated-sharpe.pdf) address selection among estimated Sharpe ratios and nonnormality. Report the full trial family, time dependence and negative findings. A correction cannot rescue an undisclosed model-selection process.

## 5. The venue boundary

[Lighter's whitepaper, sections 2.1 and 2.2](https://assets.lighter.xyz/whitepaper.pdf#page=4) describes aggregate account updates in Ethereum blob data. [Trade](https://github.com/elliottech/lighter-python/blob/main/docs/Trade.md), [funding](https://github.com/elliottech/lighter-python/blob/main/docs/PositionFunding.md), [account](https://github.com/elliottech/lighter-python/blob/main/docs/AccountApi.md) and [order](https://github.com/elliottech/lighter-python/blob/main/docs/OrderApi.md) API documents describe a richer observation surface. [The integration note](venue.md) separates information retrieval from authenticated coverage. We have not established that a particular deployment or fork exposes sufficient data.

## Open disputes

1. Can an independent observer reconstruct the intended denominator for adaptive strategies without forcing a fixed clock onto the policy?
2. Can evidence release avoid leaking a thin-market strategy through order timing or differences between adjacent reports?
3. Does relative performance survive time-matched, side-matched and cost-matched controls across regimes?
4. Is a verified deterministic score useful if the most important omissions occur before registration?

A negative result on any of these questions is a valid research outcome.
