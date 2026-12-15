# Seer Proof

**How much of a financial agent's reported performance survives when every scheduled decision has to count?**

An open research prototype for verifying a fixed evaluation cohort and measuring how selective disclosure changes the answer. Runs offline with Node.js 22+ and no third-party packages. MIT licensed.

### One omission reverses the conclusion

A scripted financial agent has 12 scheduled opportunities, 9 trades, 2 explicit passes and 1 missed entry. Its synthetic net P&L is **−$6.0935**. Drop a single loss and the same record can show **+$1.0300**. Its early exits save **$5.9900** versus holding the same entries. Omit one different observation and that benefit becomes **−$2.0080**.

![Deletion sensitivity of net P&L and exit effect](examples/sensitivity.svg)

We enumerate all 4,095 nonempty subsets. Of these, 1,192 show positive net P&L. Only the complete transcript verifies against the original registration and checkpoint. The subset count includes repetitions of the same exposure with different flat slots. There are 149 distinct profitable trade sets.

**The harder failure is a fork.** The fixture generator can issue another internally consistent history worth +$7.9205 under the same registration. If you trust the publisher's new checkpoint it passes. Retain the original checkpoint independently and it fails. Try [the experiment](research/omissions.mjs).

### Reproduce

```sh
git clone https://github.com/tradeseer/seer-proof.git
cd seer-proof
node src/cli.mjs examples/epoch.json examples/pins.json
node research/omissions.mjs
node research/reproduce.mjs
node --test test/*.test.mjs
python3 research/oracle.py
```

The last command is an optional independent cash-flow calculation using Python 3.10+ and its standard library. The verifier writes JSON to stdout only after all checks pass. The reproduction command regenerates six artifacts in memory and checks byte equality. No credentials, install step, RPC endpoint, wallet or model provider.

### What gets verified

1. A registered plan fixes the opportunity grid, policy digest, instrument, role keys, units, fees and evaluation semantics.
2. A financial agent signs a salted commitment. A witness signs the receipt and observed time. Every slot requires a second receipt for management or flat status. A missed deadline needs an explicit witness record.
3. A market observer signs the quote and funding tape. A final seal binds both histories. The verifier matches two independently retained SHA-256 digests and produces a deterministic integer replay.
4. An attribution identity separates participation, direction and exit effects relative to a fixed long schedule. A deletion sensitivity analysis computes sharp extrema in `O(n log n)`.

| Synthetic result | Net USD |
| --- | ---: |
| Financial agent | −6.0935 |
| Same entries held to the horizon | −12.0835 |
| Long every opportunity | −30.4495 |
| Short every opportunity | +27.5985 |
| Best selectively disclosed subset | +9.5210 |

Every dollar amount describes a constructed paper example. The example uses publicly derivable signing keys and simulated clocks. The entire transcript is disclosed. There is no live venue integration, private inference, zero-knowledge proof, certified return or finding of persistent skill. Never treat a green result on publisher-supplied pins as independent attestation.

### Research and specification

| Document | Question |
| --- | --- |
| [Research survey](docs/research.md) | Which claims are already addressed in cryptography, financial econometrics and ML? |
| [Protocol v0.1](docs/protocol.md) | What exact bytes, signatures, state transitions and trust anchors are checked? |
| [Financial methods](docs/methods.md) | How are costs, abstention, direction, exits and selection sensitivity measured? |
| [Threat model](SECURITY.md) | What can an operator still hide? |
| [Venue feasibility](docs/venue.md) | What evidence would support an account-level claim on Lighter? |
| [Research plan](docs/plan.md) | Which experiments could invalidate the approach before a live deployment? |
| [Contributing](CONTRIBUTING.md) | How to submit a counterexample or an independent implementation |

The research contribution we are testing is the combination of a predeclared opportunity set, witnessed absence, reproducible paired execution and an explicit sensitivity curve. Prior work covers many individual components. We make no priority claim.

[MIT license](LICENSE) · [Test vectors](examples/) · [Verifier](src/verify.mjs)
