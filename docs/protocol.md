# Protocol v0.1 | Witnessed paper evaluation

This is a full-disclosure, finite-horizon reference profile. `synthetic-paper-v1` alone is accepted. An epoch contains one instrument and exactly one predeclared sequence of decision opportunities. All clocks are integer milliseconds relative to a simulated epoch.

## 1. Statement

Let `P` be the public plan, `R` the ordered decision receipts, `T` a quote tape, `K` the role keys in `P` and `(I,C)` the two externally retained digest pins. The acceptance relation checks

```text
I = H(plan, P)
|R| = 2 P.count                  |T| = P.count
for j in [0,2 P.count)           Transition(P, j, R[j], prev) accepts
MarketSignature(I,T)            valid
SealSignature(I, last, T)       valid
C = H(checkpoint, signed seal)
report = Replay(P,R,T)
```

The verifier recomputes the report. No publisher-supplied performance fields participate. A successful verification binds a report to one registered transcript under the assumptions in [the threat model](../SECURITY.md). This version cannot establish how a policy was invoked.

## 2. Interoperability

The wire files are UTF-8 bytes consisting of a canonical JSON value followed by one LF. Maximum 4,194,304 bytes per file. Use regular local files. The digest preimage has no trailing LF. Our restricted profile of [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785.html) permits objects, arrays, printable ASCII strings (0x20 through 0x7e) and safe integers. Member names follow the same string rule. Sort keys by ascending code unit. Encode strings as ECMAScript JSON.stringify, including escaping quotes and backslashes. Reject booleans, null, fractions, unsafe integers, negative zero, byte order marks, duplicate object keys, extra whitespace, noncanonical escapes and unknown fields. Depth begins at zero and cannot exceed 12. Parse then byte-compare against reserialization.

```text
F(tag,x) = ASCII("seer-proof/v1") || 0x00 || ASCII(tag) || 0x00 || J(x)
H(tag,x) = lowercase_hex(SHA-256(F(tag,x)))
S(key,tag,x) = lowercase_hex(Ed25519.Sign(key,F(tag,x)))
```

Use pure [Ed25519](https://www.rfc-editor.org/rfc/rfc8032.html), without prehash mode. Keys are raw 32-byte public keys, signatures 64 bytes, salts and digests 32 bytes, all encoded as lowercase hex. The reference verifier uses Node's crypto provider. The fixture derives every signing seed publicly from a test label. Such keys are never suitable for authentication of real statements.

## 3. Plan and schedule

`epoch.json` has exactly `plan, rows, tape, marketSig, sealSig`. `pins.json` contains `registration, checkpoint`. In a field study, the registration must come from an observer before the first slot and the checkpoint from an independent canonical publication channel after the last slot. The sample ships both for repeatability. This implementation has no publication channel.

| Plan member | Range or semantics |
| --- | --- |
| version | `synthetic-paper-v1` |
| experiment, instrument | Each matches `[A-Z0-9._-]{1,48}` in full |
| policy | 32-byte digest. Opaque identifier of the planned policy. No runtime attestation |
| agent, witness, market | Distinct, trusted, provisioned Ed25519 public keys |
| start | 0 through 10^13 |
| step | 1 through 86,400,000 |
| count | 1 through 1,024 |
| units | 1 through 10^6 indivisible units |
| feeBps | 0 through 10,000 per leg |

Let `b = start + 6 i step` for zero-based slot `i`. All intervals below are offsets from `b` measured in units of `step`.

| Offset | Event | Signed observation |
| --- | --- | --- |
| [0,1) | Entry decision | long, short or pass |
| 1 | No entry receipt | witness records timeout |
| 2 | Open quote | fixed trade size crosses the spread |
| [2,3) | Management of active position | hold or exit |
| 3 | No management receipt or no position | timeout for active, flat otherwise |
| 4 | Intermediate quote | early exit executes here |
| 5 | Terminal quote | residual position closes here |

The protocol never evaluates the same instant's decision at a quote earlier than its cutoff. A witness could backdate its clock. A signed timestamp alone cannot prevent that.

## 4. Decision chain

Set `id = H("plan",plan)`, `prev = id`. Each row uses its array index as `seq`. The entry row is `2i` and the review row is `2i+1`. Object notation below uses shorthand for a field with the same name as its value, and `...` for object expansion.

```js
header = { id, seq, prev }
commitment = H("decision", { ...header, action, context, salt })
agentSig = S(agent, "agent", { ...header, commitment })
body = { ...header, commitment, agentSig, seen }
witnessSig = S(witness, "receipt", body)
prev = H("link", { body, witnessSig })
```

A normal row contains `action, context, salt, seen, agentSig, witnessSig`. The context digest binds a byte identifier only. It cannot certify which evidence a model processed. A real commitment needs 32 independent unpredictable salt bytes per row and delayed disclosure. This synthetic fixture deliberately uses deterministic salts. The verifier processes all openings at once.

For `timeout` or `flat` the only fields are `action, seen, witnessSig`. Require `seen` equal to the exact cutoff. Replace the normal `body` with `{ ...header, action, seen }` and apply the same witness signature and link. A timeout checks what the witness reported receiving. It cannot distinguish censorship, a service outage, strategic silence or model latency. `flat` is mandatory after pass or missed entry. Review timeout reaches the terminal close. These fallback semantics define the experiment and have no authority over a real financial agent.

## 5. Quote tape and terminal binding

Each tape row is `{open, mid, end, fundA, fundB}`. Each quote contains `{bid, ask, bidSize, askSize}`. Prices are integer microUSD per unit in [1,10^12] with bid ≤ ask. Each displayed size must lie in [units,10^9]. Both funding amounts are signed integer microUSD per unit in [−10^9,10^9]. The tape index assigns the slot and the quote name assigns the time. Reject every unavailable leg, even when it would be unused by the financial agent. All compared strategies need a common feasible price path.

```js
last = prev
prices = H("tape", { id, tape })
marketSig = S(market, "market", { id, prices })
seal = { id, last, prices, marketSig }
sealSig = S(witness, "seal", seal)
checkpoint = H("checkpoint", { seal, sealSig })
```

The witness binds the final market signature and receipt link together. A market observer signs a complete vector at settlement. There are no independent per-tick temporal proofs. A key, timestamp and digest are meaningful only with a trustworthy external acquisition procedure.

## 6. Conformance

The [input](../examples/epoch.json), [pins](../examples/pins.json) and [expected report](../examples/report.json) are stable fixtures. Verify the SHA-256 registration and checkpoint against those independent files. All money in the report is a signed base-10 integer string in microUSD. Status 0 emits a report, 1 rejects and 2 indicates incorrect invocation. The CLI trusts local filesystem paths. Run untrusted data in a resource-bounded process. This linear hash chain has O(n) verification and disclosure cost. It offers neither succinct inclusion proofs nor cross-observer consensus.
