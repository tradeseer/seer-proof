# Seer Proof changes

This log tracks changes to the experiments on `main`. The version numbers identify research profiles. Each commit link points to the source used for that result.

## Terminal recordings

[Watch both commands](docs/demos/) or run them against the synthetic fixtures. The existing commands still emit JSON by default.

* `node research/witness-demo.mjs --live` prints each verified certificate and challenges the original and reissued entries with the same receipt.
* `node research/omissions.mjs --omit 3` checks a record with one slot missing. Choose any slot from 1 to 12.
* `node research/omissions.mjs --summary` counts all 4,095 selections and shows how many pass.

## Reproducible walkthrough · [0b3b5c7](https://github.com/tradeseer/seer-proof/commit/0b3b5c7)

The [quickstart](README.md#catch-a-rewrite) now puts the original and reissued records side by side. [One certificate](docs/witnessing.md#2-hold-the-receipt-fixed) matches the original entry and contradicts the replacement. Try both before accepting a score.

* The [documentation check](research/check-docs.mjs) compares the README output with a fresh run and checks seven CLI results, including the intentional nonzero exits.
* The [methods](docs/methods.md) and [plots](docs/experiments.md) now use the same one-based slot numbers. The JSON indices still begin at zero.
* Signing rules, verifier behavior, stored observations and benchmark samples are unchanged.

## Research figures and benchmarks · [fc8cb70](https://github.com/tradeseer/seer-proof/commit/fc8cb70)

How much does a full journal check cost? At 1,024 slots the median rose from 352.95 ms to 839.53 ms on the reference machine. The [timing protocol](docs/experiments.md#verification-benchmark) lists the operations inside the timer.

* Rebuild five SVGs and six CSVs from the signed fixture, finite models and [198 timing observations](research/data/benchmark.json).
* Check the selection counts and sensitivity bounds with an [independent Python notebook](research/replication.ipynb).
* Run `node research/figures.mjs` to detect differences from the published artifacts.

## Witnessed paper evaluation v0.2 · [b965fbf](https://github.com/tradeseer/seer-proof/commit/b965fbf)

A sender can now dispute a replacement using a certificate saved at decision time. Previously, a verifier relying on the operator for both the record and its reference hashes could accept either history.

* The [witness profile](docs/witnessing.md) requires three matching journals from a fixed roster of four. A missed active deadline withholds the score.
* The [quorum model](research/quorum.mjs) enumerates intersecting votes and possible faults. All demo workers share one physical host.
* The [arithmetic study](docs/zk.md) derives range constraints for a possible future proof system.

## Base replay v0.1 · [b2abcd8](https://github.com/tradeseer/seer-proof/commit/b2abcd8)

Removing just one of 12 scheduled opportunities changes the synthetic result from −6.0935 to +1.0300 USD. The [base verifier](docs/protocol.md) checks the registered count, signed messages and price tape. The [omission experiment](research/omissions.mjs) shows what happens when the operator replaces the entire record instead.
