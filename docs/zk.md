# Research note | Arithmetization of witnessed financial decisions

**Design analysis only.** No proof system, proving key, circuit or confidentiality claim ships in v0.2. The first admission criterion is an authenticated observation boundary. A perfectly sound argument for a relation over a selectively chosen witness can still certify a misleading statistic.

## Candidate relation

Let the public statement be $x=(D,I,C,n,h_{\rm program},h_{\rm metric},y)$ with observer scope, registration, terminal digest, cohort size, program image identity, metric specification and permitted output. Let the private witness $w$ contain the base plan, full ordered openings, market path, salts and authenticated receipts. The target relation is

```math
\mathcal R(x,w)=\mathsf{Bind}(D,I,C,w)\land\mathsf{Cover}(n,w)\land
\mathsf{Replay}(h_{\rm program},h_{\rm metric},w)=y .
```

Bind the **same** ordered transcript to every conjunct. A public key list supplied as an existential witness is insufficient. The verifier must independently authenticate the roster and registration. Version the verifier program and analysis profile, including withheld-score semantics. The public disclosure budget must also address dictionary attacks on small universes and leakage from differencing overlapping cohorts.

### Two potential factorizations

1. **Monolithic private relation.** Verify every Ed25519 receipt, SHA-256 opening, canonical byte constraint, scheduling rule and integer operation inside a zero-knowledge execution environment. This has a smaller interface and a potentially expensive non-native arithmetic and byte-processing footprint.
2. **Public authentication plus private replay.** Verify opaque observer votes outside the proof. Publicly bind a commitment to their ordered values, including absence edges. The private relation reconstructs exactly those values and the original seal from the openings and replays the economics. The public verifier must check equality of the same scoped, length-bound digest in both layers. Publishing observer timing leaks activity. A digest over unlinked private rows admits witness substitution.

The second design could disclose commercial activity even when the score is private. Require a threat model for metadata before selecting it. A switch to a field-friendly hash inside the arithmetic layer needs a verified correspondence to the existing SHA-256 commitments.

## Arithmetic and soundness constraints

The [integer envelope program](../research/ranges.mjs) derives conservative bounds from the current plan limits. Run `node research/ranges.mjs`. With $q\le10^6$, $p\le10^{12}$, $b\le10^4$, $|f_i|\le10^9$ and $N\le1024$, the fee dividend is $qpb+9999$. The slot bound follows from $|p_1-p_0|\le10^{12}$ and two full notional fees.

| Expression | Upper bound on absolute value | Conservative signed bits |
| --- | ---: | ---: |
| Leg notional | 1,000,000,000,000,000,000 | 61 |
| Fee dividend | 10,000,000,000,000,000,009,999 | 75 |
| Net slot | 3,002,000,000,000,000,000 | 63 |
| Cumulative path | 3,074,048,000,000,000,000,000 | 73 |
| Pairwise contrast | 6,148,096,000,000,000,000,000 | 74 |
| Three contrast terms before cancellation | 18,444,288,000,000,000,000,000 | 75 |

An 80-bit signed representation covers these particular integers. It does not establish absence of wraparound in an arbitrary field. In a field with characteristic below these bounds, use constrained limbs, explicit carries, signed comparison gadgets and recomposition with injectivity proofs. Even for a large prime, range-constrain intermediates before using field equality to assert an integer relation.

