# Contributing to Seer Proof

The most useful contribution is a small counterexample that changes a conclusion.

1. State the claimed invariant and the weakest trust assumptions required to break it.
2. Add a synthetic fixture and a deterministic regression case. Include one valid neighboring case.
3. Run `node --test test/*.test.mjs`, `node research/reproduce.mjs` `node research/witness-demo.mjs`, `node research/quorum.mjs`, `node research/ranges.mjs` and `python3 research/oracle.py` from the repository root.
4. For a protocol change, version the profile and include independent vectors. Do not rewrite published fixtures in place. For new metrics, define the population, time boundary, cash-flow conventions, units, estimand and failure modes.
5. Keep examples synthetic and free of proprietary prompts, API tokens, private keys, provider logs and real account identifiers. The v0.1 fixture key derivation is intentionally public. Keep observer databases and their fresh private keys outside the repository.

Relevant open questions include how to enumerate adaptive triggers, how to detect withheld runs, and when aggregate venue data can identify path-dependent metrics. Contributions are under the [MIT license](LICENSE). See [security reporting](SECURITY.md) for sensitive findings.

### Figures and computing experiments

Run `node research/figures.mjs` to check the published SVGs and CSVs. Use `--write` only when intentionally regenerating them. Keep new benchmark samples separate from the archived reference run. Preserve machine metadata, repeat count, units and the timed region. Re-execute [the notebook](research/replication.ipynb) if the underlying analysis changes.
