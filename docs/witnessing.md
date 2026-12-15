# Independent witnessing | Protocol v0.2

**What can a sender prove after the operator rewrites a decision?** A retained certificate binds three observers to the same signed message at one index in one registered experiment. A different valid disclosure at that index gives the sender a checkable contradiction, even without the original price tape or a final seal.

The verifier needs an independently authenticated roster. The local demo uses four Ed25519 keys and four SQLite journals on one host. A single administrator can control all four. An independent deployment needs separate operators, clocks, storage and delivery paths. [Security assumptions](../SECURITY.md)

## Try a concrete dispute

Use a POSIX shell in the repository root with Node.js 22.13+ and its [SQLite module](https://nodejs.org/download/release/v22.14.0/docs/api/sqlite.html). Keep the same shell for all three steps. The demo generates fresh keys and timestamps on every run. Only the public evidence goes into the directory below.

### 1. Save both signed records

```sh
out=$(mktemp -d)
d="$out/evidence"
node research/witness-demo.mjs "$d"
node src/cli.mjs "$d/epoch.json" "$d/pins.json"
node src/cli.mjs "$d/alternate.json" "$d/alternatePins.json"
```

Read `net.agent` in each report. The original shows `-4250000` microUSD. The alternative shows `2873500`. The operator controls the three base signing roles and can replace a losing entry with a timeout, replace its review with a flat record, and sign a new chain. The registration stays the same. The terminal checkpoint changes.

### 2. Hold the receipt fixed

Challenge each disclosure with the **same certificate**. Each command checks the proposed record against its own pins before comparing the certified message. The second command intentionally exits with code 4. The shell checks that code so readers using `set -e` can continue.

```sh
node witness/challenge.mjs "$d/config.json" "$d/certificate.json" "$d/epoch.json" "$d/pins.json"
node witness/challenge.mjs "$d/config.json" "$d/certificate.json" "$d/alternate.json" "$d/alternatePins.json" || test "$?" -eq 4
```

| Record | `seq` | `value` compared with `claimed` | Status | Exit |
| --- | ---: | --- | --- | ---: |
| Original | 2 | Equal | `MATCH` | 0 |
| Reissued | 2 | Different | `CONTRADICTION` | 4 |

Sequence 2 is the second entry. `value` is the digest retained at decision time. `claimed` comes from the disclosed history. This comparison covers one envelope. It cannot establish intent, price accuracy or the completeness of other accounts.

### 3. Check the entire history

```sh
node witness/cli.mjs "$d/config.json" "$d/logs.json" "$d/epoch.json" "$d/pins.json"
node witness/cli.mjs "$d/config.json" "$d/unsealed.json" || test "$?" -eq 3
node witness/cli.mjs "$d/config.json" "$d/logs.json" "$d/alternate.json" "$d/alternatePins.json" || test "$?" -eq 1
```

| Evidence | Outcome | Exit |
| --- | --- | ---: |
| Sealed journals and original record | `WITNESSED_PAPER`, −4,250,000 microUSD | 0 |
| Journals before disclosure | `NO_SEAL_QUORUM`, no score | 3 |
| Sealed journals and reissued record | `OBSERVATION_MISMATCH`, rejected | 1 |

The [documentation check](../research/check-docs.mjs) compares the demo summary with the README and reruns the seven CLI invocations above. The [verifier](../witness/policy.mjs) handles the single-message challenge and the full audit separately.

```mermaid
sequenceDiagram
    participant A as Financial agent
    participant W as Four observers
    participant P as Publisher
    participant V as Verifier
    A->>W: Signed commitment at decision time
    W-->>A: Durable receipts from distinct keys
    A->>V: Retained delivery certificate
    P->>V: Proposed opening and replacement pins
    V->>V: Compare the certified and disclosed envelopes
    W-->>V: Journals for full audit
```

## Trust provisioning and capture

1. Each observer creates its own fresh state directory with `node witness/worker.mjs DIR --init`. The first stdout line returns a public key. The owner provisions it through an authenticated channel. Never export the database. Restart the same directory without `--init`. One database supports one experiment.
2. Before the experiment, the relying party fixes `{profile:"witness-3-of-4-v1",plan,observers}`. The plan follows [v0.1](protocol.md). The four key strings are sorted strictly ascending and disjoint from the base role keys. Distribute this exact config independently. Trusting a publisher's replacement config defeats the protocol.
3. Enroll each observer before `plan.start`. In the overlay, the time unit is Unix milliseconds. The witness reads its own wall clock inside the write transaction. Test clocks are injected only through the internal store test harness.
4. An independent capture client fans out the same signed envelope to all witnesses at decision time. It retains a quorum certificate before treating the decision as covered. The demo supplies synthetic, prescripted envelopes using the original fixture generator. A real gateway would need to capture them directly upstream of an operator's reporting pipeline.
5. The verifier obtains journals from observers and fetches the proposed opening separately. It checks every submitted voter. Choose three consistent journals when the fourth is unavailable. Four mixed journals fail closed. Archive conflicting evidence.

### Local command framing

Use canonical LF-terminated JSON per [the base rules](protocol.md). The local administrator owns stdin. There is no network listener, peer authentication or remote transport. The following objects are schematic, with keys expanded before serialization.

| Command | Effect |
| --- | --- |
| `{op:"enroll",config}` | Pin one roster and plan, issue vote at −1 |
| `{op:"observe",event}` | Validate a signed financial agent envelope and return a durable receipt |
| `{op:"tick"}` | Close elapsed unclaimed indices as absent |
| `{op:"export"}` | Close elapsed indices and return the public journal |
| `{op:"seal",bundle,pins}` | Recompute the original transcript and bind its terminal checkpoint if it agrees with every prior observation |

After the first successful command, a 200 ms timer advances deadlines while the process remains alive. Every subsequent command checks elapsed windows synchronously. An unclaimed interval after a restart becomes absent. An absent observation cannot distinguish downtime from a withheld message. The voter never accepts a caller's observation timestamp.

## Cryptographic relation

Use the base domain-separated framing `F`, digest `H` and signature `S`. Let `I = H("plan",plan)`, `D = H("observer/policy",config)`, and `m = 2 plan.count`. The base signed event has exactly `{id:I,seq,prev,commitment,agentSig}`. A voter authenticates the signature over `{id,seq,prev,commitment}` with the registered financial agent key. At this stage it has no opening and cannot judge policy semantics, the prior base link or whether an action is profitable.

```text
value[-1] = I
value[j]  = H("observer/event",event[j]) or literal "absent", 0 <= j < m
value[m]  = checkpoint of the verified v0.1 transcript

body = {scope:D, pub, seq:j, value:value[j], time:local_ms}
sig  = S(observer, "observer/vote", body)
```

For sequence $j$, the admissible half-open window starts at $t_0+(6\lfloor j/2\rfloor+2(j\bmod 2))\Delta$ and lasts $\Delta$. An absence can be signed only after the window closes. Sealing begins at $t_0+(6n-1)\Delta$. Local timestamps must be nondecreasing. Distinct observers can disagree at clock boundaries. Do not repair those disagreements by widening windows after observing results.

`verifyDelivery` checks a single event and three or four unique signed votes under the pinned policy. `challenge` compares the certified digest to the corresponding event reconstructed from a fully checked base opening. `audit` additionally requires the same quorum of complete journals including enrollment and a matching final seal. Timeouts on entry or active review produce `WITHHELD` with missed indices and **no score**. The structurally flat review after a signed pass is a legitimate absence. Rewriting an acknowledged action as a signed pass changes the envelope digest.

`inventory` validates signed prefixes and groups journals by the digest of their ordered values, ignoring individual clocks. `AWAITING_OPENINGS` indicates a matching seal quorum in the presented evidence. `NO_SEAL_QUORUM` means the supplied evidence is insufficient. Neither identifies whether a publisher intentionally withheld an experiment. A stale prefix can obscure completion but cannot yield a performance score.

## Non-equivocation argument

For a fixed authenticated roster of $n$ voters, two certificates with quorum size $q$ intersect in at least $2q-n$ identities. At most $f$ may equivocate. Safety requires $2q-n\gt f$. Obtaining a quorum despite $f$ silent observers requires $q\le n-f$ when all other parties receive the same input on time. For $(n,q,f)=(4,3,1)$, every two quorums share at least two identities and at least one honest observer. That observer cannot sign two values for the same scope and index. Collision resistance binds the envelope to its digest. Signature unforgeability binds receipts to their issuers.

Run `node research/quorum.mjs`. The finite model enumerates ordered pairs of quorums with $q$ voters and every fault set of size at most $f$, using bit masks. Supersets cannot reduce the intersection. Each count gives the number of logical cases.

| n, q, f | Cases | Potentially conflicting pairs | Quorum reachable with f silent |
| --- | ---: | ---: | --- |
| 4, 3, 1 | 80 | 0 | Yes |
| 4, 2, 1 | 180 | 54 | Yes |
| 4, 3, 2 | 176 | 12 | No |
| 4, 4, 1 | 5 | 0 | No |

This is a set-theoretic safety check. It excludes network schedules, host compromise, recovery, denial of service and consensus liveness. Split inputs can prevent progress. A single witness receipt lacks the above quorum-intersection guarantee.

## Persistent state and prior art

Each observer serializes writers with [SQLite BEGIN IMMEDIATE](https://www.sqlite.org/lang_transaction.html). A unique sequence key locks the first committed value. Identical retries return the stored signature. A conflicting value aborts. The worker releases a response after commit, requests [FULL synchronization](https://www.sqlite.org/pragma.html#pragma_synchronous), and rejects clock readings below the latest persisted transaction time. An administrator restoring the signing key with an old database snapshot can violate single assignment. Host-backed monotonic state or independent checkpoint continuity is still needed. The private key is stored unencrypted in the local database under a restricted directory, suitable only for this synthetic lab.

[CoSi](https://dedis.cs.yale.edu/dissent/papers/witness-abs/) motivates collective oversight. [C2SP witness cosigning](https://c2sp.org/tlog-witness) and [trust policies](https://c2sp.org/tlog-policy) motivate consistency and external roster selection. This profile retains individual signatures for incident attribution. It implements neither a C2SP-compatible Merkle log nor threshold-key generation. Storage, signature counts and audit verification grow linearly with the cohort for a fixed quorum.

## Residual impossibility

If an operator never submits an action to any independent capture point, accepts a fabricated pass before sending the real trade somewhere else, or runs a second unregistered cohort, this overlay cannot establish those facts. The schedule can flag missing active receipts but cannot observe off-path actions. A scoped production claim requires enforcement of the capture boundary, public registration including failed runs, independent key custody, and reconciliation against a separate [venue evidence source](venue.md).