* **Rounding.** Enforce $qpb+9999=10000c+r$ with $0\le r\lt 10000$ and bounded nonnegative $c$. Multiplication by a field inverse alone permits fractional fees.
* **Control flow.** Require Boolean selectors, a one-hot action family, adjacency of entry and management, legal transitions and canonical inactive lanes. Enforce that no active timeout can release a numeric score. Carry slot index, position sign, open exposure, accrued funding, cumulative deltas, high-water mark and drawdown in the transition state.
* **Completeness.** Constrain $j_{k+1}=j_k+1$ from zero through $2n-1$. Specify a unique padding suffix with no cash or receipt effects. A multiset equality cannot enforce chronological order unless indices and transition state are also bound.
* **Optional lookup argument.** [Logarithmic derivative lookups](https://eprint.iacr.org/2022/1530.pdf) can check membership in byte or transition tables with multiplicity accounting. Fiat-Shamir challenges must follow commitment to the relevant vectors. Constrain denominators and handle exceptional challenges according to the proof system. A lookup alone cannot show that every scheduled decision was delivered.

## Candidate algorithm families

| Candidate | Why investigate | Disqualifying cost or caveat |
| --- | --- | --- |
| [Nova](https://iacr.org/archive/crypto2022/135070334/135070334.pdf) | Relaxed R1CS folding for a recurrent receipt-by-receipt accumulator | Folding is a reduction. The accumulated relation still requires sound final verification and privacy treatment. |
| [HyperNova](https://eprint.iacr.org/2023/573.pdf) | Customizable constraint systems for heterogeneous step arithmetic | Measure the cost of representing irregular byte parsing and non-native signature verification. |
| [Protostar](https://eprint.iacr.org/2023/620.pdf) | Accumulation for polynomial interactive protocols with large shared structures | Account for final decider and transcript binding. A low marginal fold cost can hide expensive setup or finalization. |
| [PLONK](https://eprint.iacr.org/2019/953.pdf) | Fixed-size batch constraints, permutation wiring and reusable circuit engineering | Evaluate concrete polynomial commitments and setup assumptions. Soundness depends on actual constraints and transcript encoding. |
| [STARKs](https://eprint.iacr.org/2018/046.pdf) with [FRI](https://drops.dagstuhl.de/entities/document/10.4230/LIPIcs.ICALP.2018.14) | Transparent arithmetic execution traces with low-degree proximity testing | Estimate trace expansion, masking, query complexity and proof bandwidth. FRI by itself is neither a complete proof system nor a privacy guarantee. Ed25519 remains a separate classical assumption. |
| [Bulletproofs](https://web.stanford.edu/~buenz/pubs/bulletproofs.pdf) | Compact range proofs and inner-product arguments for limited private metrics | A range statement about profit leaves the provenance and replay problem open. Measure verification cost against a full trace. |
| [zkVM receipts](https://dev.risczero.com/api/3.0/zkvm/receipts) | Test a deterministic replay program against the integer oracle before hand-optimizing constraints | Check image ID, public journal, assumptions, guest input encoding and production verifier mode. A Node program needs an equivalent guest implementation. |

### Why folding could fit

For relaxed R1CS, write $(Az)\circ(Bz)=uCz+E$. Combining two instances with challenge $r$ gives $z'=z_1+rz_2$ and $u'=u_1+ru_2$. The quadratic cross term requires

```math
T=(Az_1)\circ(Bz_2)+(Az_2)\circ(Bz_1)-u_1Cz_2-u_2Cz_1,
\qquad E'=E_1+rT+r^2E_2 .
```

This algebra explains how one could accumulate fixed-shape slot transitions. A concrete scheme additionally needs binding commitments, challenge derivation, a recursive consistency mechanism and a final proof. The public checkpoint must bind the terminal accumulator to the registered history. The accumulator cannot force a publisher to reveal an unfavorable experiment.

## Go or stop

1. Obtain independently administered witness coverage and a public index of unresolved cohorts. Demonstrate rejection of a substituted timeout against independently retained delivery evidence.
2. Define permitted leakage and test whether timing and repeated metrics identify trades. Reject privacy claims if reconstruction is practical.
3. Only then compare implementations on identical transcripts at 1, 16, 128 and 1,024 slots. Publish wall time, peak resident memory, proving and verification hardware, proof bytes, setup artifacts, verification latency and failure cases. Include witness signature verification in total cost even if performed outside the prover.
4. Differential-test against the public verifier, integer oracle and adversarial vectors. Include index collisions, modular overflow, duplicate voters, a valid signature over the wrong domain, omitted inactive slots and a forged terminal carry. Stop on any acceptance divergence.

Current engineering preference is to specify the split interface first. There are no measured proving benchmarks and no chosen cryptographic backend.
