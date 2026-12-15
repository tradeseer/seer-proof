# Contributing to Seer Proof

Start with a result another reader can reproduce. A small synthetic example that overturns a claim is especially useful.

## Where to start

| Question | Start here | Test against |
| --- | --- | --- |
| Can a changed decision pass under the same retained receipt? | [Witness policy](witness/policy.mjs) | [Witness tests](test/witness.test.mjs) |
| Can the same entries produce different net cash flows? | [Execution model](src/economics.mjs) | [Independent Python calculation](research/oracle.py) |
| Can a selection beat a published deletion bound? | [Sensitivity algorithm](research/sensitivity.mjs) | [All 4,095 subsets](research/data/masks.csv) |

For a public research issue, give the commit, runtime, exact command, claim under test, expected result and observed result. Include the smallest synthetic input that reproduces the difference and a neighboring case that still works. For sensitive findings, follow [security reporting](SECURITY.md#reporting).

## Before a pull request

Use Node.js 22.13+ and Python 3.10+ from the repository root. No package install is required. These are the same checks as [continuous integration](.github/workflows/reproduce.yml).

```sh
node --test test/*.test.mjs
node research/reproduce.mjs
node research/figures.mjs
python3 research/oracle.py
node research/check-docs.mjs
```

* **Protocol.** State the invariant and trust assumptions. Version changes to the profile and include independent vectors. Keep prior fixtures intact.
* **Metrics.** Define the population, observation window, units, cash flows, estimand and failure modes. Rerun the [notebook](research/replication.ipynb) when the analysis changes.
* **Figures.** Run `node research/figures.mjs --write` only to regenerate intended changes. Review the CSV and SVG diffs together.
* **Timing.** Store new samples separately from the reference run. Include the machine, runtime, repeat count, units and exactly what the timer covers.
* **Documentation.** If the demo changes, explain why the result changed before updating the expected JSON. The [walkthrough check](research/check-docs.mjs) uses fresh keys and compares stable output fields.

Use synthetic data only. Keep private keys, witness databases, prompts, provider logs, tokens and real account identifiers outside the repository. The public derivation of the v0.1 fixture keys is deliberate.

See the [open research questions](docs/plan.md). Contributions are under the [MIT license](LICENSE).
